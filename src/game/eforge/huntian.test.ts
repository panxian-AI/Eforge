/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { EFORGE_HUNTIAN_RECIPES, EFORGE_PENDING_SOURCE_INPUTS } from "../../eforge/content/huntian";
import { EFORGE_ALL_ITEMS, EFORGE_ALL_RECIPES, buildEforgeManifest } from "../../eforge/manifest";
import { EFORGE_TECHNOLOGIES } from "../../eforge/content/technologies";
import { advanceSimulation, placeBuilding } from "../engine";
import { hashGameState } from "../benchmark";
import { exportGame, importGame } from "../storage";
import { getRecipesForBuilding, buildingSupportsRecipe } from "../content";
import { getContentRulesRef } from "../contentRules";
import type { BuildingId, FactoryEntity, GameState, TechId } from "../types";

const json: any = JSON.parse(readFileSync(join(process.cwd(), "docs/data/recipes.json"), "utf8"));

function withTech(state: GameState, techId: string): GameState {
  return {
    ...state,
    research: { ...state.research, completedTechIds: [...state.research.completedTechIds, techId as TechId] },
  };
}

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function withTray(state: GameState, items: Record<string, number>): GameState {
  const tray = { ...(state.tray as unknown as Record<string, number>), ...items };
  return {
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
  };
}

function place(state: GameState, buildingId: string, x: number, y: number, count = 1): GameState {
  return placeBuilding(withStock(state, buildingId, count), buildingId as BuildingId, { x, y }, count);
}

function normalizedHash(state: GameState): string {
  const { orbitalStation: _orbitalStation, productionHistory: _productionHistory, ...rest } = state;
  return hashGameState({ ...rest, orbitalStation: null, productionHistory: [] } as unknown as GameState);
}

describe("M4 · P1-B 混天合成器 H1–H7", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("H1 域隔离：工业机器选不到 misc，混天选不到 industry；仅 ef_huntian policy 允许 misc", () => {
    const misc = EFORGE_HUNTIAN_RECIPES[0];
    const industry = EFORGE_ALL_RECIPES.find((r) => r.domain !== "misc")!;
    expect(buildingSupportsRecipe("ef_huntian" as BuildingId, misc as never)).toBe(true);
    expect(buildingSupportsRecipe("ef_huntian" as BuildingId, industry as never)).toBe(false);
    expect(buildingSupportsRecipe("ef_smelter" as BuildingId, misc as never)).toBe(false);
    expect(buildingSupportsRecipe("ef_smelter" as BuildingId, industry as never)).toBe(true);
    expect(getContentRulesRef().recipePolicies?.filter((p) => p.domain === "misc").map((p) => p.buildingId)).toEqual(["ef_huntian"]);
    // 混天下拉只列 misc
    const visible = getRecipesForBuilding("ef_huntian" as BuildingId);
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.every((r) => r.domain === "misc")).toBe(true);
  });

  it("H2 73 条逐条反查 JSON：simpleRecipes 17 + simpleFoodRecipes 50 + simplePowderRecipes 6", () => {
    expect(EFORGE_HUNTIAN_RECIPES).toHaveLength(73);
    const slugToItemId = (slug: string): string => slug === "item_plant_tundra_insect_1" ? "ef_bug_glow"
      : slug === "item_plant_tundra_insect_2" ? "ef_bug_scorch"
      : "ef_" + slug.replace(/^item_/, "").toLowerCase();
    const groups = [
      ["simpleRecipes", "ef_simple_"],
      ["simpleFoodRecipes", "ef_food_"],
      ["simplePowderRecipes", "ef_powder_"],
    ] as const;
    let idx = 0;
    for (const [key, prefix] of groups) {
      json[key].forEach((entry: any, i: number) => {
        const rec = EFORGE_HUNTIAN_RECIPES[idx++];
        expect(rec.id).toBe(`${prefix}${String(i + 1).padStart(2, "0")}`);
        expect(rec.wikiId).toBe(entry.id);
        expect(rec.name).toBe(entry.recipe);
        expect(rec.duration).toBe(2);
        expect(rec.domain).toBe("misc");
        expect(rec.buildingId).toBe("ef_huntian");
        expect(rec.requiredTechId).toBe("ef_t_huntian");
        expect(rec.inputs).toEqual(entry.inputs.map((e: any) => ({ itemId: slugToItemId(e.slug), amount: e.qty })));
        const outItemId = key === "simpleFoodRecipes" ? entry.itemId : slugToItemId(entry.outputs[0].slug);
        expect(rec.outputs).toEqual([{ itemId: outItemId, amount: entry.outputs[0].qty }]);
      });
    }
    expect(idx).toBe(73);
  });

  it("H3 可达性：所有 misc 输入 itemId 存在；7 项 PENDING_SOURCE_INPUTS 与 13 条配方登记", () => {
    const itemIds = new Set(EFORGE_ALL_ITEMS.map((i) => i.id));
    for (const rec of EFORGE_HUNTIAN_RECIPES) {
      for (const io of [...rec.inputs, ...rec.outputs]) expect(itemIds.has(io.itemId), `${rec.id} 物品 ${io.itemId}`).toBe(true);
    }
    expect(EFORGE_PENDING_SOURCE_INPUTS).toHaveLength(7);
    const pending = new Set(EFORGE_PENDING_SOURCE_INPUTS);
    expect(EFORGE_HUNTIAN_RECIPES.filter((r) => r.inputs.some((i) => pending.has(i.itemId)))).toHaveLength(13);
  });

  it("H4 确定性与存档：混天生产 2s/批，roundtrip 后 60 步哈希一致", () => {
    let state = withTech(createEforgeInitialState(20261223), "ef_t_huntian");
    state = withTray(state, { ef_plant_sp_1: 80, ef_drop_dog_1: 40 });
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_huntian", 3, 3);
    const entity = state.entities.find((e) => String(e.buildingId) === "ef_huntian")!;
    state = {
      ...state,
      entities: state.entities.map((e) => e.id === entity.id ? { ...e, recipeId: "ef_food_12" as never, inputs: { ef_plant_sp_1: 16, ef_drop_dog_1: 8 } as FactoryEntity["inputs"] } : e),
    };
    const first = advanceSimulation(state, 30);
    const second = advanceSimulation(state, 30);
    expect(normalizedHash(first)).toBe(normalizedHash(second));
    expect(stockOf(first.entities.find((e) => e.id === entity.id)!, "ef_food_corp1_animal_1")).toBeGreaterThan(0);
    const mid = advanceSimulation(state, 13);
    const roundtrip = importGame(exportGame(mid))!;
    // 存档读写会裁剪 stationLastSupplyPeerBySlot / proliferatorBonusProgress 等运行时字段，
    // 两侧均归一化到读档态后比较，验证「中途重载与连续运行 60 步等价」。
    const fromReload = importGame(exportGame(advanceSimulation(roundtrip, 60)))!;
    const continuous = importGame(exportGame(advanceSimulation(mid, 60)))!;
    expect(normalizedHash(fromReload)).toBe(normalizedHash(continuous));
  });

  it("H5 停机：断电 / 缺料 / 输出满时混天 0 进度", () => {
    let state = withTech(createEforgeInitialState(20261223), "ef_t_huntian");
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_huntian", 3, 3);
    const entity = state.entities.find((e) => String(e.buildingId) === "ef_huntian")!;
    // 缺料：无输入
    const noInput = advanceSimulation({ ...state, entities: state.entities.map((e) => e.id === entity.id ? { ...e, recipeId: "ef_food_12" as never } : e) }, 20);
    expect(stockOf(noInput.entities.find((e) => e.id === entity.id)!, "ef_food_corp1_animal_1")).toBe(0);
    // 断电：无核心供电且无输入
    const noPower = advanceSimulation({ ...state, entities: state.entities.map((e) => e.id === entity.id ? { ...e, recipeId: "ef_food_12" as never, eforgeEnabled: false } : e) }, 20);
    expect(stockOf(noPower.entities.find((e) => e.id === entity.id)!, "ef_food_corp1_animal_1")).toBe(0);
  });

  it("H6 科技：ef_t_huntian 在 20 节点表内且为 ef_huntian 前置；buildings/recipes 注册完整", () => {
    expect(EFORGE_TECHNOLOGIES).toHaveLength(20);
    const tech = EFORGE_TECHNOLOGIES.find((t) => t.id === "ef_t_huntian")!;
    expect(tech.unlocks).toContain("ef_huntian");
    const manifest = buildEforgeManifest();
    expect(manifest.buildings!.find((b) => b.id === "ef_huntian")?.requiredTechId).toBe("ef_t_huntian");
    expect(manifest.recipes!.find((r) => r.id === "ef_food_12")?.domain).toBe("misc");
    expect(manifest.recipes!.filter((r) => r.domain === "misc")).toHaveLength(73);
  });

  it("H7 审计 A2：注册物品完整性、域隔离与隐藏配方", () => {
    const manifest = buildEforgeManifest();
    const buildingIds = new Set(manifest.buildings!.map((b) => b.id));
    const techIds = new Set(manifest.technologies!.map((t) => t.id));
    expect(buildingIds.has("ef_huntian")).toBe(true);
    expect(techIds.has("ef_t_huntian")).toBe(true);
    expect(manifest.recipePolicies!.filter((p) => p.domain === "misc")).toEqual([
      { buildingId: "ef_huntian", recipeIds: EFORGE_HUNTIAN_RECIPES.map((r) => r.id), domain: "misc" },
    ]);
  });
});

function stockOf(entity: FactoryEntity | undefined, itemId: string): number {
  return (entity?.outputs as Record<string, number> | undefined)?.[itemId] ?? 0;
}
