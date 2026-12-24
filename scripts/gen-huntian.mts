#!/usr/bin/env node
/**
 * 从 docs/data/recipes.json 生成 src/eforge/content/huntian.ts（P1-B 混天合成器 73 条 misc 配方 + 46 项新食品 + 7 项待补来源输入）。
 * 严禁手抄：审计 A2 会反查本文件与 JSON 逐条相等。运行时绝不读 docs/data。
 * 用法：node scripts/gen-huntian.mts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const json = JSON.parse(readFileSync(join(root, "docs/data/recipes.json"), "utf8"));

/** wiki slug → itemId：绝大多数为 ef_ + slug 去 item_；2 项野外小虫沿用第 18 类既有 id。 */
function slugToItemId(slug) {
  if (slug === "item_plant_tundra_insect_1") return "ef_bug_glow";
  if (slug === "item_plant_tundra_insect_2") return "ef_bug_scorch";
  return "ef_" + slug.replace(/^item_/, "").toLowerCase();
}
const pad = (n) => String(n).padStart(2, "0");
const js = (v) => JSON.stringify(v);

/** 第 15 类复用的 4 项食品 itemId（与灌装机同物，不重复建 id）。 */
const REUSED_FOOD_IDS = new Set([
  "ef_food_bottled_food_1", "ef_food_bottled_food_2",
  "ef_food_bottled_rec_hp_1", "ef_food_bottled_rec_hp_2",
]);

/** P2 食品分层（PATCH-01 §2.4.2）：需 P2 聚集区物品 12 条 + 含待补来源原料 13 条 = 25 条。 */
const P2_FOOD_IDS = new Set([
  "wf_food_01", "wf_food_03", "wf_food_04", "wf_food_21", "wf_food_23", "wf_food_29",
  "wf_food_30", "wf_food_34", "wf_food_41", "wf_food_42", "wf_food_44", "wf_food_45",
  "wf_food_02", "wf_food_05", "wf_food_06", "wf_food_22", "wf_food_31", "wf_food_32",
  "wf_food_33", "wf_food_35", "wf_food_36", "wf_food_37", "wf_food_38", "wf_food_39", "wf_food_50",
]);

/** 待补来源输入（7 项 P2 敌怪/精英掉落；登记 placeholder-list.md，不阻塞 M4 验收）。 */
export const PENDING_SOURCE_INPUTS = [
  "ef_drop_lbmob_1", "ef_drop_lbshamman_1", "ef_drop_ethillu_1", "ef_drop_jzmonk_1",
  "ef_drop_mushbug_1", "ef_drop_klbuds_1", "ef_drop_lbshield_1",
];

const groupToProcess = { medicine: "药品", food: "食品", powder: "简易粉末" };
const groupToSource = { medicine: "verified", food: "verified", powder: "verified" };
const versionFor = (name) => {
  if (/荞|柑|锦草|芽针|肉|虫|兽|矿|粉|馅饼|炒饭|汤|罐|饮|剂/.test(name)) return "base";
  if (/武陵|笋|菌|陈皮|墨|香石|息壤/.test(name)) return "1.1";
  return "agri";
};

const recipes = [];
const foodItems = [];

// 1) 药剂 / 杂项 17 条：simpleRecipes → ef_simple_01..17
json.simpleRecipes.forEach((r, idx) => {
  const id = `ef_simple_${pad(idx + 1)}`;
  recipes.push({
    id, name: r.recipe, wikiId: r.id, domain: "misc", buildingId: "ef_huntian",
    duration: 2, processGroup: "药品",
    inputs: r.inputs.map((e) => ({ itemId: slugToItemId(e.slug), amount: e.qty })),
    outputs: r.outputs.map((e) => ({ itemId: slugToItemId(e.slug), amount: e.qty })),
    tier: r.outputs.some((e) => PENDING_SOURCE_INPUTS.includes(slugToItemId(e.slug))) ? "P2" : "P1",
    version: versionFor(r.recipe), source: "verified",
  });
});

// 2) 食品 / 饮品 50 条：simpleFoodRecipes → ef_food_01..50（产物 itemId 取 JSON 的 itemId）
json.simpleFoodRecipes.forEach((r, idx) => {
  const id = `ef_food_${pad(idx + 1)}`;
  const tier = P2_FOOD_IDS.has(r.id) ? "P2" : "P1";
  recipes.push({
    id, name: r.recipe, wikiId: r.id, domain: "misc", buildingId: "ef_huntian",
    duration: 2, processGroup: "食品",
    inputs: r.inputs.map((e) => ({ itemId: slugToItemId(e.slug), amount: e.qty })),
    outputs: r.outputs.map((e) => ({ itemId: r.itemId ?? slugToItemId(e.slug), amount: e.qty })),
    tier, version: versionFor(r.recipe), source: "verified",
  });
  if (!REUSED_FOOD_IDS.has(r.itemId)) {
    foodItems.push({
      id: r.itemId, name: r.recipe, kind: "solid", category: "混天制品",
      tier, version: versionFor(r.recipe), source: "verified", symbol: r.recipe.slice(0, 2),
    });
  }
});

// 3) 简易粉末 6 条：simplePowderRecipes → ef_powder_01..06
json.simplePowderRecipes.forEach((r, idx) => {
  const id = `ef_powder_${pad(idx + 1)}`;
  recipes.push({
    id, name: r.recipe, wikiId: r.id, domain: "misc", buildingId: "ef_huntian",
    duration: 2, processGroup: "简易粉末",
    inputs: r.inputs.map((e) => ({ itemId: slugToItemId(e.slug), amount: e.qty })),
    outputs: r.outputs.map((e) => ({ itemId: r.itemId ?? slugToItemId(e.slug), amount: e.qty })),
    tier: "P0", version: "base", source: "verified",
  });
});

const pendingNames = {
  ef_drop_lbmob_1: "草籽干粉", ef_drop_lbshamman_1: "软骨碎屑", ef_drop_ethillu_1: "回响尘埃",
  ef_drop_jzmonk_1: "百年陈皮", ef_drop_mushbug_1: "菌王之尘", ef_drop_klbuds_1: "残影露滴",
  ef_drop_lbshield_1: "苦涩麦粉",
};

const out = `// 由 scripts/gen-huntian.mts 从 docs/data/recipes.json 自动生成，请勿手工修改。
// P1-B 混天合成器：73 条 misc 配方（17 药剂 / 50 食品 / 6 简易粉末）、46 项新食品、7 项待补来源输入。
import type { EforgeSource, EforgeTier, EforgeVersion } from "../types";
import type { EforgeItemDef } from "./items";

export interface EforgeHuntianRecipeDef {
  id: string;
  name: string;
  /** JSON 中的原始配方 id（如 wf_food_12），供审计反查。 */
  wikiId: string;
  domain: "misc";
  buildingId: "ef_huntian";
  duration: number;
  processGroup: "药品" | "食品" | "简易粉末";
  inputs: { itemId: string; amount: number }[];
  outputs: { itemId: string; amount: number }[];
  requiredTechId: "ef_t_huntian";
  environment?: Record<string, number>;
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
}

/** 73 条 misc 配方 = simpleRecipes(17) + simpleFoodRecipes(50) + simplePowderRecipes(6)。 */
export const EFORGE_HUNTIAN_RECIPES: EforgeHuntianRecipeDef[] = ${js(recipes.map((r) => ({ ...r, requiredTechId: "ef_t_huntian" })))};

/** 第 19 类新增食品 46 项（另 4 项复用第 15 类 itemId，见 items.ts）。 */
export const EFORGE_FOOD_ITEMS: EforgeItemDef[] = ${js(foodItems)};

/** 待补来源输入（7 项 P2 敌怪/精英掉落；仅作配方输入占位，登记 placeholder-list.md）。 */
export const EFORGE_PENDING_SOURCE_INPUTS = ${js(PENDING_SOURCE_INPUTS)};
export const EFORGE_PENDING_SOURCE_NAMES = ${js(pendingNames)};
`;

writeFileSync(join(root, "src/eforge/content/huntian.ts"), out, "utf8");
console.log(`generated huntian.ts: ${recipes.length} recipes, ${foodItems.length} food items, ${PENDING_SOURCE_INPUTS.length} pending inputs`);
