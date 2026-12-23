/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "./index";
import { getVisibleBuildingIds, getVisibleConstructionIds, getVisibleItemIds, getVisibleRecipeIds, getVisibleTechnologyIds } from "./catalog";
import { createEforgeInitialState } from "./createInitialState";
import { getEforgeBaseSlots, isEforgeRules } from "../game/eforge/flags";
import { BUILDINGS, CONSTRUCTION, ITEMS, RECIPES, TECHNOLOGIES, TECHNOLOGY_LIST, getBeltSpeed } from "../game/content";
import { createInitialState } from "../game/engine";
import { exportGame, importGame, loadGame, migrateGame, saveGame } from "../game/storage";
import { EFORGE_BUILDINGS } from "./content/buildings";
import { EFORGE_ITEMS } from "./content/items";
import { EFORGE_RECIPES } from "./content/recipes";
import { EFORGE_TECHNOLOGIES } from "./content/technologies";
import { EFORGE_PACK_VERSION } from "./manifest";

describe("M1 · Eforge 内容替换层与新开局壳", () => {
  let legacyState: ReturnType<typeof createInitialState>;

  beforeEach(() => {
    resetEforgeBootstrapForTests();
    legacyState = createInitialState();
    expect(isEforgeRules()).toBe(false);
  });

  it("bootstrap 激活 eforge.core（v6 / exclusive）并把运行时目录裁成只剩 Eforge 内容", () => {
    const report = bootstrapEforgeContent();
    expect(report.catalogValid).toBe(true);
    expect(report.activePackIds).toEqual(["eforge.core"]);
    expect(report.blockedPackIds).toEqual([]);
    expect(isEforgeRules()).toBe(true);

    expect(Object.keys(ITEMS).sort()).toEqual(EFORGE_ITEMS.map((item) => item.id).sort());
    expect(Object.keys(BUILDINGS).sort()).toEqual(EFORGE_BUILDINGS.map((building) => building.id).sort());
    expect(Object.keys(RECIPES).sort()).toEqual(EFORGE_RECIPES.map((recipe) => recipe.id).sort());
    expect(TECHNOLOGY_LIST.map((tech) => tech.id).sort()).toEqual(EFORGE_TECHNOLOGIES.map((tech) => tech.id).sort());
    expect(Object.keys(TECHNOLOGIES).sort()).toEqual(EFORGE_TECHNOLOGIES.map((tech) => tech.id).sort());
    // 传送带：只保留 Mk.I / Mk.II，速度覆写为 30/min、60/min（0.5、1 件/秒）
    expect(CONSTRUCTION.map((entry) => String(entry.buildingId)).sort()).toEqual([
      "conveyor_belt_mk1",
      "conveyor_belt_mk2",
      ...EFORGE_BUILDINGS.map((building) => building.id),
    ].sort());
    expect(getBeltSpeed(1)).toBeCloseTo(0.5);
    expect(getBeltSpeed(2)).toBeCloseTo(1);
    expect(() => getBeltSpeed(3)).not.toThrow();
    expect(getBeltSpeed(3)).toBe(0);
  });

  it("getVisible* 只返回 eforge.core 的内容，legacy 模式下为空", () => {
    expect(getVisibleItemIds()).toEqual([]);
    expect(getVisibleBuildingIds()).toEqual([]);
    expect(getVisibleRecipeIds()).toEqual([]);
    expect(getVisibleTechnologyIds()).toEqual([]);
    expect(getVisibleConstructionIds()).toEqual([]);

    bootstrapEforgeContent();
    expect(getVisibleItemIds().sort()).toEqual(EFORGE_ITEMS.map((item) => item.id).sort());
    expect(getVisibleBuildingIds().sort()).toEqual(EFORGE_BUILDINGS.map((building) => building.id).sort());
    expect(getVisibleRecipeIds().sort()).toEqual(EFORGE_RECIPES.map((recipe) => recipe.id).sort());
    expect(getVisibleTechnologyIds().sort()).toEqual(EFORGE_TECHNOLOGIES.map((tech) => tech.id).sort());
    expect(getVisibleConstructionIds().sort()).toEqual([
      "conveyor_belt_mk1",
      "conveyor_belt_mk2",
      ...EFORGE_BUILDINGS.map((building) => building.id),
    ].sort());
    const all = JSON.stringify([ITEMS, BUILDINGS, RECIPES, TECHNOLOGIES, CONSTRUCTION]);
    for (const legacyId of ["iron_ore", "iron_ingot", "arc_smelter", "matrix_lab", "universe_matrix", "conveyor_belt_mk3"]) {
      expect(all.includes(`"${legacyId}"`), `legacy id leaked: ${legacyId}`).toBe(false);
    }
  });

  it("bootstrap 幂等；重复调用结果一致", () => {
    const first = bootstrapEforgeContent();
    const second = bootstrapEforgeContent();
    expect(second).toBe(first);
    expect(getVisibleItemIds()).toHaveLength(EFORGE_ITEMS.length);
  });

  it("eforge 新局：v48、无矿点实体、region 空态、只有 3 个基地槽位", () => {
    bootstrapEforgeContent();
    const state = createEforgeInitialState();
    expect(state.version).toBe(48);
    expect(state.entities).toEqual([]);
    expect(state.belts).toEqual([]);
    expect(state.eforge).toBeDefined();
    expect(state.eforge!.region).toEqual({ unlockedBaseSlots: 1, extractors: {}, links: [] });
    expect(state.eforge!.regionLevel).toBe(1);
    expect(state.eforge!.tokens).toBe(0);
    expect(state.research.completedTechIds).toEqual(["ef_t_basic"]);
    expect(state.tray).toEqual({ ef_originium_ore: 120, ef_amethyst_ore: 60, ef_blueiron_ore: 40, ef_iron_part: 100, ef_amethyst_part: 60, ef_crystal_shell: 20 });
    expect(state.planetTrays.home).toEqual({ ef_originium_ore: 120, ef_amethyst_ore: 60, ef_blueiron_ore: 40, ef_iron_part: 100, ef_amethyst_part: 60, ef_crystal_shell: 20 });
    expect(state.planetTrays.verdant).toEqual({});
    expect(state.planetTrays.prairie).toEqual({});
    expect(state.contentPacks).toEqual([{ id: "eforge.core", version: EFORGE_PACK_VERSION }]);
    expect(state.construction.ef_core).toBe(1);
    expect(state.construction.ef_heatpool).toBe(1);
    expect(state.construction.ef_smelter).toBe(2);
    expect(state.construction.conveyor_belt_mk1).toBe(20);
    // 基地槽位：只用 home / verdant / prairie 三个已有 PlanetId 槽位
    expect(getEforgeBaseSlots().map((slot) => slot.planetId)).toEqual(["home", "verdant", "prairie"]);
    expect(getEforgeBaseSlots().map((slot) => slot.slot)).toEqual(["home", "verdant", "prairie"]);
  });

  it("eforge 模式拒绝上游 v43–v47 存档，但接受自己的 v48 存档", () => {
    bootstrapEforgeContent();
    expect(legacyState.version).toBe(47);
    expect(migrateGame(legacyState)).toBeNull();
    const v43 = { ...legacyState, version: 43 };
    expect(migrateGame(v43)).toBeNull();

    const state = createEforgeInitialState();
    const migrated = migrateGame(JSON.parse(JSON.stringify(state)));
    expect(migrated?.version).toBe(48);
    expect(migrated?.eforge?.region.unlockedBaseSlots).toBe(1);
    expect(migrated?.contentPacks).toEqual([{ id: "eforge.core", version: EFORGE_PACK_VERSION }]);
  });

  it("eforge 存档写出/读回往返保留 eforge 段", () => {
    bootstrapEforgeContent();
    const state = createEforgeInitialState();
    state.eforge!.tokens = 42;
    state.eforge!.region.extractors.res_originium_1 = { siteId: "res_originium_1", buildingId: "ef_miner", enabled: true, progress: 0.25, buffer: 3 };
    state.eforge!.region.links.push({ id: "link_1", kind: "logistics", tier: 1, enabled: true, from: { kind: "site", siteId: "res_originium_1" }, to: { kind: "base", slot: "home", gateId: "gate_1" }, itemId: "ef_originium_ore", acc: 12345 });
    const result = saveGame(state);
    expect(result.success).toBe(true);
    const loaded = loadGame();
    expect(loaded?.state.version).toBe(48);
    expect(loaded?.state.eforge?.tokens).toBe(42);
    expect(loaded?.state.eforge?.region.links[0]).toMatchObject({ id: "link_1", itemId: "ef_originium_ore", acc: 12345 });
    expect(loaded?.state.eforge?.region.extractors.res_originium_1.buffer).toBe(3);
    const roundtrip = importGame(exportGame(state));
    expect(roundtrip?.version).toBe(48);
    expect(roundtrip?.eforge?.region.links[0]?.acc).toBe(12345);
  });
});
