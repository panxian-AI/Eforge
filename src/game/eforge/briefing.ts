import { ITEMS, RECIPES, getBuilding, getItem, getRecipe } from "../content";
import { getEntityOperatingStatus, getEntityOutputCapacity, getRecipeSpeedMultiplier } from "../engine";
import { getPlanetIndustrialProfile, specializationApplies } from "../galaxy";
import { calculateProductionWindowSnapshot, type ProductionStatisticsWindow } from "../productionStatistics";
import type { GameState, PlanetId } from "../types";
import type { RegionBaseSlot } from "../../eforge/types";
import {
  buildStaticEnvironmentRuntime,
  formatEnvironmentMissing,
  getEntityEnvironmentPoint,
  getEnvironmentRules,
  recipeEnvironmentStatus,
  type EnvironmentRuntime,
} from "./environment";
import { getEforgeBaseSlots, isEforgeBaseSlotUnlocked, isEforgeRules } from "./flags";
import { getEforgePowerReadModel } from "./power";
import { getRegionNode, getRegionNodes } from "./region";
import {
  getEforgeRegionReadModel,
  type EforgeExtractorStatus,
  type EforgeRegionAlert,
} from "./regionReadModel";

/**
 * M7 · C7 工业简报与智能提示（§4.11）。
 *
 * 全部为纯函数（输入 state + 读数 → 简报 / `Hint[]`），不写 GameState、不落盘：
 * - 总览：物品表（理论 / 实际 / 消耗 / 净 / 趋势）、设备表（利用率 / 状态 / 缺口）、电网卡片；
 * - 区域页：每采集站（产出 / 供电比例 / 缓冲占用 / 停机原因）、每条物流干线（容量 vs 实际 / 利用率 / 回压）、
 *   每条电力线（外送需求 vs 实际供应）、瓶颈排序、野采点一行；
 * - 智能提示：缺电 / 缺料 / 堵塞 / 缺环境 / 未接入电网 / 采集站未通电 / 干线已满 / 接入港缓冲满 / 无空闲接入港。
 */

const EPSILON = 1e-6;

/* ────────────────────────── Hint 类型 ────────────────────────── */

export type EforgeHintCode =
  | "not_connected"
  | "power_shortage"
  | "missing_environment"
  | "missing_input"
  | "blocked_output"
  | "extractor_no_power"
  | "link_full"
  | "gate_buffer_full"
  | "no_free_gate"
  | "gate_out_buffer_full"
  | "base_link_no_source";

export interface EforgeHint {
  code: EforgeHintCode;
  severity: "info" | "warning" | "error";
  /** 短标题（如「缺料」「干线已满」）。 */
  title: string;
  message: string;
  planetId?: PlanetId;
  entityId?: string;
  entityIds?: string[];
  recipeId?: string;
  /** 受影响的配方集合（配方页 / 检视器按配方过滤）。 */
  recipeIds?: string[];
  itemId?: string;
  siteId?: string;
  linkId?: string;
  gateId?: string;
  factor?: string;
  baseSlot?: RegionBaseSlot;
}

const HINT_ORDER: EforgeHintCode[] = [
  "not_connected",
  "power_shortage",
  "missing_environment",
  "missing_input",
  "blocked_output",
  "extractor_no_power",
  "link_full",
  "gate_buffer_full",
  "no_free_gate",
  "gate_out_buffer_full",
  "base_link_no_source",
];

const HINT_TITLES: Record<EforgeHintCode, string> = {
  not_connected: "未接入电网",
  power_shortage: "缺电",
  missing_environment: "缺环境",
  missing_input: "缺料",
  blocked_output: "堵塞",
  extractor_no_power: "采集站未通电",
  link_full: "干线已满",
  gate_buffer_full: "接入港缓冲满",
  no_free_gate: "无空闲接入港",
  gate_out_buffer_full: "出港缓冲满",
  base_link_no_source: "基地干线停机",
};

/* ────────────────────────── 小工具 ────────────────────────── */

function itemName(itemId: string): string {
  return (ITEMS as unknown as Record<string, { name?: string } | undefined>)[itemId]?.name ?? itemId;
}

function buildingName(buildingId: string | undefined): string {
  if (!buildingId) return "设备";
  return getBuilding(buildingId as never)?.name ?? buildingId;
}

function baseNameOf(planetId: PlanetId): string {
  return getEforgeBaseSlots().find((base) => base.planetId === planetId)?.name ?? planetId;
}

function endpointName(endpoint: { kind: "site"; siteId: string } | { kind: "base"; slot: RegionBaseSlot }): string {
  if (endpoint.kind === "site") return getRegionNode(endpoint.siteId)?.name ?? endpoint.siteId;
  return getEforgeBaseSlots().find((base) => base.slot === endpoint.slot)?.name ?? endpoint.slot;
}

function formatDuration(steps: number): string {
  const total = Math.max(0, Math.floor(steps));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function round(value: number, digits = 3): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

/** 某物品的「最上游缺口」描述（缺料提示用）。 */
function describeUpstreamGap(
  state: GameState,
  planetId: PlanetId,
  itemId: string,
  visited: Set<string> = new Set(),
  depth = 0,
): string {
  if (depth > 4 || visited.has(itemId)) return `检查 ${itemName(itemId)} 的上游供应`;
  visited.add(itemId);
  const item = getItem(itemId as never) as unknown as { kind?: string } | undefined;
  if (item?.kind === "fluid") {
    return `${itemName(itemId)} 为流体，需要管道或储罐输送`;
  }
  const producers = Object.values(RECIPES).filter((recipe) => recipe.outputs.some((output) => String(output.itemId) === itemId));
  if (producers.length === 0) {
    const site = getRegionNodes().find((node) => node.type === "resource" && node.resource === itemId);
    if (site) return `最上游缺口：区域图「${site.name}」可建采集站，用物流干线运回基地接入港`;
    return `最上游缺口：${itemName(itemId)} 没有生产配方，需要区域图补给`;
  }
  const producerIds = new Set(producers.map((recipe) => String(recipe.id)));
  const liveProducers = state.entities.filter((entity) =>
    entity.planetId === planetId && entity.kind === "machine" && entity.eforgeEnabled !== false &&
    entity.recipeId && producerIds.has(String(entity.recipeId)) && entity.buildingId !== undefined);
  if (liveProducers.length === 0) {
    return `最上游缺口：基地内没有生产 ${itemName(itemId)} 的设备，请补建「${producers[0].name}」所在产线`;
  }
  const producer = liveProducers[0];
  const recipe = getRecipe(producer.recipeId);
  if (!recipe) return `检查 ${itemName(itemId)} 的上游供应`;
  for (const input of recipe.inputs) {
    if (input.itemId === itemId) continue;
    if ((producer.inputs?.[input.itemId] ?? 0) < input.amount) {
      return `上游缺口：${buildingName(producer.buildingId)}「${recipe.name}」缺少 ${itemName(String(input.itemId))}（${describeUpstreamGap(state, planetId, String(input.itemId), visited, depth + 1)}）`;
    }
  }
  return `基地内已有产线（${buildingName(producer.buildingId)}），检查上游输入与物流供应`;
}

/* ────────────────────────── 提示收集 ────────────────────────── */

/** 收集全部智能提示（纯函数；顺序稳定：先按类别，再按对象 id）。 */
export function collectEforgeHints(state: GameState, options: { planetId?: PlanetId } = {}): EforgeHint[] {
  const hints: (EforgeHint & { sortKey?: string })[] = [];
  if (!isEforgeRules()) return hints;
  const planetId = options.planetId ?? state.activePlanetId;
  const regionModel = getEforgeRegionReadModel(state);
  const envRules = getEnvironmentRules();
  const staticEnvByPlanet = new Map<PlanetId, EnvironmentRuntime>();
  const getStaticEnv = (planet: PlanetId): EnvironmentRuntime => {
    let runtime = staticEnvByPlanet.get(planet);
    if (!runtime) {
      runtime = buildStaticEnvironmentRuntime(state, planet);
      staticEnvByPlanet.set(planet, runtime);
    }
    return runtime;
  };
  const push = (hint: EforgeHint, sortKey: string) => hints.push({ ...hint, sortKey });

  // ── 电网：缺电 / 未接入（全部已解锁基地） ──
  for (const base of getEforgeBaseSlots()) {
    if (!isEforgeBaseSlotUnlocked(state, base.planetId)) continue;
    const baseEntities = state.entities.filter((entity) => entity.planetId === base.planetId);
    if (baseEntities.length === 0) continue;
    const { plan } = getEforgePowerReadModel(state, base.planetId, regionModel.demands.get(base.planetId));
    if (plan.disconnectedEntities > 0) {
      const affected = baseEntities.filter((entity) =>
        entity.kind !== "power" && entity.buildingId && !plan.coveredByEntity.has(entity.id) &&
        (plan.factorByEntity.get(entity.id) ?? 0) <= EPSILON);
      const recipeIds = [...new Set(affected.map((entity) => entity.recipeId).filter((id): id is NonNullable<typeof id> => Boolean(id)).map(String))].sort();
      push({
        code: "not_connected",
        severity: "warning",
        title: HINT_TITLES.not_connected,
        message: `未接入电网：${base.name}有 ${plan.disconnectedEntities} 台设备不在任何电网/辖区内；放置协议核心扩大辖区，或用中继器/供电桩把设备接入电网。`,
        planetId: base.planetId,
        entityIds: affected.map((entity) => entity.id).sort(),
        ...(recipeIds.length > 0 ? { recipeIds } : {}),
      }, `${base.planetId}`);
    }
    if (plan.demandKw > EPSILON && plan.factor < 0.999) {
      const percent = Math.round(Math.max(0, Math.min(1, plan.factor)) * 100);
      const affected = baseEntities
        .filter((entity) => entity.kind === "machine" && (plan.factorByEntity.get(entity.id) ?? 1) < 0.999)
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const recipeIds = [...new Set(affected.map((entity) => entity.recipeId).filter(Boolean).map(String))].sort();
      push({
        code: "power_shortage",
        severity: "warning",
        title: HINT_TITLES.power_shortage,
        message: `缺电：${base.name} 电网供电 ${percent}%（发电 ${round(plan.generationKw, 1)} kW / 需求 ${round(plan.demandKw, 1)} kW）；增建热能池或发电设施，或把次要设备优先级调低。`,
        planetId: base.planetId,
        entityIds: affected.map((entity) => entity.id),
        ...(recipeIds.length > 0 ? { recipeIds } : {}),
      }, `${base.planetId}`);
    }
  }

  // ── 设备：缺环境 / 堵塞 / 缺料（当前基地） ──
  const machines = state.entities
    .filter((entity) => entity.planetId === planetId && entity.kind === "machine" && entity.buildingId && entity.recipeId && entity.eforgeEnabled !== false)
    .slice()
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const { plan: planetPlan } = getEforgePowerReadModel(state, planetId, regionModel.demands.get(planetId));
  for (const entity of machines) {
    const recipe = getRecipe(entity.recipeId);
    const building = entity.buildingId ? getBuilding(entity.buildingId) : undefined;
    if (!recipe || !building) continue;
    const label = `${building.name}「${recipe.name}」`;
    const envOk = (() => {
      if (!recipe.environment || Object.keys(recipe.environment).length === 0 || !envRules) return true;
      const runtime = getStaticEnv(planetId);
      const point = getEntityEnvironmentPoint(entity);
      return recipeEnvironmentStatus(runtime, envRules, planetId, recipe, point.x, point.y).ok;
    })();
    if (!envOk && recipe.environment && envRules) {
      const runtime = getStaticEnv(planetId);
      const point = getEntityEnvironmentPoint(entity);
      const status = recipeEnvironmentStatus(runtime, envRules, planetId, recipe, point.x, point.y);
      const factorNames: Record<string, string> = {};
      for (const factor of envRules.factors) factorNames[factor.id] = factor.name;
      const missingText = status.ok ? "" : formatEnvironmentMissing(status.missing, factorNames);
      push({
        code: "missing_environment",
        severity: "warning",
        title: HINT_TITLES.missing_environment,
        message: `缺环境：${label} ${missingText}；把设备移入气体散布机覆盖范围，或检查散布机供电与酸气供应。`,
        planetId,
        entityId: entity.id,
        recipeId: String(recipe.id),
        recipeIds: [String(recipe.id)],
        ...(status.ok ? {} : { factor: status.missing[0]?.factor }),
      }, `${entity.id}`);
      continue;
    }
    const powerFactor = planetPlan.factorByEntity.get(entity.id) ?? entity.powerFactor ?? 1;
    if (powerFactor <= EPSILON) continue; // 缺电由电网级提示覆盖
    // 堵塞：任一输出缓存已满
    const capacity = getEntityOutputCapacity(state, entity);
    const blockedOutput = recipe.outputs.find((output) => (entity.outputs?.[output.itemId] ?? 0) >= capacity - 1e-3);
    if (blockedOutput) {
      const have = Math.floor(entity.outputs?.[blockedOutput.itemId] ?? 0);
      push({
        code: "blocked_output",
        severity: "warning",
        title: HINT_TITLES.blocked_output,
        message: `堵塞：${label} 的 ${itemName(String(blockedOutput.itemId))} 输出缓存已满（${have}/${Math.floor(capacity)}）；下游传送带/管道未取走，或下游设备已满。`,
        planetId,
        entityId: entity.id,
        recipeId: String(recipe.id),
        recipeIds: [String(recipe.id)],
        itemId: String(blockedOutput.itemId),
      }, `${entity.id}`);
      continue;
    }
    // 缺料：任一输入不足
    const missingInput = recipe.inputs.find((input) => (entity.inputs?.[input.itemId] ?? 0) < input.amount);
    if (missingInput) {
      const have = Math.floor(Math.max(0, entity.inputs?.[missingInput.itemId] ?? 0));
      const itemId = String(missingInput.itemId);
      push({
        code: "missing_input",
        severity: "warning",
        title: HINT_TITLES.missing_input,
        message: `缺料：${label} 缺少 ${itemName(itemId)}（需要 ${missingInput.amount}，现有 ${have}）；${describeUpstreamGap(state, planetId, itemId)}。`,
        planetId,
        entityId: entity.id,
        recipeId: String(recipe.id),
        recipeIds: [String(recipe.id)],
        itemId,
      }, `${entity.id}`);
    }
  }

  // ── 区域：采集站未通电 / 干线已满 / 接入港缓冲满 / 无空闲接入港 ──
  for (const readout of regionModel.nodes) {
    const { node } = readout;
    if (node.type === "outpost" || node.type === "base") continue;
    const extractor = readout.extractor;
    if (extractor && extractor.status === "no_power") {
      push({
        code: "extractor_no_power",
        severity: "warning",
        title: HINT_TITLES.extractor_no_power,
        message: `采集站未通电：${node.name} 未接电力线；在区域图从主基地拉一条电力线到该点。`,
        siteId: node.id,
      }, `${node.id}`);
    }
    for (const linkReadout of readout.logisticsLinks) {
      const link = linkReadout.link;
      if (!link.enabled || !linkReadout.valid) continue;
      if (linkReadout.utilization >= 1 - 1e-6 && linkReadout.capacityPerMin > 0) {
        const nextTierLabel = link.tier === 1 ? "Mk.II" : link.tier === 2 ? "Mk.III" : null;
        const upgradeText = nextTierLabel ? `升级到 ${nextTierLabel} 或再建一条` : "已是最高档，请再建一条";
        push({
          code: "link_full",
          severity: "warning",
          title: HINT_TITLES.link_full,
          message: `干线已满：${node.name} → ${endpointName(link.to)} ${linkReadout.tierName} ${linkReadout.capacityPerMin}/${linkReadout.capacityPerMin} 件/分已满；${upgradeText}。`,
          siteId: node.id,
          linkId: link.id,
        }, `${link.id}`);
      }
    }
  }
  for (const base of regionModel.bases) {
    if (!base.unlocked) continue;
    for (const gate of base.gates) {
      if (gate.full) {
        push({
          code: "gate_buffer_full",
          severity: "warning",
          title: HINT_TITLES.gate_buffer_full,
          message: `接入港缓冲已满：${base.name}的接入港已达上限，物流干线暂停；在基地内接上传送带取走货物，或再加一座接入港。`,
          gateId: gate.entityId,
          baseSlot: base.slot,
        }, `${gate.entityId}`);
      }
      // 出港缓冲（基地↔基地调拨的源端）满：只有被基地↔基地干线引用时才提示，避免误报。
      if (gate.outFull) {
        const linked = base.baseLinks.find((entry) => entry.link.kind === "logistics" && entry.sourceGateId === gate.entityId);
        const outItemId = gate.outBuffer[0]?.itemId;
        push({
          code: "gate_out_buffer_full",
          severity: "warning",
          title: HINT_TITLES.gate_out_buffer_full,
          message: `出港缓冲已满：${base.name}的接入港${outItemId ? `（${itemName(outItemId)}）` : ""}已达上限，基地↔基地干线暂停；在基地内用传送带把货物送走，或停用该调拨。`,
          gateId: gate.entityId,
          baseSlot: base.slot,
          ...(linked ? { linkId: linked.link.id } : {}),
          ...(outItemId ? { itemId: outItemId } : {}),
        }, `${gate.entityId}`);
      }
    }
    if (base.totalGates > 0 && base.freeGateCount === 0) {
      push({
        code: "no_free_gate",
        severity: "warning",
        title: HINT_TITLES.no_free_gate,
        message: `无空闲接入港：${base.name} 的 ${base.totalGates} 座接入港都已绑定；进入基地建造新的接入港后再回来绑定。`,
        baseSlot: base.slot,
      }, `${base.slot}`);
    }
    // 基地↔基地电力线：源基地供不上（有需求但注入为 0）。
    for (const entry of base.baseLinks) {
      if (entry.link.kind !== "power" || !entry.link.enabled || !entry.valid) continue;
      if ((entry.demandKw ?? 0) <= EPSILON || (entry.injectionKw ?? 0) > EPSILON) continue;
      if (entry.link.from.kind !== "base") continue;
      if (entry.link.from.slot !== base.slot) continue;
      push({
        code: "base_link_no_source",
        severity: "warning",
        title: HINT_TITLES.base_link_no_source,
        message: `基地电力线无出力：${base.name} 电网供电不足，无法向 ${endpointName(entry.link.to)} 注入（需求 ${Math.round(entry.demandKw ?? 0)} kW）；先在${base.name}补发电或降负载。`,
        baseSlot: base.slot,
        linkId: entry.link.id,
      }, `${entry.link.id}`);
    }
  }

  hints.sort((a, b) => {
    const orderA = HINT_ORDER.indexOf(a.code);
    const orderB = HINT_ORDER.indexOf(b.code);
    if (orderA !== orderB) return orderA - orderB;
    return (a.sortKey ?? "") < (b.sortKey ?? "") ? -1 : (a.sortKey ?? "") > (b.sortKey ?? "") ? 1 : 0;
  });
  return hints.map(({ sortKey: _sortKey, ...hint }) => hint);
}

/** 某设备的提示（检视器用：按 entityId 过滤，含受影响集合）。 */
export function hintsForEntity(state: GameState, entityId: string): EforgeHint[] {
  const entity = state.entities.find((entry) => entry.id === entityId);
  if (!entity) return [];
  const hints = collectEforgeHints(state, { planetId: entity.planetId });
  return hints.filter((hint) =>
    hint.entityId === entityId ||
    Boolean(hint.entityIds?.includes(entityId)) ||
    (hint.code === "missing_input" && hint.recipeId !== undefined && hint.recipeId === entity.recipeId),
  );
}

/** 某配方的提示（配方页 / 配方选择器用）。 */
export function hintsForRecipe(state: GameState, recipeId: string): EforgeHint[] {
  const hints = collectEforgeHints(state);
  return hints.filter((hint) => hint.recipeId === recipeId || Boolean(hint.recipeIds?.includes(recipeId)));
}

/* ────────────────────────── 简报读数 ────────────────────────── */

export interface EforgeBriefingItemRow {
  itemId: string;
  name: string;
  /** 理论产出 /min（满供满电满环境）= Σ 设备 配方速率 × 速度倍率。 */
  theoreticalPerMin: number;
  /** 实际产出 /min。 */
  actualPerMin: number;
  /** 实际消耗 /min。 */
  consumptionPerMin: number;
  /** 净变化 = 实际产出 − 消耗。 */
  netPerMin: number;
  trend: "up" | "down" | "flat";
  /** 产出该物品的设备台数（启用的机器实体数）。 */
  producers: number;
}

export interface EforgeBriefingDeviceGap {
  kind: EforgeHintCode;
  text: string;
}

export interface EforgeBriefingDeviceRow {
  entityId: string;
  planetId: PlanetId;
  buildingId: string;
  buildingName: string;
  recipeId?: string;
  recipeName?: string;
  machineCount: number;
  utilization: number;
  powerFactor: number;
  environmentOk: boolean;
  statusCode: string;
  statusLabel: string;
  statusTone: string;
  gap?: EforgeBriefingDeviceGap;
}

export interface EforgeBriefingPowerCard {
  planetId: PlanetId;
  name: string;
  generationKw: number;
  demandKw: number;
  deliveredKw: number;
  factor: number;
  networks: number;
  disconnectedEntities: number;
  /** 区域外送需求（kW）。 */
  exportDemandKw: number;
  /** 区域外送实际供应（kW）。 */
  exportSuppliedKw: number;
}

export interface EforgeBriefingOverview {
  items: EforgeBriefingItemRow[];
  devices: EforgeBriefingDeviceRow[];
  power: EforgeBriefingPowerCard[];
  counts: { total: number; running: number; warning: number; blocked: number; idle: number };
}

export interface EforgeBriefingRegionExtractorRow {
  siteId: string;
  siteName: string;
  buildingName: string;
  itemName: string;
  theoreticalRatePerMin: number;
  actualRatePerMin: number;
  supplyFactor: number;
  buffer: number;
  bufferCapacity: number;
  bufferRatio: number;
  status: EforgeExtractorStatus;
  statusLabel: string;
}

export interface EforgeBriefingRegionLinkRow {
  linkId: string;
  kind: "logistics" | "power";
  tierName: string;
  fromName: string;
  toName: string;
  itemId?: string;
  itemName?: string;
  /** 容量（物流：件/分；电力：kW）。 */
  capacity: number;
  /** 实际（物流：搬运件/分；电力：实际供应 kW）。 */
  actual: number;
  /** 利用率 0..1（实际 / 容量）。 */
  utilization: number;
  /** 物流：接入港满/回压；电力：供电比例 < 1。 */
  blocked: boolean;
  unit: "件/分" | "kW";
  /** 电力线：外送需求 kW（物流线为 undefined）。 */
  demandKw?: number;
}

export interface EforgeBriefingRegionPage {
  extractors: EforgeBriefingRegionExtractorRow[];
  links: EforgeBriefingRegionLinkRow[];
  /** 瓶颈排序（利用率降序，次按容量降序、id 升序）。 */
  bottlenecks: EforgeBriefingRegionLinkRow[];
  /** 野采点一行：「野采点：n/total 可采（下次成熟 mm:ss）」。 */
  forageLine: string;
  alerts: EforgeRegionAlert[];
}

export interface EforgeBriefing {
  planetId: PlanetId;
  windowId: ProductionStatisticsWindow;
  overview: EforgeBriefingOverview;
  region: EforgeBriefingRegionPage;
  hints: EforgeHint[];
}

const WINDOW_LABELS: Partial<Record<ProductionStatisticsWindow, string>> = {
  minute: "过去 1 分钟",
  "ten-minutes": "过去 10 分钟",
  hour: "过去 1 小时",
};

export function getBriefingWindowLabel(windowId: ProductionStatisticsWindow): string {
  return WINDOW_LABELS[windowId] ?? "过去 1 分钟";
}

/** 构建工业简报（总览 + 区域页 + 提示）。全部派生量按当前 state 重算。 */
export function buildEforgeBriefing(
  state: GameState,
  options: { planetId?: PlanetId; windowId?: ProductionStatisticsWindow } = {},
): EforgeBriefing {
  const planetId = options.planetId ?? state.activePlanetId;
  const windowId = options.windowId ?? "minute";
  const baseSlots = getEforgeBaseSlots();
  const regionModel = getEforgeRegionReadModel(state);
  const envRules = getEnvironmentRules();
  const hints = collectEforgeHints(state, { planetId });

  // ── 物品表 ──
  const itemMap = new Map<string, {
    theoretical: number;
    actual: number;
    consumption: number;
    producers: Set<string>;
  }>();
  const ensureItem = (itemId: string) => {
    let entry = itemMap.get(itemId);
    if (!entry) {
      entry = { theoretical: 0, actual: 0, consumption: 0, producers: new Set() };
      itemMap.set(itemId, entry);
    }
    return entry;
  };
  // 设备表
  const devices: EforgeBriefingDeviceRow[] = [];
  const counts = { total: 0, running: 0, warning: 0, blocked: 0, idle: 0 };
  const planetPower = getEforgePowerReadModel(state, planetId, regionModel.demands.get(planetId));
  const envRuntime = envRules && envRules.emitters.length > 0 ? buildStaticEnvironmentRuntime(state, planetId) : undefined;
  const factorNameByFactor: Record<string, string> = {};
  for (const factor of envRules?.factors ?? []) factorNameByFactor[factor.id] = factor.name;

  const planetMachines = state.entities
    .filter((entity) => entity.planetId === planetId && entity.kind === "machine")
    .slice()
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  for (const entity of planetMachines) {
    const building = entity.buildingId ? getBuilding(entity.buildingId) : undefined;
    const recipe = getRecipe(entity.recipeId);
    if (!building || !recipe) continue;
    const enabled = entity.eforgeEnabled !== false;
    // 理论产出（满供满电满环境）：启用设备按满速计入，关停设备不计。
    if (enabled) {
      const speedMultiplier = getRecipeSpeedMultiplier(state, recipe.id);
      const planetProfile = getPlanetIndustrialProfile(state, planetId);
      const planetSpeed = specializationApplies(planetProfile, building.family, String(entity.buildingId)) ? planetProfile.productionSpeedMultiplier : 1;
      const cyclesPerMin = (building.speed ?? 1) * Math.max(1, entity.machineCount) * speedMultiplier * planetSpeed * 60 / Math.max(EPSILON, recipe.duration);
      for (const output of recipe.outputs) {
        const entry = ensureItem(String(output.itemId));
        entry.theoretical += cyclesPerMin * output.amount;
        entry.producers.add(entity.id);
      }
      // 实际产出 / 消耗（按本步 productionRate 反推循环数，与上游记录同口径）
      const unitsPerCycle = Math.max(1, recipe.outputs.reduce((sum, output) => sum + output.amount, 0));
      const outputCyclesPerMin = Math.max(0, entity.productionRate ?? 0) / unitsPerCycle;
      for (const output of recipe.outputs) {
        const entry = ensureItem(String(output.itemId));
        entry.actual += outputCyclesPerMin * output.amount;
      }
      for (const input of recipe.inputs) {
        const entry = ensureItem(String(input.itemId));
        entry.consumption += outputCyclesPerMin * input.amount;
      }
    }
    // 设备状态 / 缺口（用本步电网计划的最新供电比例，避免依赖上一拍落盘的 entity.powerFactor）
    const powerFactor = planetPower.plan.factorByEntity.get(entity.id) ?? entity.powerFactor ?? 1;
    const status = getEntityOperatingStatus(state, { ...entity, powerFactor });
    const point = getEntityEnvironmentPoint(entity);
    const envStatus = envRuntime && recipe.environment && envRules
      ? recipeEnvironmentStatus(envRuntime, envRules, planetId, recipe, point.x, point.y)
      : { ok: true as const };
    let gap: EforgeBriefingDeviceGap | undefined;
    if (!envStatus.ok) {
      gap = { kind: "missing_environment", text: formatEnvironmentMissing(envStatus.missing, factorNameByFactor) };
    } else if (!enabled) {
      gap = undefined;
    } else if (status.code === "no-power" || status.code === "low-power") {
      gap = { kind: "power_shortage", text: status.label };
    } else if (status.code === "output-blocked") {
      gap = { kind: "blocked_output", text: status.label };
    } else if (status.code === "missing-input") {
      gap = { kind: "missing_input", text: status.label };
    }
    counts.total += 1;
    if (status.tone === "running") counts.running += 1;
    else if (status.tone === "warning") counts.warning += 1;
    else if (status.tone === "blocked") counts.blocked += 1;
    else counts.idle += 1;
    devices.push({
      entityId: entity.id,
      planetId,
      buildingId: String(entity.buildingId),
      buildingName: building.name,
      ...(recipe ? { recipeId: String(recipe.id), recipeName: recipe.name } : {}),
      machineCount: Math.max(1, entity.machineCount),
      utilization: round(Math.max(0, Math.min(1, entity.utilization ?? 0)), 4),
      powerFactor: round(Math.max(0, Math.min(1, powerFactor)), 4),
      environmentOk: envStatus.ok,
      statusCode: status.code,
      statusLabel: status.label,
      statusTone: status.tone,
      ...(gap ? { gap } : {}),
    });
  }
  // 上游采样：有历史时用窗口均值覆盖实际产出/消耗
  const snapshot = calculateProductionWindowSnapshot(state.productionHistory ?? [], windowId);
  if (snapshot.coveredSeconds > 0) {
    for (const [itemId, value] of Object.entries(snapshot.production)) {
      const entry = ensureItem(itemId);
      entry.actual = value ?? 0;
    }
    for (const [itemId, value] of Object.entries(snapshot.consumption)) {
      const entry = ensureItem(itemId);
      entry.consumption = value ?? 0;
    }
  }

  // 趋势：最近两个采样（无历史则 flat）
  const history = state.productionHistory ?? [];
  const latestSample = history.at(-1);
  const previousSample = history.length >= 2 ? history[history.length - 2] : undefined;

  const items: EforgeBriefingItemRow[] = [...itemMap.entries()].map(([itemId, entry]) => {
    const actual = round(entry.actual, 2);
    const consumption = round(entry.consumption, 2);
    const latestValue = latestSample?.productionPerMinute?.[itemId as never] ?? 0;
    const previousValue = previousSample?.productionPerMinute?.[itemId as never] ?? 0;
    const trend: EforgeBriefingItemRow["trend"] = !previousSample
      ? "flat"
      : latestValue > previousValue + 0.01
        ? "up"
        : latestValue < previousValue - 0.01
          ? "down"
          : "flat";
    return {
      itemId,
      name: itemName(itemId),
      theoreticalPerMin: round(entry.theoretical, 2),
      actualPerMin: actual,
      consumptionPerMin: consumption,
      netPerMin: round(actual - consumption, 2),
      trend,
      producers: entry.producers.size,
    };
  }).sort((a, b) =>
    b.actualPerMin - a.actualPerMin ||
    b.theoreticalPerMin - a.theoreticalPerMin ||
    (a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0));

  // 电网卡片（全部已解锁基地）
  const power: EforgeBriefingPowerCard[] = [];
  for (const base of baseSlots) {
    if (!isEforgeBaseSlotUnlocked(state, base.planetId)) continue;
    const demand = regionModel.demands.get(base.planetId);
    const { plan } = getEforgePowerReadModel(state, base.planetId, demand);
    const exportDemandKw = (demand?.exportLinks ?? []).reduce((sum, link) => sum + link.demandKw, 0);
    const exportSuppliedKw = (demand?.exportLinks ?? []).reduce((sum, link) =>
      sum + link.demandKw * (plan.exportLinkFactorByLinkId.get(link.id) ?? 0), 0);
    power.push({
      planetId: base.planetId,
      name: base.name,
      generationKw: round(plan.generationKw, 2),
      demandKw: round(plan.demandKw, 2),
      deliveredKw: round(plan.demandKw * plan.factor, 2),
      factor: round(Math.max(0, Math.min(1, plan.factor)), 4),
      networks: plan.networks.length,
      disconnectedEntities: plan.disconnectedEntities,
      exportDemandKw: round(exportDemandKw, 2),
      exportSuppliedKw: round(exportSuppliedKw, 2),
    });
  }

  // ── 区域页 ──
  const extractors: EforgeBriefingRegionExtractorRow[] = [];
  for (const readout of regionModel.nodes) {
    const extractor = readout.extractor;
    if (!extractor) continue;
    const { node } = readout;
    let itemLabel = "—";
    if (node.type === "creature") {
      const current = readout.creature?.currentSlotItemId;
      itemLabel = current ? itemName(current) : "混合掉落";
    } else if (node.resource) {
      itemLabel = itemName(node.resource);
    }
    extractors.push({
      siteId: node.id,
      siteName: node.name,
      buildingName: extractor.rule?.name ?? buildingName(extractor.buildingId),
      itemName: itemLabel,
      theoreticalRatePerMin: round(extractor.theoreticalRatePerMin, 2),
      actualRatePerMin: round(extractor.actualRatePerMin, 2),
      supplyFactor: round(extractor.supplyFactor, 4),
      buffer: extractor.buffer,
      bufferCapacity: extractor.bufferCapacity,
      bufferRatio: round(extractor.bufferCapacity > 0 ? Math.min(1, extractor.buffer / extractor.bufferCapacity) : 0, 4),
      status: extractor.status,
      statusLabel: extractor.statusLabel,
    });
  }
  const links: EforgeBriefingRegionLinkRow[] = [];
  for (const link of regionModel.nodes.flatMap((readout) => readout.logisticsLinks).map((entry) => ({ readout: entry, from: entry.link.from, to: entry.link.to }))) {
    const entry = link.readout;
    const logistics = entry.link;
    if (!logistics.enabled) continue;
    const utilization = Math.max(0, Math.min(1, entry.utilization));
    links.push({
      linkId: logistics.id,
      kind: "logistics",
      tierName: entry.tierName,
      fromName: endpointName(logistics.from),
      toName: endpointName(logistics.to),
      ...(logistics.itemId ? { itemId: logistics.itemId, itemName: itemName(logistics.itemId) } : {}),
      capacity: entry.capacityPerMin,
      actual: round(entry.movedPerMin, 2),
      utilization: round(utilization, 4),
      blocked: entry.blocked,
      unit: "件/分",
    });
  }
  for (const readout of regionModel.nodes.flatMap((node) => node.powerLinks)) {
    const link = readout.link;
    if (!link.enabled) continue;
    const baseSide = link.from.kind === "base" ? link.from : link.to.kind === "base" ? link.to : undefined;
    const basePlanetId = baseSide ? baseSlots.find((base) => base.slot === baseSide.slot)?.planetId : undefined;
    const demand = basePlanetId ? regionModel.demands.get(basePlanetId) : undefined;
    const exportLink = demand?.exportLinks.find((candidate) => candidate.id === link.id);
    const demandKw = exportLink?.demandKw ?? 0;
    const factor = Math.max(0, Math.min(1, readout.factor));
    const actual = demandKw * factor;
    const capacity = readout.capacityKw;
    links.push({
      linkId: link.id,
      kind: "power",
      tierName: readout.tierName,
      fromName: endpointName(link.from),
      toName: endpointName(link.to),
      capacity,
      actual: round(actual, 2),
      utilization: round(capacity > 0 ? Math.min(1, demandKw / capacity) : 0, 4),
      blocked: factor < 0.999,
      unit: "kW",
      demandKw: round(demandKw, 2),
    });
  }
  // 基地↔基地（同一条链接挂在两端基地的 baseLinks 上，按 linkId 去重后只取一次）。
  const seenBaseLinkIds = new Set<string>();
  for (const entry of regionModel.bases.flatMap((base) => base.baseLinks)) {
    const link = entry.link;
    if (!link.enabled || seenBaseLinkIds.has(link.id)) continue;
    seenBaseLinkIds.add(link.id);
    if (link.kind === "logistics") {
      links.push({
        linkId: link.id,
        kind: "logistics",
        tierName: entry.tierName,
        fromName: endpointName(link.from),
        toName: endpointName(link.to),
        ...(link.itemId ? { itemId: link.itemId, itemName: itemName(link.itemId) } : {}),
        capacity: entry.capacity,
        actual: round(entry.actual, 2),
        utilization: round(Math.max(0, Math.min(1, entry.utilization)), 4),
        blocked: entry.blocked,
        unit: "件/分",
      });
      continue;
    }
    links.push({
      linkId: link.id,
      kind: "power",
      tierName: entry.tierName,
      fromName: endpointName(link.from),
      toName: endpointName(link.to),
      capacity: entry.capacity,
      actual: round(entry.injectionKw ?? 0, 2),
      utilization: round(Math.max(0, Math.min(1, entry.utilization)), 4),
      blocked: entry.blocked,
      unit: "kW",
      demandKw: round(entry.demandKw ?? 0, 2),
    });
  }
  links.sort((a, b) => (a.linkId < b.linkId ? -1 : a.linkId > b.linkId ? 1 : 0));  const bottlenecks = links.slice().sort((a, b) =>
    b.utilization - a.utilization ||
    b.capacity - a.capacity ||
    (a.linkId < b.linkId ? -1 : a.linkId > b.linkId ? 1 : 0));
  const forage = regionModel.forage;
  const forageLine = `野采点：${forage.totals.harvestable}/${forage.totals.total} 可采` +
    (forage.nextRegrow > 0 ? `（下次成熟 ${formatDuration(forage.nextRegrow)}）` : "");

  return {
    planetId,
    windowId,
    overview: { items, devices, power, counts },
    region: {
      extractors,
      links,
      bottlenecks,
      forageLine,
      alerts: regionModel.alerts,
    },
    hints,
  };
}
