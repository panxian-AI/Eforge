import { ITEMS, getTechnology } from "../content";
import type { FactoryEntity, GameState, ItemId, PlanetId, TechId } from "../types";
import type {
  EforgeCreatureZoneRule,
  EforgeExtractorRule,
  EforgeForageSpeciesRule,
  EforgeForageSpotRule,
  EforgeLinkTierRule,
  EforgeRegionNodeRule,
  EforgeRegionRules,
  EforgeRegionState,
  RegionBaseSlot,
  RegionEndpoint,
  RegionExtractorState,
  RegionLinkState,
} from "../../eforge/types";
import { getEforgeBaseSlotByPlanetId, getEforgeBaseSlots, getEforgeDriveModuleLockReason, getEforgeRules, isEforgeBaseSlotUnlocked, isEforgeDriveModuleUnlocked } from "./flags";
import { getEforgePowerReadModel } from "./power";
import {
  addItemsToGate,
  addItemsToGateOutBuffer,
  getGateFreeCapacityForItem,
  getGateInLinkId,
  getGateOutBuffer,
  getGateOutBufferItemId,
  getGateOutLinkId,
  isEforgeGate,
  takeItemsFromGateOutBuffer,
} from "./gates";

/**
 * C10 · 区域图与资源链接一期（§4.2）。
 *
 * 固定每步顺序：preparePowerDemands（基地阶段前）→ 各基地 step（电力 C2 含外送负载）→ runRegionPhase。
 * - 采集站：每个资源点最多 1 座；无输入消耗，只受供电比例影响；产出进自身 buffer（上限 50）。
 * - 物流干线：资源点 → 基地接入港；单物品；限容 120/240/480 每分钟；acc 整数定点（1/1000 件）。
 * - 电力线：基地 → 资源点外送，作为基地电网优先级 3 负载；链接 supplyFactor 写回站点。
 * - 所有建造/拆除从出资基地核心仓库（planetTrays）扣料/返还，失败原子返回原 state。
 * - 派生量（距离/成本/利用率/供电比例/预计延迟）不落盘。
 */

const EPSILON = 1e-6;
export const EXTRACTOR_BUFFER_CAPACITY = 50;
/** 生物收集器：每物品独立缓冲上限与 20 格循环槽位数（P1-A）。 */
export const BIO_BUFFER_PER_ITEM = 50;
export const CREATURE_SLOT_COUNT = 20;
const MAX_POWER_LINKS_PER_SITE = 3;
const FORAGE_TRAY_LIMIT_MIN = 1_000;
const FORAGE_TRAY_LIMIT_MAX = 100_000_000;
const FORAGE_TRAY_LIMIT_DEFAULT = 1_000_000;

function round(value: number, digits = 4): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/* ────────────────────────── 规则读取 ────────────────────────── */

export function getEforgeRegionRules(): EforgeRegionRules | undefined {
  return getEforgeRules()?.region;
}

export function getRegionNodes(): EforgeRegionNodeRule[] {
  return getEforgeRegionRules()?.nodes ?? [];
}

export function getRegionNode(nodeId: string): EforgeRegionNodeRule | undefined {
  return getRegionNodes().find((node) => node.id === nodeId);
}

export function getRegionExtractorRules(): EforgeExtractorRule[] {
  return getEforgeRegionRules()?.extractors ?? [];
}

export function getRegionExtractorRule(buildingId: string): EforgeExtractorRule | undefined {
  return getRegionExtractorRules().find((rule) => rule.buildingId === buildingId);
}

export function getRegionLinkTierRule(kind: "logistics" | "power", tier: 1 | 2 | 3): EforgeLinkTierRule | undefined {
  return getEforgeRegionRules()?.linkTiers.find((rule) => rule.kind === kind && rule.tier === tier);
}

/* ────────────────────────── 生物聚集区 / 野采点静态数据读取 ────────────────────────── */

export function getCreatureZones(): Record<string, EforgeCreatureZoneRule> {
  return getEforgeRegionRules()?.creatureZones ?? {};
}

export function getCreatureZone(nodeId: string): EforgeCreatureZoneRule | undefined {
  return getCreatureZones()[nodeId];
}

/** 掉落表按书写顺序展开为 20 格循环槽位（slots 合计 20；禁止随机）。 */
export function expandCreatureTable(zone: EforgeCreatureZoneRule): string[] {
  const slots: string[] = [];
  for (const entry of zone.table) {
    const count = Math.floor(Math.max(0, entry.slots));
    for (let index = 0; index < count && slots.length < CREATURE_SLOT_COUNT; index++) slots.push(entry.itemId);
  }
  return slots;
}

/** 某聚集区各物品的期望每分钟产量 = 12 × slots/20 × moduleFactor × supplyFactor。 */
export function getCreatureExpectedRates(
  zone: EforgeCreatureZoneRule,
  moduleMultiplier = 1,
  supplyFactor = 1,
): Record<string, number> {
  const perSlotPerMin = 60 / Math.max(1e-6, zone.baseCycleSeconds);
  const rates: Record<string, number> = {};
  for (const entry of zone.table) {
    const rate = perSlotPerMin * (entry.slots / CREATURE_SLOT_COUNT) * moduleMultiplier * supplyFactor;
    rates[entry.itemId] = (rates[entry.itemId] ?? 0) + rate;
  }
  return rates;
}

export function isMultiItemExtractor(rule: EforgeExtractorRule | undefined): boolean {
  return Boolean(rule?.multiItem);
}

export function getForageSpecies(): EforgeForageSpeciesRule[] {
  return getEforgeRegionRules()?.forageSpecies ?? [];
}

export function getForageSpeciesRule(speciesId: string): EforgeForageSpeciesRule | undefined {
  return getForageSpecies().find((species) => species.id === speciesId);
}

export function getForageSpots(): EforgeForageSpotRule[] {
  return getEforgeRegionRules()?.forageSpots ?? [];
}

export function getForageSpot(spotId: string): EforgeForageSpotRule | undefined {
  return getForageSpots().find((spot) => spot.id === spotId);
}

export function isForageSpeciesUnlocked(
  state: Pick<GameState, "research">,
  species: EforgeForageSpeciesRule,
): boolean {
  if (!species.requiredTechId) return true;
  return state.research.completedTechIds.includes(species.requiredTechId as TechId);
}

export function getForageSpeciesLockReason(
  state: Pick<GameState, "research">,
  species: EforgeForageSpeciesRule,
): string | null {
  if (isForageSpeciesUnlocked(state, species)) return null;
  const techName = species.requiredTechName ??
    (species.requiredTechId ? getTechnology(species.requiredTechId as TechId)?.name : undefined) ??
    species.requiredTechId ?? "未知工业计划";
  return `需工业计划「${techName}」`;
}

export function getBaseSlotPlanetId(slot: RegionBaseSlot): PlanetId {
  const base = getEforgeBaseSlots().find((entry) => entry.slot === slot);
  return (base?.planetId ?? slot) as PlanetId;
}

export function getRegionNodeLockReason(
  state: Pick<GameState, "research" | "eforge">,
  node: EforgeRegionNodeRule,
): string | null {
  if (isRegionNodeUnlocked(state, node)) return null;
  if (node.type === "base") return "未解锁：需前哨基地";
  const techName = node.requiredTechName ??
    (node.requiredTechId ? getTechnology(node.requiredTechId as TechId)?.name : undefined) ??
    node.requiredTechId ?? "未知工业计划";
  return `未解锁：需工业计划「${techName}」`;
}

export function isRegionNodeUnlocked(
  state: Pick<GameState, "research" | "eforge">,
  node: EforgeRegionNodeRule,
): boolean {
  if (node.type === "base" && node.slot) return isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(node.slot));
  if (!node.requiredTechId) return true;
  return state.research.completedTechIds.includes(node.requiredTechId as TechId);
}

export function extractorAcceptsNode(rule: EforgeExtractorRule, node: EforgeRegionNodeRule): boolean {
  if (node.type === "geothermal") return rule.accepts.some((accept) => accept.nodeType === "geothermal");
  if (node.type === "creature") return rule.accepts.some((accept) => accept.nodeType === "creature");
  if (node.type !== "resource") return false;
  return rule.accepts.some((accept) => accept.nodeType === "resource" && (!accept.resource || accept.resource === node.resource));
}

export function isExtractorTechAvailable(state: Pick<GameState, "research">, rule: EforgeExtractorRule): boolean {
  if (!rule.requiredTechId) return true;
  return state.research.completedTechIds.includes(rule.requiredTechId as TechId);
}

export function getExtractorLockReason(state: Pick<GameState, "research">, rule: EforgeExtractorRule): string | null {
  if (isExtractorTechAvailable(state, rule)) return null;
  const techName = rule.requiredTechName ??
    (rule.requiredTechId ? getTechnology(rule.requiredTechId as TechId)?.name : undefined) ??
    rule.requiredTechId ?? "未知工业计划";
  return `未解锁：需工业计划「${techName}」`;
}

/* ────────────────────────── 出资基地仓库 ────────────────────────── */

type LooseTray = Record<string, number | undefined>;

export function getBaseTray(
  state: Pick<GameState, "tray" | "planetTrays" | "activePlanetId">,
  slot: RegionBaseSlot,
): LooseTray {
  const planetId = getBaseSlotPlanetId(slot);
  if (planetId === state.activePlanetId) return state.tray as unknown as LooseTray;
  return (state.planetTrays[planetId] ?? {}) as unknown as LooseTray;
}

function trayHave(tray: LooseTray, itemId: string): number {
  return Math.floor(Math.max(0, tray[itemId] ?? 0));
}

export interface RegionCostLine {
  itemId: string;
  amount: number;
  have: number;
  missing: number;
}

export function getRegionCostLines(
  state: Pick<GameState, "tray" | "planetTrays" | "activePlanetId">,
  slot: RegionBaseSlot,
  cost: Record<string, number>,
): RegionCostLine[] {
  const tray = getBaseTray(state, slot);
  return Object.entries(cost)
    .sort(([a], [b]) => compareIds(a, b))
    .map(([itemId, amount]) => {
      const have = trayHave(tray, itemId);
      return { itemId, amount, have, missing: Math.max(0, amount - have) };
    });
}

function itemDisplayName(itemId: string): string {
  return (ITEMS as unknown as Record<string, { name?: string } | undefined>)[itemId]?.name ?? itemId;
}

function formatMissing(lines: RegionCostLine[]): string {
  return lines
    .filter((line) => line.missing > 0)
    .map((line) => `${itemDisplayName(line.itemId)} 缺 ${line.missing}`)
    .join("、");
}

function canAffordCost(state: GameState, slot: RegionBaseSlot, cost: Record<string, number>): boolean {
  return getRegionCostLines(state, slot, cost).every((line) => line.missing === 0);
}

function costToDelta(cost: Record<string, number>, sign: 1 | -1): Record<string, number> {
  return Object.fromEntries(Object.entries(cost).map(([itemId, amount]) => [itemId, sign * amount]));
}

function applyBaseTrayDelta(next: GameState, slot: RegionBaseSlot, delta: Record<string, number>): void {
  const planetId = getBaseSlotPlanetId(slot);
  const apply = (tray: LooseTray) => {
    for (const [itemId, amount] of Object.entries(delta)) {
      const value = Math.floor((tray[itemId] ?? 0) + amount + EPSILON);
      if (value <= 0) delete tray[itemId];
      else tray[itemId] = value;
    }
  };
  if (planetId === next.activePlanetId) {
    const tray: LooseTray = { ...(next.tray as unknown as LooseTray) };
    apply(tray);
    next.tray = tray as GameState["tray"];
    next.planetTrays = { ...next.planetTrays, [planetId]: { ...tray } as GameState["planetTrays"][PlanetId] };
  } else {
    const tray: LooseTray = { ...((next.planetTrays[planetId] ?? {}) as unknown as LooseTray) };
    apply(tray);
    next.planetTrays = { ...next.planetTrays, [planetId]: tray as GameState["planetTrays"][PlanetId] };
  }
}

/* ────────────────────────── 状态编辑辅助 ────────────────────────── */

function beginRegionEdit(state: GameState): { next: GameState; region: EforgeRegionState } | null {
  const current = state.eforge;
  if (!current) return null;
  const region = current.region;
  const nextRegion: EforgeRegionState = {
    ...region,
    extractors: Object.fromEntries(Object.entries(region.extractors).map(([key, value]) => [
      key,
      { ...value, ...(value.buffers ? { buffers: { ...value.buffers } } : {}) },
    ])),
    links: region.links.map((link) => ({ ...link, from: { ...link.from }, to: { ...link.to } })),
    ...(region.gateBindings
      ? { gateBindings: Object.fromEntries(Object.entries(region.gateBindings).map(([key, value]) => [key, { ...value }])) }
      : {}),
    ...(region.forage
      ? { forage: Object.fromEntries(Object.entries(region.forage).map(([key, value]) => [key, { ...value }])) }
      : {}),
  };
  const next: GameState = { ...state, eforge: { ...current, region: nextRegion } };
  return { next, region: nextRegion };
}

function cloneEntityInState(next: GameState, entityId: string): FactoryEntity | null {
  const index = next.entities.findIndex((entity) => entity.id === entityId);
  if (index < 0) return null;
  const entities = [...next.entities];
  const clone: FactoryEntity = { ...entities[index], inputs: { ...entities[index].inputs }, outputs: { ...entities[index].outputs } };
  entities[index] = clone;
  next.entities = entities;
  return clone;
}

function nextRegionLinkId(links: readonly RegionLinkState[]): string {
  let max = 0;
  for (const link of links) {
    const match = /^link_(\d+)$/.exec(link.id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `link_${max + 1}`;
}

/* ────────────────────────── 采集站命令 ────────────────────────── */

export interface ExtractorCandidate {
  rule: EforgeExtractorRule;
  lockReason: string | null;
  missing: RegionCostLine[];
}

export function getExtractorCandidates(
  state: GameState,
  siteId: string,
  fundingSlot: RegionBaseSlot = "home",
): ExtractorCandidate[] {
  const node = getRegionNode(siteId);
  if (!node) return [];
  return getRegionExtractorRules()
    .filter((rule) => extractorAcceptsNode(rule, node))
    .map((rule) => ({
      rule,
      lockReason: getExtractorLockReason(state, rule),
      missing: getRegionCostLines(state, fundingSlot, rule.cost),
    }));
}

export function placeExtractor(
  state: GameState,
  siteId: string,
  buildingId: string,
  fundingSlot: RegionBaseSlot = "home",
): GameState {
  const rules = getEforgeRegionRules();
  const region = state.eforge?.region;
  if (!rules || !region) return state;
  const node = rules.nodes.find((candidate) => candidate.id === siteId);
  if (!node || (node.type !== "resource" && node.type !== "geothermal" && node.type !== "creature")) return state;
  if (!isRegionNodeUnlocked(state, node)) return state;
  if (region.extractors[siteId]) return state;
  const rule = getRegionExtractorRule(buildingId);
  if (!rule || !extractorAcceptsNode(rule, node) || !isExtractorTechAvailable(state, rule)) return state;
  if (!isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(fundingSlot))) return state;
  if (!canAffordCost(state, fundingSlot, rule.cost)) return state;
  const edit = beginRegionEdit(state);
  if (!edit) return state;
  applyBaseTrayDelta(edit.next, fundingSlot, costToDelta(rule.cost, -1));
  edit.region.extractors[siteId] = rule.multiItem
    ? { siteId, buildingId, enabled: true, progress: 0, buffer: 0, buffers: {}, slotIndex: 0 }
    : { siteId, buildingId, enabled: true, progress: 0, buffer: 0 };
  return edit.next;
}

export function removeExtractor(
  state: GameState,
  siteId: string,
  refundSlot: RegionBaseSlot = "home",
): GameState {
  const region = state.eforge?.region;
  if (!region) return state;
  const existing = region.extractors[siteId];
  if (!existing) return state;
  const rule = getRegionExtractorRule(existing.buildingId);
  const slot = isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(refundSlot)) ? refundSlot : "home";
  const edit = beginRegionEdit(state);
  if (!edit) return state;
  if (rule) applyBaseTrayDelta(edit.next, slot, costToDelta(rule.cost, 1));
  if (existing.buffers) {
    const refund: Record<string, number> = {};
    for (const [itemId, count] of Object.entries(existing.buffers)) {
      const amount = Math.floor(Math.max(0, count));
      if (amount > 0) refund[itemId] = (refund[itemId] ?? 0) + amount;
    }
    if (Object.keys(refund).length > 0) applyBaseTrayDelta(edit.next, slot, refund);
  }
  delete edit.region.extractors[siteId];
  return edit.next;
}

export function setExtractorEnabled(state: GameState, siteId: string, enabled: boolean): GameState {
  const existing = state.eforge?.region.extractors[siteId];
  if (!existing || existing.enabled === enabled) return state;
  const edit = beginRegionEdit(state);
  if (!edit) return state;
  edit.region.extractors[siteId] = { ...edit.region.extractors[siteId], enabled };
  return edit.next;
}

export function setExtractorModule(state: GameState, siteId: string, enabled: boolean): GameState {
  const existing = state.eforge?.region.extractors[siteId];
  if (!existing) return state;
  const rule = getRegionExtractorRule(existing.buildingId);
  if (!rule?.moduleAllowed) return state;
  // M8：电驱模块需 `ef_t_module` 或据点商店 `drive_module` 解锁后才能开启（关闭不受限）。
  if (enabled && !isEforgeDriveModuleUnlocked(state)) return state;
  if (Boolean(existing.moduleOn) === enabled) return state;
  const edit = beginRegionEdit(state);
  if (!edit) return state;
  const updated: RegionExtractorState = { ...edit.region.extractors[siteId] };
  if (enabled) updated.moduleOn = true;
  else delete updated.moduleOn;
  edit.region.extractors[siteId] = updated;
  return edit.next;
}

/* ────────────────────────── 链接命令 ────────────────────────── */

export interface RegionLinkRequest {
  kind: "logistics" | "power";
  tier: 1 | 2 | 3;
  from: RegionEndpoint;
  to: RegionEndpoint;
  itemId?: string;
}

export interface RegionLinkPreview {
  ok: boolean;
  reason?: string;
  fundingSlot: RegionBaseSlot;
  capacity: number;
  distanceTiles: number;
  etaSeconds: number;
  cost: RegionCostLine[];
  gateId?: string;
}

function endpointSiteId(endpoint: RegionEndpoint): string | null {
  return endpoint.kind === "site" ? endpoint.siteId : null;
}

function endpointNode(rules: EforgeRegionRules, endpoint: RegionEndpoint): EforgeRegionNodeRule | undefined {
  if (endpoint.kind === "site") return rules.nodes.find((node) => node.id === endpoint.siteId);
  return rules.nodes.find((node) => node.type === "base" && node.slot === endpoint.slot);
}

/** 接入港是否完全空闲（未绑定 inLinkId/outLinkId，也没有任何链接引用它）。 */
function isGateFreeForLink(state: GameState, gate: FactoryEntity): boolean {
  if (getGateInLinkId(gate) || getGateOutLinkId(gate)) return false;
  return !state.eforge!.region.links.some((link) =>
    (link.to.kind === "base" && link.to.gateId === gate.id) ||
    (link.from.kind === "base" && link.from.gateId === gate.id));
}

function resolveGateForSlot(
  state: GameState,
  gateId: string | undefined,
  slot: RegionBaseSlot,
): { gate: FactoryEntity } | { reason: string } {
  if (!gateId) return { reason: "请选择基地端的空闲接入港" };
  const gate = state.entities.find((entity) => entity.id === gateId);
  if (!gate || !isEforgeGate(gate) || gate.planetId !== getBaseSlotPlanetId(slot)) {
    return { reason: "接入港不存在或不属于该基地" };
  }
  return { gate };
}

export function previewRegionLink(
  state: GameState,
  request: RegionLinkRequest,
  fundingSlot?: RegionBaseSlot,
): RegionLinkPreview {
  const rules = getEforgeRegionRules();
  const fallback: RegionLinkPreview = {
    ok: false,
    reason: "区域图尚未初始化",
    fundingSlot: fundingSlot ?? "home",
    capacity: 0,
    distanceTiles: 0,
    etaSeconds: 0,
    cost: [],
  };
  if (!rules || !state.eforge) return fallback;
  const tierRule = rules.linkTiers.find((rule) => rule.kind === request.kind && rule.tier === request.tier);
  if (!tierRule) return { ...fallback, reason: "链接档位不存在" };
  const baseEndpoint = request.from.kind === "base" ? request.from : request.to.kind === "base" ? request.to : null;
  const siteEndpoint = request.from.kind === "site" ? request.from : request.to.kind === "site" ? request.to : null;
  const baseToBase = request.from.kind === "base" && request.to.kind === "base";
  const fundSlot: RegionBaseSlot = fundingSlot ?? baseEndpoint?.slot ?? "home";
  const cost = getRegionCostLines(state, fundSlot, tierRule.cost);
  const siteNode = siteEndpoint ? rules.nodes.find((node) => node.id === siteEndpoint.siteId) : undefined;
  const fromNode = endpointNode(rules, request.from);
  const toNode = endpointNode(rules, request.to);
  const distanceTiles = fromNode && toNode ? Math.hypot(fromNode.x - toNode.x, fromNode.y - toNode.y) : 0;
  const tileSize = getEforgeRules()?.zone?.tileSize ?? 64;
  const basePreview: RegionLinkPreview = {
    ok: false,
    fundingSlot: fundSlot,
    capacity: tierRule.capacity,
    distanceTiles: round(distanceTiles, 2),
    etaSeconds: round(distanceTiles * tileSize / 600, 2),
    cost,
  };
  if (tierRule.requiredTechId && !state.research.completedTechIds.includes(tierRule.requiredTechId as TechId)) {
    const techName = tierRule.requiredTechName ?? getTechnology(tierRule.requiredTechId as TechId)?.name ?? tierRule.requiredTechId;
    return { ...basePreview, reason: `未解锁：需工业计划「${techName}」` };
  }
  if (!isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(fundSlot))) return { ...basePreview, reason: "出资基地尚未解锁" };

  // ── 基地 ↔ 基地（P1 调拨，§4.2.3） ──
  if (baseToBase) {
    const sourceSlot = request.from.kind === "base" ? request.from.slot : fundSlot;
    const targetSlot = request.to.kind === "base" ? request.to.slot : fundSlot;
    if (sourceSlot === targetSlot) return { ...basePreview, reason: "基地↔基地干线需连接两个不同的基地" };
    if (!isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(sourceSlot))) return { ...basePreview, reason: "源基地尚未解锁" };
    if (!isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(targetSlot))) return { ...basePreview, reason: "目标基地尚未解锁" };

    if (request.kind === "power") {
      // 基地↔基地电力线：不占接入港；源基地按外送负载（优先级 3）出力，目标基地按并网注入接收。
      if (cost.some((line) => line.missing > 0)) return { ...basePreview, reason: `材料不足：${formatMissing(cost)}` };
      return { ...basePreview, ok: true };
    }

    if (!request.itemId) return { ...basePreview, reason: "请选择基地↔基地调拨的物品" };
    const sourceGateId = request.from.kind === "base" ? request.from.gateId : undefined;
    const targetGateId = request.to.kind === "base" ? request.to.gateId : undefined;
    if (!sourceGateId) return { ...basePreview, reason: "请选择源基地的出港接入港" };
    if (!targetGateId) return { ...basePreview, reason: "请选择目标基地的入港接入港" };
    if (sourceGateId === targetGateId) return { ...basePreview, reason: "源基地与目标基地不能共用同一座接入港" };
    const sourceResolved = resolveGateForSlot(state, sourceGateId, sourceSlot);
    if ("reason" in sourceResolved) return { ...basePreview, reason: "源基地接入港不存在或不属于该基地" };
    const targetResolved = resolveGateForSlot(state, targetGateId, targetSlot);
    if ("reason" in targetResolved) return { ...basePreview, reason: "目标基地接入港不存在或不属于该基地" };
    if (!isGateFreeForLink(state, sourceResolved.gate) || !isGateFreeForLink(state, targetResolved.gate)) {
      return { ...basePreview, reason: "该接入港已绑定物流干线，请选择其它空闲接入港", gateId: targetGateId };
    }
    if (cost.some((line) => line.missing > 0)) return { ...basePreview, reason: `材料不足：${formatMissing(cost)}`, gateId: targetGateId };
    return { ...basePreview, ok: true, gateId: targetGateId };
  }

  if (!baseEndpoint || !siteEndpoint) {
    return {
      ...basePreview,
      reason: request.kind === "logistics" ? "物流干线需连接资源点与基地" : "电力线需连接基地与资源点",
    };
  }
  if (!siteNode) return { ...basePreview, reason: "目标节点不存在" };
  if (!isRegionNodeUnlocked(state, siteNode)) return { ...basePreview, reason: getRegionNodeLockReason(state, siteNode) ?? "目标节点未解锁" };
  if (!isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(baseEndpoint.slot))) return { ...basePreview, reason: "目标基地尚未解锁" };

  if (request.kind === "logistics") {
    if (request.from.kind !== "site" || request.to.kind !== "base") {
      return { ...basePreview, reason: "物流干线一期只支持 资源点 / 生物聚集区 → 基地" };
    }
    if (siteNode.type === "resource") {
      if (!siteNode.resource) return { ...basePreview, reason: "只能在资源点建立物流干线" };
      const itemId = request.itemId ?? siteNode.resource;
      if (itemId !== siteNode.resource) return { ...basePreview, reason: `该资源点只能运输${siteNode.name}的产物` };
    } else if (siteNode.type === "creature") {
      const zone = getCreatureZone(siteNode.id);
      if (!zone) return { ...basePreview, reason: "该生物聚集区缺少掉落表配置" };
      if (!request.itemId) return { ...basePreview, reason: "请选择生物聚集区要运输的掉落物品" };
      if (!zone.table.some((entry) => entry.itemId === request.itemId)) {
        return { ...basePreview, reason: `该生物聚集区不产出${itemDisplayName(request.itemId)}` };
      }
    } else {
      return { ...basePreview, reason: "只能在资源点或生物聚集区建立物流干线" };
    }
    const gateId = request.to.gateId;
    if (!gateId) return { ...basePreview, reason: "请选择基地端的空闲接入港" };
    const gate = state.entities.find((entity) => entity.id === gateId);
    if (!gate || !isEforgeGate(gate) || gate.planetId !== getBaseSlotPlanetId(baseEndpoint.slot)) {
      return { ...basePreview, reason: "接入港不存在或不属于该基地" };
    }
    const alreadyBound = Boolean(getGateInLinkId(gate) || getGateOutLinkId(gate)) ||
      state.eforge.region.links.some((link) => link.kind === "logistics" &&
        ((link.to.kind === "base" && link.to.gateId === gateId) || (link.from.kind === "base" && link.from.gateId === gateId)));
    if (alreadyBound) return { ...basePreview, reason: "该接入港已绑定物流干线，请选择其它空闲接入港", gateId };
    if (cost.some((line) => line.missing > 0)) return { ...basePreview, reason: `材料不足：${formatMissing(cost)}`, gateId };
    return { ...basePreview, ok: true, gateId };
  }

  const existingPowerLinks = state.eforge.region.links.filter((link) => link.kind === "power" && (
    link.from.kind === "site" ? link.from.siteId === siteNode.id : link.to.kind === "site" ? link.to.siteId === siteNode.id : false
  ));
  if (existingPowerLinks.length >= MAX_POWER_LINKS_PER_SITE) {
    return { ...basePreview, reason: `同一资源点最多连接 ${MAX_POWER_LINKS_PER_SITE} 条电力线` };
  }
  if (cost.some((line) => line.missing > 0)) return { ...basePreview, reason: `材料不足：${formatMissing(cost)}` };
  return { ...basePreview, ok: true };
}

export function createRegionLink(
  state: GameState,
  request: RegionLinkRequest,
  fundingSlot?: RegionBaseSlot,
): GameState {
  const preview = previewRegionLink(state, request, fundingSlot);
  if (!preview.ok) return state;
  const tierRule = getRegionLinkTierRule(request.kind, request.tier);
  const edit = beginRegionEdit(state);
  if (!tierRule || !edit) return state;
  const linkId = nextRegionLinkId(edit.region.links);
  applyBaseTrayDelta(edit.next, preview.fundingSlot, costToDelta(tierRule.cost, -1));
  const link: RegionLinkState = {
    id: linkId,
    kind: request.kind,
    tier: request.tier,
    enabled: true,
    from: { ...request.from },
    to: { ...request.to },
  };
  if (request.kind === "logistics") {
    const siteId = endpointSiteId(request.from);
    if (siteId) {
      const node = getRegionNode(siteId);
      link.itemId = request.itemId ?? node?.resource ?? "";
    } else {
      // 基地↔基地：物品由玩家手选（preview 已要求必填）。
      link.itemId = request.itemId ?? "";
    }
    link.acc = 0;
    if (request.from.kind === "base" && request.to.kind === "base") {
      // 两端各占一个空闲接入港：源 gate 绑 outLinkId（出港），目标 gate 绑 inLinkId（入港）。
      if (request.from.gateId) {
        const sourceGate = cloneEntityInState(edit.next, request.from.gateId);
        if (sourceGate) sourceGate.outLinkId = linkId;
      }
      if (request.to.gateId) {
        const targetGate = cloneEntityInState(edit.next, request.to.gateId);
        if (targetGate) targetGate.inLinkId = linkId;
      }
    } else if (preview.gateId) {
      const gate = cloneEntityInState(edit.next, preview.gateId);
      if (gate) gate.inLinkId = linkId;
    }
  }
  edit.region.links.push(link);
  return edit.next;
}

export function removeRegionLink(
  state: GameState,
  linkId: string,
  refundSlot?: RegionBaseSlot,
): GameState {
  const rules = getEforgeRegionRules();
  const region = state.eforge?.region;
  if (!rules || !region) return state;
  const link = region.links.find((candidate) => candidate.id === linkId);
  if (!link) return state;
  const tierRule = getRegionLinkTierRule(link.kind, link.tier);
  const baseEndpoint = link.from.kind === "base" ? link.from : link.to.kind === "base" ? link.to : null;
  const requestedSlot = refundSlot ?? baseEndpoint?.slot ?? "home";
  const slot = isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(requestedSlot)) ? requestedSlot : "home";
  const edit = beginRegionEdit(state);
  if (!edit) return state;
  if (tierRule) applyBaseTrayDelta(edit.next, slot, costToDelta(tierRule.cost, 1));
  if (link.kind === "logistics") {
    // 解绑该链接引用的全部接入港（site↔base 仅目标 gate；base↔base 两端各一座）。
    const gateIds = new Set<string>();
    if (link.to.kind === "base" && link.to.gateId) gateIds.add(link.to.gateId);
    if (link.from.kind === "base" && link.from.gateId) gateIds.add(link.from.gateId);
    for (const gateId of gateIds) {
      const gate = cloneEntityInState(edit.next, gateId);
      if (!gate) continue;
      if (gate.inLinkId === linkId) delete gate.inLinkId;
      if (gate.outLinkId === linkId) delete gate.outLinkId;
    }
  }
  edit.region.links = edit.region.links.filter((candidate) => candidate.id !== linkId);
  return edit.next;
}

export function setRegionLinkEnabled(state: GameState, linkId: string, enabled: boolean): GameState {
  const link = state.eforge?.region.links.find((candidate) => candidate.id === linkId);
  if (!link || link.enabled === enabled) return state;
  const edit = beginRegionEdit(state);
  if (!edit) return state;
  edit.region.links = edit.region.links.map((candidate) => candidate.id === linkId ? { ...candidate, enabled } : candidate);
  return edit.next;
}

/* ────────────────────────── 区域仿真（固定顺序中的第 1、3 步） ────────────────────────── */

export interface EforgeRegionPowerLinkDemand {
  id: string;
  /** 链接档位容量 kW（外送负载上限）。 */
  capacityKw: number;
  /** 采集站/地热侧本步需要的功率 kW。 */
  demandKw: number;
}

/** 区域图对某基地电网的耦合需求（每步由 preparePowerDemands 汇总一次，不落盘）。 */
export interface EforgeRegionPowerDemand {
  /** 基地→资源点 外送负载（优先级 3 参与基地电网分配）。 */
  exportLinks: EforgeRegionPowerLinkDemand[];
  /** 地热发电站等并网电源注入（kW；M8 接入，M3 恒 0）。 */
  importSupplyKw: number;
}

export function getSiteExtractorDemandKw(state: Pick<GameState, "eforge">, siteId: string): number {
  const extractor = state.eforge?.region.extractors[siteId];
  if (!extractor || !extractor.enabled) return 0;
  const rule = getRegionExtractorRule(extractor.buildingId);
  if (!rule || rule.selfPowered || rule.powerDemandKw <= 0) return 0;
  return rule.powerDemandKw * (extractor.moduleOn && rule.moduleAllowed ? 2 : 1);
}

function resolvePowerLink(
  link: RegionLinkState,
  nodes: readonly EforgeRegionNodeRule[],
): { baseSlot: RegionBaseSlot; siteId: string; siteNode: EforgeRegionNodeRule } | null {
  if (link.kind !== "power") return null;
  const base = link.from.kind === "base" ? link.from : link.to.kind === "base" ? link.to : null;
  const site = link.from.kind === "site" ? link.from : link.to.kind === "site" ? link.to : null;
  if (!base || !site) return null;
  const siteNode = nodes.find((node) => node.id === site.siteId);
  if (!siteNode) return null;
  return { baseSlot: base.slot, siteId: site.siteId, siteNode };
}

/**
 * 地热发电站（§4.2.4）：启用且科技可用时经电力线并网注入基地电网。
 * 返回该地热口的额定注入 kW（未建站 / 停用 / 科技未解锁为 0）。
 */
export function getGeothermalInjectionKw(state: Pick<GameState, "eforge" | "research">, siteId: string): number {
  const node = getRegionNode(siteId);
  if (!node || node.type !== "geothermal" || !isRegionNodeUnlocked(state, node)) return 0;
  const extractor = state.eforge?.region.extractors[siteId];
  if (!extractor || !extractor.enabled) return 0;
  const rule = getRegionExtractorRule(extractor.buildingId);
  if (!rule || !extractorAcceptsNode(rule, node) || !isExtractorTechAvailable(state, rule)) return 0;
  return Math.max(0, rule.powerInjectionKw ?? 0);
}

export interface EforgeBaseBasePowerAllocation {
  linkId: string;
  sourceSlot: RegionBaseSlot;
  targetSlot: RegionBaseSlot;
  sourcePlanetId: PlanetId;
  targetPlanetId: PlanetId;
  capacityKw: number;
  /** 目标基地缺口决定的计划外送 kW（≤ 档位容量）。 */
  demandKw: number;
  /** 源基地电网按当前外送比例实际供给 kW（= demandKw × 源基地供电比例）。 */
  injectionKw: number;
}

export interface EforgePowerLinkAllocations {
  /** 每基地的电网耦合需求（外送负载 + 并网注入）。 */
  demands: Map<PlanetId, EforgeRegionPowerDemand>;
  /** 每条地热并网电力线本步的注入分配（供读模型展示；非地热/停用/无注入不在表内）。 */
  geothermalLinks: Map<string, { basePlanetId: PlanetId; capacityKw: number; injectionKw: number }>;
  /** 每条基地↔基地电力线本步的分配（供读模型展示；停用/无缺口不在表内）。 */
  baseLinks: Map<string, EforgeBaseBasePowerAllocation>;
}

/**
 * 汇总区域图对基地电网的耦合需求（纯函数、不落盘）。
 * 外送：每个资源点的采集站总需求按链接 id 顺序依次分配给各条外送电力线（每条封顶档位容量）。
 * 并网：地热发电站注入按链接 id 顺序依次分配到各条并网电力线（每条封顶 min(额定注入, 档位容量)）。
 */
export function allocateEforgePowerLinks(state: GameState): EforgePowerLinkAllocations {
  const demands = new Map<PlanetId, EforgeRegionPowerDemand>();
  const geothermalLinks = new Map<string, { basePlanetId: PlanetId; capacityKw: number; injectionKw: number }>();
  const baseLinks = new Map<string, EforgeBaseBasePowerAllocation>();
  const rules = getEforgeRegionRules();
  const region = state.eforge?.region;
  if (!rules || !region) return { demands, geothermalLinks, baseLinks };
  const nodes = rules.nodes;
  const links = region.links
    .filter((link) => link.kind === "power" && link.enabled)
    .slice()
    .sort((a, b) => compareIds(a.id, b.id));
  const remainingBySite = new Map<string, number>();
  const remainingInjectionBySite = new Map<string, number>();
  const ensureDemand = (planetId: PlanetId): EforgeRegionPowerDemand => {
    let entry = demands.get(planetId);
    if (!entry) {
      entry = { exportLinks: [], importSupplyKw: 0 };
      demands.set(planetId, entry);
    }
    return entry;
  };
  for (const link of links) {
    // ── 基地↔基地电力线稍后统一结算（需要先汇总各地基本地外送/地热并网需求）──
    if (link.from.kind === "base" && link.to.kind === "base") continue;
    const resolved = resolvePowerLink(link, nodes);
    if (!resolved) continue;
    if (!isRegionNodeUnlocked(state, resolved.siteNode)) continue;
    const basePlanetId = getBaseSlotPlanetId(resolved.baseSlot);
    if (!isEforgeBaseSlotUnlocked(state, basePlanetId)) continue;
    const tierRule = getRegionLinkTierRule("power", link.tier);
    if (!tierRule) continue;

    if (resolved.siteNode.type === "geothermal") {
      // 并网注入：地热发电站不进入外送负载列表
      let remainingInjection = remainingInjectionBySite.get(resolved.siteId);
      if (remainingInjection === undefined) {
        remainingInjection = getGeothermalInjectionKw(state, resolved.siteId);
        remainingInjectionBySite.set(resolved.siteId, remainingInjection);
      }
      const injectionKw = Math.min(tierRule.capacity, Math.max(0, remainingInjection));
      if (injectionKw <= EPSILON) continue;
      remainingInjectionBySite.set(resolved.siteId, remainingInjection - injectionKw);
      ensureDemand(basePlanetId).importSupplyKw += injectionKw;
      geothermalLinks.set(link.id, { basePlanetId, capacityKw: tierRule.capacity, injectionKw });
      continue;
    }

    let remaining = remainingBySite.get(resolved.siteId);
    if (remaining === undefined) {
      remaining = getSiteExtractorDemandKw(state, resolved.siteId);
      remainingBySite.set(resolved.siteId, remaining);
    }
    const demandKw = Math.min(tierRule.capacity, Math.max(0, remaining));
    if (demandKw <= EPSILON) continue;
    remainingBySite.set(resolved.siteId, remaining - demandKw);
    ensureDemand(basePlanetId).exportLinks.push({ id: link.id, capacityKw: tierRule.capacity, demandKw });
  }

  // ── 基地↔基地电力线（M8，§4.2.4「按并网/外送合并处理」）──
  // 目标基地缺口先按「本地发电 + 本地地热并网 − 本地需求」算（不含其它基地线，避免链式环）；
  // 源基地把本线当作优先级 3 外送负载（与采集站外送共享比例）。
  for (const link of links) {
    if (link.from.kind !== "base" || link.to.kind !== "base") continue;
    const sourceSlot = link.from.slot;
    const targetSlot = link.to.slot;
    if (sourceSlot === targetSlot) continue;
    const sourcePlanetId = getBaseSlotPlanetId(sourceSlot);
    const targetPlanetId = getBaseSlotPlanetId(targetSlot);
    if (!isEforgeBaseSlotUnlocked(state, sourcePlanetId) || !isEforgeBaseSlotUnlocked(state, targetPlanetId)) continue;
    const tierRule = getRegionLinkTierRule("power", link.tier);
    if (!tierRule || tierRule.capacity <= EPSILON) continue;
    const capacityKw = tierRule.capacity;
    const targetDeficitKw = computeBaseDeficitKw(state, targetPlanetId, demands.get(targetPlanetId));
    const demandKw = Math.min(capacityKw, Math.max(0, targetDeficitKw));
    // 目标基地无缺口（或链接停用）时不进表：读模型/简报不应出现 0 kW 的电力线行。
    if (demandKw <= EPSILON) continue;
    ensureDemand(sourcePlanetId).exportLinks.push({ id: link.id, capacityKw, demandKw });
    baseLinks.set(link.id, {
      linkId: link.id,
      sourceSlot,
      targetSlot,
      sourcePlanetId,
      targetPlanetId,
      capacityKw,
      demandKw,
      injectionKw: 0,
    });
  }

  // 回写：目标基地按并网注入（= 源基地实际外送 × 该链接供电比例）。
  for (const link of links) {
    const allocation = baseLinks.get(link.id);
    if (!allocation) continue;
    const sourceDemand = demands.get(allocation.sourcePlanetId);
    const plan = getEforgePowerReadModel(state, allocation.sourcePlanetId, sourceDemand).plan;
    const factor = Math.max(0, Math.min(1, plan.exportLinkFactorByLinkId.get(link.id) ?? 0));
    const injectionKw = allocation.demandKw * factor;
    allocation.injectionKw = injectionKw;
    if (injectionKw > EPSILON) ensureDemand(allocation.targetPlanetId).importSupplyKw += injectionKw;
  }
  return { demands, geothermalLinks, baseLinks };
}

/**
 * 某基地当前缺口 kW：本基地电网（内部发电 + 本地地热并网，不含基地↔基地输入）需求 − 发电。
 * 供基地↔基地电力线决定目标侧并网需求；纯读，不落盘。
 */
function computeBaseDeficitKw(
  state: GameState,
  planetId: PlanetId,
  baseDemand: EforgeRegionPowerDemand | undefined,
): number {
  const localDemand: EforgeRegionPowerDemand | undefined = baseDemand
    ? { exportLinks: baseDemand.exportLinks, importSupplyKw: baseDemand.importSupplyKw }
    : undefined;
  const { plan } = getEforgePowerReadModel(state, planetId, localDemand);
  return Math.max(0, plan.demandKw - plan.generationKw);
}

/**
 * 基地阶段之前调用一次：汇总区域图对基地电网的外送/并网需求。
 */
export function preparePowerDemands(state: GameState): Map<PlanetId, EforgeRegionPowerDemand> {
  return allocateEforgePowerLinks(state).demands;
}

/** 每个资源点的供电比例（0..1）：有效供电 = Σ 链接需求 × 该链接 supplyFactor。 */
export function computeRegionSiteSupplyFactors(
  state: GameState,
  linkFactors?: ReadonlyMap<string, number>,
): Map<string, number> {
  const result = new Map<string, number>();
  const rules = getEforgeRegionRules();
  const region = state.eforge?.region;
  if (!rules || !region) return result;
  const nodes = rules.nodes;
  const links = region.links
    .filter((link) => link.kind === "power" && link.enabled)
    .slice()
    .sort((a, b) => compareIds(a.id, b.id));
  const siteDemand = new Map<string, number>();
  const siteSupplied = new Map<string, number>();
  const remaining = new Map<string, number>();
  for (const link of links) {
    const resolved = resolvePowerLink(link, nodes);
    if (!resolved) continue;
    if (!isRegionNodeUnlocked(state, resolved.siteNode)) continue;
    if (!isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(resolved.baseSlot))) continue;
    const tierRule = getRegionLinkTierRule("power", link.tier);
    if (!tierRule) continue;
    let remainingDemand = remaining.get(resolved.siteId);
    if (remainingDemand === undefined) {
      remainingDemand = getSiteExtractorDemandKw(state, resolved.siteId);
      remaining.set(resolved.siteId, remainingDemand);
      siteDemand.set(resolved.siteId, remainingDemand);
    }
    const demandKw = Math.min(tierRule.capacity, Math.max(0, remainingDemand));
    if (demandKw <= EPSILON) continue;
    remaining.set(resolved.siteId, remainingDemand - demandKw);
    const factor = Math.max(0, Math.min(1, linkFactors?.get(link.id) ?? 0));
    siteSupplied.set(resolved.siteId, (siteSupplied.get(resolved.siteId) ?? 0) + demandKw * factor);
  }
  for (const [siteId, demandKw] of siteDemand) {
    if (demandKw <= EPSILON) {
      result.set(siteId, 1);
      continue;
    }
    result.set(siteId, Math.min(1, (siteSupplied.get(siteId) ?? 0) / demandKw));
  }
  return result;
}

export interface ResolvedRegionLogisticsLink {
  link: RegionLinkState;
  siteId: string;
  siteNode: EforgeRegionNodeRule;
  extractor: RegionExtractorState;
  gate: FactoryEntity;
  itemId: string;
  tierRule: EforgeLinkTierRule;
}

export interface ResolvedBaseBaseLogisticsLink {
  link: RegionLinkState;
  sourceSlot: RegionBaseSlot;
  targetSlot: RegionBaseSlot;
  sourceGate: FactoryEntity;
  targetGate: FactoryEntity;
  itemId: string;
  tierRule: EforgeLinkTierRule;
}

/**
 * 基地↔基地物流干线解析（M8，§4.2.3 P1）：
 * - `from` = 源基地 + 出港接入港（`outLinkId === link.id`）；`to` = 目标基地 + 入港接入港（`inLinkId === link.id`）。
 * - 两端基地均已解锁、gate 真实存在且归属各自基地、物品非空。
 */
export function resolveBaseBaseLogisticsLink(state: GameState, link: RegionLinkState): ResolvedBaseBaseLogisticsLink | null {
  const rules = getEforgeRegionRules();
  if (!rules || !state.eforge || link.kind !== "logistics" || !link.enabled) return null;
  const from = link.from;
  const to = link.to;
  if (from.kind !== "base" || to.kind !== "base") return null;
  if (from.slot === to.slot) return null;
  const sourcePlanetId = getBaseSlotPlanetId(from.slot);
  const targetPlanetId = getBaseSlotPlanetId(to.slot);
  if (!isEforgeBaseSlotUnlocked(state, sourcePlanetId) || !isEforgeBaseSlotUnlocked(state, targetPlanetId)) return null;
  if (!from.gateId || !to.gateId || from.gateId === to.gateId) return null;
  const sourceGate = state.entities.find((entity) => entity.id === from.gateId);
  const targetGate = state.entities.find((entity) => entity.id === to.gateId);
  if (!sourceGate || !targetGate || !isEforgeGate(sourceGate) || !isEforgeGate(targetGate)) return null;
  if (sourceGate.planetId !== sourcePlanetId || targetGate.planetId !== targetPlanetId) return null;
  if (getGateOutLinkId(sourceGate) !== link.id || getGateInLinkId(targetGate) !== link.id) return null;
  const itemId = link.itemId;
  if (!itemId || !ITEMS[itemId as keyof typeof ITEMS]) return null;
  const tierRule = getRegionLinkTierRule("logistics", link.tier);
  if (!tierRule) return null;
  return { link, sourceSlot: from.slot, targetSlot: to.slot, sourceGate, targetGate, itemId, tierRule };
}

/** 是否基地↔基地物流干线（读模型 / 告警分支用）。 */
export function isBaseBaseLogisticsLink(link: RegionLinkState): boolean {
  return link.kind === "logistics" && link.from.kind === "base" && link.to.kind === "base";
}

/** 是否基地↔基地电力线。 */
export function isBaseBasePowerLink(link: RegionLinkState): boolean {
  return link.kind === "power" && link.from.kind === "base" && link.to.kind === "base";
}

export function resolveLogisticsLink(state: GameState, link: RegionLinkState): ResolvedRegionLogisticsLink | null {
  const rules = getEforgeRegionRules();
  if (!rules || !state.eforge || link.kind !== "logistics" || !link.enabled) return null;
  const from = link.from;
  const to = link.to;
  if (from.kind !== "site" || to.kind !== "base") return null;
  const siteId = from.siteId;
  const siteNode = rules.nodes.find((node) => node.id === siteId);
  if (!siteNode || (siteNode.type !== "resource" && siteNode.type !== "creature")) return null;
  if (!isRegionNodeUnlocked(state, siteNode)) return null;
  const basePlanetId = getBaseSlotPlanetId(to.slot);
  if (!isEforgeBaseSlotUnlocked(state, basePlanetId)) return null;
  const gateId = to.gateId;
  if (!gateId) return null;
  const gate = state.entities.find((entity) => entity.id === gateId);
  if (!gate || !isEforgeGate(gate) || gate.planetId !== basePlanetId) return null;
  if (getGateInLinkId(gate) !== link.id) return null;
  const extractor = state.eforge.region.extractors[siteId];
  if (!extractor) return null;
  const rule = getRegionExtractorRule(extractor.buildingId);
  if (!rule || !extractorAcceptsNode(rule, siteNode) || !isExtractorTechAvailable(state, rule)) return null;
  const itemId = link.itemId;
  if (!itemId) return null;
  if (siteNode.type === "resource") {
    if (itemId !== siteNode.resource) return null;
  } else {
    // 生物聚集区：单物品干线只能运该区掉落表里的物品（且采集站须为多物品收集器）
    const zone = getCreatureZone(siteNode.id);
    if (!zone || !zone.table.some((entry) => entry.itemId === itemId)) return null;
    if (!rule.multiItem) return null;
  }
  const tierRule = getRegionLinkTierRule("logistics", link.tier);
  if (!tierRule) return null;
  return { link, siteId, siteNode, extractor, gate, itemId, tierRule };
}

function hasEnabledLogisticsFromSite(state: GameState, siteId: string): boolean {
  const links = state.eforge?.region.links ?? [];
  return links.some((link) => link.kind === "logistics" && link.enabled && link.from.kind === "site" &&
    link.from.siteId === siteId && resolveLogisticsLink(state, link) !== null);
}

/**
 * 区域相位：采集站周期 → 物流干线搬运（按 id 升序）。
 * 由 simulateStep 在全部基地阶段之后调用一次（固定 1 步流水线延迟）。
 */
export function runRegionPhase(
  state: GameState,
  seconds: number,
  linkFactors?: ReadonlyMap<string, number>,
): void {
  const rules = getEforgeRegionRules();
  const region = state.eforge?.region;
  if (!rules || !region || seconds <= EPSILON) return;
  const nodes = rules.nodes;
  const supplyFactors = computeRegionSiteSupplyFactors(state, linkFactors);

  // a. 采集站与生物收集器（按 siteId 升序）
  for (const siteId of Object.keys(region.extractors).sort(compareIds)) {
    const extractor = region.extractors[siteId];
    const node = nodes.find((candidate) => candidate.id === siteId);
    if (!node) continue;
    const rule = getRegionExtractorRule(extractor.buildingId);
    if (!rule || !extractorAcceptsNode(rule, node) || !isExtractorTechAvailable(state, rule)) continue;
    if (!extractor.enabled) continue;
    // 地热发电站（M8）：不产出物品、不需要物流干线；注入功率由 preparePowerDemands 计入基地电网。
    if (node.type === "geothermal") continue;
    if (!hasEnabledLogisticsFromSite(state, siteId)) continue;
    const demandKw = getSiteExtractorDemandKw(state, siteId);
    const factor = demandKw <= EPSILON ? 1 : (supplyFactors.get(siteId) ?? 0);
    if (factor <= EPSILON) continue;

    if (rule.multiItem) {
      // 生物收集器：20 格循环槽位表、顺序阻塞（不掷骰子、不跳槽、不欠账）
      const zone = getCreatureZone(siteId);
      if (!zone) continue;
      runBioCollectorStep(zone, extractor, rule, factor, seconds);
      continue;
    }

    const purity = node.purity === 2 ? 2 : 1;
    const moduleMultiplier = extractor.moduleOn && rule.moduleAllowed ? 1.5 : 1;
    const ratePerMin = rule.baseRatePerMin * purity * moduleMultiplier;
    if (ratePerMin <= EPSILON) continue;
    const cycleSeconds = 60 / ratePerMin;
    let buffer = Math.floor(Math.max(0, extractor.buffer));
    if (buffer >= EXTRACTOR_BUFFER_CAPACITY) {
      extractor.progress = Math.min(Math.max(0, extractor.progress), cycleSeconds);
      continue;
    }
    let progress = Math.max(0, extractor.progress) + seconds * factor;
    const produced = Math.floor((progress + 1e-9) / cycleSeconds);
    if (produced > 0) {
      const made = Math.min(produced, EXTRACTOR_BUFFER_CAPACITY - buffer);
      buffer += made;
      progress -= made * cycleSeconds;
      if (made < produced || buffer >= EXTRACTOR_BUFFER_CAPACITY) progress = Math.min(progress, cycleSeconds);
    }
    extractor.buffer = buffer;
    extractor.progress = Math.max(0, Math.min(progress, cycleSeconds));
  }

  // b. 物流干线（按 id 升序；单物品、限容、acc 整数定点 1/1000 件）
  const links = region.links.slice().sort((a, b) => compareIds(a.id, b.id));
  for (const link of links) {
    if (link.kind !== "logistics" || !link.enabled) continue;
    if (isBaseBaseLogisticsLink(link)) {
      // 基地↔基地调拨：源 gate 出港缓冲（inputs）→ 目标 gate 入港缓冲（outputs）。
      const resolved = resolveBaseBaseLogisticsLink(state, link);
      if (!resolved) continue;
      const { sourceGate, targetGate, itemId, tierRule } = resolved;
      const added = Math.round(tierRule.capacity * seconds * 1000 / 60);
      let acc = Math.max(0, Math.floor(link.acc ?? 0)) + added;
      const wanted = Math.floor(acc / 1000);
      const available = Math.floor(Math.max(0, sourceGate.inputs[itemId as keyof typeof sourceGate.inputs] ?? 0));
      const free = getGateFreeCapacityForItem(targetGate, itemId);
      const moved = Math.min(wanted, available, free);
      if (moved > 0) {
        takeItemsFromGateOutBuffer(sourceGate, itemId, moved);
        addItemsToGate(targetGate, itemId, moved);
        acc -= moved * 1000;
      }
      link.acc = Math.min(acc, 999);
      continue;
    }
    const resolved = resolveLogisticsLink(state, link);
    if (!resolved) continue;
    const { extractor, gate, itemId, tierRule, siteNode } = resolved;
    const added = Math.round(tierRule.capacity * seconds * 1000 / 60);
    let acc = Math.max(0, Math.floor(link.acc ?? 0)) + added;
    const wanted = Math.floor(acc / 1000);
    const isCreature = siteNode.type === "creature";
    const available = isCreature
      ? Math.floor(Math.max(0, extractor.buffers?.[itemId] ?? 0))
      : Math.floor(Math.max(0, extractor.buffer));
    const free = getGateFreeCapacityForItem(gate, itemId);
    const moved = Math.min(wanted, available, free);
    if (moved > 0) {
      if (isCreature) {
        const buffers = { ...(extractor.buffers ?? {}) };
        const remaining = Math.max(0, Math.floor(buffers[itemId] ?? 0) - moved);
        if (remaining <= 0) delete buffers[itemId];
        else buffers[itemId] = remaining;
        extractor.buffers = buffers;
        extractor.buffer = 0;
      } else {
        extractor.buffer = available - moved;
      }
      addItemsToGate(gate, itemId, moved);
      acc -= moved * 1000;
    }
    link.acc = Math.min(acc, 999);
  }

  // d. 野采点再生倒计时（按 FORAGE_SPOTS 顺序；整数步、不欠账、就绪即删 key）
  runForageCountdown(region, seconds);
}

/** 生物收集器单步结算（§4.2.2）；停槽时 progress 顶在周期上限，不跳槽。 */
function runBioCollectorStep(
  zone: EforgeCreatureZoneRule,
  extractor: RegionExtractorState,
  rule: EforgeExtractorRule,
  factor: number,
  seconds: number,
): void {
  const cycle = Math.max(EPSILON, zone.baseCycleSeconds);
  const table = expandCreatureTable(zone);
  if (table.length === 0) return;
  const speed = factor * (extractor.moduleOn && rule.moduleAllowed ? 1.5 : 1);
  const buffers: Record<string, number> = { ...(extractor.buffers ?? {}) };
  for (const key of Object.keys(buffers)) {
    const value = Math.floor(Math.max(0, buffers[key]));
    if (value <= 0) delete buffers[key];
    else buffers[key] = value;
  }
  let slotIndex = Math.floor(Math.max(0, extractor.slotIndex ?? 0)) % table.length;
  let progress = Math.max(0, extractor.progress) + seconds * speed;
  const maxIterations = Math.max(1, Math.ceil((seconds * speed) / cycle) + 2);
  let iterations = 0;
  while (progress >= cycle - 1e-9 && iterations < maxIterations) {
    progress -= cycle;
    const item = table[slotIndex];
    if ((buffers[item] ?? 0) >= BIO_BUFFER_PER_ITEM) {
      progress = cycle; // 停在本槽
      break;
    }
    buffers[item] = (buffers[item] ?? 0) + 1;
    slotIndex = (slotIndex + 1) % table.length;
    iterations += 1;
  }
  extractor.buffers = buffers;
  extractor.slotIndex = slotIndex;
  extractor.buffer = 0;
  extractor.progress = Math.max(0, Math.min(progress, cycle));
}

function runForageCountdown(region: EforgeRegionState, seconds: number): void {
  if (!region.forage) return;
  const spots = getForageSpots();
  if (spots.length === 0) return;
  const steps = Math.max(1, Math.floor(seconds + 1e-9));
  let changed = false;
  const forage = { ...region.forage };
  for (const spot of spots) {
    const entry = forage[spot.id];
    if (!entry) continue;
    const next = Math.floor(entry.regrow) - steps;
    if (next <= 0) {
      delete forage[spot.id];
      changed = true;
    } else if (next !== entry.regrow) {
      forage[spot.id] = { regrow: next };
      changed = true;
    }
  }
  if (!changed) return;
  if (Object.keys(forage).length === 0) delete region.forage;
  else region.forage = forage;
}

/* ────────────────────────── 野采点采集动作（P1-C，§4.2.10.5） ────────────────────────── */

export type HarvestFailReason = "unknown_spot" | "locked" | "not_ready" | "base_locked" | "warehouse_full";

export interface HarvestOk {
  ok: true;
  spotId: string;
  itemId: string;
  qty: number;
  baseSlot: RegionBaseSlot;
  /** 采集后的新状态（原 state 不被修改）。 */
  state: GameState;
}

export interface HarvestFail {
  ok: false;
  spotId: string;
  reason: HarvestFailReason;
}

export type HarvestResult = HarvestOk | HarvestFail;

export interface HarvestAllResult {
  state: GameState;
  harvested: HarvestOk[];
  skipped: { spotId: string; reason: HarvestFailReason }[];
}

function getTrayFreeCapacityForSlot(state: GameState, slot: RegionBaseSlot, itemId: string): number {
  const planetId = getBaseSlotPlanetId(slot);
  const tray = getBaseTray(state, slot);
  const raw = state.planetTrayItemLimits?.[planetId];
  const limit = Number.isFinite(raw)
    ? Math.max(FORAGE_TRAY_LIMIT_MIN, Math.min(FORAGE_TRAY_LIMIT_MAX, Math.floor(Number(raw))))
    : FORAGE_TRAY_LIMIT_DEFAULT;
  return Math.max(0, limit - Math.floor(Math.max(0, tray[itemId] ?? 0)));
}

/**
 * 采集单个野采点（原子：校验全部通过才改状态）。
 * 校验顺序：unknown_spot → locked（未解锁科技）→ not_ready（再生中）→ base_locked → warehouse_full。
 */
export function harvestForageSpot(
  state: GameState,
  spotId: string,
  baseSlot: RegionBaseSlot = "home",
): HarvestResult {
  const spot = getForageSpot(spotId);
  if (!spot) return { ok: false, spotId, reason: "unknown_spot" };
  const species = getForageSpeciesRule(spot.species);
  if (!species) return { ok: false, spotId, reason: "unknown_spot" };
  if (!isForageSpeciesUnlocked(state, species)) return { ok: false, spotId, reason: "locked" };
  if (state.eforge?.region.forage?.[spotId]) return { ok: false, spotId, reason: "not_ready" };
  if (!isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetId(baseSlot))) return { ok: false, spotId, reason: "base_locked" };
  if (getTrayFreeCapacityForSlot(state, baseSlot, species.itemId) < species.yield) {
    return { ok: false, spotId, reason: "warehouse_full" };
  }
  const edit = beginRegionEdit(state);
  if (!edit) return { ok: false, spotId, reason: "unknown_spot" };
  applyBaseTrayDelta(edit.next, baseSlot, { [species.itemId]: species.yield });
  edit.region.forage = { ...(edit.region.forage ?? {}), [spotId]: { regrow: species.respawnSteps } };
  return {
    ok: true,
    spotId,
    itemId: species.itemId,
    qty: species.yield,
    baseSlot,
    state: edit.next,
  };
}

/** 一键采集全部就绪野采点（按 FORAGE_SPOTS 的 id 升序；单个失败记入 skipped 并继续）。 */
export function harvestAllReadyForage(
  state: GameState,
  baseSlot: RegionBaseSlot = "home",
): HarvestAllResult {
  const harvested: HarvestOk[] = [];
  const skipped: { spotId: string; reason: HarvestFailReason }[] = [];
  let next = state;
  const spots = getForageSpots().slice().sort((a, b) => compareIds(a.id, b.id));
  for (const spot of spots) {
    const result = harvestForageSpot(next, spot.id, baseSlot);
    if (result.ok) {
      harvested.push(result);
      next = result.state;
    } else {
      skipped.push({ spotId: spot.id, reason: result.reason });
    }
  }
  return { state: next, harvested, skipped };
}

export type { RegionEndpoint };
