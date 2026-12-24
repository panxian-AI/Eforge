import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildEforgeManifest, EFORGE_ALL_ITEMS, EFORGE_ALL_RECIPES, EFORGE_RESEARCH_ITEMS } from "./manifest";
import { EFORGE_ITEMS, EFORGE_PENDING_SOURCE_ITEMS, EFORGE_MISC_DERIVED_ITEMS } from "./content/items";
import { EFORGE_FOOD_ITEMS, EFORGE_HUNTIAN_RECIPES, EFORGE_PENDING_SOURCE_INPUTS } from "./content/huntian";
import { EFORGE_BUILDINGS } from "./content/buildings";
import { EFORGE_RECIPES } from "./content/recipes";
import { EFORGE_TECHNOLOGIES } from "./content/technologies";
import {
  EFORGE_REGION_RULES,
  EFORGE_CREATURE_ZONES,
  EFORGE_FAUNA_DROPS,
  EFORGE_NON_FAUNA_DROP_IDS,
  EFORGE_FORAGE_SPECIES,
  EFORGE_FORAGE_SPOTS,
} from "./content/region";
import { validateContentPack } from "../game/mods";

const root = process.cwd();
const json: any = JSON.parse(readFileSync(join(root, "docs/data/recipes.json"), "utf8"));
const placeholderList = readFileSync(join(root, "docs/eforge/placeholder-list.md"), "utf8");
const sourcesDoc = readFileSync(join(root, "docs/eforge/sources.md"), "utf8");

const allItemIds = new Set(EFORGE_ALL_ITEMS.map((item) => item.id));
const allBuildingIds = new Set(EFORGE_BUILDINGS.map((b) => b.id));
const allTechIds = new Set(EFORGE_TECHNOLOGIES.map((t) => t.id));
const allRecipeIds = new Set(EFORGE_ALL_RECIPES.map((r) => r.id));
const zoneItemIds = new Set<string>([
  ...EFORGE_FAUNA_DROPS.map((d) => d.id),
  "ef_bug_glow",
  "ef_bug_scorch",
]);

/** 闭包可达性：从开局物资出发，按已解锁配方反复展开。 */
function closureReachable(allowedTechIds: Set<string>): Set<string> {
  // 前置传递闭包：任何已解锁科技的前置链都含初始 ef_t_basic。
  const techs = new Set<string>(allowedTechIds);
  let changedTechs = true;
  while (changedTechs) {
    changedTechs = false;
    for (const t of EFORGE_TECHNOLOGIES) {
      if (techs.has(t.id) && t.prerequisites.some((p) => !techs.has(p))) {
        for (const p of t.prerequisites) techs.add(p);
        changedTechs = true;
      }
    }
  }
  const reachable = new Set<string>(["ef_originium_ore", "ef_amethyst_ore", "ef_blueiron_ore", "ef_iron_part", "ef_amethyst_part", "ef_crystal_shell"]);
  // 区域图资源点 / 聚集区 / 野采点的产出均可作为初始来源（不依赖配方）
  for (const node of EFORGE_REGION_RULES.nodes) {
    if (node.resource) reachable.add(node.resource);
  }
  for (const table of Object.values(EFORGE_CREATURE_ZONES)) {
    for (const row of table.table) reachable.add(row.itemId);
  }
  for (const species of EFORGE_FORAGE_SPECIES) reachable.add(species.itemId);
  let changed = true;
  while (changed) {
    changed = false;
    for (const recipe of EFORGE_ALL_RECIPES) {
      if (recipe.requiredTechId && !techs.has(recipe.requiredTechId)) continue;
      if (recipe.inputs.every((input) => reachable.has(input.itemId))) {
        for (const output of recipe.outputs) {
          if (!reachable.has(output.itemId)) { reachable.add(output.itemId); changed = true; }
        }
      }
    }
  }
  return reachable;
}

describe("§8.1 内容审计（每次扩数据必绿）", () => {
  it("1. ID 闭合：配方/设备/科技/物品/输入输出/链接/区域引用全部存在，无重复、无核心 id 冲突", () => {
    const validation = validateContentPack(buildEforgeManifest());
    expect(validation.issues.filter((issue) => issue.severity === "error")).toEqual([]);
    expect(EFORGE_ALL_ITEMS.length).toBe(new Set(EFORGE_ALL_ITEMS.map((i) => i.id)).size);
    expect(EFORGE_BUILDINGS.length).toBe(new Set(EFORGE_BUILDINGS.map((b) => b.id)).size);
    expect(EFORGE_TECHNOLOGIES.length).toBe(new Set(EFORGE_TECHNOLOGIES.map((t) => t.id)).size);
    expect(EFORGE_ALL_RECIPES.length).toBe(allRecipeIds.size);
    for (const recipe of EFORGE_ALL_RECIPES) {
      expect(allBuildingIds.has(recipe.buildingId), `配方 ${recipe.id} 设备 ${recipe.buildingId}`).toBe(true);
      expect(!recipe.requiredTechId || allTechIds.has(recipe.requiredTechId), `配方 ${recipe.id} 科技`).toBe(true);
      for (const io of [...recipe.inputs, ...recipe.outputs]) {
        expect(allItemIds.has(io.itemId), `配方 ${recipe.id} 物品 ${io.itemId}`).toBe(true);
      }
    }
    for (const b of EFORGE_BUILDINGS) {
      expect(!b.requiredTechId || allTechIds.has(b.requiredTechId), `设备 ${b.id} 科技`).toBe(true);
      for (const c of b.costs ?? []) expect(allItemIds.has(c.itemId), `设备 ${b.id} 成本 ${c.itemId}`).toBe(true);
    }
    for (const t of EFORGE_TECHNOLOGIES) {
      for (const p of t.prerequisites) expect(allTechIds.has(p), `科技 ${t.id} 前置 ${p}`).toBe(true);
      for (const c of t.costs) expect(allItemIds.has(c.itemId), `科技 ${t.id} 成本 ${c.itemId}`).toBe(true);
    }
    for (const tier of EFORGE_REGION_RULES.linkTiers) {
      expect(!tier.requiredTechId || allTechIds.has(tier.requiredTechId), `档位 ${tier.name} 科技`).toBe(true);
    }
    for (const node of EFORGE_REGION_RULES.nodes) {
      expect(!node.requiredTechId || allTechIds.has(node.requiredTechId), `节点 ${node.id} 科技`).toBe(true);
    }
    for (const techId of EFORGE_RESEARCH_ITEMS) expect(allItemIds.has(techId), `研究数据 ${techId}`).toBe(true);
  });

  it("2. 可产出性：P0 物品全部闭包可达；每个科技成本先于该科技可达；设备成本在解锁它的科技之前可达", () => {
    const reachable = closureReachable(allTechIds);
    const unreachableP0 = EFORGE_ITEMS.filter((item) => item.tier === "P0" && !reachable.has(item.id));
    expect(unreachableP0.map((item) => item.id)).toEqual([]);
    // 科技成本物品先于科技可达（在仅解锁前置科技的闭包中）
    for (const tech of EFORGE_TECHNOLOGIES) {
      const before = closureReachable(new Set(tech.prerequisites));
      for (const cost of tech.costs) {
        expect(before.has(cost.itemId), `科技 ${tech.id} 成本 ${cost.itemId} 必须先于该科技可达`).toBe(true);
      }
    }
    // 设备成本在解锁它的科技之前可达
    for (const b of EFORGE_BUILDINGS) {
      if (!b.requiredTechId) continue;
      const tech = EFORGE_TECHNOLOGIES.find((t) => t.id === b.requiredTechId)!;
      const before = closureReachable(new Set(tech.prerequisites));
      for (const c of b.costs ?? []) {
        expect(before.has(c.itemId), `设备 ${b.id} 成本 ${c.itemId} 必须先于 ${b.requiredTechId} 可达`).toBe(true);
      }
    }
  });

  it("3. 设备白名单：配方与 recipePolicies / family 一致；每台生产设备至少有 1 条可解锁配方", () => {
    const manifest = buildEforgeManifest();
    const policies = new Map((manifest.recipePolicies ?? []).map((p) => [p.buildingId, new Set(p.recipeIds)]));
    // 仅 ef_huntian 允许 misc 域
    expect([...policies.keys()]).toEqual(["ef_huntian"]);
    expect(manifest.recipePolicies![0].domain).toBe("misc");
    for (const recipe of EFORGE_HUNTIAN_RECIPES) {
      expect(policies.get("ef_huntian")!.has(recipe.id)).toBe(true);
      expect(recipe.domain).toBe("misc");
    }
    for (const recipe of EFORGE_RECIPES) {
      expect(recipe.domain ?? "industry").toBe("industry");
    }
    // ef_dismantler 拆解机配方按 §4.7 表 6 在 M5/M8 接入，M4 阶段无配方属预期。
    const functional = new Set(["ef_core", "ef_secondary_core", "ef_heatpool", "ef_relay", "ef_pole", "ef_gate", "ef_miner", "ef_miner2", "ef_miner_water", "ef_portable_miner", "ef_pump", "ef_geothermal", "ef_dismantler"]);
    for (const b of EFORGE_BUILDINGS) {
      if (b.kind !== "machine" || functional.has(b.id)) continue;
      const count = EFORGE_ALL_RECIPES.filter((r) => r.buildingId === b.id).length;
      expect(count, `设备 ${b.id} 缺少配方`).toBeGreaterThan(0);
    }
  });

  it("4. 可见性：getVisible* 全部属于 eforge.core（由 m1.test.ts 覆盖，此处校验 manifest 纯净）", () => {
    const manifest = buildEforgeManifest();
    expect(manifest.exclusive).toBe(true);
    expect(manifest.id).toBe("eforge.core");
    const all = JSON.stringify([manifest.items, manifest.buildings, manifest.recipes, manifest.technologies]);
    for (const legacyId of ["iron_ore", "iron_ingot", "arc_smelter", "matrix_lab", "universe_matrix"]) {
      expect(all.includes(`"${legacyId}"`), `legacy id leaked: ${legacyId}`).toBe(false);
    }
  });

  it("5. 版本与来源：每条物品/设备/配方/科技都带 tier/version/source，且统计写入 sources.md", () => {
    const versions = ["base", "1.1", "1.2", "1.3", "1.5", "agri"];
    const sources = ["verified", "derived", "placeholder"];
    const tiers = ["P0", "P1", "P2"];
    for (const row of [...EFORGE_ALL_ITEMS, ...EFORGE_BUILDINGS, ...EFORGE_ALL_RECIPES]) {
      expect(tiers).toContain(row.tier);
      expect(versions).toContain(row.version);
      expect(sources).toContain(row.source);
    }
    for (const tech of EFORGE_TECHNOLOGIES) {
      expect(tech.tier).toBeGreaterThanOrEqual(0);
      expect(tech.tier).toBeLessThanOrEqual(99);
      expect(versions).toContain(tech.version);
      expect(sources).toContain(tech.source);
    }
    for (const v of versions) expect(sourcesDoc.includes(v), `sources.md 缺少版本 ${v}`).toBe(true);
    // placeholder 可枚举并导出
    const placeholders = EFORGE_ALL_ITEMS.filter((i) => i.source === "placeholder");
    expect(placeholders.length).toBeGreaterThan(0);
    expect(placeholderList.includes("待校对数值")).toBe(true);
    expect(placeholderList.includes("待校对配方")).toBe(true);
    expect(placeholderList.includes("整条占位")).toBe(true);
  });

  it("6. 配平与档位对齐：热能池燃料热值 > 0；物流/电力档位容量与成本递增", () => {
    const fuels = buildEforgeManifest().eforge!.power!.fuels;
    for (const fuel of fuels) expect(fuel.energyMj).toBeGreaterThan(0);
    const logistics = EFORGE_REGION_RULES.linkTiers.filter((t) => t.kind === "logistics");
    const power = EFORGE_REGION_RULES.linkTiers.filter((t) => t.kind === "power");
    for (const list of [logistics, power]) {
      for (let i = 1; i < list.length; i++) {
        expect(list[i].capacity).toBeGreaterThan(list[i - 1].capacity);
      }
    }
  });

  it("7. 区域图静态数据：36 节点 / 128×80 / 间距 ≥ 8 / 9 采集站 / 56 野采点不是节点", () => {
    const nodes = EFORGE_REGION_RULES.nodes;
    expect(nodes).toHaveLength(36);
    expect(new Set(nodes.map((n) => n.id)).size).toBe(36);
    for (const n of nodes) {
      expect(n.x).toBeGreaterThanOrEqual(0);
      expect(n.x).toBeLessThan(128);
      expect(n.y).toBeGreaterThanOrEqual(0);
      expect(n.y).toBeLessThan(80);
    }
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        expect(Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y)).toBeGreaterThanOrEqual(8);
      }
    }
    expect(EFORGE_REGION_RULES.extractors).toHaveLength(9);
    expect(EFORGE_FORAGE_SPOTS).toHaveLength(56);
    expect(EFORGE_FORAGE_SPOTS.every((spot) => !nodes.some((n) => n.id === spot.id))).toBe(true);
    for (const node of nodes.filter((n) => n.type === "resource")) {
      expect(EFORGE_REGION_RULES.extractors.some((e) => e.accepts.some((a) => a.nodeType === "resource" && a.resource === node.resource))).toBe(true);
    }
    for (const node of nodes.filter((n) => n.type === "creature")) {
      expect(EFORGE_CREATURE_ZONES[node.id]).toBeDefined();
    }
  });

  it("8. 科技树：无环、20 节点全部从 ef_t_basic 可达、ef_t_basic 无成本且初始完成", () => {
    expect(EFORGE_TECHNOLOGIES).toHaveLength(20);
    const basic = EFORGE_TECHNOLOGIES.find((t) => t.id === "ef_t_basic")!;
    expect(basic.prerequisites).toEqual([]);
    expect(basic.costs).toEqual([]);
    // 拓扑可达
    const reached = new Set<string>(["ef_t_basic"]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const t of EFORGE_TECHNOLOGIES) {
        if (!reached.has(t.id) && t.prerequisites.every((p) => reached.has(p))) { reached.add(t.id); changed = true; }
      }
    }
    expect(reached.size).toBe(20);
    // 分组数量：基础 11 / 武陵 6 / 拓展 3
    expect(EFORGE_TECHNOLOGIES.filter((t) => t.group === "基础工业")).toHaveLength(11);
    expect(EFORGE_TECHNOLOGIES.filter((t) => t.group === "武陵工业")).toHaveLength(6);
    expect(EFORGE_TECHNOLOGIES.filter((t) => t.group === "拓展")).toHaveLength(3);
  });

  it("9. 生物聚集区（A1）：白名单 / 13 项不相交 / Σslots=20 / 坐标与间距 / ef_bio_collector", () => {
    expect(EFORGE_NON_FAUNA_DROP_IDS).toHaveLength(7);
    expect(EFORGE_FAUNA_DROPS).toHaveLength(23);
    expect(zoneItemIds.size).toBe(25);
    expect([...EFORGE_NON_FAUNA_DROP_IDS].every((id) => !zoneItemIds.has(id))).toBe(true);
    expect(EFORGE_REGION_RULES.extractors.some((e) => e.buildingId === "ef_bio_collector" && e.requiredTechId)).toBe(true);
    for (const zone of Object.values(EFORGE_CREATURE_ZONES)) {
      expect(zone.table.reduce((sum, row) => sum + row.slots, 0)).toBe(20);
      expect(zone.table.length).toBeGreaterThanOrEqual(2);
      for (const row of zone.table) expect(zoneItemIds.has(row.itemId)).toBe(true);
    }
  });

  it("10. 混天配方（A2）：73 条逐条反查 JSON、域隔离、PENDING_SOURCE_INPUTS 7 项与 13 条配方登记", () => {
    expect(EFORGE_HUNTIAN_RECIPES).toHaveLength(73);
    const slugToItemId = (slug: string): string => slug === "item_plant_tundra_insect_1" ? "ef_bug_glow"
      : slug === "item_plant_tundra_insect_2" ? "ef_bug_scorch"
      : "ef_" + slug.replace(/^item_/, "").toLowerCase();
    const groups = [
      ["simpleRecipes", "ef_simple_", 17],
      ["simpleFoodRecipes", "ef_food_", 50],
      ["simplePowderRecipes", "ef_powder_", 6],
    ] as const;
    let idx = 0;
    for (const [key, prefix, count] of groups) {
      expect(json[key]).toHaveLength(count);
      json[key].forEach((entry: any, i: number) => {
        const rec = EFORGE_HUNTIAN_RECIPES[idx++];
        expect(rec.id).toBe(`${prefix}${String(i + 1).padStart(2, "0")}`);
        expect(rec.wikiId).toBe(entry.id);
        expect(rec.name).toBe(entry.recipe);
        expect(rec.duration).toBe(2);
        expect(rec.domain).toBe("misc");
        expect(rec.buildingId).toBe("ef_huntian");
        expect(rec.inputs).toEqual(entry.inputs.map((v: any) => ({ itemId: slugToItemId(v.slug), amount: v.qty })));
        const outItemId = key === "simpleFoodRecipes" ? entry.itemId : slugToItemId(entry.outputs[0].slug);
        expect(rec.outputs[0]).toEqual({ itemId: outItemId, amount: entry.outputs[0].qty });
      });
    }
    // 域隔离：仅 ef_huntian 允许 misc
    const manifest = buildEforgeManifest();
    expect(manifest.recipePolicies!.filter((p) => p.domain === "misc").map((p) => p.buildingId)).toEqual(["ef_huntian"]);
    // PENDING_SOURCE_INPUTS
    expect(EFORGE_PENDING_SOURCE_INPUTS).toHaveLength(7);
    expect(EFORGE_PENDING_SOURCE_ITEMS).toHaveLength(7);
    const pendingSet = new Set(EFORGE_PENDING_SOURCE_INPUTS);
    const pendingRecipes = EFORGE_HUNTIAN_RECIPES.filter((r) => r.inputs.some((i) => pendingSet.has(i.itemId)));
    expect(pendingRecipes).toHaveLength(13);
    for (const id of EFORGE_PENDING_SOURCE_INPUTS) {
      expect(placeholderList.includes(id), `${id} 未登记 placeholder-list.md`).toBe(true);
    }
    // 所有 misc 输入 itemId 存在
    for (const r of EFORGE_HUNTIAN_RECIPES) {
      for (const i of r.inputs) expect(allItemIds.has(i.itemId), `misc 输入 ${i.itemId}`).toBe(true);
    }
  });

  it("11. 物品表（A3）：290 主表 + 第 18 类 25 + 第 19 类 50（复用 4）+ 第 20 类 6", () => {
    expect(EFORGE_ITEMS.length + EFORGE_FOOD_ITEMS.length).toBe(290);
    expect(EFORGE_ITEMS).toHaveLength(244);
    expect(EFORGE_FOOD_ITEMS).toHaveLength(46);
    expect(new Set(EFORGE_ALL_ITEMS.map((i) => i.id)).size).toBe(300);
    // 第 18 类 25 项，id 以 ef_drop_ / ef_bug_ 开头
    const fauna = EFORGE_ITEMS.filter((i) => i.category === "生物野获" && !EFORGE_PENDING_SOURCE_ITEMS.includes(i));
    expect(fauna.filter((i) => i.id.startsWith("ef_drop_") || i.id.startsWith("ef_bug_"))).toHaveLength(25);
    // 第 19 类 50 项（46 新 + 4 复用第 15 类）
    const reused = ["ef_food_bottled_food_1", "ef_food_bottled_food_2", "ef_food_bottled_rec_hp_1", "ef_food_bottled_rec_hp_2"];
    for (const id of reused) expect(EFORGE_ITEMS.some((i) => i.id === id)).toBe(true);
    expect(EFORGE_FOOD_ITEMS.every((i) => !reused.includes(i.id))).toBe(true);
    // 第 20 类 6 项
    expect(EFORGE_ITEMS.filter((i) => i.category === "野采原生植物")).toHaveLength(6);
  });

  it("12. 野采点（A4）：20 物种 / 56 点 / 间距 ≥ 4 / 与 ZONE_ITEM_IDS 不相交 / 分组计数", () => {
    expect(EFORGE_FORAGE_SPECIES).toHaveLength(20);
    expect(new Set(EFORGE_FORAGE_SPECIES.map((s) => s.id)).size).toBe(20);
    for (const s of EFORGE_FORAGE_SPECIES) {
      expect(allItemIds.has(s.itemId), `物种 ${s.id} 物品 ${s.itemId}`).toBe(true);
      expect(s.respawnSteps).toBeGreaterThan(0);
      expect(s.yield).toBeGreaterThanOrEqual(1);
      expect(!s.requiredTechId || allTechIds.has(s.requiredTechId)).toBe(true);
    }
    expect(EFORGE_FORAGE_SPOTS.map((s) => s.id)).toEqual(Array.from({ length: 56 }, (_, i) => `forage_${String(i + 1).padStart(2, "0")}`));
    const byGroup = { valley: 0, wuling: 0, wild: 0, variant: 0 };
    for (const spot of EFORGE_FORAGE_SPOTS) {
      expect(spot.x).toBeGreaterThanOrEqual(0);
      expect(spot.x).toBeLessThan(128);
      expect(spot.y).toBeGreaterThanOrEqual(0);
      expect(spot.y).toBeLessThan(80);
      expect(EFORGE_FORAGE_SPECIES.some((s) => s.id === spot.species)).toBe(true);
    }
    // 分组物种 / 点位数
    expect(EFORGE_FORAGE_SPECIES.filter((s) => s.group === "valley")).toHaveLength(6);
    expect(EFORGE_FORAGE_SPECIES.filter((s) => s.group === "wuling")).toHaveLength(4);
    expect(EFORGE_FORAGE_SPECIES.filter((s) => s.group === "wild")).toHaveLength(6);
    expect(EFORGE_FORAGE_SPECIES.filter((s) => s.group === "variant")).toHaveLength(4);
    for (const spot of EFORGE_FORAGE_SPOTS) {
      const sp = EFORGE_FORAGE_SPECIES.find((s) => s.id === spot.species)!;
      byGroup[sp.group]++;
    }
    expect(byGroup).toEqual({ valley: 24, wuling: 12, wild: 12, variant: 8 });
    // 两两距离 ≥ 4、与节点距离 ≥ 4
    for (let i = 0; i < EFORGE_FORAGE_SPOTS.length; i++) {
      for (let j = i + 1; j < EFORGE_FORAGE_SPOTS.length; j++) {
        expect(Math.hypot(EFORGE_FORAGE_SPOTS[i].x - EFORGE_FORAGE_SPOTS[j].x, EFORGE_FORAGE_SPOTS[i].y - EFORGE_FORAGE_SPOTS[j].y)).toBeGreaterThanOrEqual(4);
      }
      for (const node of EFORGE_REGION_RULES.nodes) {
        expect(Math.hypot(EFORGE_FORAGE_SPOTS[i].x - node.x, EFORGE_FORAGE_SPOTS[i].y - node.y)).toBeGreaterThanOrEqual(4);
      }
    }
    const produced = new Set(EFORGE_FORAGE_SPECIES.map((s) => s.itemId));
    expect([...produced].filter((id) => zoneItemIds.has(id))).toEqual([]);
  });

  it("10. M6 环境场与武陵二期：规则/散布机/S12 环境约束/赤铜线 source/系统蓝图", () => {
    const manifest = buildEforgeManifest();
    const env = manifest.eforge!.environments!;
    expect(env.factors.map((f) => [f.id, f.max])).toEqual([["acid", 3]]);
    expect(env.emitters).toEqual([{ buildingId: "ef_gas_spreader", factor: "acid", radius: 10, strength: 1 }]);
    const spreader = EFORGE_BUILDINGS.find((b) => b.id === "ef_gas_spreader")!;
    expect(spreader.requiredTechId).toBe("ef_t_wuling1");
    expect(spreader.source).toBe("placeholder");
    const spreadRecipe = EFORGE_RECIPES.find((r) => r.id === "ef_spread_acid")!;
    expect(spreadRecipe.buildingId).toBe("ef_gas_spreader");
    expect(spreadRecipe.inputs).toEqual([{ itemId: "ef_gas_acid", amount: 1 }]);
    expect(spreadRecipe.outputs).toEqual([]);
    const s12 = EFORGE_RECIPES.find((r) => r.id === "ef_smelt_burnt_copper")!;
    expect(s12.environment).toEqual({ acid: 1 });
    expect(s12.inputs).toEqual([{ itemId: "ef_copper_nugget", amount: 1 }, { itemId: "ef_gas_acid", amount: 1 }]);
    expect(s12.outputs).toEqual([{ itemId: "ef_copper_enr2", amount: 1 }]);
    // 武陵二期已开放可研（非 planned），解锁项全部指向声明的配方/设备（含区域采集站）
    const wuling2 = EFORGE_TECHNOLOGIES.find((t) => t.id === "ef_t_wuling2")!;
    expect(wuling2.planned).toBeUndefined();
    for (const unlock of wuling2.unlocks ?? []) {
      expect(
        allBuildingIds.has(unlock) || allRecipeIds.has(unlock) || EFORGE_REGION_RULES.extractors.some((e) => e.buildingId === unlock),
        `ef_t_wuling2 解锁项 ${unlock}`,
      ).toBe(true);
    }
    // 赤铜线 source 变化记录在 sources.md / placeholder-list.md
    expect(sourcesDoc).toContain("M6 追加");
    expect(sourcesDoc).toContain("ef_smelt_copper_nugget");
    expect(sourcesDoc).toContain("ef_smelt_burnt_copper");
    expect(placeholderList).toContain("ef_gas_spreader");
  });
});
