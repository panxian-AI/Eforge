import { ITEMS, getTechnology } from "../content";
import type { GameState, PlanetId, TechId } from "../types";
import type {
  EforgeCreatureZoneRule,
  EforgeEcoId,
  EforgeExtractorRule,
  EforgeForageGroup,
  EforgeForageSpeciesRule,
  EforgeRegionNodeRule,
  RegionBaseSlot,
  RegionLinkState,
} from "../../eforge/types";
import { getEforgeBaseSlots, isEforgeBaseSlotUnlocked } from "./flags";
import {
  getGateBuffer,
  getGateFreeCapacityForItem,
  getGateInLinkId,
  getGateOutBuffer,
  getGateOutBufferItemId,
  getGateOutBufferLimits,
  getGateOutLinkId,
  isEforgeGate,
  isGateOutBufferFull,
  type GateBufferSlot,
} from "./gates";
import { getEforgePowerReadModel } from "./power";
import {
  BIO_BUFFER_PER_ITEM,
  CREATURE_SLOT_COUNT,
  EXTRACTOR_BUFFER_CAPACITY,
  computeRegionSiteSupplyFactors,
  expandCreatureTable,
  getBaseSlotPlanetId,
  getCreatureExpectedRates,
  getCreatureZone,
  getEforgeRegionRules,
  getForageSpecies,
  getForageSpeciesLockReason,
  getForageSpots,
  getRegionExtractorRule,
  getGeothermalInjectionKw,
  getRegionLinkTierRule,
  getRegionNodeLockReason,
  getSiteExtractorDemandKw,
  isForageSpeciesUnlocked,
  isRegionNodeUnlocked,
  allocateEforgePowerLinks,
  isBaseBaseLogisticsLink,
  resolveBaseBaseLogisticsLink,
  resolveLogisticsLink,
  type EforgeRegionPowerDemand,
} from "./region";

/**
 * C10 · 区域图读数（纯函数、不落盘）：给 RegionMapView / RegionSitePanel / 简报 / 告警用。
 * 所有派生量（供电比例、利用率、瓶颈、缺失原因、聚集区掉落比例 / 缓冲、野采点就绪与再生进度）都在这里按当前 state 重算。
 */

export type EforgeExtractorStatus = "running" | "disabled" | "no_link" | "no_power" | "buffer_full" | "locked" | "idle" | "grid_tie";

export interface EforgeRegionExtractorReadout {
  siteId: string;
  buildingId: string;
  enabled: boolean;
  /** 普通采集站：自身单物品缓冲；生物收集器：各物品缓冲之和（bufferCapacity = 表项数 × 50）。 */
  buffer: number;
  bufferCapacity: number;
  progressRatio: number;
  rule?: EforgeExtractorRule;
  supplyFactor: number;
  theoreticalRatePerMin: number;
  actualRatePerMin: number;
  status: EforgeExtractorStatus;
  statusLabel: string;
  /** 生物收集器（多物品）：各物品独立缓冲（0..50）。 */
  buffers?: Record<string, number>;
  /** 生物收集器：当前槽位 0..19。 */
  slotIndex?: number;
  /** 生物收集器/多物品采集站：是否开启电驱模块（速度 ×1.5、耗电 ×2）。M6 起对所有 `moduleAllowed` 设备输出。 */
  moduleOn?: boolean;
  /** 地热并网额定注入 kW（地热发电站：仅经电力线生效，未接并网链接时为 0）。 */
  powerInjectionKw?: number;
  /** 地热并网当前本步注入 kW（各并网链接实际注入之和；无链接/停用为 0）。 */
  injectionKw?: number;
}

/** 生物收集器掉落表单项读数（含当前缓冲与期望速率）。 */
export interface EforgeCreatureDropReadout {
  itemId: string;
  name: string;
  slots: number;
  /** slots / 20（0..1）。 */
  ratio: number;
  /** 12 × slots/20 × moduleFactor × supplyFactor（当前实际期望 /min）。 */
  expectedRatePerMin: number;
  /** 12 × slots/20 × moduleFactor（满供期望 /min，与供电无关）。 */
  fullRatePerMin: number;
  buffer: number;
  bufferCapacity: number;
  full: boolean;
  /** 是否为当前槽位（slotIndex 指向的槽位属于该物品）。 */
  isCurrentSlot: boolean;
}

/** 生物聚集区读数（§4.2.2 / PATCH-01 §1.8）。 */
export interface EforgeRegionCreatureReadout {
  nodeId: string;
  eco: EforgeEcoId;
  baseCycleSeconds: number;
  table: EforgeCreatureDropReadout[];
  /** 各物品期望 /min = 12 × slots/20 × moduleFactor × supplyFactor（无收集器或停用为 0）。 */
  expectedRate: Record<string, number>;
  /** 各物品当前缓冲（buffers[itemId] ?? 0）。 */
  buffers: Record<string, number>;
  /** 各物品当前配置下可直接外运的上限 /min = min(expectedRate, 该物品有效干线容量之和)。 */
  directMax: Record<string, number>;
  /** 当前槽位指向的物品。 */
  currentSlotItemId?: string;
  collector?: {
    buildingId: string;
    slotIndex: number;
    progress: number;
    progressRatio: number;
    moduleOn: boolean;
    supplyFactor: number;
    /** 停滞原因（运转中为 undefined）。 */
    stallReason?: EforgeExtractorStatus;
    /** 堵塞（当前槽位物品缓冲已满 50/50）。 */
    stalledItemId?: string;
  };
}

export interface EforgeRegionPowerLinkReadout {
  link: RegionLinkState;
  tierName: string;
  capacityKw: number;
  factor: number;
  enabled: boolean;
  /** 地热并网链接：本步注入 kW（非并网/停用不在表内为 undefined）；factor 恒 1。 */
  injectionKw?: number;
}

export interface EforgeRegionLogisticsLinkReadout {
  link: RegionLinkState;
  tierName: string;
  capacityPerMin: number;
  utilization: number;
  movedPerMin: number;
  blocked: boolean;
  valid: boolean;
  gateId?: string;
}

export interface EforgeRegionNodeReadout {
  node: EforgeRegionNodeRule;
  unlocked: boolean;
  lockReason: string | null;
  extractor?: EforgeRegionExtractorReadout;
  /** 生物聚集区读数（仅 type === "creature" 节点）。 */
  creature?: EforgeRegionCreatureReadout;
  powerLinks: EforgeRegionPowerLinkReadout[];
  logisticsLinks: EforgeRegionLogisticsLinkReadout[];
}

export interface EforgeRegionGateReadout {
  entityId: string;
  planetId: PlanetId;
  x: number;
  y: number;
  buffer: GateBufferSlot[];
  /** 出港缓冲（M8 基地↔基地调拨）：`entity.inputs` 1 槽 ≤ 50。 */
  outBuffer: GateBufferSlot[];
  inLinkId?: string;
  outLinkId?: string;
  bound: boolean;
  full: boolean;
  /** 出港缓冲已满（1 槽到 50）。 */
  outFull: boolean;
}

/** 基地↔基地链接读数（挂在其两个基地端点上；读模型用）。 */
export interface EforgeRegionBaseLinkReadout {
  link: RegionLinkState;
  tierName: string;
  /** 物流：件/分；电力：kW。 */
  capacity: number;
  actual: number;
  utilization: number;
  blocked: boolean;
  valid: boolean;
  /** 物流：源/目标 gate；电力：undefined。 */
  sourceGateId?: string;
  targetGateId?: string;
  itemId?: string;
  /** 电力：目标基地缺口 kW 与源基地实际注入 kW。 */
  demandKw?: number;
  injectionKw?: number;
}

export interface EforgeRegionBaseReadout {
  slot: RegionBaseSlot;
  planetId: PlanetId;
  name: string;
  nodeId?: string;
  unlocked: boolean;
  gates: EforgeRegionGateReadout[];
  freeGateCount: number;
  totalGates: number;
  /** 以本基地为源/目标的基地↔基地链接（按 id 升序）。 */
  baseLinks: EforgeRegionBaseLinkReadout[];
}

/** 单个野采点读数（§4.2.10.6）。 */
export interface EforgeForageSpotReadout {
  spotId: string;
  species: string;
  itemId: string;
  name: string;
  group: EforgeForageGroup;
  x: number;
  y: number;
  unlocked: boolean;
  lockReason: string | null;
  ready: boolean;
  /** 剩余再生步数（就绪为 0）。 */
  regrow: number;
  regrowTotal: number;
  /** 再生进度比例：就绪 = 1；再生中 = 1 - regrow / regrowTotal。 */
  ratio: number;
  yieldQty: number;
}

/** 按品种汇总读数（bySpecies）。 */
export interface EforgeForageSpeciesReadout {
  speciesId: string;
  itemId: string;
  name: string;
  group: EforgeForageGroup;
  yieldQty: number;
  respawnSteps: number;
  unlocked: boolean;
  lockReason: string | null;
  total: number;
  ready: number;
  /** 该品种再生中点位的最小剩余步数（0 = 没有再生中的点）。 */
  nextRegrow: number;
}

/** 野采点整体读数（§4.2.10.6）。 */
export interface EforgeForageReadout {
  spots: EforgeForageSpotReadout[];
  bySpecies: EforgeForageSpeciesReadout[];
  totals: {
    total: number;
    /** 树熟计数：forage 无倒计时的点（含未解锁点，顶栏「野采 ready/total」口径）。 */
    ready: number;
    regrowing: number;
    locked: number;
    /** 已解锁且就绪、当前可采的点数。 */
    harvestable: number;
  };
  /** 全部再生点中最小剩余步数（0 = 没有再生中的点）。 */
  nextRegrow: number;
}

export type EforgeRegionAlertCode =
  | "extractor_no_power"
  | "link_full"
  | "gate_buffer_full"
  | "no_free_gate"
  | "missing_gate"
  | "fauna_buffer_full"
  | "fauna_no_link"
  | "fauna_locked"
  | "missing_fauna_drop"
  | "forage_ready"
  | "missing_plant_forage"
  | "gate_out_buffer_full"
  | "base_link_no_source";

export interface EforgeRegionAlert {
  code: EforgeRegionAlertCode;
  severity: "info" | "warning" | "error";
  message: string;
  siteId?: string;
  itemId?: string;
  linkId?: string;
  gateId?: string;
  baseSlot?: RegionBaseSlot;
}

export interface EforgeRegionReadModel {
  nodes: EforgeRegionNodeReadout[];
  bases: EforgeRegionBaseReadout[];
  alerts: EforgeRegionAlert[];
  supplyFactors: Map<string, number>;
  linkFactors: Map<string, number>;
  demands: Map<PlanetId, EforgeRegionPowerDemand>;
  forage: EforgeForageReadout;
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function itemName(itemId: string): string {
  return (ITEMS as unknown as Record<string, { name?: string } | undefined>)[itemId]?.name ?? itemId;
}

function techName(node: EforgeRegionNodeRule): string {
  return node.requiredTechName ??
    (node.requiredTechId ? getTechnology(node.requiredTechId as TechId)?.name : undefined) ??
    node.requiredTechId ?? "未知工业计划";
}

const STATUS_LABELS: Record<EforgeExtractorStatus, string> = {
  running: "运转中",
  disabled: "已停用",
  no_link: "未接物流干线",
  no_power: "未通电",
  buffer_full: "缓冲已满",
  locked: "未解锁",
  idle: "待机",
  grid_tie: "并网中",
};

function emptyForageReadout(): EforgeForageReadout {
  return {
    spots: [],
    bySpecies: [],
    totals: { total: 0, ready: 0, regrowing: 0, locked: 0, harvestable: 0 },
    nextRegrow: 0,
  };
}

/** 野采点读数：按 FORAGE_SPOTS 顺序列出 56 处并汇总 20 个品种（纯函数）。 */
export function buildForageReadout(state: GameState): EforgeForageReadout {
  const speciesList = getForageSpecies();
  const spotRules = getForageSpots();
  if (speciesList.length === 0 || spotRules.length === 0) return emptyForageReadout();
  const speciesById = new Map(speciesList.map((species) => [species.id, species]));
  const forageState = state.eforge?.region.forage ?? {};

  const spots: EforgeForageSpotReadout[] = [];
  for (const spot of spotRules) {
    const species = speciesById.get(spot.species);
    if (!species) continue;
    const unlocked = isForageSpeciesUnlocked(state, species);
    const lockReason = getForageSpeciesLockReason(state, species);
    const entry = forageState[spot.id];
    const regrow = entry ? Math.max(0, Math.floor(entry.regrow)) : 0;
    const regrowTotal = Math.max(1, Math.floor(species.respawnSteps));
    const ready = regrow <= 0;
    const ratio = ready ? 1 : Math.max(0, Math.min(1, 1 - regrow / regrowTotal));
    spots.push({
      spotId: spot.id,
      species: species.id,
      itemId: species.itemId,
      name: species.name,
      group: species.group,
      x: spot.x,
      y: spot.y,
      unlocked,
      lockReason,
      ready,
      regrow,
      regrowTotal,
      ratio,
      yieldQty: species.yield,
    });
  }

  const bySpecies: EforgeForageSpeciesReadout[] = speciesList.map((species) => {
    const own = spots.filter((spot) => spot.species === species.id);
    let nextRegrow = 0;
    for (const spot of own) {
      if (spot.ready) continue;
      if (nextRegrow === 0 || spot.regrow < nextRegrow) nextRegrow = spot.regrow;
    }
    return {
      speciesId: species.id,
      itemId: species.itemId,
      name: species.name,
      group: species.group,
      yieldQty: species.yield,
      respawnSteps: species.respawnSteps,
      unlocked: isForageSpeciesUnlocked(state, species),
      lockReason: getForageSpeciesLockReason(state, species),
      total: own.length,
      ready: own.filter((spot) => spot.ready).length,
      nextRegrow,
    };
  });

  let ready = 0;
  let locked = 0;
  let harvestable = 0;
  let nextRegrow = 0;
  for (const spot of spots) {
    if (!spot.unlocked) locked += 1;
    if (spot.ready) {
      ready += 1;
      if (spot.unlocked) harvestable += 1;
    } else if (nextRegrow === 0 || spot.regrow < nextRegrow) {
      nextRegrow = spot.regrow;
    }
  }
  return {
    spots,
    bySpecies,
    totals: {
      total: spots.length,
      ready,
      regrowing: spots.length - ready,
      locked,
      harvestable,
    },
    nextRegrow,
  };
}

/** 「缺料·动物掉落」提示（§7.2）：mock recipe / 简报缺某动物掉落时指向归属聚集区。 */
export function buildMissingFaunaDropHint(state: GameState, itemId: string): EforgeRegionAlert | null {
  const rules = getEforgeRegionRules();
  if (!rules) return null;
  const zones = rules.creatureZones ?? {};
  const zone = Object.values(zones).find((candidate) => candidate.table.some((entry) => entry.itemId === itemId));
  if (!zone) return null;
  const node = rules.nodes.find((candidate) => candidate.id === zone.nodeId);
  const zoneName = node?.name ?? zone.nodeId;
  const name = itemName(itemId);
  return {
    code: "missing_fauna_drop",
    severity: "info",
    itemId,
    siteId: zone.nodeId,
    message: `缺 ${name}：在区域图「${zoneName}」建生物收集器，并拉一条 ${name} 干线`,
  };
}

/** 「缺料·植物」提示（§7.2）：缺某野采产物时指向野采点或采种 + 种植线。 */
export function buildMissingPlantForageHint(state: GameState, itemId: string): EforgeRegionAlert | null {
  const species = getForageSpecies().find((candidate) => candidate.itemId === itemId);
  if (!species) return null;
  const forage = buildForageReadout(state);
  const readySpots = forage.spots.filter((spot) => spot.itemId === itemId && spot.unlocked && spot.ready).length;
  return {
    code: "missing_plant_forage",
    severity: "info",
    itemId,
    message: `缺 ${species.name}：区域图有 ${readySpots} 处野采点已成熟，或建采种 + 种植线量产`,
  };
}

export function getEforgeRegionReadModel(state: GameState): EforgeRegionReadModel {
  const rules = getEforgeRegionRules();
  const region = state.eforge?.region;
  const empty: EforgeRegionReadModel = {
    nodes: [],
    bases: [],
    alerts: [],
    supplyFactors: new Map(),
    linkFactors: new Map(),
    demands: new Map(),
    forage: emptyForageReadout(),
  };
  if (!rules || !region) return empty;

  const { demands, geothermalLinks, baseLinks } = allocateEforgePowerLinks(state);
  const linkFactors = new Map<string, number>();
  for (const [planetId, demand] of demands) {
    const plan = getEforgePowerReadModel(state, planetId, demand).plan;
    for (const [linkId, factor] of plan.exportLinkFactorByLinkId) linkFactors.set(linkId, factor);
  }
  const supplyFactors = computeRegionSiteSupplyFactors(state, linkFactors);
  const alerts: EforgeRegionAlert[] = [];
  const forage = buildForageReadout(state);

  // ── 基地与接入港 ──
  const bases: EforgeRegionBaseReadout[] = getEforgeBaseSlots().map((base) => {
    const planetId = base.planetId;
    const unlocked = isEforgeBaseSlotUnlocked(state, planetId);
    const gates = state.entities
      .filter((entity) => entity.planetId === planetId && isEforgeGate(entity))
      .slice()
      .sort((a, b) => compareIds(a.id, b.id))
      .map((entity): EforgeRegionGateReadout => {
        const buffer = getGateBuffer(entity);
        const outBuffer = getGateOutBuffer(entity);
        const inLinkId = getGateInLinkId(entity);
        const outLinkId = getGateOutLinkId(entity);
        const referenced = region.links.some((link) => (link.to.kind === "base" && link.to.gateId === entity.id) ||
          (link.from.kind === "base" && link.from.gateId === entity.id));
        const full = buffer.length > 0 && region.links.some((link) => link.kind === "logistics" && link.to.kind === "base" &&
          link.to.gateId === entity.id && getGateFreeCapacityForItem(entity, link.itemId ?? "") <= 0);
        const outFull = outBuffer.length > 0 && region.links.some((link) => link.kind === "logistics" &&
          isBaseBaseLogisticsLink(link) && link.from.kind === "base" && link.from.gateId === entity.id &&
          getGateOutBufferItemId(entity) === link.itemId && isGateOutBufferFull(entity));
        return {
          entityId: entity.id,
          planetId: entity.planetId,
          x: entity.position.x,
          y: entity.position.y,
          buffer,
          outBuffer,
          ...(inLinkId ? { inLinkId } : {}),
          ...(outLinkId ? { outLinkId } : {}),
          bound: Boolean(inLinkId || outLinkId || referenced),
          full,
          outFull,
        };
      });
    const freeGateCount = gates.filter((gate) => !gate.bound).length;
    if (unlocked && gates.length > 0 && freeGateCount === 0) {
      alerts.push({
        code: "no_free_gate",
        severity: "warning",
        baseSlot: base.slot,
        message: `${base.name}没有空闲的接入港。请进入基地，在辖区内建造接入港后再回来绑定。`,
      });
    }
    return {
      slot: base.slot,
      planetId,
      name: base.name,
      nodeId: rules.nodes.find((node) => node.type === "base" && node.slot === base.slot)?.id,
      unlocked,
      gates,
      freeGateCount,
      totalGates: gates.length,
      baseLinks: [],
    };
  });
  const baseBySlot = new Map(bases.map((base) => [base.slot, base]));
  const baseLinkReadouts: EforgeRegionBaseLinkReadout[] = region.links
    .filter((link) => link.from.kind === "base" && link.to.kind === "base")
    .slice()
    .sort((a, b) => compareIds(a.id, b.id))
    .map((link) => {
      const tierRule = getRegionLinkTierRule(link.kind, link.tier);
      if (link.kind === "logistics") {
        const resolved = resolveBaseBaseLogisticsLink(state, link);
        const capacityPerMin = tierRule?.capacity ?? 0;
        const sourceGate = resolved?.sourceGate;
        const targetGate = resolved?.targetGate;
        const itemId = link.itemId ?? "";
        const available = sourceGate && itemId ? Math.floor(Math.max(0, Number(sourceGate.inputs[itemId as keyof typeof sourceGate.inputs] ?? 0))) : 0;
        const free = targetGate && itemId ? getGateFreeCapacityForItem(targetGate, itemId) : 0;
        // 稳态估算：干线本身按档位拉货，实际吞吐受出港缓冲存货与目标入港剩余空间限制（不预测上游补货）。
        const movedPerMin = resolved && free > 0 ? Math.min(capacityPerMin, available) : 0;
        return {
          link,
          tierName: tierRule?.name ?? `物流干线 Mk.${link.tier}`,
          capacity: capacityPerMin,
          actual: movedPerMin,
          utilization: capacityPerMin > 0 ? Math.min(1, movedPerMin / capacityPerMin) : 0,
          blocked: !resolved || free <= 0,
          valid: resolved !== null,
          sourceGateId: link.from.kind === "base" ? link.from.gateId : undefined,
          targetGateId: link.to.kind === "base" ? link.to.gateId : undefined,
          itemId,
        };
      }
      const allocation = baseLinks.get(link.id);
      const capacityKw = tierRule?.capacity ?? 0;
      const demandKw = allocation?.demandKw ?? 0;
      const injectionKw = allocation?.injectionKw ?? 0;
      return {
        link,
        tierName: tierRule?.name ?? `电力线 Mk.${link.tier}`,
        capacity: capacityKw,
        actual: injectionKw,
        utilization: capacityKw > 0 ? Math.min(1, demandKw / capacityKw) : 0,
        blocked: link.enabled && capacityKw > 0 && injectionKw + 1e-6 < demandKw,
        valid: Boolean(allocation),
        demandKw,
        injectionKw,
      };
    });
  for (const base of bases) {
    base.baseLinks = baseLinkReadouts.filter((entry) =>
      (entry.link.from.kind === "base" && entry.link.from.slot === base.slot) ||
      (entry.link.to.kind === "base" && entry.link.to.slot === base.slot));
  }

  // ── 基地↔基地链接告警（物流：两端 gate 缺失 / 出港缓冲满 / 源无货；电力：源基地无出力）──
  for (const entry of baseLinkReadouts) {
    const link = entry.link;
    if (!link.enabled || link.from.kind !== "base" || link.to.kind !== "base") continue;
    const sourceName = baseBySlot.get(link.from.slot)?.name ?? link.from.slot;
    const targetName = baseBySlot.get(link.to.slot)?.name ?? link.to.slot;
    if (link.kind === "logistics") {
      const sourceGateId = link.from.gateId;
      const targetGateId = link.to.gateId;
      const sourceGate = sourceGateId ? state.entities.find((entity) => entity.id === sourceGateId) : undefined;
      const targetGate = targetGateId ? state.entities.find((entity) => entity.id === targetGateId) : undefined;
      if (!sourceGate || !isEforgeGate(sourceGate) || !targetGate || !isEforgeGate(targetGate)) {
        alerts.push({
          code: "missing_gate",
          severity: "error",
          linkId: link.id,
          ...(targetGateId && !targetGate ? { gateId: targetGateId } : sourceGateId && !sourceGate ? { gateId: sourceGateId } : {}),
          message: `链接引用了不存在的接入港，已停机：${sourceName} → ${targetName}（${link.id}）。请删除该链接并重新绑定。`,
        });
        continue;
      }
      const itemId = link.itemId ?? "";
      if (itemId && getGateOutBufferItemId(sourceGate) === itemId && isGateOutBufferFull(sourceGate)) {
        const perSlot = getGateOutBufferLimits().perSlot;
        alerts.push({
          code: "gate_out_buffer_full",
          severity: "warning",
          linkId: link.id,
          gateId: sourceGate.id,
          baseSlot: link.from.slot,
          itemId,
          message: `出港缓冲已满：${sourceName} 的接入港 ${itemName(itemId)} 已达 ${perSlot}/${perSlot}，基地↔基地干线暂停。在源基地内用传送带送走货物，或停用该调拨。`,
        });
      }
      if (!resolveBaseBaseLogisticsLink(state, link)) {
        alerts.push({
          code: "base_link_no_source",
          severity: "warning",
          linkId: link.id,
          baseSlot: link.from.slot,
          itemId,
          message: `基地↔基地干线停机：${sourceName} → ${targetName}（${itemId ? itemName(itemId) : "未选物品"}）绑定或物品无效，请删除后重建。`,
        });
      }
      continue;
    }
    // 电力线：源基地没电（外送被削到 0）时提示
    if (entry.valid && entry.demandKw !== undefined && entry.demandKw > 0 && (entry.injectionKw ?? 0) <= 1e-6) {
      alerts.push({
        code: "base_link_no_source",
        severity: "warning",
        linkId: link.id,
        baseSlot: link.from.slot,
        message: `基地↔基地电力线无出力：${sourceName} 电网供电不足，无法向 ${targetName} 注入（需求 ${Math.round(entry.demandKw)} kW）。`,
      });
    }
  }

  // ── 节点读数 ──
  const nodes: EforgeRegionNodeReadout[] = rules.nodes.map((node) => {
    const unlocked = isRegionNodeUnlocked(state, node);
    const lockReason = getRegionNodeLockReason(state, node);
    const extractorState = region.extractors[node.id];
    const zone = node.type === "creature" ? getCreatureZone(node.id) : undefined;
    const siteLogisticsLinks = region.links.filter((link) => link.kind === "logistics" && link.from.kind === "site" && link.from.siteId === node.id);
    const resolvedByLinkId = new Map<string, ReturnType<typeof resolveLogisticsLink>>();
    for (const link of siteLogisticsLinks) resolvedByLinkId.set(link.id, resolveLogisticsLink(state, link));
    const hasValidLogistics = Array.from(resolvedByLinkId.values()).some((resolved) => resolved !== null);
    let extractor: EforgeRegionExtractorReadout | undefined;
    let creature: EforgeRegionCreatureReadout | undefined;
    if (extractorState) {
      const rule = getRegionExtractorRule(extractorState.buildingId);
      const demandKw = getSiteExtractorDemandKw(state, node.id);
      const selfPowered = Boolean(rule && (rule.selfPowered || rule.powerDemandKw <= 0));
      const supplyFactor = !extractorState.enabled ? 0 : selfPowered ? 1 : (supplyFactors.get(node.id) ?? 0);
      const purity = node.purity === 2 ? 2 : 1;
      const moduleMultiplier = rule?.moduleAllowed && extractorState.moduleOn ? 1.5 : 1;
      const isMulti = Boolean(rule?.multiItem && zone);
      const theoreticalRatePerMin = isMulti
        ? (rule?.baseRatePerMin ?? 0) * moduleMultiplier
        : (rule?.baseRatePerMin ?? 0) * purity * moduleMultiplier;

      let buffer = Math.floor(Math.max(0, extractorState.buffer));
      let bufferCapacity = EXTRACTOR_BUFFER_CAPACITY;
      let buffers: Record<string, number> | undefined;
      let slotIndex: number | undefined;
      let currentSlotItemId: string | undefined;
      if (isMulti && zone) {
        buffers = {};
        for (const [itemId, raw] of Object.entries(extractorState.buffers ?? {})) {
          const value = Math.floor(Math.max(0, raw));
          if (value > 0) buffers[itemId] = Math.min(BIO_BUFFER_PER_ITEM, value);
        }
        const table = expandCreatureTable(zone);
        bufferCapacity = Math.max(1, table.length) * BIO_BUFFER_PER_ITEM;
        buffer = Object.values(buffers).reduce((sum, value) => sum + value, 0);
        slotIndex = table.length > 0
          ? Math.floor(Math.max(0, extractorState.slotIndex ?? 0)) % table.length
          : 0;
        currentSlotItemId = table[slotIndex];
      }
      const slotFull = Boolean(currentSlotItemId && (buffers?.[currentSlotItemId] ?? 0) >= BIO_BUFFER_PER_ITEM);

      let status: EforgeExtractorStatus = "running";
      if (!unlocked) status = "locked";
      else if (!extractorState.enabled) status = "disabled";
      else if (node.type === "geothermal") {
        // 地热发电站（M8）：不产出物品、不需要物流干线；接上并网链接即并网中
        status = geothermalLinks.has(node.id) || region.links.some((link) => link.kind === "power" && link.enabled &&
          (link.from.kind === "site" ? link.from.siteId === node.id : link.to.kind === "site" ? link.to.siteId === node.id : false))
          ? "grid_tie"
          : "idle";
      }
      else if (!selfPowered && demandKw > 0 && supplyFactor <= 1e-6) status = "no_power";
      else if (!hasValidLogistics) status = "no_link";
      else if (isMulti ? slotFull : buffer >= EXTRACTOR_BUFFER_CAPACITY) status = "buffer_full";
      else if (theoreticalRatePerMin <= 1e-6) status = "idle";
      const actualRatePerMin = status === "running" ? theoreticalRatePerMin * supplyFactor : 0;
      const powerInjectionKw = node.type === "geothermal" ? getGeothermalInjectionKw(state, node.id) : undefined;
      let injectionKw: number | undefined;
      if (node.type === "geothermal") {
        let sum = 0;
        for (const link of region.links) {
          if (link.kind !== "power" || !link.enabled) continue;
          const touches = link.from.kind === "site" ? link.from.siteId === node.id : link.to.kind === "site" ? link.to.siteId === node.id : false;
          if (!touches) continue;
          const allocated = geothermalLinks.get(link.id);
          if (allocated && allocated.basePlanetId) sum += allocated.injectionKw;
        }
        injectionKw = sum;
      }
      const cycleSeconds = isMulti && zone
        ? Math.max(1e-6, zone.baseCycleSeconds)
        : theoreticalRatePerMin > 0 ? 60 / theoreticalRatePerMin : 0;
      extractor = {
        siteId: node.id,
        buildingId: extractorState.buildingId,
        enabled: extractorState.enabled,
        buffer,
        bufferCapacity,
        progressRatio: cycleSeconds > 0 ? Math.max(0, Math.min(1, extractorState.progress / cycleSeconds)) : 0,
        rule,
        supplyFactor,
        theoreticalRatePerMin,
        actualRatePerMin,
        status,
        statusLabel: status === "buffer_full" && isMulti && currentSlotItemId
          ? `堵塞（${itemName(currentSlotItemId)} 已满 ${BIO_BUFFER_PER_ITEM}/${BIO_BUFFER_PER_ITEM}）`
          : STATUS_LABELS[status],
        ...(buffers ? { buffers } : {}),
        ...(slotIndex !== undefined ? { slotIndex } : {}),
        // M8：所有支持电驱模块的采集站都暴露开关状态（原先仅多物品/生物收集器输出）。
        ...(rule?.moduleAllowed ? { moduleOn: Boolean(extractorState.moduleOn) } : {}),
        ...(powerInjectionKw !== undefined ? { powerInjectionKw } : {}),
        ...(injectionKw !== undefined ? { injectionKw } : {}),
      };

      if (!unlocked) {
        // 未解锁节点不产出，无告警
      } else if (!extractorState.enabled) {
        // 已停用：不告警
      } else if (!selfPowered && demandKw > 0 && supplyFactor <= 1e-6) {
        alerts.push({
          code: "extractor_no_power",
          severity: "warning",
          siteId: node.id,
          ...(node.type === "creature" ? { itemId: currentSlotItemId } : {}),
          message: `未通电：${node.name} 没有可用电力线或基地电网供电不足。在区域图从基地拉一条电力线到该点。`,
        });
      } else if (status === "no_link" && node.type === "creature") {
        alerts.push({
          code: "fauna_no_link",
          severity: "warning",
          siteId: node.id,
          message: "生物收集器已建好，但没有物流干线：从该聚集区拉一条干线到基地接入港。",
        });
      } else if (status === "buffer_full" && node.type === "creature" && currentSlotItemId) {
        alerts.push({
          code: "fauna_buffer_full",
          severity: "warning",
          siteId: node.id,
          itemId: currentSlotItemId,
          message: `生物收集器堵塞：${node.name} 的 ${itemName(currentSlotItemId)} 已满 ${BIO_BUFFER_PER_ITEM}/${BIO_BUFFER_PER_ITEM} —— 建一条 ${itemName(currentSlotItemId)} 干线，或把已有干线升档。`,
        });
      }
    } else if (node.type === "creature" && unlocked) {
      // 未建收集器：不告警（面板给出建站入口）
    }

    const powerLinks: EforgeRegionPowerLinkReadout[] = region.links
      .filter((link) => link.kind === "power" && (link.from.kind === "site" ? link.from.siteId === node.id : link.to.kind === "site" ? link.to.siteId === node.id : false))
      .slice()
      .sort((a, b) => compareIds(a.id, b.id))
      .map((link) => {
        const tierRule = getRegionLinkTierRule("power", link.tier);
        const geo = geothermalLinks.get(link.id);
        return {
          link,
          tierName: tierRule?.name ?? `电力线 Mk.${link.tier}`,
          capacityKw: tierRule?.capacity ?? 0,
          factor: geo ? 1 : linkFactors.get(link.id) ?? 0,
          enabled: link.enabled,
          ...(geo ? { injectionKw: geo.injectionKw } : {}),
        };
      });

    const logisticsLinks: EforgeRegionLogisticsLinkReadout[] = siteLogisticsLinks
      .slice()
      .sort((a, b) => compareIds(a.id, b.id))
      .map((link) => {
        const tierRule = getRegionLinkTierRule("logistics", link.tier);
        const resolved = resolvedByLinkId.get(link.id) ?? null;
        const capacityPerMin = tierRule?.capacity ?? 0;
        let sourcePotential = 0;
        if (extractor && extractor.enabled && extractor.theoreticalRatePerMin > 0) {
          if (zone && resolved) {
            // 生物聚集区：单条干线只运一种物品，源潜力 = 该物品期望 /min（满供）
            const entry = zone.table.find((candidate) => candidate.itemId === resolved.itemId);
            const slots = entry?.slots ?? 0;
            sourcePotential = extractor.theoreticalRatePerMin * (slots / CREATURE_SLOT_COUNT) * extractor.supplyFactor;
          } else if (!zone) {
            sourcePotential = extractor.theoreticalRatePerMin * extractor.supplyFactor;
          }
        }
        const gateFree = resolved ? getGateFreeCapacityForItem(resolved.gate, resolved.itemId) : 0;
        const movedPerMin = resolved && gateFree > 0 ? Math.min(capacityPerMin, sourcePotential) : 0;
        const utilization = capacityPerMin > 0 ? Math.min(1, sourcePotential / capacityPerMin) : 0;
        return {
          link,
          tierName: tierRule?.name ?? `物流干线 Mk.${link.tier}`,
          capacityPerMin,
          utilization,
          movedPerMin,
          blocked: !resolved || gateFree <= 0,
          valid: resolved !== null,
          gateId: link.to.kind === "base" ? link.to.gateId : undefined,
        };
      });

    if (node.type === "creature" && zone) {
      const moduleOn = Boolean(extractorState?.moduleOn);
      const rule = extractor ? getRegionExtractorRule(extractor.buildingId) : undefined;
      const moduleMultiplier = rule?.moduleAllowed && moduleOn ? 1.5 : 1;
      const effectiveSupply = extractor && extractor.enabled ? extractor.supplyFactor : 0;
      const expectedRate = getCreatureExpectedRates(zone, moduleMultiplier, effectiveSupply);
      const bufferMap: Record<string, number> = {};
      for (const [itemId, value] of Object.entries(extractor?.buffers ?? {})) bufferMap[itemId] = value;
      const table = expandCreatureTable(zone);
      const currentSlotIndex = extractor?.slotIndex ?? 0;
      const currentSlotItemId = table[currentSlotIndex];
      const capacityByItem: Record<string, number> = {};
      for (const linkReadout of logisticsLinks) {
        if (!linkReadout.valid) continue;
        const resolved = resolvedByLinkId.get(linkReadout.link.id);
        if (!resolved) continue;
        capacityByItem[resolved.itemId] = (capacityByItem[resolved.itemId] ?? 0) + linkReadout.capacityPerMin;
      }
      const directMax: Record<string, number> = {};
      for (const entry of zone.table) {
        const expected = expectedRate[entry.itemId] ?? 0;
        const capacity = capacityByItem[entry.itemId] ?? 0;
        directMax[entry.itemId] = Math.min(expected, capacity);
      }
      const dropTable: EforgeCreatureDropReadout[] = zone.table.map((entry) => {
        const buffer = bufferMap[entry.itemId] ?? 0;
        const fullRatePerMin = zone.baseCycleSeconds > 0
          ? (60 / zone.baseCycleSeconds) * (entry.slots / CREATURE_SLOT_COUNT) * moduleMultiplier
          : 0;
        return {
          itemId: entry.itemId,
          name: itemName(entry.itemId),
          slots: entry.slots,
          ratio: entry.slots / CREATURE_SLOT_COUNT,
          expectedRatePerMin: expectedRate[entry.itemId] ?? 0,
          fullRatePerMin,
          buffer,
          bufferCapacity: BIO_BUFFER_PER_ITEM,
          full: buffer >= BIO_BUFFER_PER_ITEM,
          isCurrentSlot: Boolean(currentSlotItemId) && entry.itemId === currentSlotItemId,
        };
      });
      creature = {
        nodeId: node.id,
        eco: zone.eco,
        baseCycleSeconds: zone.baseCycleSeconds,
        table: dropTable,
        expectedRate,
        buffers: bufferMap,
        directMax,
        ...(currentSlotItemId ? { currentSlotItemId } : {}),
        ...(extractor && extractorState ? {
          collector: {
            buildingId: extractor.buildingId,
            slotIndex: currentSlotIndex,
            progress: Math.max(0, extractorState.progress),
            progressRatio: extractor.progressRatio,
            moduleOn,
            supplyFactor: extractor.supplyFactor,
            ...(extractor.status !== "running" ? { stallReason: extractor.status } : {}),
            ...(currentSlotItemId && (bufferMap[currentSlotItemId] ?? 0) >= BIO_BUFFER_PER_ITEM
              ? { stalledItemId: currentSlotItemId }
              : {}),
          },
        } : {}),
      };
    }

    // 锁定聚集区不在全局告警里常驻：地图上灰态 + 锁标，点击后在 RegionSitePanel 显示所需工业计划
    // （与锁定资源点一致；PATCH-01 §1.8「区域未开发」是点击灰态节点时的提示，不是常驻告警）。

    return {
      node,
      unlocked,
      lockReason,
      ...(extractor ? { extractor } : {}),
      ...(creature ? { creature } : {}),
      powerLinks,
      logisticsLinks,
    };
  });
  const nodeById = new Map(nodes.map((entry) => [entry.node.id, entry]));

  // ── 链接级告警 ──
  for (const link of region.links) {
    if (link.kind !== "logistics" || !link.enabled) continue;
    // 基地↔基地已在上面的专用循环里处理（两端 gate 缺失 / 出港缓冲满 / 无源）。
    if (isBaseBaseLogisticsLink(link)) continue;
    const siteId = link.from.kind === "site" ? link.from.siteId : undefined;
    const siteNode = siteId ? nodeById.get(siteId)?.node : undefined;
    const siteName = siteNode?.name ?? siteId ?? "资源点";
    const baseSlot = link.to.kind === "base" ? link.to.slot : undefined;
    const baseName = baseSlot ? baseBySlot.get(baseSlot)?.name ?? baseSlot : "基地";
    const gateId = link.to.kind === "base" ? link.to.gateId : undefined;
    const gate = gateId ? state.entities.find((entity) => entity.id === gateId) : undefined;
    if (!gate || !isEforgeGate(gate)) {
      alerts.push({
        code: "missing_gate",
        severity: "error",
        linkId: link.id,
        ...(gateId ? { gateId } : {}),
        ...(siteId ? { siteId } : {}),
        message: `链接引用了不存在的接入港，已停机：${siteName} → ${baseName}（${link.id}）。请删除该链接并重新绑定。`,
      });
      continue;
    }
    const resolved = resolveLogisticsLink(state, link);
    const tierRule = getRegionLinkTierRule("logistics", link.tier);
    const siteReadout = siteId ? nodeById.get(siteId) : undefined;
    const extractor = siteReadout?.extractor;
    const zone = siteNode?.type === "creature" ? getCreatureZone(siteNode.id) : undefined;
    let sourcePotential = 0;
    if (extractor && extractor.enabled) {
      if (zone && resolved) {
        const entry = zone.table.find((candidate) => candidate.itemId === resolved.itemId);
        sourcePotential = extractor.theoreticalRatePerMin * ((entry?.slots ?? 0) / CREATURE_SLOT_COUNT) * extractor.supplyFactor;
      } else if (!zone) {
        sourcePotential = extractor.theoreticalRatePerMin * extractor.supplyFactor;
      }
    }
    if (resolved && tierRule && extractor && extractor.enabled && sourcePotential > tierRule.capacity + 1e-6) {
      alerts.push({
        code: "link_full",
        severity: "warning",
        linkId: link.id,
        ...(siteId ? { siteId } : {}),
        ...(gateId ? { gateId } : {}),
        message: `干线已满：${siteName} → ${baseName} ${tierRule.name} 长期满载（${tierRule.capacity}/${tierRule.capacity} 每分钟）。`,
      });
    }
    if (resolved && getGateFreeCapacityForItem(gate, resolved.itemId) <= 0) {
      alerts.push({
        code: "gate_buffer_full",
        severity: "warning",
        linkId: link.id,
        ...(gateId ? { gateId } : {}),
        ...(baseSlot ? { baseSlot } : {}),
        message: `接入港缓冲已满：${baseName} 的接入港没有空闲输出，物流干线暂停。在基地内接上传送带，或再加一座接入港。`,
      });
    }
  }

  // ── 野采点告警（非阻塞） ──
  if (forage.totals.harvestable > 0) {
    alerts.push({
      code: "forage_ready",
      severity: "info",
      message: `野采点有 ${forage.totals.harvestable} 处已成熟，可在区域图采集。`,
    });
  }

  return { nodes, bases, alerts, supplyFactors, linkFactors, demands, forage };
}

/** 便捷查询：某节点读数（UI 面板用）。 */
export function getEforgeRegionNodeReadout(state: GameState, nodeId: string): EforgeRegionNodeReadout | undefined {
  return getEforgeRegionReadModel(state).nodes.find((entry) => entry.node.id === nodeId);
}

export function getEforgeBasePlanetId(slot: RegionBaseSlot): PlanetId {
  return getBaseSlotPlanetId(slot);
}
