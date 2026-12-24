#!/usr/bin/env node
/**
 * 生成 src/eforge/content/items.ts（§4.6 的 213 项基础/工业/作物/野获/野采 + 15 类复用 4 项 = 244 项主表）。
 * 另 46 项第 19 类新食品由 scripts/gen-huntian.mts 生成；244 + 46 = 290。
 * 名称/符号从 docs/data/recipes.json 的 wiki 名称表自动查取，避免手抄。
 * 用法：node scripts/gen-items.mts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const json = JSON.parse(readFileSync(join(root, "docs/data/recipes.json"), "utf8"));
const names = new Map();
for (const r of json.recipes) for (const e of [...r.inputs, ...r.outputs]) names.set(e.slug, e.name);
for (const k of ["simpleRecipes", "simpleFoodRecipes", "simplePowderRecipes"]) {
  for (const r of json[k]) for (const e of [...r.inputs, ...r.outputs]) names.set(e.slug, e.name);
}
const nameOf = (slug, fallback) => names.get(slug) ?? fallback;

/** [id, name, category, tier, version, source, kind?, wikiSlug?] */
const rows = [
  // ── 第 1 类 矿物原料 4（已有 3，补赤铜矿） ──
  ["ef_copper_ore", "赤铜矿", "矿物原料", "P1", "1.1", "verified", "solid", "item_copper_ore"],
  // ── 第 2 类 天然液/气 4（已有清水，补 3） ──
  ["ef_liquid_acid", "沉积酸", "天然液/气", "P1", "1.2", "verified", "fluid", "item_liquid_acid"],
  ["ef_gas_inert", "惰气", "天然液/气", "P1", "1.3", "verified", "gas", "item_gas_inert"],
  ["ef_gas_xiranite", "息壤气", "天然液/气", "P0", "base", "verified", "gas", "item_gas_xiranite"],
  // ── 第 3 类 种植作物（补农场 9） ──
  ["ef_corp_potato_1", "平薯", "种植作物", "P2", "agri", "placeholder", "solid", "item_corp_potato_1"],
  ["ef_corp_tomato_1", "茄果", "种植作物", "P2", "agri", "placeholder", "solid", "item_corp_tomato_1"],
  ["ef_corp_cabbage_1", "青菜", "种植作物", "P2", "agri", "placeholder", "solid", "item_corp_cabbage_1"],
  ["ef_corp_sugarcane_1", "脆蔗", "种植作物", "P2", "agri", "placeholder", "solid", "item_corp_sugarcane_1"],
  ["ef_corp_bean_1", "球豆", "种植作物", "P2", "agri", "placeholder", "solid", "item_corp_bean_1"],
  ["ef_corp_mushroom_1", "多味菇", "种植作物", "P2", "agri", "placeholder", "solid", "item_corp_mushroom_1"],
  ["ef_corp_strawberry_1", "青叶莓", "种植作物", "P2", "agri", "placeholder", "solid", "item_corp_strawberry_1"],
  ["ef_corp_whitegourd_1", "白瓜", "种植作物", "P2", "agri", "placeholder", "solid", "item_corp_whitegourd_1"],
  ["ef_corp_canolaflower_1", "籽油花", "种植作物", "P2", "agri", "placeholder", "solid", "item_corp_canolaflower_1"],
  // ── 第 4 类 种子/繁殖体 19 ──
  ["ef_plant_moss_seed_1", "荞花种子", "种子", "P0", "base", "verified", "solid", "item_plant_moss_seed_1"],
  ["ef_plant_moss_seed_2", "柑实种子", "种子", "P0", "base", "verified", "solid", "item_plant_moss_seed_2"],
  ["ef_plant_moss_seed_3", "砂叶种子", "种子", "P0", "base", "verified", "solid", "item_plant_moss_seed_3"],
  ["ef_plant_bbflower_seed_1", "酮化树种", "种子", "P0", "base", "verified", "solid", "item_plant_bbflower_seed_1"],
  ["ef_plant_grass_seed_1", "锦草种子", "种子", "P0", "base", "verified", "solid", "item_plant_grass_seed_1"],
  ["ef_plant_grass_seed_2", "芽针种子", "种子", "P0", "base", "verified", "solid", "item_plant_grass_seed_2"],
  ["ef_plant_sp_seed_1", "灰芦麦种子", "种子", "P1", "1.1", "derived", "solid", "item_plant_sp_seed_1"],
  ["ef_plant_sp_seed_2", "苦叶椒种子", "种子", "P1", "1.1", "derived", "solid", "item_plant_sp_seed_2"],
  ["ef_plant_sp_seed_3", "琼叶参种子", "种子", "P1", "1.1", "derived", "solid", "item_plant_sp_seed_3"],
  ["ef_plant_sp_seed_4", "金石稻种子", "种子", "P1", "1.1", "derived", "solid", "item_plant_sp_seed_4"],
  ["ef_corp_potato_seed_1", "平薯块茎", "种子", "P2", "agri", "placeholder", "solid", "item_corp_potato_seed_1"],
  ["ef_corp_tomato_seed_1", "茄果种子", "种子", "P2", "agri", "placeholder", "solid", "item_corp_tomato_seed_1"],
  ["ef_corp_cabbage_seed_1", "青菜种子", "种子", "P2", "agri", "placeholder", "solid", "item_corp_cabbage_seed_1"],
  ["ef_corp_sugarcane_seed_1", "脆蔗种子", "种子", "P2", "agri", "placeholder", "solid", "item_corp_sugarcane_seed_1"],
  ["ef_corp_bean_seed_1", "球豆种子", "种子", "P2", "agri", "placeholder", "solid", "item_corp_bean_seed_1"],
  ["ef_corp_mushroom_seed_1", "多味菇孢子", "种子", "P2", "agri", "placeholder", "solid", "item_corp_mushroom_seed_1"],
  ["ef_corp_strawberry_seed_1", "青叶莓种子", "种子", "P2", "agri", "placeholder", "solid", "item_corp_strawberry_seed_1"],
  ["ef_corp_whitegourd_seed_1", "白瓜种子", "种子", "P2", "agri", "placeholder", "solid", "item_corp_whitegourd_seed_1"],
  ["ef_corp_canolaflower_seed_1", "籽油花种子", "种子", "P2", "agri", "placeholder", "solid", "item_corp_canolaflower_seed_1"],
  // ── 第 5 类 作物变种/副产（补 2 副产） ──
  ["ef_byproduct_potato_1", "平薯叶", "作物变种", "P2", "agri", "placeholder", "solid", "item_byproduct_potato_1"],
  ["ef_byproduct_bean_1", "球豆壳", "作物变种", "P2", "agri", "placeholder", "solid", "item_byproduct_bean_1"],
  // ── 第 6 类 粉末（补 21） ──
  ["ef_carbon_powder", "碳粉末", "粉末", "P0", "base", "verified", "solid", "item_carbon_powder"],
  ["ef_crystal_powder", "晶体外壳粉末", "粉末", "P0", "base", "verified", "solid", "item_crystal_powder"],
  ["ef_plant_moss_powder_3", "砂叶粉末", "粉末", "P0", "base", "verified", "solid", "item_plant_moss_powder_3"],
  ["ef_plant_bbflower_powder_1", "酮化灌木粉末", "粉末", "P0", "base", "verified", "solid", "item_plant_bbflower_powder_1"],
  ["ef_plant_moss_powder_1", "荞花粉末", "粉末", "P0", "base", "verified", "solid", "item_plant_moss_powder_1"],
  ["ef_plant_moss_powder_2", "柑实粉末", "粉末", "P0", "base", "verified", "solid", "item_plant_moss_powder_2"],
  ["ef_plant_grass_powder_1", "锦草粉末", "粉末", "P0", "base", "verified", "solid", "item_plant_grass_powder_1"],
  ["ef_plant_grass_powder_2", "芽针粉末", "粉末", "P0", "base", "verified", "solid", "item_plant_grass_powder_2"],
  ["ef_copper_powder", "赤铜粉末", "粉末", "P1", "1.1", "derived", "solid", "item_copper_powder"],
  ["ef_originium_enr_powder", "致密源石粉末", "粉末", "P1", "base", "verified", "solid", "item_originium_enr_powder"],
  ["ef_carbon_enr_powder", "致密碳粉末", "粉末", "P1", "base", "verified", "solid", "item_carbon_enr_powder"],
  ["ef_crystal_enr_powder", "致密晶体粉末", "粉末", "P1", "base", "verified", "solid", "item_crystal_enr_powder"],
  ["ef_iron_enr_powder", "致密蓝铁粉末", "粉末", "P1", "base", "verified", "solid", "item_iron_enr_powder"],
  ["ef_quartz_enr_powder", "高晶粉末", "粉末", "P1", "base", "verified", "solid", "item_quartz_enr_powder"],
  ["ef_plant_moss_enr_powder_1", "细磨荞花粉末", "粉末", "P1", "base", "verified", "solid", "item_plant_moss_enr_powder_1"],
  ["ef_plant_moss_enr_powder_2", "细磨柑实粉末", "粉末", "P1", "base", "verified", "solid", "item_plant_moss_enr_powder_2"],
  ["ef_byproduct_potato_moss_1", "平薯叶粉末", "粉末", "P2", "agri", "placeholder", "solid", "item_byproduct_potato_moss_1"],
  ["ef_byproduct_bean_moss_1", "球豆壳粉末", "粉末", "P2", "agri", "placeholder", "solid", "item_byproduct_bean_moss_1"],
  ["ef_plant_grass_spc_powder_1", "蓬茸锦草粉末", "粉末", "P1", "base", "derived", "solid", "item_plant_grass_spc_powder_1"],
  ["ef_plant_grass_spc_powder_2", "荆刺芽针粉末", "粉末", "P1", "base", "derived", "solid", "item_plant_grass_spc_powder_2"],
  ["ef_ingredient_flour_1", "面粉", "粉末", "P2", "agri", "placeholder", "solid", "item_Ingredient_flour_1"],
  // ── 第 7 类 精炼与中间体（补 22） ──
  ["ef_carbon_mtl", "碳块", "精炼与中间体", "P0", "base", "verified", "solid", "item_carbon_mtl"],
  ["ef_copper_nugget", "赤铜块", "精炼与中间体", "P1", "1.1", "derived", "solid", "item_copper_nugget"],
  ["ef_carbon_enr", "稳定碳块", "精炼与中间体", "P0", "base", "verified", "solid", "item_carbon_enr"],
  ["ef_crystal_enr", "密制晶体", "精炼与中间体", "P0", "base", "verified", "solid", "item_crystal_enr"],
  ["ef_quartz_enr", "高晶纤维", "精炼与中间体", "P0", "base", "verified", "solid", "item_quartz_enr"],
  ["ef_iron_enr", "钢块", "精炼与中间体", "P0", "base", "verified", "solid", "item_iron_enr"],
  ["ef_copper_enr", "赫铜块", "精炼与中间体", "P1", "1.2", "derived", "solid", "item_copper_enr"],
  ["ef_xiranite_powder", "息壤", "精炼与中间体", "P0", "base", "verified", "solid", "item_xiranite_powder"],
  ["ef_xiranite_poly", "壤晶", "精炼与中间体", "P1", "1.2", "derived", "solid", "item_xiranite_poly"],
  ["ef_copper_enr2", "灼铜块", "精炼与中间体", "P2", "1.2", "placeholder", "solid", "item_copper_enr2"],
  ["ef_copper_ming", "明状赤铜", "精炼与中间体", "P2", "1.5", "placeholder", "solid", "item_copper_ming"],
  ["ef_copper_hui", "晦状赤铜", "精炼与中间体", "P2", "1.5", "placeholder", "solid", "item_copper_hui"],
  ["ef_copper_enr_heng", "衡铜", "精炼与中间体", "P2", "1.5", "placeholder", "solid", "item_copper_enr_heng"],
  ["ef_copper_bright", "辉铜", "精炼与中间体", "P2", "1.5", "placeholder", "solid", "item_copper_bright"],
  ["ef_xiranite_enr_powder", "重息壤", "精炼与中间体", "P1", "1.2", "derived", "solid", "item_xiranite_enr_powder"],
  ["ef_xiranite_ming", "明状息壤", "精炼与中间体", "P2", "1.5", "placeholder", "solid", "item_xiranite_ming"],
  ["ef_xiranite_hui", "晦状息壤", "精炼与中间体", "P2", "1.5", "placeholder", "solid", "item_xiranite_hui"],
  ["ef_xiranite_enr_heng", "衡息壤", "精炼与中间体", "P2", "1.5", "placeholder", "solid", "item_xiranite_enr_heng"],
  ["ef_xiranite_lowpoly", "轻壤晶", "精炼与中间体", "P2", "1.5", "placeholder", "solid"],
  ["ef_muck_xiranite_1", "膨地啪", "精炼与中间体", "P2", "1.5", "placeholder", "solid", "item_muck_xiranite_1"],
  ["ef_muck_xiranite_2", "增速膨地啪", "精炼与中间体", "P2", "1.5", "placeholder", "solid"],
  ["ef_muck_xiranite_3", "臻品膨地啪", "精炼与中间体", "P2", "1.5", "placeholder", "solid"],
  // ── 第 8 类 液体/气体中间体 19 ──
  ["ef_gas_acid", "酸气", "液体/气体中间体", "P0", "base", "verified", "gas", "item_gas_acid"],
  ["ef_gas_water", "水蒸气", "液体/气体中间体", "P2", "1.3", "placeholder", "gas", "item_gas_water"],
  ["ef_gas_xiranite_enr", "重息壤气", "液体/气体中间体", "P2", "1.3", "placeholder", "gas", "item_gas_xiranite_enr"],
  ["ef_gas_copper", "气态赤铜", "液体/气体中间体", "P2", "1.3", "placeholder", "gas", "item_gas_copper"],
  ["ef_gas_copper_enr", "气态赫铜", "液体/气体中间体", "P2", "1.3", "placeholder", "gas", "item_gas_copper_enr"],
  ["ef_gas_copper_enr2", "气态灼铜", "液体/气体中间体", "P2", "1.3", "placeholder", "gas", "item_gas_copper_enr2"],
  ["ef_gas_copper_enr_heng", "气态衡铜", "液体/气体中间体", "P2", "1.3", "placeholder", "gas", "item_gas_copper_enr_heng"],
  ["ef_gas_xiranite_enr_heng", "气态衡息壤", "液体/气体中间体", "P2", "1.3", "placeholder", "gas", "item_gas_xiranite_enr_heng"],
  ["ef_gas_copper_bright_turbid", "浊型辉铜气", "液体/气体中间体", "P2", "1.3", "placeholder", "gas", "item_gas_copper_bright_turbid"],
  ["ef_gas_copper_bright_clear", "清型辉铜气", "液体/气体中间体", "P2", "1.3", "placeholder", "gas", "item_gas_copper_bright_clear"],
  ["ef_liquid_plant_grass_1", "锦草溶液", "液体/气体中间体", "P0", "base", "verified", "fluid", "item_liquid_plant_grass_1"],
  ["ef_liquid_plant_grass_2", "芽针溶液", "液体/气体中间体", "P0", "base", "verified", "fluid", "item_liquid_plant_grass_2"],
  ["ef_liquid_xiranite", "液化息壤", "液体/气体中间体", "P0", "base", "verified", "fluid", "item_liquid_xiranite"],
  ["ef_liquid_xiranite_enr", "液化重息壤", "液体/气体中间体", "P1", "1.2", "derived", "fluid", "item_liquid_xiranite_enr"],
  ["ef_liquid_xiranite_poly", "壤晶废液", "液体/气体中间体", "P1", "1.2", "derived", "fluid", "item_liquid_xiranite_poly"],
  ["ef_liquid_xiranite_lowpoly", "惰性壤晶废液", "液体/气体中间体", "P1", "1.2", "derived", "fluid", "item_liquid_xiranite_lowpoly"],
  ["ef_liquid_copper", "赤铜溶液", "液体/气体中间体", "P1", "1.1", "derived", "fluid", "item_liquid_copper"],
  ["ef_liquid_copper_enr", "赫铜溶液", "液体/气体中间体", "P1", "1.2", "derived", "fluid", "item_liquid_copper_enr"],
  ["ef_liquid_sewage", "污水", "液体/气体中间体", "P1", "base", "derived", "fluid", "item_liquid_sewage"],
  // ── 第 9 类 空容器 7 ──
  ["ef_glass_bottle", "紫晶质瓶", "空容器", "P0", "base", "verified", "solid", "item_glass_bottle"],
  ["ef_iron_bottle", "蓝铁瓶", "空容器", "P0", "base", "verified", "solid", "item_iron_bottle"],
  ["ef_glass_enr_bottle", "高晶质瓶", "空容器", "P0", "base", "verified", "solid", "item_glass_enr_bottle"],
  ["ef_iron_enr_bottle", "钢质瓶", "空容器", "P0", "base", "verified", "solid", "item_iron_enr_bottle"],
  ["ef_copper_bottle", "赤铜瓶", "空容器", "P1", "1.1", "derived", "solid", "item_copper_bottle"],
  ["ef_copper_enr_bottle", "赫铜瓶", "空容器", "P1", "1.2", "derived", "solid", "item_copper_enr_bottle"],
  ["ef_copper_jar", "赤铜耐压罐", "空容器", "P1", "1.5", "placeholder", "solid", "item_copper_jar"],
  // ── 第 10 类 灌装容器 24（6 瓶 × 4 液，不手写枚举） ──
  ...(() => {
    const bottles = [
      ["glass", "紫晶质瓶", "P0"], ["iron", "蓝铁瓶", "P0"], ["glassenr", "高晶质瓶", "P0"],
      ["ironenr", "钢质瓶", "P0"], ["copper", "赤铜瓶", "P1"], ["copperenr", "赫铜瓶", "P1"],
    ];
    const liquids = [
      ["water", "清水"], ["grass_1", "锦草溶液"], ["grass_2", "芽针溶液"], ["xiranite", "液化息壤"],
    ];
    return bottles.flatMap(([bp, bn, tier]) => liquids.map(([lp, ln]) => [
      `ef_fbottle_${bp}_${lp}`, `${bn}（${ln}）`, "灌装容器", tier, "base", "derived", "fluid", `item_fbottle_${bp}_${lp}`,
    ]));
  })(),
  // ── 第 11 类 零件（补 8） ──
  ["ef_glass_enr_cmpt", "高晶零件", "零件", "P0", "base", "verified", "solid", "item_glass_enr_cmpt"],
  ["ef_iron_enr_cmpt", "钢制零件", "零件", "P0", "base", "verified", "solid", "item_iron_enr_cmpt"],
  ["ef_copper_cmpt", "赤铜零件", "零件", "P1", "1.1", "derived", "solid", "item_copper_cmpt"],
  ["ef_copper_enr_cmpt", "赫铜零件", "零件", "P1", "1.2", "derived", "solid", "item_copper_enr_cmpt"],
  ["ef_copper_enr2_cmpt", "灼铜零件", "零件", "P2", "1.2", "placeholder", "solid", "item_copper_enr2_cmpt"],
  ["ef_copper_ming_cmpt", "明状赤铜零件", "零件", "P2", "1.5", "placeholder", "solid", "item_copper_ming_cmpt"],
  ["ef_copper_hui_cmpt", "晦状赤铜零件", "零件", "P2", "1.5", "placeholder", "solid", "item_copper_hui_cmpt"],
  ["ef_copper_bright_cmpt", "辉铜零件", "零件", "P2", "1.5", "placeholder", "solid", "item_copper_bright_cmpt"],
  // ── 第 12 类 元件/组件 4 ──
  ["ef_filter_core", "分离芯", "元件/组件", "P2", "1.5", "placeholder", "solid", "item_filter_core"],
  ["ef_copper_xiranite_ming", "铜封明壤元件", "元件/组件", "P2", "1.5", "placeholder", "solid", "item_copper_xiranite_ming"],
  ["ef_copper_xiranite_hui", "铜封重装组件", "元件/组件", "P2", "1.5", "placeholder", "solid", "item_copper_xiranite_hui"],
  ["ef_copper_bright_cube", "辉铜能量块", "元件/组件", "P2", "1.5", "placeholder", "solid", "item_copper_bright_cube"],
  // ── 第 13 类 装备原件 7 ──
  ["ef_equip_script_1", "紫晶装备原件", "装备原件", "P0", "base", "verified", "solid", "item_equip_script_1"],
  ["ef_equip_script_2", "蓝铁装备原件", "装备原件", "P0", "base", "verified", "solid", "item_equip_script_2"],
  ["ef_equip_script_3", "高晶装备原件", "装备原件", "P0", "base", "verified", "solid", "item_equip_script_3"],
  ["ef_equip_script_4", "息壤装备原件", "装备原件", "P0", "base", "verified", "solid", "item_equip_script_4"],
  ["ef_equip_script_4_1", "赤铜装备原件", "装备原件", "P1", "1.1", "derived", "solid", "item_equip_script_4_1"],
  ["ef_equip_script_4_2", "赫铜装备原件", "装备原件", "P1", "1.2", "derived", "solid", "item_equip_script_4_2"],
  ["ef_equip_script_4_3", "灼铜装备原件", "装备原件", "P2", "1.2", "placeholder", "solid", "item_equip_script_4_3"],
  // ── 第 15 类 药剂/成品 25（含复用第 19 类 4 项） ──
  ["ef_food_bottled_rec_hp_1", "荞愈胶囊", "药剂/成品", "P0", "base", "verified", "solid", "item_bottled_rec_hp_1"],
  ["ef_food_bottled_rec_hp_2", "优质荞愈胶囊", "药剂/成品", "P0", "base", "verified", "solid", "item_bottled_rec_hp_2"],
  ["ef_food_bottled_rec_hp_3", "精选荞愈胶囊", "药剂/成品", "P1", "base", "derived", "solid", "item_bottled_rec_hp_3"],
  ["ef_food_bottled_food_1", "柑实罐头", "药剂/成品", "P0", "base", "verified", "solid", "item_bottled_food_1"],
  ["ef_food_bottled_food_2", "优质柑实罐头", "药剂/成品", "P0", "base", "verified", "solid", "item_bottled_food_2"],
  ["ef_food_bottled_food_3", "精选柑实罐头", "药剂/成品", "P1", "base", "derived", "solid", "item_bottled_food_3"],
  ["ef_food_bottled_food_4", "锦草软饮", "药剂/成品", "P1", "base", "derived", "solid", "item_bottled_food_4"],
  ["ef_food_bottled_food_5", "优质锦草软饮", "药剂/成品", "P1", "base", "derived", "solid", "item_bottled_food_5"],
  ["ef_food_bottled_rec_hp_4", "芽针针剂", "药剂/成品", "P1", "base", "derived", "solid", "item_bottled_rec_hp_4"],
  ["ef_food_bottled_rec_hp_5", "优质芽针针剂", "药剂/成品", "P1", "base", "derived", "solid", "item_bottled_rec_hp_5"],
  ["ef_bottled_flower1spc_1", "小瓶荞复锭剂", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_flower1spc_1"],
  ["ef_bottled_flower1spc_2", "大瓶荞复锭剂", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_flower1spc_2"],
  ["ef_bottled_flower1spc_3", "精选荞复锭剂", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_flower1spc_3"],
  ["ef_bottled_flower2spc_1", "小瓶柑实冲剂", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_flower2spc_1"],
  ["ef_bottled_flower2spc_2", "大瓶柑实冲剂", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_flower2spc_2"],
  ["ef_bottled_flower2spc_3", "精选柑实冲剂", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_flower2spc_3"],
  ["ef_bottled_grass1spc_1", "锦草凉茶", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_grass1spc_1"],
  ["ef_bottled_grass1spc_2", "大碗锦草凉茶", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_grass1spc_2"],
  ["ef_bottled_grass2spc_1", "芽针喷剂", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_grass2spc_1"],
  ["ef_bottled_grass2spc_2", "大瓶芽针喷剂", "药剂/成品", "P1", "1.1", "verified", "solid", "item_bottled_grass2spc_2"],
  ["ef_plant_moss_spc_powder_1", "荞愈药粉", "药剂/成品", "P1", "1.1", "verified", "solid", "item_plant_moss_spc_powder_1"],
  ["ef_proc_bomb_1", "工业爆炸物", "药剂/成品", "P0", "base", "verified", "solid", "item_proc_bomb_1"],
  ["ef_bottled_insec1_1", "刻术瓶", "药剂/成品", "P2", "1.1", "placeholder", "solid", "item_bottled_insec1_1"],
  ["ef_bottled_insec2_1", "附术瓶", "药剂/成品", "P2", "1.1", "placeholder", "solid", "item_bottled_insec2_1"],
  ["ef_bottled_moss_1_2_1", "意乱药剂", "药剂/成品", "P2", "1.1", "placeholder", "solid", "item_bottled_moss_1_2_1"],
  // ── 第 16 类 食品工业中间体 7 ──
  ["ef_ingredient_paprika_1", "辣椒粉", "食品工业中间体", "P2", "agri", "placeholder", "solid", "item_Ingredient_paprika_1"],
  ["ef_ingredient_starch_1", "淀粉", "食品工业中间体", "P2", "agri", "placeholder", "solid", "item_Ingredient_starch_1"],
  ["ef_ingredient_sugar_1", "砂糖", "食品工业中间体", "P2", "agri", "placeholder", "solid", "item_Ingredient_sugar_1"],
  ["ef_ingredient_oil_1", "菜籽油", "食品工业中间体", "P2", "agri", "placeholder", "fluid", "item_Ingredient_oil_1"],
  ["ef_ingredient_130spice", "一百三十香", "食品工业中间体", "P2", "agri", "placeholder", "solid"],
  ["ef_ranch_fodder_1", "饱食饲料", "食品工业中间体", "P2", "agri", "placeholder", "solid", "item_ranch_fodder_1"],
  ["ef_ranch_fodder_2", "双效饱食饲料", "食品工业中间体", "P2", "agri", "placeholder", "solid", "item_ranch_fodder_2"],
  // ── 第 17 类 研究数据 3（本作原创） ──
  ["ef_research_data_basic", "工业数据·基础", "研究数据", "P0", "base", "placeholder", "solid"],
  ["ef_research_data_advanced", "工业数据·进阶", "研究数据", "P0", "base", "placeholder", "solid"],
  ["ef_research_data_precision", "工业数据·精密", "研究数据", "P0", "base", "placeholder", "solid"],
];

const palette = {
  "矿物原料": "#d8a85a", "天然液/气": "#6fb8d8", "种植作物": "#9ac86a", "种子": "#b6c878",
  "作物变种": "#c8a05a", "粉末": "#d8c88a", "精炼与中间体": "#a8b8c8", "液体/气体中间体": "#7cb8d0",
  "空容器": "#bfc8d0", "灌装容器": "#9cc4d8", "零件": "#9aa7b0", "元件/组件": "#b0a0d0",
  "装备原件": "#c8b070", "药剂/成品": "#d8a0b8", "食品工业中间体": "#d8b888", "研究数据": "#80c8c0",
};
const q = (v) => JSON.stringify(v);
const lines = rows.map(([id, fallbackName, category, tier, version, source, kind = "solid", slug]) => {
  const name = slug ? nameOf(slug, fallbackName) : fallbackName;
  const symbol = name.length <= 2 ? name : name.slice(0, 2);
  return `  { id: ${q(id)}, name: ${q(name)}, kind: ${q(kind)}, category: ${q(category)}, tier: ${q(tier)}, version: ${q(version)}, source: ${q(source)}, symbol: ${q(symbol)}, color: ${q(palette[category] ?? "#b0b8c0")} },`;
});

const pending = [
  ["ef_drop_lbmob_1", "草籽干粉", "item_drop_lbmob_1"],
  ["ef_drop_lbshamman_1", "软骨碎屑", "item_drop_lbshamman_1"],
  ["ef_drop_ethillu_1", "回响尘埃", "item_drop_ethillu_1"],
  ["ef_drop_jzmonk_1", "百年陈皮", "item_drop_jzmonk_1"],
  ["ef_drop_mushbug_1", "菌王之尘", "item_drop_mushbug_1"],
  ["ef_drop_klbuds_1", "残影露滴", "item_drop_klbuds_1"],
  ["ef_drop_lbshield_1", "苦涩麦粉", "item_drop_lbshield_1"],
].map(([id, fallback, slug]) => `  { id: ${q(id)}, name: ${q(nameOf(slug, fallback))}, kind: "solid", category: "生物野获", tier: "P2", version: "1.1", source: "placeholder" },`).join("\n");

/** 3 项 misc 药剂衍生（§4.7 表 12 的 17 条配方引用，但 §4.6 第 15 类 25 项清单未列，单独注册保证配方闭合；不计入 290 主表）。 */
const miscDerived = [
  ["ef_bottled_insec1_2", "刻术铁瓶", "item_bottled_insec1_2", "P2", "1.1"],
  ["ef_bottled_insec2_2", "附术铁瓶", "item_bottled_insec2_2", "P2", "1.1"],
  ["ef_plant_moss_spc_powder_2", "柑实冲剂", "item_plant_moss_spc_powder_2", "P1", "1.1"],
].map(([id, fallback, slug, tier, version]) => `  { id: ${q(id)}, name: ${q(nameOf(slug, fallback))}, kind: "solid", category: "药剂/成品", tier: ${q(tier)}, version: ${q(version)}, source: "verified" },`).join("\n");

// 保留 items.ts 的 63 项基础（含描述与符号色值）作为前段，替换生成段（幂等）。
const MARK = "  // === GENERATED BELOW (scripts/gen-items.mts) ===";
const existing = readFileSync(join(root, "src/eforge/content/items.ts"), "utf8");
const bodyStart = existing.indexOf("export const EFORGE_ITEMS: EforgeItemDef[] = [");
const bodyEnd = existing.indexOf("\n];", bodyStart);
let existingBody = existing.slice(bodyStart + "export const EFORGE_ITEMS: EforgeItemDef[] = [".length, bodyEnd);
const genAt = existingBody.indexOf(MARK);
if (genAt >= 0) existingBody = existingBody.slice(0, genAt);

const out = existing.slice(0, bodyStart) +
`/**
 * §4.6 全量物品主表 244 项（第 1-17 类 213 + 第 18 类 25 + 第 20 类 6）。
 * 另 46 项第 19 类新食品见 content/huntian.ts（由 scripts/gen-huntian.mts 生成），合计 290。
 * 7 项待补来源输入见 EFORGE_PENDING_SOURCE_ITEMS，仅作配方占位、不阻塞 M4。
 * 所有 ID 以 ef_ 开头；名称按官方社区 wiki 校对（名称以 JSON 名称表为准）。
 */
export const EFORGE_ITEMS: EforgeItemDef[] = [` +
existingBody + "\n" + MARK + "\n" + lines.join("\n") +
`];

/** 7 项含待补来源的 P2 食品输入（登记 placeholder-list.md；不计入 290 主表）。 */
export const EFORGE_PENDING_SOURCE_ITEMS: EforgeItemDef[] = [
${pending}
];

/** 3 项 misc 药剂衍生（§4.7 表 12 配方引用但未列入 §4.6 第 15 类 25 项清单；不计入 290 主表）。 */
export const EFORGE_MISC_DERIVED_ITEMS: EforgeItemDef[] = [
${miscDerived}
];
`;

writeFileSync(join(root, "src/eforge/content/items.ts"), out, "utf8");
console.log(`generated items.ts: ${existingBody.trim().split("\n").length} existing + ${rows.length} new = ${existingBody.trim().split("\n").length + rows.length} main items; + 46 foods = ${existingBody.trim().split("\n").length + rows.length + 46}`);
