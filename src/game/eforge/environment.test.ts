import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import {
  advanceSimulationSession,
  completeSimulationAdvanceSession,
  createSimulationAdvanceSession,
  placeBuilding,
  setEntityRecipe,
} from "../engine";
import {
  buildEnvironmentReadModel,
  commitEnvironmentStep,
  createEnvironmentRuntime,
  envLevelAt,
  getBlueprintEnvironmentWarning,
  getEnvironmentRules,
  prepareEnvironmentStep,
  recipeEnvironmentStatus,
  type EnvironmentRuntime,
} from "./environment";
import { getBlueprintPlacementPreview } from "../engine";
import { getRecipe } from "../content";
import type { BuildingId, FactoryEntity, GameState, RecipeId, TechId } from "../types";

/**
 * M6 · C4 合成环境场（§4.8）验收：
 * 等级叠加 / 封顶 / 边界 / 多星球 / 断供 1 步失效 / 恢复 / 两散布机叠到 2 / 拆一台回 1 /
 * 存档重载后与连续运行状态哈希一致 / 环境增量开销 ≤ 3 ms/步 / S12 酸气氛围配方。
 */

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function place(state: GameState, buildingId: string, x: number, y: number, count = 1): GameState {
  return placeBuilding(withStock(state, buildingId, count), buildingId as BuildingId, { x, y }, count);
}

function withTech(state: GameState, ...techIds: string[]): GameState {
  return {
    ...state,
    research: {
      ...state.research,
      completedTechIds: [...new Set([...state.research.completedTechIds, ...(techIds as TechId[])])],
    },
  };
}

function entityById(state: GameState, id: string): FactoryEntity {
  return state.entities.find((entity) => entity.id === id)!;
}

function entityByBuilding(state: GameState, buildingId: string, nth = 0): FactoryEntity {
  return state.entities.filter((entity) => String(entity.buildingId) === buildingId)[nth];
}

function patchInputs(state: GameState, entityId: string, patch: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId
      ? { ...entity, inputs: { ...entity.inputs, ...patch } as FactoryEntity["inputs"] }
      : entity),
  };
}

function stockOf(map: object, itemId: string): number {
  return (map as Record<string, number | undefined>)[itemId] ?? 0;
}

/** 单步推进并复用同一个 EnvironmentRuntime（模拟产品长驻 runtime 跨 tick）。 */
function step(state: GameState, environment: EnvironmentRuntime, seconds = 1): GameState {
  const session = createSimulationAdvanceSession(state, seconds, { environment });
  advanceSimulationSession(session, Number.MAX_SAFE_INTEGER);
  return completeSimulationAdvanceSession(session);
}

/** 设置机器配方并补充输入（setEntityRecipe 会清空缓冲，故先设配方再补料）。 */
function configure(state: GameState, entityId: string, recipeId: string, inputs: Record<string, number>): GameState {
  const next = setEntityRecipe(state, entityId, recipeId as RecipeId);
  return patchInputs(next, entityId, inputs);
}

/** 构造天有洪炉酸气链测试场景：核心 + 散布机 + S12 熔炉。 */
function acidScene(spreaderCount = 1): { state: GameState; environment: EnvironmentRuntime } {
  let state = withTech(createEforgeInitialState(), "ef_t_wuling1", "ef_t_wuling2");
  state = place(state, "ef_core", 0, 0);
  const core = entityByBuilding(state, "ef_core");
  for (let i = 0; i < spreaderCount; i += 1) {
    state = place(state, "ef_gas_spreader", 200 + i * 80, 0);
    const spreader = entityByBuilding(state, "ef_gas_spreader", i);
    state = configure(state, spreader.id, "ef_spread_acid", { ef_gas_acid: 20 });
  }
  state = place(state, "ef_smelter", 400, 0);
  const smelter = entityByBuilding(state, "ef_smelter");
  state = configure(state, smelter.id, "ef_smelt_burnt_copper", { ef_copper_nugget: 50, ef_gas_acid: 50 });
  return { state, environment: createEnvironmentRuntime() };
}

beforeEach(() => {
  resetEforgeBootstrapForTests();
  bootstrapEforgeContent();
});

afterEach(() => {
  resetEforgeBootstrapForTests();
});

describe("M6 · C4 合成环境场（§4.8）", () => {
  it("规则与配方：酸气因子 max 3、散布机半径 10 格 +1、S12 环境约束 acid≥1", () => {
    const rules = getEnvironmentRules();
    expect(rules).toBeDefined();
    expect(rules!.factors.map((factor) => [factor.id, factor.max, factor.color])).toEqual([["acid", 3, "#b6d957"]]);
    expect(rules!.emitters).toEqual([{ buildingId: "ef_gas_spreader", factor: "acid", radius: 10, strength: 1 }]);
    expect(rules!.planetBaseline ?? {}).toEqual({});
    expect(getRecipe("ef_spread_acid" as RecipeId)?.environment).toBeUndefined();
    expect(getRecipe("ef_smelt_burnt_copper" as RecipeId)?.environment).toEqual({ acid: 1 });
    expect(getRecipe("ef_spread_acid" as RecipeId)?.inputs).toEqual([{ itemId: "ef_gas_acid", amount: 1 }]);
  });

  it("等级叠加 / 封顶 / 边界 / 多星球 / recipeEnvironmentStatus 缺失明细", () => {
    const rules = getEnvironmentRules()!;
    const runtime = createEnvironmentRuntime();
    const tileSize = 64;
    const center = { x: 320, y: 320 };
    const radiusPx = 10 * tileSize;
    runtime.activeKey = "s1,s2,s3,s4";
    runtime.emittersByFactor.acid = [
      { planetId: "home", x: center.x, y: center.y, r2: radiusPx * radiusPx, strength: 1 },
      { planetId: "home", x: center.x + 100, y: center.y, r2: radiusPx * radiusPx, strength: 1 },
      { planetId: "home", x: center.x - 100, y: center.y, r2: radiusPx * radiusPx, strength: 1 },
      // 另一星球的发射器不得影响 home
      { planetId: "verdant", x: center.x, y: center.y, r2: radiusPx * radiusPx, strength: 3 },
    ];
    expect(envLevelAt(runtime, rules, "home", "acid", center.x, center.y)).toBe(3); // 封顶 = max 3
    expect(envLevelAt(runtime, rules, "verdant", "acid", center.x, center.y)).toBe(3);
    // 边界：dx² + dy² ≤ r²（沿 y 轴取边界点，避开 x 轴 ±100 的另两台发射器）
    expect(envLevelAt(runtime, rules, "home", "acid", center.x, center.y + radiusPx)).toBe(1);
    expect(envLevelAt(runtime, rules, "home", "acid", center.x, center.y + radiusPx + 1)).toBe(0);
    // 多星球： planetBaseline 全 0，home 覆盖外与 verdant 覆盖外均为 0
    expect(envLevelAt(runtime, rules, "prairie", "acid", center.x, center.y)).toBe(0);
    const recipe = getRecipe("ef_smelt_burnt_copper" as RecipeId)!;
    expect(recipeEnvironmentStatus(runtime, rules, "home", recipe, center.x, center.y)).toEqual({ ok: true });
    expect(recipeEnvironmentStatus(runtime, rules, "home", recipe, 5000, 5000)).toEqual({
      ok: false,
      missing: [{ factor: "acid", need: 1, have: 0 }],
    });
    expect(recipeEnvironmentStatus(runtime, rules, "prairie", recipe, center.x, center.y)).toEqual({
      ok: false,
      missing: [{ factor: "acid", need: 1, have: 0 }],
    });
  });

  it("演示链：散布机耗酸气建立氛围 → S12 在酸气 ≥1 内产出灼铜块；覆盖外停机", () => {
    const { state, environment } = acidScene();
    const smelter = entityByBuilding(state, "ef_smelter");
    const outsideX = 1100; // 距散布机中心 > 640px
    let next = place(state, "ef_smelter", outsideX, 0);
    const outside = entityByBuilding(next, "ef_smelter", 1);
    next = configure(next, outside.id, "ef_smelt_burnt_copper", { ef_copper_nugget: 50, ef_gas_acid: 50 });
    for (let i = 0; i < 20; i += 1) next = step(next, environment);
    expect(stockOf(entityById(next, smelter.id).outputs, "ef_copper_enr2")).toBeGreaterThan(0);
    expect(stockOf(entityById(next, outside.id).outputs, "ef_copper_enr2")).toBe(0);
    expect(environment.insufficientByEntity.has(outside.id)).toBe(true);
    expect(environment.insufficientByEntity.get(outside.id)).toEqual([{ factor: "acid", need: 1, have: 0 }]);
    expect(environment.activeEmittersThisStep.size).toBe(1);
    const readModel = buildEnvironmentReadModel(next, environment, "home", environment.insufficientByEntity);
    expect(readModel.activeEmitters).toHaveLength(1);
    expect(readModel.inactiveEmitters).toHaveLength(0);
    expect(readModel.insufficientByEntity.has(outside.id)).toBe(true);
  });

  it("断供 1 步后失效 / 恢复供气自动复工（不写任何 GameState 字段）", () => {
    const { state, environment } = acidScene();
    const spreader = entityByBuilding(state, "ef_gas_spreader");
    const smelter = entityByBuilding(state, "ef_smelter");
    let next = state;
    for (let i = 0; i < 6; i += 1) next = step(next, environment);
    const producedBefore = stockOf(entityById(next, smelter.id).outputs, "ef_copper_enr2");
    expect(producedBefore).toBeGreaterThan(0);
    expect(environment.insufficientByEntity.size).toBe(0);
    // 断供：清空散布机酸气输入
    next = patchInputs(next, spreader.id, { ef_gas_acid: 0 });
    next = step(next, environment);
    expect(environment.activeKey).toBe("");
    next = step(next, environment);
    expect(environment.insufficientByEntity.get(smelter.id)).toEqual([{ factor: "acid", need: 1, have: 0 }]);
    const producedAtOutage = stockOf(entityById(next, smelter.id).outputs, "ef_copper_enr2");
    next = step(next, environment);
    expect(stockOf(entityById(next, smelter.id).outputs, "ef_copper_enr2")).toBe(producedAtOutage);
    // 恢复供气
    next = patchInputs(next, spreader.id, { ef_gas_acid: 20 });
    for (let i = 0; i < 4; i += 1) next = step(next, environment);
    expect(stockOf(entityById(next, smelter.id).outputs, "ef_copper_enr2")).toBeGreaterThan(producedAtOutage);
    expect(environment.insufficientByEntity.size).toBe(0);
    // 环境运行时不落盘：GameState 不含 environment 字段
    expect((next as GameState & { environment?: unknown }).environment).toBeUndefined();
  });

  it("两散布机覆盖重叠 → 等级到 2；拆一台回 1（revision 跟随活跃集合变化）", () => {
    const rules = getEnvironmentRules()!;
    const { state, environment } = acidScene(2);
    const spreaders = state.entities.filter((entity) => String(entity.buildingId) === "ef_gas_spreader");
    const smelter = entityByBuilding(state, "ef_smelter");
    expect(spreaders).toHaveLength(2);
    let next = state;
    for (let i = 0; i < 4; i += 1) next = step(next, environment);
    const cx = spreaders[0].position.x + 96;
    const cy = spreaders[0].position.y + 96;
    expect(envLevelAt(environment, rules, "home", "acid", cx, cy)).toBe(2);
    const revisionTwo = environment.revision;
    // 拆第二台散布机（停用输入并移出实体列表）
    const removedId = spreaders[1].id;
    next = {
      ...next,
      entities: next.entities.filter((entity) => entity.id !== removedId),
    };
    for (let i = 0; i < 4; i += 1) next = step(next, environment);
    expect(envLevelAt(environment, rules, "home", "acid", cx, cy)).toBe(1);
    expect(environment.revision).toBeGreaterThan(revisionTwo);
    expect(environment.activeKey).toBe(spreaders[0].id);
    expect(stockOf(entityById(next, smelter.id).outputs, "ef_copper_enr2")).toBeGreaterThan(0);
    // 步首重建覆盖拓扑移动（把散布机移出覆盖）→ 环境即时下降
    const moved = {
      ...next,
      entities: next.entities.map((entity) => entity.id === spreaders[0].id
        ? { ...entity, position: { x: 5000, y: 5000 } } : entity),
    };
    prepareEnvironmentStep(environment, rules, moved);
    expect(envLevelAt(environment, rules, "home", "acid", cx, cy)).toBe(0);
    commitEnvironmentStep(environment);
  });

  it("存档重载后与连续运行状态哈希一致；环境增量开销 ≤ 3 ms/步", () => {
    const { state } = acidScene(2);
    const continuous = createEnvironmentRuntime();
    let next = state;
    const startedAt = performance.now();
    for (let i = 0; i < 100; i += 1) next = step(next, continuous);
    const avgMsPerStep = (performance.now() - startedAt) / 100;
    expect(avgMsPerStep).toBeLessThan(3);
    // 环境运行时不落盘：从相同 state 起步、使用新的空 EnvironmentRuntime，100 步后状态逐位一致
    const loaded = createEnvironmentRuntime();
    let replay = state;
    for (let i = 0; i < 100; i += 1) replay = step(replay, loaded);
    expect(replay).toEqual(next);
  });

  it("蓝图粘贴预览：含环境需求配方却没有发射器 → 黄色提示；含散布机时无提示", () => {
    const withoutEmitter = {
      entities: [
        { key: "smelter", buildingId: "ef_smelter", offset: { x: 0, y: 0 }, machineCount: 1, recipeId: "ef_smelt_burnt_copper" },
      ],
    };
    expect(getBlueprintEnvironmentWarning(withoutEmitter as never)).toContain("酸气氛围");
    expect(getBlueprintEnvironmentWarning(withoutEmitter as never)).toContain("气体散布机");
    const withEmitter = {
      entities: [
        ...withoutEmitter.entities,
        { key: "spreader", buildingId: "ef_gas_spreader", offset: { x: 128, y: 0 }, machineCount: 1, recipeId: "ef_spread_acid" },
      ],
    };
    expect(getBlueprintEnvironmentWarning(withEmitter as never)).toBeUndefined();
    // 经 getBlueprintPlacementPreview 透出 environmentWarning
    let state = withTech(createEforgeInitialState(), "ef_t_wuling1", "ef_t_wuling2");
    state = place(state, "ef_core", 0, 0);
    const blueprint = {
      id: "bp_env_test",
      name: "灼铜测试",
      revision: 1,
      entities: [
        { key: "smelter", buildingId: "ef_smelter" as BuildingId, offset: { x: 0, y: 0 }, machineCount: 1, recipeId: "ef_smelt_burnt_copper" as RecipeId },
      ],
      belts: [],
    };
    state = { ...state, blueprints: [blueprint as never] };
    const preview = getBlueprintPlacementPreview(state, "bp_env_test", { x: 200, y: 200 });
    expect(preview.environmentWarning).toContain("酸气氛围");
  });
});
