import { getBuilding, getRecipe } from "../content";
import type { BlueprintDefinition, FactoryEntity, GameState, PlanetId, RecipeDefinition } from "../types";
import type { EforgeEnvironmentRules } from "../../eforge/types";
import { getEforgeRules } from "./flags";

/**
 * M6 · C4 合成环境场（§4.8）：
 * - 因子 / 自然基线 / 发射器 / 等级叠加封顶 / 活跃判定 / levelCache / revision；
 * - 不写任何 GameState 字段，仅挂在 PersistentSimulationRuntime（与上游核缓存并列）；
 * - 活跃判定为「本模拟步成功推进了扩散配方」，酸气断供 → 下一步失去环境，
 *   允许 1 步延迟，无环依赖、确定性。
 */

export interface EnvironmentEmitter {
  planetId: PlanetId;
  x: number;
  y: number;
  r2: number;
  strength: number;
}

export interface EnvironmentRuntime {
  /** 活跃发射器集合 / 拓扑变化时 +1。 */
  revision: number;
  /** 本步生效的活跃发射器 id 排序拼接。 */
  activeKey: string;
  /** 上一步末收集、下一步生效的活跃发射器 id 排序拼接（允许 1 步延迟，无环依赖）。 */
  pendingKey: string;
  emittersByFactor: Record<string, EnvironmentEmitter[]>;
  /** 每步按 (factor, cellX, cellY) 缓存等级；cell = 10 格。 */
  levelCache: Map<string, number>;
  /** 本步环境不足的机器 → 缺失明细（不落盘，供检视器 / 告警 / 角标）。 */
  insufficientByEntity: Map<string, EnvironmentMissing[]>;
  /** 本步成功推进了扩散配方的活跃发射器 id（步中收集、步末提交）。 */
  activeEmittersThisStep: Set<string>;
}

export interface EnvironmentMissing {
  factor: string;
  need: number;
  have: number;
}

export type RecipeEnvironmentStatus =
  | { ok: true }
  | { ok: false; missing: EnvironmentMissing[] };

export interface EnvironmentReadModel {
  planetId: PlanetId;
  activeEmitterIds: Set<string>;
  activeEmitters: Array<{ id: string; buildingId: string; factor: string; radiusPx: number; strength: number; color: string }>;
  inactiveEmitters: Array<{ id: string; buildingId: string; factor: string; radiusPx: number; strength: number; color: string }>;
  insufficientByEntity: Map<string, EnvironmentMissing[]>;
  factorNameByFactor: Record<string, string>;
  factorColorByFactor: Record<string, string>;
}

/** 10 格一个缓存单元（§4.8）。 */
const LEVEL_CACHE_CELL_TILES = 10;

export function getEnvironmentRules(): EforgeEnvironmentRules | undefined {
  return getEforgeRules()?.environments;
}

export function createEnvironmentRuntime(): EnvironmentRuntime {
  return {
    revision: 0,
    activeKey: "",
    pendingKey: "",
    emittersByFactor: {},
    levelCache: new Map(),
    insufficientByEntity: new Map(),
    activeEmittersThisStep: new Set(),
  };
}

/** 仅重置 EnvironmentRuntime，不触碰 GameState（checkpoint / replaceState 调用）。 */
export function resetEnvironmentRuntime(runtime: EnvironmentRuntime | undefined): void {
  if (!runtime) return;
  runtime.revision = 0;
  runtime.activeKey = "";
  runtime.pendingKey = "";
  runtime.emittersByFactor = {};
  runtime.levelCache.clear();
  runtime.insufficientByEntity.clear();
  runtime.activeEmittersThisStep.clear();
}

function buildingCenter(entity: Pick<FactoryEntity, "position" | "buildingId">, tileSize: number): { x: number; y: number } {
  const building = entity.buildingId ? getBuilding(entity.buildingId) : undefined;
  const halfWidth = ((building?.layoutWidth ?? 1) * tileSize) / 2;
  const halfHeight = ((building?.layoutHeight ?? 1) * tileSize) / 2;
  return { x: entity.position.x + halfWidth, y: entity.position.y + halfHeight };
}

function rebuildEmittersFromActiveKey(
  runtime: EnvironmentRuntime,
  rules: EforgeEnvironmentRules | undefined,
  state: Pick<GameState, "entities">,
): void {
  const activeSet = new Set(runtime.activeKey ? runtime.activeKey.split(",").filter(Boolean) : []);
  const tileSize = getEforgeRules()?.zone?.tileSize ?? 64;
  const byFactor: Record<string, EnvironmentEmitter[]> = {};
  const emitterEntities = activeSet.size > 0 ? state.entities.filter((entity) => activeSet.has(entity.id)) : [];
  for (const rule of rules?.emitters ?? []) {
    const radiusPx = rule.radius * tileSize;
    const list: EnvironmentEmitter[] = [];
    for (const entity of emitterEntities) {
      if (String(entity.buildingId) !== rule.buildingId) continue;
      const center = buildingCenter(entity, tileSize);
      list.push({ planetId: entity.planetId, x: center.x, y: center.y, r2: radiusPx * radiusPx, strength: rule.strength });
    }
    byFactor[rule.factor] = list;
  }
  runtime.emittersByFactor = byFactor;
  runtime.levelCache.clear();
}

/** 步首：清空每步 levelCache 与诊断，并按当前坐标重建发射器表（覆盖移动/拆除等拓扑变化）。 */
export function prepareEnvironmentStep(
  runtime: EnvironmentRuntime,
  rules: EforgeEnvironmentRules | undefined,
  state: Pick<GameState, "entities">,
): void {
  runtime.levelCache.clear();
  runtime.insufficientByEntity.clear();
  runtime.activeEmittersThisStep.clear();
  rebuildEmittersFromActiveKey(runtime, rules, state);
}

/**
 * 步末：由「本模拟步成功推进了扩散配方的活跃发射器 id 集合」与当前 activeKey 比较；
 * 变化则 revision++ 并更新 activeKey，供下一步生效（允许 1 步延迟，无环依赖、确定性）。
 */
export function commitEnvironmentStep(runtime: EnvironmentRuntime): void {
  const activeKey = [...runtime.activeEmittersThisStep].sort().join(",");
  runtime.pendingKey = activeKey;
  if (activeKey === runtime.activeKey) return;
  runtime.activeKey = activeKey;
  runtime.revision += 1;
}

export function envLevelAt(
  runtime: EnvironmentRuntime,
  rules: EforgeEnvironmentRules | undefined,
  planetId: PlanetId,
  factor: string,
  x: number,
  y: number,
): number {
  if (!rules) return 0;
  const factorRule = rules.factors.find((entry) => entry.id === factor);
  if (!factorRule) return 0;
  const baseline = rules.planetBaseline?.[planetId]?.[factor] ?? 0;
  const tileSize = getEforgeRules()?.zone?.tileSize ?? 64;
  const cellSize = LEVEL_CACHE_CELL_TILES * tileSize;
  const cellX = Math.floor(x / cellSize);
  const cellY = Math.floor(y / cellSize);
  const cacheKey = `${planetId}|${factor}|${cellX}|${cellY}|${x}|${y}`;
  const cached = runtime.levelCache.get(cacheKey);
  if (cached !== undefined) return cached;
  let level = baseline;
  for (const emitter of runtime.emittersByFactor[factor] ?? []) {
    if (emitter.planetId !== planetId) continue;
    const dx = x - emitter.x;
    const dy = y - emitter.y;
    if (dx * dx + dy * dy <= emitter.r2) level += emitter.strength;
  }
  level = Math.min(factorRule.max, level);
  runtime.levelCache.set(cacheKey, level);
  return level;
}

export function recipeEnvironmentStatus(
  runtime: EnvironmentRuntime,
  rules: EforgeEnvironmentRules | undefined,
  planetId: PlanetId,
  recipe: Pick<RecipeDefinition, "environment"> | undefined,
  x: number,
  y: number,
): RecipeEnvironmentStatus {
  const required = recipe?.environment;
  if (!required || Object.keys(required).length === 0 || !rules) return { ok: true };
  const missing: EnvironmentMissing[] = [];
  for (const [factor, need] of Object.entries(required)) {
    if (need <= 0) continue;
    const have = envLevelAt(runtime, rules, planetId, factor, x, y);
    if (have < need) missing.push({ factor, need, have });
  }
  return missing.length === 0 ? { ok: true } : { ok: false, missing };
}

/** 建筑中心坐标（覆盖判定统一以建筑中心为准，与发射器圆心一致）。 */
export function getEntityEnvironmentPoint(entity: Pick<FactoryEntity, "position" | "buildingId">): { x: number; y: number } {
  const tileSize = getEforgeRules()?.zone?.tileSize ?? 64;
  return buildingCenter(entity, tileSize);
}

export function entityEnvironmentStatus(
  runtime: EnvironmentRuntime,
  rules: EforgeEnvironmentRules | undefined,
  entity: Pick<FactoryEntity, "planetId" | "position" | "recipeId" | "buildingId">,
): RecipeEnvironmentStatus {
  if (!entity.recipeId) return { ok: true };
  const recipe = getRecipe(entity.recipeId);
  if (!recipe) return { ok: true };
  const point = getEntityEnvironmentPoint(entity);
  return recipeEnvironmentStatus(runtime, rules, entity.planetId, recipe, point.x, point.y);
}

/** 配方环境徽标文案（例如「需 酸气氛围 ≥1」）；无环境需求返回 undefined。 */
export function recipeEnvironmentBadge(recipe: Pick<RecipeDefinition, "environment">): string | undefined {
  const required = recipe.environment;
  if (!required || Object.keys(required).length === 0) return undefined;
  const rules = getEnvironmentRules();
  const parts = Object.entries(required)
    .filter(([, need]) => need > 0)
    .map(([factor, need]) => `${rules?.factors.find((entry) => entry.id === factor)?.name ?? factor} ≥${need}`);
  return parts.length > 0 ? `需 ${parts.join(" · ")}` : undefined;
}

/** 缺失明细 → 中文提示片段（例如「需要 酸气氛围 ≥1，当前 0」）。 */
export function formatEnvironmentMissing(
  missing: readonly EnvironmentMissing[],
  factorNameByFactor: Record<string, string>,
): string {
  return missing
    .map((entry) => `需要 ${factorNameByFactor[entry.factor] ?? entry.factor} ≥${entry.need}，当前 ${entry.have}`)
    .join("；");
}

/**
 * UI 派生读数：按「当前酸气输入足 + 通电 + 启用」静态重建活跃发射器集合。
 * 环境运行时不落盘，UI 侧无法读取 worker 的 1 步延迟活跃集合，故用此近似（确定性、无环）。
 */
export function buildStaticEnvironmentRuntime(
  state: Pick<GameState, "entities">,
  planetId: PlanetId,
): EnvironmentRuntime {
  const runtime = createEnvironmentRuntime();
  const rules = getEnvironmentRules();
  if (!rules) return runtime;
  const emitterByBuilding = new Map(rules.emitters.map((rule) => [rule.buildingId, rule]));
  const activeIds: string[] = [];
  for (const entity of state.entities) {
    if (entity.planetId !== planetId || !entity.buildingId || entity.eforgeEnabled === false) continue;
    const rule = emitterByBuilding.get(String(entity.buildingId));
    if (!rule) continue;
    const recipe = entity.recipeId ? getRecipe(entity.recipeId) : undefined;
    if (!recipe || recipe.buildingId !== rule.buildingId) continue;
    const inputsReady = recipe.inputs.every((input) => Math.floor((entity.inputs[input.itemId] ?? 0) + 1e-6) >= input.amount);
    if (inputsReady) activeIds.push(entity.id);
  }
  runtime.activeKey = activeIds.sort().join(",");
  prepareEnvironmentStep(runtime, rules, state);
  return runtime;
}

/** 蓝图粘贴预览黄色提示：含环境需求配方却没有发射器。 */
export function getBlueprintEnvironmentWarning(
  blueprint: Pick<BlueprintDefinition, "entities">,
): string | undefined {
  const rules = getEnvironmentRules();
  if (!rules || rules.emitters.length === 0) return undefined;
  const emitterBuildings = new Set(rules.emitters.map((emitter) => emitter.buildingId));
  if (blueprint.entities.some((entity) => emitterBuildings.has(String(entity.buildingId)))) return undefined;
  const factorIds = new Set<string>();
  for (const entity of blueprint.entities) {
    if (!entity.recipeId) continue;
    const recipe = getRecipe(entity.recipeId);
    for (const factor of Object.keys(recipe?.environment ?? {})) factorIds.add(factor);
  }
  if (factorIds.size === 0) return undefined;
  const names = [...factorIds].map((factor) => rules.factors.find((entry) => entry.id === factor)?.name ?? factor);
  return `蓝图含需要${names.join("、")}的配方，但没有气体散布机：部署后相关设备会因环境不足停机，请另行放置气体散布机并供应酸气。`;
}

/** 供 UI overlay / 检视器 / 告警分组读取（不落盘）。 */
export function buildEnvironmentReadModel(
  state: Pick<GameState, "entities">,
  runtime: EnvironmentRuntime,
  planetId: PlanetId,
  insufficientByEntity: ReadonlyMap<string, EnvironmentMissing[]> = new Map(),
): EnvironmentReadModel {
  const rules = getEnvironmentRules();
  const tileSize = getEforgeRules()?.zone?.tileSize ?? 64;
  const activeEmitterIds = new Set(runtime.activeKey ? runtime.activeKey.split(",").filter(Boolean) : []);
  const activeEmitters: EnvironmentReadModel["activeEmitters"] = [];
  const inactiveEmitters: EnvironmentReadModel["inactiveEmitters"] = [];
  const factorNameByFactor: Record<string, string> = {};
  const factorColorByFactor: Record<string, string> = {};
  for (const factor of rules?.factors ?? []) {
    factorNameByFactor[factor.id] = factor.name;
    factorColorByFactor[factor.id] = factor.color;
  }
  for (const rule of rules?.emitters ?? []) {
    const color = factorColorByFactor[rule.factor] ?? "#b6d957";
    for (const entity of state.entities) {
      if (entity.planetId !== planetId || String(entity.buildingId) !== rule.buildingId) continue;
      const entry = {
        id: entity.id,
        buildingId: String(entity.buildingId),
        factor: rule.factor,
        radiusPx: rule.radius * tileSize,
        strength: rule.strength,
        color,
      };
      (activeEmitterIds.has(entity.id) ? activeEmitters : inactiveEmitters).push(entry);
    }
  }
  return {
    planetId,
    activeEmitterIds,
    activeEmitters,
    inactiveEmitters,
    insufficientByEntity: new Map(insufficientByEntity),
    factorNameByFactor,
    factorColorByFactor,
  };
}
