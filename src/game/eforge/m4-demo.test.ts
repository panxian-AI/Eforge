import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import {
  advanceSimulation,
  isTechnologyCompleted,
  placeBuilding,
  selectTechnology,
  setEntityRecipe,
} from "../engine";
import { getRecipe, getRecipesForBuilding } from "../content";
import { isRecipeTechnologyAvailable } from "../contentRules";
import { getEforgePowerReadModel } from "./power";
import type { BuildingId, FactoryEntity, GameState, RecipeId, TechId } from "../types";

/**
 * M4 演示脚本（计划书 M4 验收「演示」）：
 * 1) 研发站「研究模式」消耗研究数据 → 研究并解锁「封装工艺」（ef_t_pack）；
 * 2) 源矿 → 源石粉末 + 紫晶矿 → 紫晶纤维 → 紫晶零件 → 低/中容谷地电池 → 热能池烧电池。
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
    research: { ...state.research, completedTechIds: [...new Set([...state.research.completedTechIds, ...(techIds as TechId[])])] },
  };
}

function entityByBuilding(state: GameState, buildingId: string, nth = 0): FactoryEntity {
  return state.entities.filter((entity) => String(entity.buildingId) === buildingId)[nth];
}

function entityById(state: GameState, entityId: string): FactoryEntity {
  return state.entities.find((entity) => entity.id === entityId)!;
}

function stockOf(map: object, itemId: string): number {
  return (map as Record<string, number | undefined>)[itemId] ?? 0;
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

/** 模拟玩家「从设备取出 → 放进另一台设备输入缓冲」。 */
function transfer(state: GameState, fromId: string, toId: string, itemId: string, amount: number): GameState {
  const from = entityById(state, fromId);
  const moved = Math.min(amount, stockOf(from.outputs, itemId));
  if (moved <= 0) return state;
  let next = patchOutputs(state, fromId, { [itemId]: stockOf(from.outputs, itemId) - moved });
  const to = entityById(next, toId);
  next = patchInputs(next, toId, { [itemId]: stockOf(to.inputs, itemId) + moved });
  return next;
}

describe("M4 演示：研究解锁封装工艺 + 电池生产链与热能池烧电池", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("研发站「研究模式」消耗研究数据推进科技：ef_t_pack 研究完成并解锁封装机配方", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_research", 300, 0);
    const lab = entityByBuilding(state, "ef_research");

    // 研究模式沿用上游 matrix_research 配方 id，挂在研发站下（独占裁剪后仍注册）
    expect(getRecipe("matrix_research" as RecipeId)?.buildingId).toBe("ef_research");
    // 科研协议配方不按 family 泛化给其它 assembler（配件机等只能选自己的配方）
    expect(getRecipesForBuilding("ef_research" as BuildingId).map((recipe) => recipe.id)).toContain("matrix_research");
    expect(getRecipesForBuilding("ef_parts" as BuildingId).map((recipe) => recipe.id)).not.toContain("matrix_research");
    expect(getRecipesForBuilding("ef_huntian" as BuildingId).map((recipe) => recipe.id)).not.toContain("matrix_research");
    state = setEntityRecipe(state, lab.id, "matrix_research" as RecipeId);
    expect(entityById(state, lab.id).recipeId).toBe("matrix_research");

    // 选中「封装工艺」（成本 基础研究数据 ×12）
    state = selectTechnology(state, "ef_t_pack" as TechId);
    expect(state.research.selectedTechId).toBe("ef_t_pack");
    state = patchInputs(state, lab.id, { ef_research_data_basic: 20 });

    // 3s/批，10s 完成 3 批：消耗 3 件基础数据，科技尚未完成
    const midway = advanceSimulation(state, 10);
    expect(stockOf(entityById(midway, lab.id).inputs, "ef_research_data_basic")).toBe(17);
    expect(stockOf(midway.research.progressByTech["ef_t_pack" as TechId] ?? {}, "ef_research_data_basic")).toBe(3);
    expect(isTechnologyCompleted(midway, "ef_t_pack" as TechId)).toBe(false);

    // 12 批 × 3s = 36s：40s 后完成，消耗 12 件，剩余 8 件
    const done = advanceSimulation(state, 40);
    expect(isTechnologyCompleted(done, "ef_t_pack" as TechId)).toBe(true);
    expect(done.research.completedTechIds).toContain("ef_t_pack");
    expect(done.research.selectedTechId).toBeNull();
    expect(stockOf(entityById(done, lab.id).inputs, "ef_research_data_basic")).toBe(8);
    // 解锁封装机配方（低/中容谷地电池）
    expect(isRecipeTechnologyAvailable(getRecipe("ef_pack_low_battery" as RecipeId)!, done.research.completedTechIds)).toBe(true);
    expect(isRecipeTechnologyAvailable(getRecipe("ef_pack_mid_battery" as RecipeId)!, done.research.completedTechIds)).toBe(true);
  });

  it("演示脚本：源矿→源石粉末 + 紫晶矿→紫晶纤维→紫晶零件 → 低容谷地电池 → 热能池烧电池", () => {
    let state = withTech(place(createEforgeInitialState(), "ef_core", 0, 0), "ef_t_basic", "ef_t_parts", "ef_t_pack");
    state = place(state, "ef_smelter", 300, 0);
    state = place(state, "ef_crusher", 600, 0);
    state = place(state, "ef_parts", 900, 0);
    state = place(state, "ef_packager", 1200, 0);
    const smelter = entityByBuilding(state, "ef_smelter");
    const crusher = entityByBuilding(state, "ef_crusher");
    const parts = entityByBuilding(state, "ef_parts");
    const packager = entityByBuilding(state, "ef_packager");

    state = setEntityRecipe(state, smelter.id, "ef_smelt_amethyst_fiber" as RecipeId);
    state = setEntityRecipe(state, crusher.id, "ef_crush_originium_powder" as RecipeId);
    state = setEntityRecipe(state, parts.id, "ef_parts_amethyst" as RecipeId);
    state = setEntityRecipe(state, packager.id, "ef_pack_low_battery" as RecipeId);
    state = patchInputs(state, smelter.id, { ef_amethyst_ore: 200 });
    state = patchInputs(state, crusher.id, { ef_originium_ore: 400 });

    // ① 20s：精炼炉 紫晶矿→紫晶纤维 ×10；粉碎机 源矿→源石粉末 ×10
    const first = advanceSimulation(state, 20);
    expect(stockOf(entityById(first, smelter.id).outputs, "ef_amethyst_fiber")).toBe(10);
    expect(stockOf(entityById(first, crusher.id).outputs, "ef_originium_powder")).toBe(10);

    // ② 取纤维进配件机、取粉末进封装机输入，再跑 40s：配件机产出 紫晶零件 ×10
    let middle = transfer(first, smelter.id, parts.id, "ef_amethyst_fiber", 10);
    middle = transfer(middle, crusher.id, packager.id, "ef_originium_powder", 10);
    const second = advanceSimulation(middle, 40);
    expect(stockOf(entityById(second, parts.id).outputs, "ef_amethyst_part")).toBe(10);

    // ③ 取零件与粉末进封装机：10s/批（5 零件 + 10 粉末 → 1 低容电池），跑 60s 产出 ≥1 节
    let packed = transfer(second, parts.id, packager.id, "ef_amethyst_part", 10);
    packed = transfer(packed, crusher.id, packager.id, "ef_originium_powder", 10);
    const third = advanceSimulation(packed, 60);
    expect(stockOf(entityById(third, packager.id).outputs, "ef_low_battery")).toBeGreaterThanOrEqual(1);

    // ④ 热能池烧电池：再并 50 台精炼炉（250 kW），总需求 300 kW > 核心 200 kW → 热能池烧低容电池出力 100 kW
    let burning = place(third, "ef_heatpool", 1400, 0);
    burning = place(burning, "ef_smelter", 300, 600, 50);
    const extraSmelter = entityByBuilding(burning, "ef_smelter", 1);
    burning = patchInputs(burning, extraSmelter.id, { ef_blueiron_ore: 5000 });
    const heatpool = entityByBuilding(burning, "ef_heatpool");
    burning = patchInputs(burning, heatpool.id, { ef_low_battery: 2 });
    const model = getEforgePowerReadModel(burning, "home");
    // 核心 200 kW 先供基础负载，剩余需求由热能池烧低容电池补足（额定 220 kW）
    const expectedOut = Math.min(220, model.plan.demandKw - 200);
    expect(expectedOut).toBeGreaterThan(40);
    expect(model.plan.powerOutputByEntity.get(heatpool.id)).toBeCloseTo(expectedOut, 1);

    const fourth = advanceSimulation(burning, 1);
    const hpAfter = entityById(fourth, heatpool.id);
    expect(hpAfter.fuelItemId).toBe("ef_low_battery");
    expect(stockOf(hpAfter.inputs, "ef_low_battery")).toBe(1);
    // 烧掉 1 秒：expectedOut kW × 1s / 1000 MJ，低容电池 8.8 MJ → 余量递减
    expect(hpAfter.fuelRemainingMj).toBeCloseTo(8.8 - expectedOut / 1000, 3);
    expect(hpAfter.powerOutputKw).toBeCloseTo(expectedOut, 1);
  });

  it("中容谷地电池：蓝铁块 → 铁制零件 + 源石粉末 → 中容电池", () => {
    let state = withTech(place(createEforgeInitialState(), "ef_core", 0, 0), "ef_t_basic", "ef_t_parts", "ef_t_pack");
    state = place(state, "ef_smelter", 300, 0);
    state = place(state, "ef_crusher", 600, 0);
    state = place(state, "ef_parts", 900, 0);
    state = place(state, "ef_packager", 1200, 0);
    const smelter = entityByBuilding(state, "ef_smelter");
    const crusher = entityByBuilding(state, "ef_crusher");
    const parts = entityByBuilding(state, "ef_parts");
    const packager = entityByBuilding(state, "ef_packager");
    state = setEntityRecipe(state, smelter.id, "ef_smelt_blueiron_ingot" as RecipeId);
    state = setEntityRecipe(state, crusher.id, "ef_crush_originium_powder" as RecipeId);
    state = setEntityRecipe(state, parts.id, "ef_parts_iron" as RecipeId);
    state = setEntityRecipe(state, packager.id, "ef_pack_mid_battery" as RecipeId);
    state = patchInputs(state, smelter.id, { ef_blueiron_ore: 200 });
    state = patchInputs(state, crusher.id, { ef_originium_ore: 400 });
    // 26s：精炼炉 13 蓝铁块；粉碎机 13 源石粉末
    const first = advanceSimulation(state, 26);
    expect(stockOf(entityById(first, smelter.id).outputs, "ef_blueiron_ingot")).toBeGreaterThanOrEqual(12);
    let moved = transfer(first, smelter.id, parts.id, "ef_blueiron_ingot", 12);
    moved = transfer(moved, crusher.id, packager.id, "ef_originium_powder", 15);
    // 24s：配件机 12 蓝铁块 → 12 铁制零件
    const second = advanceSimulation(moved, 24);
    expect(stockOf(entityById(second, parts.id).outputs, "ef_iron_part")).toBeGreaterThanOrEqual(10);
    let packed = transfer(second, parts.id, packager.id, "ef_iron_part", 10);
    packed = transfer(packed, crusher.id, packager.id, "ef_originium_powder", 5);
    // 10s/批（10 铁制零件 + 15 源石粉末 → 1 中容电池），跑 30s 产出 ≥1 节
    const third = advanceSimulation(packed, 30);
    expect(stockOf(entityById(third, packager.id).outputs, "ef_mid_battery")).toBeGreaterThanOrEqual(1);
  });
});
