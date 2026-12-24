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
  createEnvironmentRuntime,
  envLevelAt,
  formatEnvironmentMissing,
  getEntityEnvironmentPoint,
  getEnvironmentRules,
  type EnvironmentRuntime,
} from "./environment";
import {
  createRegionLink,
  getSiteExtractorDemandKw,
  placeExtractor,
} from "./region";
import type { BuildingId, FactoryEntity, GameState, RecipeId, TechId } from "../types";

/**
 * M6 演示脚本（计划书 M6 验收「演示」）：
 * 天有洪炉（稳定碳块+清水→息壤）→ 反应池 R1（息壤+清水→液化息壤）→ 液气转化机（液化息壤→酸气+息壤气）
 * → 气体散布机耗酸气建立酸气氛围 → 区域图赤铜矿点建水驱矿机（0 kW 自供能）→ 接入港物流干线回基地
 * → 精炼炉液体模式 S11（赤铜矿→赤铜块）→ 酸气氛围内 S12 出灼铜块；
 * 关掉散布机 1 步后 S12 停机并提示「环境不足：需要 酸气氛围 ≥1，当前 0」；恢复供气自动复工；
 * 两台散布机覆盖重叠处等级到 2，拆一台回 1。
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

function withTray(state: GameState, items: Record<string, number>): GameState {
  const tray = { ...(state.tray as unknown as Record<string, number>), ...items };
  return {
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
  };
}

function stockOf(map: object, itemId: string): number {
  return (map as Record<string, number | undefined>)[itemId] ?? 0;
}

function entityByBuilding(state: GameState, buildingId: string, nth = 0): FactoryEntity {
  return state.entities.filter((entity) => String(entity.buildingId) === buildingId)[nth];
}

function entityById(state: GameState, entityId: string): FactoryEntity {
  return state.entities.find((entity) => entity.id === entityId)!;
}

function patchInputs(state: GameState, entityId: string, patch: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId
      ? { ...entity, inputs: { ...entity.inputs, ...patch } as FactoryEntity["inputs"] }
      : entity),
  };
}

function patchOutputs(state: GameState, entityId: string, patch: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId
      ? { ...entity, outputs: { ...entity.outputs, ...patch } as FactoryEntity["outputs"] }
      : entity),
  };
}

/** 模拟玩家「从设备/接入港取出 → 放进另一台设备输入缓冲」。 */
function transfer(state: GameState, fromId: string, toId: string, itemId: string, amount: number): GameState {
  const from = entityById(state, fromId);
  const moved = Math.min(amount, stockOf(from.outputs, itemId));
  if (moved <= 0) return state;
  let next = patchOutputs(state, fromId, { [itemId]: stockOf(from.outputs, itemId) - moved });
  const to = entityById(next, toId);
  next = patchInputs(next, toId, { [itemId]: stockOf(to.inputs, itemId) + moved });
  return next;
}

/** 单步推进并复用同一个 EnvironmentRuntime（模拟产品长驻 runtime 跨 tick）。 */
function run(state: GameState, environment: EnvironmentRuntime, seconds: number): GameState {
  const session = createSimulationAdvanceSession(state, seconds, { environment });
  advanceSimulationSession(session, Number.MAX_SAFE_INTEGER);
  return completeSimulationAdvanceSession(session);
}

describe("M6 演示：酸气氛围链 + 武陵二期赤铜线（水驱矿机 0 kW 自供能）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  afterEach(() => {
    resetEforgeBootstrapForTests();
  });

  it("洪炉→反应池→液气转化→散布机→水驱矿机→S11 赤铜块→S12 灼铜块；断供 1 步停机、恢复复工、双机叠 2 拆回 1", () => {
    const environment = createEnvironmentRuntime();
    const rules = getEnvironmentRules()!;

    let state = withTech(createEforgeInitialState(), "ef_t_basic", "ef_t_wuling1", "ef_t_wuling2");
    state = withTray(state, { ef_iron_part: 100, ef_amethyst_part: 100 });
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_xiran_oven", 400, 0);
    state = place(state, "ef_reactor", 640, 0);
    state = place(state, "ef_conv_lg", 880, 0);
    state = place(state, "ef_gas_spreader", 1120, 0);
    state = place(state, "ef_smelter", 640, 220); // S11：精炼炉液体模式
    state = place(state, "ef_smelter", 1120, 240); // S12：酸气氛围下灼铜
    state = place(state, "ef_gate", 320, 420);

    const oven = entityByBuilding(state, "ef_xiran_oven");
    const reactor = entityByBuilding(state, "ef_reactor");
    const conv = entityByBuilding(state, "ef_conv_lg");
    const spreader1 = entityByBuilding(state, "ef_gas_spreader");
    const s11 = entityByBuilding(state, "ef_smelter", 0);
    const s12 = entityByBuilding(state, "ef_smelter", 1);
    const gate = entityByBuilding(state, "ef_gate");

    // 区域图：赤铜矿点 A 建水驱矿机（0 kW、自供能，无需电力线），物流干线 Mk.I 进基地接入港
    state = placeExtractor(state, "res_copper_1", "ef_miner_water");
    expect(state.eforge!.region.extractors.res_copper_1?.buildingId).toBe("ef_miner_water");
    expect(getSiteExtractorDemandKw(state, "res_copper_1")).toBe(0);
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId: "res_copper_1" },
      to: { kind: "base", slot: "home", gateId: gate.id },
      itemId: "ef_copper_ore",
    });
    expect(state.eforge!.region.links).toHaveLength(1);

    state = setEntityRecipe(state, oven.id, "ef_oven_xiranite" as RecipeId);
    state = setEntityRecipe(state, reactor.id, "ef_react_r1" as RecipeId);
    state = setEntityRecipe(state, conv.id, "ef_conv_liquid_xiranite" as RecipeId);
    state = setEntityRecipe(state, spreader1.id, "ef_spread_acid" as RecipeId);
    state = setEntityRecipe(state, s11.id, "ef_smelt_copper_nugget" as RecipeId);
    state = setEntityRecipe(state, s12.id, "ef_smelt_burnt_copper" as RecipeId);
    state = patchInputs(state, oven.id, { ef_carbon_enr: 20, ef_water: 10 });
    state = patchInputs(state, reactor.id, { ef_water: 10 });

    // ① 20s：洪炉 10 批 稳定碳块×2 + 清水×1 → 息壤×10；区域水驱矿机同时产出赤铜矿 → 接入港
    state = run(state, environment, 20);
    expect(stockOf(entityById(state, oven.id).outputs, "ef_xiranite_powder")).toBe(10);
    expect(stockOf(entityById(state, gate.id).outputs, "ef_copper_ore")).toBeGreaterThan(0);
    // 此时尚无酸气氛围：S12 被环境约束拦下（不推进、记录缺失）
    expect(environment.activeKey).toBe("");
    expect(environment.insufficientByEntity.get(s12.id)).toEqual([{ factor: "acid", need: 1, have: 0 }]);

    // ② 反应池 R1：息壤×10 + 清水×10 → 液化息壤×10（2s/批，20s）
    state = transfer(state, oven.id, reactor.id, "ef_xiranite_powder", 10);
    state = run(state, environment, 20);
    expect(stockOf(entityById(state, reactor.id).outputs, "ef_liquid_xiranite")).toBe(10);

    // ③ 液气转化机：液化息壤×10 → 酸气×4 + 息壤气×16（10s/批；输出容量 20 封顶，40s 产出 4 批）
    state = transfer(state, reactor.id, conv.id, "ef_liquid_xiranite", 10);
    state = run(state, environment, 40);
    expect(stockOf(entityById(state, conv.id).outputs, "ef_gas_acid")).toBe(4);
    expect(stockOf(entityById(state, conv.id).outputs, "ef_gas_xiranite")).toBe(16);
    // 40s 内矿机持续推进：赤铜矿累计入港 ≥ 10
    expect(stockOf(entityById(state, gate.id).outputs, "ef_copper_ore")).toBeGreaterThanOrEqual(10);

    // ④ 接入港赤铜矿 → S11 精炼炉（液体模式 S11：赤铜矿→赤铜块，2s/批），20s 出 10 个赤铜块
    state = transfer(state, gate.id, s11.id, "ef_copper_ore", 10);
    state = run(state, environment, 20);
    expect(stockOf(entityById(state, s11.id).outputs, "ef_copper_nugget")).toBe(10);

    // ⑤ 赤铜块 + 酸气 → S12 灼铜块：先把散布机酸气×2、S12 酸气×2 送上
    state = transfer(state, conv.id, spreader1.id, "ef_gas_acid", 2);
    state = transfer(state, conv.id, s12.id, "ef_gas_acid", 2);
    state = transfer(state, s11.id, s12.id, "ef_copper_nugget", 8);
    // 1 步延迟：步末散布机记为活跃、下一步生效
    state = run(state, environment, 1);
    expect(environment.activeKey).toBe(spreader1.id);
    // 再 9s：氛围覆盖内 S12 产出 2 个灼铜块（4s/批）；S12 中心等级 = 1
    state = run(state, environment, 9);
    const s12Center = getEntityEnvironmentPoint(entityById(state, s12.id));
    expect(envLevelAt(environment, rules, "home", "acid", s12Center.x, s12Center.y)).toBe(1);
    expect(stockOf(entityById(state, s12.id).outputs, "ef_copper_enr2")).toBe(2);
    expect(environment.insufficientByEntity.size).toBe(0);

    // ⑥ 关掉散布机（酸气断供）：1 步后失去氛围，S12 停机并提示环境不足
    state = patchInputs(state, spreader1.id, { ef_gas_acid: 0 });
    state = run(state, environment, 1);
    expect(environment.activeKey).toBe("");
    state = run(state, environment, 1);
    const missing = environment.insufficientByEntity.get(s12.id);
    expect(missing).toEqual([{ factor: "acid", need: 1, have: 0 }]);
    const factorNames: Record<string, string> = {};
    for (const factor of rules.factors) factorNames[factor.id] = factor.name;
    expect(`环境不足：${formatEnvironmentMissing(missing!, factorNames)}`).toBe("环境不足：需要 酸气氛围 ≥1，当前 0");
    const frozen = stockOf(entityById(state, s12.id).outputs, "ef_copper_enr2");
    expect(frozen).toBe(2);
    state = run(state, environment, 3);
    expect(stockOf(entityById(state, s12.id).outputs, "ef_copper_enr2")).toBe(frozen);

    // ⑦ 恢复供气（散布机 + S12 酸气补回）：1 步后散布机重新活跃，S12 自动复工
    state = patchInputs(state, spreader1.id, { ef_gas_acid: 2 });
    state = patchInputs(state, s12.id, { ef_gas_acid: 6 });
    state = run(state, environment, 1);
    expect(environment.activeKey).toBe(spreader1.id);
    state = run(state, environment, 8);
    expect(stockOf(entityById(state, s12.id).outputs, "ef_copper_enr2")).toBeGreaterThan(frozen);
    expect(environment.insufficientByEntity.size).toBe(0);

    // ⑧ 两台散布机覆盖重叠 → 等级到 2；拆一台回 1
    state = place(state, "ef_gas_spreader", 1120, 460);
    const spreader2 = entityByBuilding(state, "ef_gas_spreader", 1);
    state = setEntityRecipe(state, spreader2.id, "ef_spread_acid" as RecipeId);
    state = patchInputs(state, spreader2.id, { ef_gas_acid: 2 });
    state = run(state, environment, 4);
    const overlapCenter = getEntityEnvironmentPoint(entityById(state, s12.id));
    expect(envLevelAt(environment, rules, "home", "acid", overlapCenter.x, overlapCenter.y)).toBe(2);
    expect(environment.activeKey).toBe([spreader1.id, spreader2.id].sort().join(","));
    const beforeRemove = stockOf(entityById(state, s12.id).outputs, "ef_copper_enr2");
    // 拆掉第二台散布机
    state = {
      ...state,
      entities: state.entities.filter((entity) => entity.id !== spreader2.id),
    };
    state = run(state, environment, 4);
    expect(envLevelAt(environment, rules, "home", "acid", overlapCenter.x, overlapCenter.y)).toBe(1);
    expect(environment.activeKey).toBe(spreader1.id);
    expect(stockOf(entityById(state, s12.id).outputs, "ef_copper_enr2")).toBeGreaterThan(beforeRemove);
  });
});
