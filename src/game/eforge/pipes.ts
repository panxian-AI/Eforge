import { ITEMS, getBuilding, getRecipe } from "../content";
import { getPlanetTrayItemFreeCapacity, getPlanetTrayItemLimit } from "../engine";
import type { FactoryEntity, GameState, ItemId, PipeConnection, PlanetId } from "../types";
import type { EforgeLogisticsRules } from "../../eforge/types";
import { getEforgeRules, isEforgeRules } from "./flags";

/**
 * M5 · C3 基地内物流扩展（§4.5）：
 * - 管道 PipeConnection：流体专用边，基础 120/min，可选 rateLimitPerMin（6..60 步长 6）。
 * - 暗管：tunnel: true 的入口↔出口配对（直线 ≤300 格），移动端点不断线。
 * - 仓储设备：ef_loader（带→核心仓库）、ef_unloader（核心仓库→带）、ef_protocol_box（双向、跨距离）。
 * - 分流器：ef_splitter / ef_pipe_splitter（在引擎中按 kind === "splitter" 通用处理）。
 * - 存取线：ef_bus_src（1 座/基地）+ ef_bus_seg，存货口/取货口需贴靠基段旁（贴靠校验）。
 *
 * 一律纯函数；不修改传入的 state（推进阶段由引擎 copyState 后调用 runEforgePipePhase）。
 */

const EPSILON = 1e-6;
const FLUID_ACCEPT_KINDS = new Set(["fluid", "gas"]);

function round(value: number, digits = 4): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

export function getEforgeLogisticsRules(): EforgeLogisticsRules | undefined {
  return getEforgeRules()?.logistics;
}

export function getPipeBaseCapacityPerSecond(): number {
  return (getEforgeLogisticsRules()?.pipe.baseRatePerMin ?? 120) / 60;
}

/** 限流阀档位校验：0/undefined = 不限；否则须为 6 的倍数且 6..60。 */
export function normalizePipeRateLimit(value: unknown): number | undefined {
  const rules = getEforgeLogisticsRules()?.pipe;
  const min = rules?.rateLimitMin ?? 6;
  const max = rules?.rateLimitMax ?? 60;
  const step = rules?.rateLimitStep ?? 6;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  const rounded = Math.round(value);
  if (rounded < min || rounded > max || rounded % step !== 0) return undefined;
  return rounded;
}

export function isValidPipeRateLimit(value: unknown): boolean {
  if (value === undefined || value === null || value === 0) return true;
  return normalizePipeRateLimit(value) !== undefined;
}

/** 物品是否为可进管道的流体/气体（gas 在运行时已映射为 fluid，eforgeKind 保留气体语义）。 */
export function isPipeItem(itemId: string): boolean {
  const item = ITEMS[itemId as ItemId] as (typeof ITEMS)[ItemId] & { eforgeKind?: string; kind?: string } | undefined;
  if (!item) return false;
  return item.eforgeKind === "gas" || FLUID_ACCEPT_KINDS.has(String(item.kind));
}

interface PipeLike {
  itemId: string;
  rateLimitPerMin?: number;
}

/** 管道有效速率（件/秒）：基础 120/min 与限流阀取小。 */
export function getPipeCapacity(pipe: PipeLike): number {
  const base = getPipeBaseCapacityPerSecond();
  const limit = normalizePipeRateLimit(pipe.rateLimitPerMin);
  return limit === undefined ? base : Math.min(base, limit / 60);
}

/** 传送带限流折算：未设 = 原容量；设了取 min(容量, 限流/60)。 */
export function getEffectiveBeltCapacity(pipe: { rateLimitPerMin?: number }, baseCapacity: number): number {
  const limit = normalizePipeRateLimit(pipe.rateLimitPerMin);
  return limit === undefined ? baseCapacity : Math.min(baseCapacity, limit / 60);
}

export function getPipes(state: Pick<GameState, "pipes">): PipeConnection[] {
  return state.pipes ?? [];
}

export interface PipeConnectionCheck {
  ok: boolean;
  code: "ready" | "same-node" | "missing-node" | "different-planet" | "invalid-item" | "invalid-source" | "invalid-target" | "item-conflict" | "rate-limit" | "not-tunnel" | "tunnel-invalid" | "tunnel-exists" | "tunnel-too-far" | "no-paren";
  label: string;
}

function isTunnelIn(buildingId: string | undefined): boolean {
  return Boolean(buildingId && (getEforgeLogisticsRules()?.pipe.tunnelInBuildingIds ?? []).includes(buildingId));
}
function isTunnelOut(buildingId: string | undefined): boolean {
  return Boolean(buildingId && (getEforgeLogisticsRules()?.pipe.tunnelOutBuildingIds ?? []).includes(buildingId));
}

/** 暗管配对校验：入口 ↔ 出口、同星球、直线 ≤300 格、不存在既有配对。 */
export function checkTunnelPairing(state: Pick<GameState, "entities" | "pipes">, inEntityId: string, outEntityId: string): PipeConnectionCheck {
  if (inEntityId === outEntityId) return { ok: false, code: "same-node", label: "暗管入口与出口不能是同一设备" };
  const inEntity = state.entities.find((entity) => entity.id === inEntityId);
  const outEntity = state.entities.find((entity) => entity.id === outEntityId);
  if (!inEntity || !outEntity) return { ok: false, code: "missing-node", label: "暗管端点不存在" };
  if (!isTunnelIn(inEntity.buildingId) || !isTunnelOut(outEntity.buildingId)) {
    return { ok: false, code: "tunnel-invalid", label: "暗管只能连接「暗管入口」与「暗管出口」" };
  }
  if (inEntity.planetId !== outEntity.planetId) return { ok: false, code: "different-planet", label: "暗管不能跨星球" };
  const rules = getEforgeLogisticsRules()?.pipe;
  const maxTiles = rules?.tunnelMaxDistanceTiles ?? 300;
  const tileSize = getEforgeRules()?.zone?.tileSize ?? 64;
  const dx = inEntity.position.x - outEntity.position.x;
  const dy = inEntity.position.y - outEntity.position.y;
  const distanceTiles = Math.hypot(dx, dy) / tileSize;
  if (distanceTiles > maxTiles + EPSILON) {
    return { ok: false, code: "tunnel-too-far", label: `暗管直线距离 ${Math.round(distanceTiles)} 格超过上限 ${maxTiles} 格` };
  }
  const existing = getPipes(state).some((pipe) => pipe.tunnel && pipe.source === inEntityId && pipe.target === outEntityId);
  if (existing) return { ok: false, code: "tunnel-exists", label: "该暗管配对已存在" };
  return { ok: true, code: "ready", label: "可以建立暗管配对" };
}

/** 管道连接校验（非暗管的流体边）：两端存在、同星球、物品为流体/气体、源可输出、目标可接收。 */
export function getPipeConnectionCheck(
  state: Pick<GameState, "entities" | "pipes">,
  sourceId: string,
  targetId: string,
  itemId: ItemId,
  rateLimitPerMin?: number,
): PipeConnectionCheck {
  if (rateLimitPerMin !== undefined && rateLimitPerMin !== 0 && normalizePipeRateLimit(rateLimitPerMin) === undefined) {
    const rules = getEforgeLogisticsRules()?.pipe;
    return { ok: false, code: "rate-limit", label: `限流阀须为 ${rules?.rateLimitMin ?? 6}..${rules?.rateLimitMax ?? 60} 之间 ${rules?.rateLimitStep ?? 6} 的倍数` };
  }
  if (sourceId === targetId) return { ok: false, code: "same-node", label: "管道不能连接到同一设备" };
  const source = state.entities.find((entity) => entity.id === sourceId);
  const target = state.entities.find((entity) => entity.id === targetId);
  if (!source || !target) return { ok: false, code: "missing-node", label: "管道端点不存在" };
  if (source.planetId !== target.planetId) return { ok: false, code: "different-planet", label: "管道不能跨越星球" };
  if (!isPipeItem(itemId)) return { ok: false, code: "invalid-item", label: "管道只允许输送液体/气体" };
  if (!pipeSourceProduces(source, itemId)) return { ok: false, code: "invalid-source", label: "来源设备不能输出该液体/气体" };
  const accepts = target.buildingId ? (getBuilding(target.buildingId).accepts ?? "any") : "any";
  const compatible = accepts === "any" || accepts === "fluid";
  if (!compatible) return { ok: false, code: "invalid-target", label: "目标设备不接受液体/气体" };
  if (target.kind === "storage" || target.kind === "splitter") {
    if (target.storedItemId && target.storedItemId !== itemId) return { ok: false, code: "item-conflict", label: `目标已配置${ITEMS[target.storedItemId].name}` };
  }
  if (!pipeTargetConsumes(target, itemId)) return { ok: false, code: "invalid-target", label: "目标设备没有兼容的液体/气体输入口" };
  return { ok: true, code: "ready", label: "可以建立液体管道" };
}

export function pipeSourceProduces(entity: FactoryEntity, itemId: ItemId): boolean {
  if (!isEforgeRules()) return false;
  const buildingId = entity.buildingId;
  if (buildingId && isEforgeStoragePortEntity(entity)) {
    // 存货口只入库、不对外输出；取货口/协议箱从 outputs 输出（连接时只校验配置物品）。
    if (isLoader(buildingId)) return false;
    return entity.storedItemId === itemId;
  }
  // 暗管入口/出口：两端都可作为管道源（有 outputs 即出），配对本身走 connectTunnel。
  if (buildingId && (isTunnelIn(buildingId) || isTunnelOut(buildingId))) return true;
  if (buildingId && isTunnelOutMulti(buildingId)) return true;
  if (entity.kind === "storage" || entity.kind === "splitter" || entity.kind === "station") return entity.storedItemId === itemId;
  if (entity.kind === "machine") {
    const recipe = getRecipe(entity.recipeId);
    return Boolean(recipe?.outputs.some((output) => output.itemId === itemId));
  }
  return false;
}

function isTunnelInMulti(buildingId: string): boolean {
  return (getEforgeLogisticsRules()?.pipe.tunnelInMultiBuildingIds ?? []).includes(buildingId);
}

function isTunnelOutMulti(buildingId: string): boolean {
  return (getEforgeLogisticsRules()?.pipe.tunnelOutMultiBuildingIds ?? []).includes(buildingId);
}

export function pipeTargetConsumes(entity: FactoryEntity, itemId: ItemId): boolean {
  if (!isEforgeRules()) return false;
  const buildingId = entity.buildingId;
  if (buildingId && isEforgeStoragePortEntity(entity)) {
    // 取货口只对外输出、不接收；存货口/协议箱接收带/管道来货（配置物品匹配）。
    if (isUnloader(buildingId)) return false;
    return !entity.storedItemId || entity.storedItemId === itemId;
  }
  // 暗管入口/出口都可作为管道目标（入口收上游来货、出口收暗管来货）。
  if (buildingId && (isTunnelIn(buildingId) || isTunnelOut(buildingId))) return true;
  if (buildingId && isTunnelInMulti(buildingId)) return true;
  if (buildingId && isTunnelOutMulti(buildingId)) return true;
  if (entity.kind === "storage" || entity.kind === "splitter" || entity.kind === "station") {
    return !entity.storedItemId || entity.storedItemId === itemId;
  }
  if (entity.kind === "machine") {
    const recipe = getRecipe(entity.recipeId);
    return Boolean(recipe?.inputs.some((input) => input.itemId === itemId));
  }
  return false;
}

function targetPipeFreeCapacity(state: GameState, target: FactoryEntity, itemId: ItemId): number {
  const building = target.buildingId ? getBuilding(target.buildingId) : undefined;
  const capacity = building?.inputCapacity ?? 0;
  return Math.max(0, Math.floor(capacity - (target.inputs[itemId] ?? 0) + EPSILON));
}

export interface PipeTransferResult {
  state: GameState;
  movedByPipe: Record<string, number>;
}

/**
 * 管道推进：与 transferBelts 同构的最小实现（§4.5「复制精简实现，以改动最小为准」）。
 * 每步对每条管道：
 *   1. 若 source 有货且 target 有空间：按 min(credit, allowance, free, available) 搬运；
 *   2. 无货/目标满：credit 清零；否则 credit 累积 min(creditLimit, credit + capacity*seconds)。
 * 返回新状态（copyState 一步提交）。
 */
/** 就地推进版：供 advanceSimulation 的工作副本调用（管道数组按索引替换，不重建顶层 state）。 */
export function advancePipePhaseInPlace(state: GameState, seconds: number): void {
  const next = advancePipePhase(state, seconds);
  if (next !== state) {
    if (next.pipes === undefined) delete (state as { pipes?: unknown }).pipes;
    else state.pipes = next.pipes;
  }
}

export function advancePipePhase(state: GameState, seconds: number): GameState {
  if (!isEforgeRules()) return state;
  const pipes = state.pipes;
  if (!pipes || pipes.length === 0) return state;
  const entityById = new Map(state.entities.map((entity) => [entity.id, entity]));
  const creditLimit = 1_000_000;
  let changed = false;
  const nextPipes: PipeConnection[] = [];
  const movedByPipe: Record<string, number> = {};
  for (const pipe of pipes) {
    const source = entityById.get(pipe.source);
    const target = entityById.get(pipe.target);
    if (!source || !target || !isPipeItem(pipe.itemId)) {
      const nextProgress = 0;
      if (pipe.progress !== nextProgress) changed = true;
      nextPipes.push({ ...pipe, progress: nextProgress });
      continue;
    }
    // 暗管配对：入口→出口视为普通流体边（端点设备由同一推进循环处理）。
    const capacity = getPipeCapacity(pipe);
    // 先累积本步额度再搬运：1 秒步长下 120/min = 2 件/步、6/min = 0.1 件/步，60 步恰好 120 / 6 件。
    let credit = Math.max(0, pipe.progress ?? 0);
    if (seconds > 0) credit = Math.min(creditLimit, credit + capacity * seconds);
    const available = Math.floor((source.outputs[pipe.itemId] ?? 0) + EPSILON);
    const free = targetPipeFreeCapacity(state, target, pipe.itemId);
    let moved = 0;
    if (available >= 1 && free >= 1) {
      const allowance = Math.floor(credit + EPSILON);
      moved = Math.max(0, Math.min(allowance, available, free));
      if (moved > 0) {
        source.outputs[pipe.itemId] = available - moved;
        target.inputs[pipe.itemId] = Math.floor((target.inputs[pipe.itemId] ?? 0) + moved);
        credit = Math.max(0, credit - moved);
        movedByPipe[pipe.id] = moved;
      }
    } else {
      // 源缺货或目标满：不囤积额度（与传送带一致）。
      credit = 0;
    }
    const nextProgress = round(credit);
    if (moved > 0 || nextProgress !== pipe.progress) changed = true;
    nextPipes.push({
      ...pipe,
      progress: nextProgress,
      ...(moved > 0 ? { totalTransferred: Math.floor((pipe.totalTransferred ?? 0) + moved) } : {}),
    });
  }
  if (!changed) return state;
  return { ...state, pipes: nextPipes };
}

/** 删除实体时清理其所有管道（含暗管配对），并按需回退。 */
export function removePipesForEntity(state: GameState, entityId: string): GameState {
  const pipes = state.pipes;
  if (!pipes || pipes.length === 0) return state;
  const filtered = pipes.filter((pipe) => pipe.source !== entityId && pipe.target !== entityId);
  if (filtered.length === pipes.length) return state;
  return { ...state, pipes: filtered.length > 0 ? filtered : undefined };
}

/* ────────────────────────── 仓储设备（读写核心仓库 planetTrays） ────────────────────────── */

function isPortBox(buildingId: string | undefined): boolean {
  return Boolean(buildingId && (getEforgeLogisticsRules()?.storage.protocolBoxBuildingIds ?? []).includes(buildingId));
}
function isLoader(buildingId: string | undefined): boolean {
  return Boolean(buildingId && (getEforgeLogisticsRules()?.storage.loaderBuildingIds ?? []).includes(buildingId));
}
function isUnloader(buildingId: string | undefined): boolean {
  return Boolean(buildingId && (getEforgeLogisticsRules()?.storage.unloaderBuildingIds ?? []).includes(buildingId));
}
function isBusBuilding(buildingId: string | undefined): boolean {
  const rules = getEforgeLogisticsRules()?.bus;
  if (!rules || !buildingId) return false;
  return buildingId === rules.sourceBuildingId || buildingId === rules.segmentBuildingId;
}

export function isEforgeStoragePortEntity(entity: Pick<FactoryEntity, "buildingId">): boolean {
  return isLoader(entity.buildingId) || isUnloader(entity.buildingId) || isPortBox(entity.buildingId);
}

/**
 * 仓库存货口/取货口贴靠校验：必须存在同基地的源桩/基段，且建筑坐标落在 attachRangeTiles 内。
 * 返回 null 表示通过，否则返回拦截文案。
 */
export function getBusAttachBlockReason(state: GameState, buildingId: string, position: { x: number; y: number }, planetId: PlanetId): string | null {
  if (!isLoader(buildingId) && !isUnloader(buildingId)) return null;
  const rules = getEforgeLogisticsRules()?.bus;
  if (!rules) return null;
  const tileSize = getEforgeRules()?.zone?.tileSize ?? 64;
  const rangePx = Math.max(1, rules.attachRangeTiles) * tileSize;
  const busEntities = state.entities.filter((entity) => entity.planetId === planetId && isBusBuilding(entity.buildingId));
  if (busEntities.length === 0) return "存货口/取货口只能贴在存取线基段旁：请先放置存取线源桩与基段";
  const near = busEntities.some((entity) => Math.hypot(entity.position.x - position.x, entity.position.y - position.y) <= rangePx + EPSILON);
  if (!near) return "存货口/取货口只能贴在存取线基段旁（贴靠范围 2 格）";
  return null;
}

/** 源桩数量上限：每基地 1 座（§4.5）。 */
export function getBusSourceBlockReason(state: GameState, planetId: PlanetId): string | null {
  const rules = getEforgeLogisticsRules()?.bus;
  if (!rules) return null;
  const count = state.entities.filter((entity) => entity.planetId === planetId && entity.buildingId === rules.sourceBuildingId).length;
  if (count >= rules.maxSourcesPerBase) return `每个基地只能有 ${rules.maxSourcesPerBase} 座存取线源桩`;
  return null;
}

/**
 * 仓储设备推进（每步一次）：在实体阶段之后、管线推进之前调用。
 * - ef_loader：inputs[storedItemId] → planetTrays[planetId]，上限 loaderRatePerMin；
 * - ef_unloader：planetTrays[planetId] → outputs[storedItemId]，上限 unloaderRatePerMin；
 * - ef_protocol_box：双向 30/min/箱（优先入库，库存有货时取出到 outputs）。
 * 每个设备用 progress 记 0..rate 的累积（件），整数发放。
 */
export function runEforgeStoragePortPhase(state: GameState, seconds: number): void {
  if (!isEforgeRules()) return;
  const rules = getEforgeLogisticsRules()?.storage;
  if (!rules) return;
  for (const entity of state.entities) {
    if (!entity.buildingId || !isEforgeStoragePortEntity(entity)) continue;
    if (entity.eforgeEnabled === false) continue;
    const rate = isPortBox(entity.buildingId) ? rules.protocolBoxRatePerMin : isLoader(entity.buildingId) ? rules.loaderRatePerMin : rules.unloaderRatePerMin;
    const perStep = seconds > 0 ? round(rate * seconds / 60, 6) : 0;
    const capacityLimit = entity.buildingId ? getBuilding(entity.buildingId).outputCapacity ?? 0 : 0;
    if (isLoader(entity.buildingId)) {
      const itemId = entity.storedItemId;
      if (!itemId) continue;
      const incoming = Math.floor((entity.inputs[itemId] ?? 0) + EPSILON);
      if (incoming < 1) { entity.progress = 0; continue; }
      entity.progress = round(Math.min(capacityLimit, (entity.progress ?? 0) + perStep));
      const grant = Math.floor(entity.progress + EPSILON);
      if (grant < 1) continue;
      const moved = storeToPlanetTray(state, entity.planetId, itemId, Math.min(grant, incoming));
      entity.inputs[itemId] = incoming - moved;
      entity.progress = round(Math.max(0, entity.progress - moved));
      entity.utilization = moved > 0 ? 1 : 0;
    } else if (isUnloader(entity.buildingId)) {
      const itemId = entity.storedItemId;
      if (!itemId) continue;
      entity.progress = round(Math.min(capacityLimit, (entity.progress ?? 0) + perStep));
      const grant = Math.floor(entity.progress + EPSILON);
      if (grant < 1) continue;
      const stored = Math.floor((entity.outputs[itemId] ?? 0) + EPSILON);
      const room = Math.max(0, capacityLimit - stored);
      const want = Math.min(grant, room);
      if (want < 1) { entity.progress = 0; continue; }
      const moved = takeFromPlanetTray(state, entity.planetId, itemId, want);
      if (moved > 0) entity.outputs[itemId] = stored + moved;
      entity.progress = round(Math.max(0, entity.progress - moved));
      entity.utilization = moved > 0 ? 1 : 0;
    } else if (isPortBox(entity.buildingId)) {
      const itemId = entity.storedItemId;
      if (!itemId) continue;
      entity.progress = round(Math.min(capacityLimit, (entity.progress ?? 0) + perStep));
      const grant = Math.floor(entity.progress + EPSILON);
      if (grant < 1) continue;
      let moved = 0;
      const incoming = Math.floor((entity.inputs[itemId] ?? 0) + EPSILON);
      if (incoming > 0) {
        moved = storeToPlanetTray(state, entity.planetId, itemId, Math.min(grant, incoming));
        entity.inputs[itemId] = incoming - moved;
      }
      const stored = Math.floor((entity.outputs[itemId] ?? 0) + EPSILON);
      const room = Math.max(0, capacityLimit - stored);
      const want = Math.min(grant - moved, room);
      if (want > 0) {
        const pulled = takeFromPlanetTray(state, entity.planetId, itemId, want);
        if (pulled > 0) { entity.outputs[itemId] = stored + pulled; moved += pulled; }
      }
      entity.progress = round(Math.max(0, entity.progress - moved));
      entity.utilization = moved > 0 ? 1 : 0;
    }
  }
}

function storeToPlanetTray(state: GameState, planetId: PlanetId, itemId: ItemId, amount: number): number {
  const free = getPlanetTrayItemFreeCapacity(state, planetId, itemId);
  const moved = Math.min(amount, free);
  if (moved > 0) {
    const tray = planetId === state.activePlanetId ? state.tray : (state.planetTrays[planetId] ??= {});
    tray[itemId] = Math.floor((tray[itemId] ?? 0) + moved);
    if (planetId !== state.activePlanetId) state.planetTrays[planetId] = tray;
  }
  return moved;
}

function takeFromPlanetTray(state: GameState, planetId: PlanetId, itemId: ItemId, amount: number): number {
  const tray = planetId === state.activePlanetId ? state.tray : state.planetTrays[planetId];
  if (!tray) return 0;
  const have = Math.floor(tray[itemId] ?? 0);
  const moved = Math.min(amount, have);
  if (moved > 0) {
    const remaining = have - moved;
    if (remaining > 0) tray[itemId] = remaining;
    else delete tray[itemId];
  }
  return moved;
}

export { getPlanetTrayItemLimit };