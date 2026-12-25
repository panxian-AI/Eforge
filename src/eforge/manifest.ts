import type { ContentPackManifest } from "../game/mods";
import type { EforgeRules } from "./types";
import { EFORGE_ITEMS, EFORGE_PENDING_SOURCE_ITEMS, EFORGE_MISC_DERIVED_ITEMS } from "./content/items";
import { EFORGE_FOOD_ITEMS, EFORGE_HUNTIAN_RECIPES } from "./content/huntian";
import { EFORGE_BUILDINGS } from "./content/buildings";
import { EFORGE_RECIPES } from "./content/recipes";
import { EFORGE_TECHNOLOGIES } from "./content/technologies";
import { EFORGE_REGION_RULES } from "./content/region";

export const EFORGE_PACK_ID = "eforge.core";
// M8：内容包大版本推进（武陵三期 + 气体/阵列/农场 + 前哨多基地 + 性能基线）。
// 升级理由：新增 11 台设备、约 80 条配方、6 个科技解除 planned、9 条商店补给，
// 且 `ef_purifier` / `ef_reactor_lg` 引入了新的配方归属口径，0.4.0 → 0.5.0 便于存档/内容包版本追溯。
// 注意：`EFORGE_FORMAT_VERSION`（存档格式）仍是 6，**不随之升级**——存档结构未变，只新增可空字段。
export const EFORGE_PACK_VERSION = "0.5.0";
export const EFORGE_FORMAT_VERSION = 6;

/** 三个基地槽位（D9：复用上游 PlanetId 槽位，不新增 PlanetId）。 */
export const EFORGE_BASES: EforgeRules["bases"] = [
  { slot: "home", planetId: "home", name: "主基地", shortName: "主基地" },
  { slot: "verdant", planetId: "verdant", name: "前哨一号", shortName: "前哨一号", requiredTechId: "ef_t_outpost" },
  { slot: "prairie", planetId: "prairie", name: "前哨二号", shortName: "前哨二号", requiredTechId: "ef_t_outpost" },
];

/** §4.6 全部 21 个中文类别 → 稳定 categoryId（20 类 + 第 19 类混天制品）。 */
const ITEM_CATEGORY_IDS: Record<string, string> = {
  矿物原料: "ore",
  粉末: "powder",
  精炼与中间体: "refined",
  零件: "part",
  电池: "battery",
  液体: "fluid",
  生物野获: "fauna",
  野采原生植物: "forage",
  种植作物: "crop",
  作物变种: "crop_variant",
  "天然液/气": "natural_fluid",
  种子: "seed",
  "液体/气体中间体": "fluid_intermediate",
  空容器: "empty_container",
  灌装容器: "filled_container",
  "元件/组件": "component",
  装备原件: "equip_original",
  "药剂/成品": "medicine",
  食品工业中间体: "food_intermediate",
  研究数据: "research_data",
  混天制品: "huntian_food",
};

/** 电力节点规则（§4.4 / §4.7 表 C）：半径单位=格，运行时按 tileSize 折算。 */
const EFORGE_POWER_RULES: NonNullable<EforgeRules["power"]> = {
  nodes: [
    { buildingId: "ef_core", linkRadius: 100, coverRadius: 24, generateKw: 200 },
    { buildingId: "ef_secondary_core", linkRadius: 100, coverRadius: 24, generateKw: 100 },
    // 热能池不是「无线节点」，但需并入电网：连线半径 100 格、不提供无线覆盖，出力由燃料决定。
    { buildingId: "ef_heatpool", linkRadius: 100, coverRadius: 0, fuelGenerator: true },
    { buildingId: "ef_relay", linkRadius: 100, coverRadius: 0 },
    { buildingId: "ef_pole", linkRadius: 50, coverRadius: 12 },
    // M8 · 表 C 增量（息壤电力网，P1）：语义已精确对齐计划书 §4.7 表 C。
    // 「80 格内自动连接」= 两节点距离 ≤ min(双方 linkRadius) 即连边（power.ts:201 平方距离比较），
    // 故中继器 80 格内自动连任何息壤电力设备；供电桩 linkRadius 80 负责连协议核心/中继器，
    // coverRadius 30 负责覆盖 30 格内的息壤供电桩与设备（power.ts:240 覆盖判定）。
    // 原注释写「按最大连线半径近似、⚠️ 占位待 M10 细化」是口径误记，M8 修遗留已改正。
    { buildingId: "ef_relay_x", linkRadius: 80, coverRadius: 8 },
    { buildingId: "ef_pole_x", linkRadius: 80, coverRadius: 30 },
  ],
  // §4.7 表 11 热能池燃料（效率 100%）：热值 = kW × 60 ÷ 每分钟消耗。
  fuels: [
    { itemId: "ef_originium_ore", energyMj: 0.4, maxOutputKw: 50 },
    { itemId: "ef_low_battery", energyMj: 8.8, maxOutputKw: 220 },
    { itemId: "ef_mid_battery", energyMj: 16.8, maxOutputKw: 420 },
    { itemId: "ef_high_battery", energyMj: 44, maxOutputKw: 1100 },
    { itemId: "ef_wuling_low_battery", energyMj: 64, maxOutputKw: 1600 },
    { itemId: "ef_wuling_mid_battery", energyMj: 88, maxOutputKw: 2200 },
    { itemId: "ef_wuling_high_battery", energyMj: 120, maxOutputKw: 3000 },
  ],
  defaultPriority: 2,
};

/** C6：3 种研究数据（研发站 ef_research 生产，替代上游 6 矩阵硬编码）。 */
export const EFORGE_RESEARCH_ITEMS = [
  "ef_research_data_basic",
  "ef_research_data_advanced",
  "ef_research_data_precision",
];

/** 290 主表物品（244 主表 + 46 食品）+ 7 待补来源输入 + 3 misc 药剂衍生 = 300 注册物品。 */
export const EFORGE_ALL_ITEMS = [
  ...EFORGE_ITEMS,
  ...EFORGE_FOOD_ITEMS,
  ...EFORGE_PENDING_SOURCE_ITEMS,
  ...EFORGE_MISC_DERIVED_ITEMS,
];

/** 120+ 条工业配方 + 73 条 misc 混天配方。 */
export const EFORGE_ALL_RECIPES = [...EFORGE_RECIPES, ...EFORGE_HUNTIAN_RECIPES];

/**
 * 已在 recipePolicies 里手写白名单（含跨设备共用表/子集选择）的设备。
 * 其余带 family 的 Eforge 生产设备必须自动生成「只含自己配方」的白名单：
 * buildingSupportsRecipe 在无 policy 时会按 family 回退，同族设备会互相继承全部配方
 * （精炼炉与粉碎机、各 assembler 设备与研发站、各 chemical 设备都会互串）。
 */
const EXPLICIT_RECIPE_POLICY_BUILDING_IDS = new Set([
  "ef_huntian",
  "ef_purifier",
  "ef_reactor",
  "ef_reactor_lg",
  "ef_conv_sg",
  "ef_gas_reactor",
  "ef_waste",
  "ef_balance",
  "ef_magic1",
  "ef_magic2",
]);

const EFORGE_OWN_RECIPE_POLICIES = EFORGE_BUILDINGS
  .filter((building) => building.kind === "machine" && building.family && !EXPLICIT_RECIPE_POLICY_BUILDING_IDS.has(building.id))
  .map((building) => ({
    buildingId: building.id,
    recipeIds: EFORGE_ALL_RECIPES.filter((recipe) => recipe.buildingId === building.id).map((recipe) => recipe.id),
  }))
  .filter((policy) => policy.recipeIds.length > 0);

/** M5 · 基地内物流与仓储规则（§4.5）：管道 120/min、限流 6..60 步长 6、暗管 ≤300 格。 */
const EFORGE_LOGISTICS_RULES: NonNullable<EforgeRules["logistics"]> = {
  pipe: {
    baseRatePerMin: 120,
    rateLimitMin: 6,
    rateLimitMax: 60,
    rateLimitStep: 6,
    tunnelMaxDistanceTiles: 300,
    tunnelInBuildingIds: ["ef_udpipe_in", "ef_udpipe_in2"],
    tunnelOutBuildingIds: ["ef_udpipe_out", "ef_udpipe_out2"],
    tunnelInMultiBuildingIds: ["ef_udpipe_in2"],
    tunnelOutMultiBuildingIds: ["ef_udpipe_out2"],
  },
  storage: {
    loaderBuildingIds: ["ef_loader"],
    unloaderBuildingIds: ["ef_unloader"],
    protocolBoxBuildingIds: ["ef_protocol_box"],
    loaderRatePerMin: 30,
    unloaderRatePerMin: 30,
    protocolBoxRatePerMin: 30,
  },
  bus: {
    sourceBuildingId: "ef_bus_src",
    segmentBuildingId: "ef_bus_seg",
    maxSourcesPerBase: 1,
    attachRangeTiles: 2,
  },
  splitter: {
    itemBuildingId: "ef_splitter",
    pipeBuildingId: "ef_pipe_splitter",
  },
};

/** M6 · 合成环境场规则（§4.8）：酸气氛围 max 3、散布机半径 10 格（640px）+1 级。 */
const EFORGE_ENVIRONMENT_RULES: NonNullable<EforgeRules["environments"]> = {
  factors: [
    { id: "acid", name: "酸气氛围", max: 3, color: "#b6d957", description: "气体散布机耗酸气维持的局部氛围，灼铜等配方需要。" },
  ],
  // Eforge 全星球自然基线为 0（可配数据）。
  planetBaseline: {},
  emitters: [
    { buildingId: "ef_gas_spreader", factor: "acid", radius: 10, strength: 1 },
  ],
};

function buildEforgeRules(): EforgeRules {
  return {
    exclusive: true,
    bases: EFORGE_BASES,
    belts: ["conveyor_belt_mk1", "conveyor_belt_mk2"],
    zone: { tileSize: 64, coreHalfExtentTiles: 35, maxSecondaryCores: 2 },
    power: EFORGE_POWER_RULES,
    region: EFORGE_REGION_RULES,
    researchItems: EFORGE_RESEARCH_ITEMS,
    logistics: EFORGE_LOGISTICS_RULES,
    environments: EFORGE_ENVIRONMENT_RULES,
  };
}

/**
 * 构造内置内容包 eforge.core（formatVersion 6）的清单对象。
 * 纯函数、无副作用：同一版本永远得到逐位一致的清单（内容包指纹稳定）。
 */
export function buildEforgeManifest(): ContentPackManifest {
  const rules = buildEforgeRules();
  const allItems = EFORGE_ALL_ITEMS;
  const allRecipes = EFORGE_ALL_RECIPES;
  const manifest: ContentPackManifest = {
    formatVersion: EFORGE_FORMAT_VERSION,
    id: EFORGE_PACK_ID,
    name: "集成工造·核心内容",
    version: EFORGE_PACK_VERSION,
    author: "panxian-AI",
    description: "《集成工造》内置核心内容包：物品、设备、配方、工业计划与双层地图规则。",
    dependencies: [],
    exclusive: true,
    eforge: rules,
    categories: Object.entries(ITEM_CATEGORY_IDS).map(([name, id]) => ({ id, name })),
    items: allItems.map((item) => ({
      id: item.id,
      name: item.name,
      kind: item.kind === "gas" ? "fluid" : item.kind,
      ...(item.kind === "gas" ? { eforgeKind: "gas" } : {}),
      ...(item.symbol ? { symbol: item.symbol } : {}),
      ...(item.color ? { color: item.color } : {}),
      ...(item.description ? { description: item.description } : {}),
      categoryId: ITEM_CATEGORY_IDS[item.category] ?? "ore",
      tier: item.tier,
      version: item.version,
      source: item.source,
    })),
    buildings: EFORGE_BUILDINGS.map((building) => ({
      id: building.id,
      name: building.name,
      ...(building.shortName ? { shortName: building.shortName } : {}),
      kind: building.kind,
      ...(building.family ? { family: building.family } : {}),
      ...(building.powerDemandKw !== undefined ? { powerDemandKw: building.powerDemandKw } : {}),
      ...(building.powerGenerationKw !== undefined ? { powerGenerationKw: building.powerGenerationKw } : {}),
      ...(building.speed !== undefined ? { speed: building.speed } : {}),
      ...(building.inputCapacity !== undefined ? { inputCapacity: building.inputCapacity } : {}),
      ...(building.outputCapacity !== undefined ? { outputCapacity: building.outputCapacity } : {}),
      ...(building.accepts ? { accepts: building.accepts } : {}),
      ...(building.layoutWidth !== undefined ? { layoutWidth: building.layoutWidth } : {}),
      ...(building.layoutHeight !== undefined ? { layoutHeight: building.layoutHeight } : {}),
      ...(building.layoutClearance !== undefined ? { layoutClearance: building.layoutClearance } : {}),
      ...(building.costs ? { costs: building.costs.map((cost) => ({ ...cost })) } : {}),
      ...(building.requiredTechId ? { requiredTechId: building.requiredTechId } : {}),
      ...(building.description ? { description: building.description } : {}),
      tier: building.tier,
      version: building.version,
      source: building.source,
    })),
    recipes: allRecipes.map((recipe) => ({
      id: recipe.id,
      name: recipe.name,
      buildingId: recipe.buildingId,
      duration: recipe.duration,
      processGroup: recipe.processGroup,
      inputs: recipe.inputs.map((input) => ({ ...input })),
      outputs: recipe.outputs.map((output) => ({ ...output })),
      ...(recipe.requiredTechId ? { requiredTechId: recipe.requiredTechId } : {}),
      ...(recipe.environment ? { environment: { ...recipe.environment } } : {}),
      ...(recipe.domain ? { domain: recipe.domain } : {}),
      tier: recipe.tier,
      version: recipe.version,
      source: recipe.source,
    })),
    technologies: EFORGE_TECHNOLOGIES.map((technology) => ({
      id: technology.id,
      name: technology.name,
      summary: technology.summary,
      tier: technology.tier,
      prerequisites: [...technology.prerequisites],
      costs: technology.costs.map((cost) => ({ ...cost })),
      ...(technology.unlocks ? { unlocks: [...technology.unlocks] } : {}),
      ...(technology.planned ? { planned: true } : {}),
      version: technology.version,
      source: technology.source,
      group: technology.group,
    })),
    // 配方域隔离（P1-B）：仅 ef_huntian 允许 misc 域；工业机器缺省 industry。
    // M8 白名单：每个新增 chemical 设备都显式列出自己的配方（policy 一旦存在即完全覆盖 family 匹配，
    // 不加 policy 会按 family: "chemical" 继承其它设备全部配方，审计与 UI 都会串）。
    recipePolicies: [
      { buildingId: "ef_huntian", recipeIds: EFORGE_HUNTIAN_RECIPES.map((recipe) => recipe.id), domain: "misc" },
      { buildingId: "ef_purifier", recipeIds: ["ef_purify_copper"] },
      // 反应池与扩容反应池共用表 10 全表（R1/R3/R4–R11），不复制配方行。
      { buildingId: "ef_reactor", recipeIds: ["ef_react_r1", "ef_react_r3", "ef_react_r4", "ef_react_r5", "ef_react_r6", "ef_react_r7", "ef_react_r8", "ef_react_r9", "ef_react_r10", "ef_react_r11"] },
      { buildingId: "ef_reactor_lg", recipeIds: ["ef_react_r1", "ef_react_r3", "ef_react_r4", "ef_react_r5", "ef_react_r6", "ef_react_r7", "ef_react_r8", "ef_react_r9", "ef_react_r10", "ef_react_r11"] },
      { buildingId: "ef_conv_sg", recipeIds: ["ef_conv_sg_to_xiranite", "ef_conv_sg_to_gas"] },
      { buildingId: "ef_gas_reactor", recipeIds: ["ef_react_gas_steam", "ef_react_gas_xiranite_enr", "ef_react_gas_copper"] },
      { buildingId: "ef_waste", recipeIds: ["ef_waste_sewage"] },
      { buildingId: "ef_balance", recipeIds: ["ef_balance_heng"] },
      { buildingId: "ef_magic1", recipeIds: ["ef_magic1_ming"] },
      { buildingId: "ef_magic2", recipeIds: ["ef_magic2_hui"] },
      // 其余同族机器各管各的配方（精炼炉≠粉碎机≠天有洪炉；研发站只保留研发配方与研究模式）。
      ...EFORGE_OWN_RECIPE_POLICIES,
    ],
    belts: [],
    beltOverrides: [
      // 上游传送带 mk1 = 6 件/秒（360/min）。Eforge 口径：Mk.I 30/min、Mk.II 60/min（§1.2 / §4.5）。
      { id: "conveyor_belt_mk1", name: "传送带 Mk.I", speed: 0.5, costs: [{ itemId: "ef_iron_part", amount: 5 }], requiredTechId: "ef_t_basic" },
      { id: "conveyor_belt_mk2", name: "高速传送带 Mk.II", speed: 1, costs: [{ itemId: "ef_iron_part", amount: 10 }], requiredTechId: "ef_t_basic" },
    ],
  };
  return manifest;
}
