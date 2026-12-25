import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { buildEforgeManifest } from "../../eforge/manifest";
import { EFORGE_BUILDINGS } from "../../eforge/content/buildings";
import { connectBelt, placeBuilding, setEntityRecipe } from "../engine";
import { getRecipesForBuilding } from "../content";
import type { BuildingId, GameState, ItemId, RecipeId, TechId } from "../types";

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function place(state: GameState, buildingId: string, x: number, y: number): GameState {
  return placeBuilding(withStock(state, buildingId, 1), buildingId as BuildingId, { x, y }, 1);
}

function withTech(state: GameState, ...techIds: string[]): GameState {
  return {
    ...state,
    research: { ...state.research, completedTechIds: [...new Set([...state.research.completedTechIds, ...(techIds as TechId[])])] },
  };
}

function entityByBuilding(state: GameState, buildingId: string): GameState["entities"][number] {
  return state.entities.find((entity) => String(entity.buildingId) === buildingId)!;
}

describe("Eforge 机器配方隔离（精炼炉/粉碎机/研发站）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("同 family 多台机器各自声明 recipePolicies，避免按 family 继承全部配方", () => {
    const manifest = buildEforgeManifest();
    const policies = new Set((manifest.recipePolicies ?? []).map((policy) => policy.buildingId));
    for (const building of EFORGE_BUILDINGS) {
      if (building.kind !== "machine" || !building.family) continue;
      const siblings = EFORGE_BUILDINGS.filter((other) => other.kind === "machine" && other.family === building.family);
      if (siblings.length > 1) expect(policies.has(building.id), `${building.id} 缺少 recipePolicies`).toBe(true);
    }
  });

  it("精炼炉与粉碎机只看到各自配方，新建设备默认落在自己的第一个配方", () => {
    const smelt = getRecipesForBuilding("ef_smelter" as BuildingId).map((recipe) => recipe.id);
    const crush = getRecipesForBuilding("ef_crusher" as BuildingId).map((recipe) => recipe.id);
    expect(smelt).toContain("ef_smelt_blueiron_ingot");
    expect(smelt.some((id) => id.startsWith("ef_crush_"))).toBe(false);
    expect(crush).toContain("ef_crush_originium_powder");
    expect(crush.some((id) => id.startsWith("ef_smelt_"))).toBe(false);

    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_crusher", 300, 0);
    state = place(state, "ef_smelter", 600, 0);
    expect(entityByBuilding(state, "ef_crusher").recipeId).toBe("ef_crush_originium_powder");
    expect(entityByBuilding(state, "ef_smelter").recipeId).toBe("ef_smelt_blueiron_ingot");
  });

  it.each([
    ["ef_research_basic", "ef_research_data_basic"],
    ["ef_research_advanced", "ef_research_data_advanced"],
    ["ef_research_precision", "ef_research_data_precision"],
  ])("研发站研究模式下接入手动研究数据（%s），不自动切换配方", (feederRecipeId, itemId) => {
    let state = place(withTech(createEforgeInitialState(), "ef_t_basic"), "ef_core", 0, 0);
    state = place(state, "ef_research", -300, 0);
    state = place(state, "ef_research", 300, 0);
    const labs = state.entities.filter((entity) => String(entity.buildingId) === "ef_research");
    expect(labs).toHaveLength(2);
    const [feeder, researcher] = labs;
    expect(researcher.recipeId).toBe("matrix_research");

    state = setEntityRecipe(state, feeder.id, feederRecipeId as RecipeId);
    expect(state.entities.find((entity) => entity.id === feeder.id)!.recipeId).toBe(feederRecipeId);
    state = connectBelt(state, feeder.id, researcher.id, itemId as ItemId);
    expect(state.entities.find((entity) => entity.id === researcher.id)!.recipeId).toBe("matrix_research");
  });
});
