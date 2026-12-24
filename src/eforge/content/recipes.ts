import type { EforgeSource, EforgeTier, EforgeVersion } from "../types";

export interface EforgeRecipeDef {
  id: string;
  name: string;
  buildingId: string;
  duration: number;
  processGroup: string;
  inputs: { itemId: string; amount: number }[];
  outputs: { itemId: string; amount: number }[];
  requiredTechId?: string;
  environment?: Record<string, number>;
  domain?: "industry" | "misc";
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
}

type Q = [string, number];
function mk(
  id: string, name: string, buildingId: string, duration: number, processGroup: string,
  inputs: Q[], outputs: Q[], requiredTechId: string,
  tier: EforgeTier = "P0", version: EforgeVersion = "base", source: EforgeSource = "verified",
  environment?: Record<string, number>,
): EforgeRecipeDef {
  return {
    id, name, buildingId, duration, processGroup,
    inputs: inputs.map(([itemId, amount]) => ({ itemId, amount })),
    outputs: outputs.map(([itemId, amount]) => ({ itemId, amount })),
    requiredTechId, tier, version, source,
    ...(environment ? { environment } : {}),
  };
}

/**
 * §4.7 表 1–8、11 的 P0 部分 + 武陵一期（天有洪炉 / 反应池 / 液气转化机）+ C6 研究数据。
 * 精炼/粉碎/配件/塑形/研磨 2s；封装/灌装/装备原件 10s；研究数据 6/8/10s。
 * 73 条 misc 配方见 content/huntian.ts（由 scripts/gen-huntian.mts 生成）。
 */
export const EFORGE_RECIPES: EforgeRecipeDef[] = [
  // ── 表 1 · 精炼炉（5 kW，2s 1:1 → 30/min） ──
  mk("ef_smelt_blueiron_ingot", "蓝铁块", "ef_smelter", 2, "精炼", [["ef_blueiron_ore", 1]], [["ef_blueiron_ingot", 1]], "ef_t_basic"),
  mk("ef_smelt_amethyst_fiber", "紫晶纤维", "ef_smelter", 2, "精炼", [["ef_amethyst_ore", 1]], [["ef_amethyst_fiber", 1]], "ef_t_basic"),
  mk("ef_smelt_crystal_shell", "晶体外壳", "ef_smelter", 2, "精炼", [["ef_originium_ore", 1]], [["ef_crystal_shell", 1]], "ef_t_basic"),
  mk("ef_smelt_dense_crystal", "密制晶体", "ef_smelter", 2, "精炼", [["ef_crystal_enr_powder", 1]], [["ef_crystal_enr", 1]], "ef_t_grind"),
  mk("ef_smelt_steel", "钢块", "ef_smelter", 2, "精炼", [["ef_iron_enr_powder", 1]], [["ef_iron_enr", 1]], "ef_t_blueiron"),
  mk("ef_smelt_high_fiber", "高晶纤维", "ef_smelter", 2, "精炼", [["ef_quartz_enr_powder", 1]], [["ef_quartz_enr", 1]], "ef_t_grind"),
  mk("ef_smelt_stable_carbon", "稳定碳块", "ef_smelter", 2, "精炼", [["ef_carbon_enr_powder", 1]], [["ef_carbon_enr", 1]], "ef_t_grind"),
  mk("ef_smelt_dense_crystal_powder", "致密晶体粉末", "ef_smelter", 2, "精炼", [["ef_originium_enr_powder", 1]], [["ef_crystal_enr_powder", 1]], "ef_t_grind"),
  mk("ef_smelt_carbon_from_moss", "碳块（荞花）", "ef_smelter", 2, "精炼", [["ef_plant_moss_1", 1]], [["ef_carbon_mtl", 1]], "ef_t_basic"),
  mk("ef_smelt_carbon_from_sandleaf", "碳块（砂叶）", "ef_smelter", 2, "精炼", [["ef_plant_moss_3", 1]], [["ef_carbon_mtl", 1]], "ef_t_basic"),
  mk("ef_smelt_copper_nugget", "赤铜块", "ef_smelter", 2, "精炼（液体模式）", [["ef_copper_ore", 1]], [["ef_copper_nugget", 1]], "ef_t_wuling2", "P1", "1.1", "derived"),
  // ── 表 2 · 粉碎机（5 kW，2s） ──
  mk("ef_crush_originium_powder", "源石粉末", "ef_crusher", 2, "粉碎", [["ef_originium_ore", 1]], [["ef_originium_powder", 1]], "ef_t_basic"),
  mk("ef_crush_amethyst_powder", "紫晶粉末", "ef_crusher", 2, "粉碎", [["ef_amethyst_ore", 1]], [["ef_amethyst_powder", 1]], "ef_t_basic"),
  mk("ef_crush_blueiron_powder", "蓝铁粉末", "ef_crusher", 2, "粉碎", [["ef_blueiron_ore", 1]], [["ef_blueiron_powder", 1]], "ef_t_basic"),
  mk("ef_crush_carbon_powder", "碳粉末", "ef_crusher", 2, "粉碎", [["ef_carbon_mtl", 1]], [["ef_carbon_powder", 2]], "ef_t_basic"),
  mk("ef_crush_crystal_powder", "晶体外壳粉末", "ef_crusher", 2, "粉碎", [["ef_crystal_shell", 1]], [["ef_crystal_powder", 1]], "ef_t_parts"),
  mk("ef_crush_moss_powder", "荞花粉末", "ef_crusher", 2, "粉碎", [["ef_plant_moss_1", 1]], [["ef_plant_moss_powder_1", 2]], "ef_t_basic"),
  mk("ef_crush_citrus_powder", "柑实粉末", "ef_crusher", 2, "粉碎", [["ef_plant_moss_2", 1]], [["ef_plant_moss_powder_2", 2]], "ef_t_basic"),
  mk("ef_crush_sandleaf_powder", "砂叶粉末", "ef_crusher", 2, "粉碎", [["ef_plant_moss_3", 1]], [["ef_plant_moss_powder_3", 3]], "ef_t_basic"),
  mk("ef_crush_bbflower_powder", "酮化灌木粉末", "ef_crusher", 2, "粉碎", [["ef_plant_bbflower_1", 1]], [["ef_plant_bbflower_powder_1", 2]], "ef_t_parts"),
  mk("ef_crush_grass_powder", "锦草粉末", "ef_crusher", 2, "粉碎", [["ef_plant_grass_1", 1]], [["ef_plant_grass_powder_1", 2]], "ef_t_basic"),
  mk("ef_crush_needle_powder", "芽针粉末", "ef_crusher", 2, "粉碎", [["ef_plant_grass_2", 1]], [["ef_plant_grass_powder_2", 2]], "ef_t_basic"),
  mk("ef_crush_copper_powder", "赤铜粉末", "ef_crusher", 2, "粉碎", [["ef_copper_ore", 1]], [["ef_copper_powder", 1]], "ef_t_wuling2", "P1", "1.1", "derived"),
  // ── 表 3 · 配件机（20 kW，2s）/ 塑形机（10 kW，2s） ──
  mk("ef_parts_amethyst", "紫晶零件", "ef_parts", 2, "零件", [["ef_amethyst_fiber", 1]], [["ef_amethyst_part", 1]], "ef_t_parts"),
  mk("ef_parts_iron", "铁制零件", "ef_parts", 2, "零件", [["ef_blueiron_ingot", 1]], [["ef_iron_part", 1]], "ef_t_parts"),
  mk("ef_parts_steel", "钢制零件", "ef_parts", 2, "零件", [["ef_iron_enr", 1]], [["ef_iron_enr_cmpt", 1]], "ef_t_blueiron"),
  mk("ef_parts_high", "高晶零件", "ef_parts", 2, "零件", [["ef_quartz_enr", 1]], [["ef_glass_enr_cmpt", 1]], "ef_t_grind"),
  // M6 · 武陵二期赤铜零件/瓶/装备原件占位配方（配比同构 ⚠️）
  mk("ef_parts_copper", "赤铜零件", "ef_parts", 2, "零件", [["ef_copper_nugget", 1]], [["ef_copper_cmpt", 1]], "ef_t_wuling2", "P1", "1.1", "derived"),
  mk("ef_shape_copper_bottle", "赤铜瓶", "ef_shaper", 2, "塑形", [["ef_copper_nugget", 2]], [["ef_copper_bottle", 1]], "ef_t_wuling2", "P1", "1.1", "derived"),
  mk("ef_shape_glass_bottle", "紫晶质瓶", "ef_shaper", 2, "塑形", [["ef_amethyst_fiber", 2]], [["ef_glass_bottle", 1]], "ef_t_parts"),
  mk("ef_shape_iron_bottle", "蓝铁瓶", "ef_shaper", 2, "塑形", [["ef_blueiron_ingot", 2]], [["ef_iron_bottle", 1]], "ef_t_parts"),
  mk("ef_shape_enr_bottle", "高晶质瓶", "ef_shaper", 2, "塑形", [["ef_quartz_enr", 2]], [["ef_glass_enr_bottle", 1]], "ef_t_grind"),
  mk("ef_shape_steel_bottle", "钢质瓶", "ef_shaper", 2, "塑形", [["ef_iron_enr", 2]], [["ef_iron_enr_bottle", 1]], "ef_t_blueiron"),
  // ── 表 4 · 研磨机（50 kW，2s，X粉末×2 + 砂叶粉末×1 → 致密粉末×1） ──
  ...([
    ["blueiron", "蓝铁粉末", "ef_blueiron_powder", "致密蓝铁粉末", "ef_iron_enr_powder", "ef_t_grind"],
    ["originium", "源石粉末", "ef_originium_powder", "致密源石粉末", "ef_originium_enr_powder", "ef_t_grind"],
    ["carbon", "碳粉末", "ef_carbon_powder", "致密碳粉末", "ef_carbon_enr_powder", "ef_t_grind"],
    ["crystal", "晶体外壳粉末", "ef_crystal_powder", "致密晶体粉末", "ef_crystal_enr_powder", "ef_t_grind"],
    ["amethyst", "紫晶粉末", "ef_amethyst_powder", "高晶粉末", "ef_quartz_enr_powder", "ef_t_grind"],
    ["moss", "荞花粉末", "ef_plant_moss_powder_1", "细磨荞花粉末", "ef_plant_moss_enr_powder_1", "ef_t_grind"],
    ["citrus", "柑实粉末", "ef_plant_moss_powder_2", "细磨柑实粉末", "ef_plant_moss_enr_powder_2", "ef_t_grind"],
  ] as const).map(([key, label, inId, outLabel, outId, tech]) =>
    mk(`ef_grind_${key}`, outLabel, "ef_grinder", 2, "研磨", [[inId, 2], ["ef_plant_moss_powder_3", 1]], [[outId, 1]], tech)),
  // ── 表 5 · 封装机（20 kW，10s → 6/min） ──
  mk("ef_pack_low_battery", "低容谷地电池", "ef_packager", 10, "封装", [["ef_amethyst_part", 5], ["ef_originium_powder", 10]], [["ef_low_battery", 1]], "ef_t_pack"),
  mk("ef_pack_mid_battery", "中容谷地电池", "ef_packager", 10, "封装", [["ef_iron_part", 10], ["ef_originium_powder", 15]], [["ef_mid_battery", 1]], "ef_t_pack"),
  mk("ef_pack_high_battery", "高容谷地电池", "ef_packager", 10, "封装", [["ef_iron_enr_cmpt", 10], ["ef_originium_enr_powder", 15]], [["ef_high_battery", 1]], "ef_t_blueiron"),
  mk("ef_pack_bomb", "工业爆炸物", "ef_packager", 10, "封装", [["ef_amethyst_part", 5], ["ef_plant_bbflower_powder_1", 1]], [["ef_proc_bomb_1", 1]], "ef_t_pack"),
  mk("ef_pack_wuling_low_battery", "低容武陵电池", "ef_packager", 10, "封装", [["ef_xiranite_powder", 5], ["ef_originium_enr_powder", 15]], [["ef_wuling_low_battery", 1]], "ef_t_wuling1", "P1", "1.1", "derived"),
  // ── 表 6 · 灌装机（20 kW，10s → 6/min） ──
  ...([
    ["rec_hp_1", "荞愈胶囊", "ef_glass_bottle", "ef_plant_moss_powder_1", "ef_food_bottled_rec_hp_1", 5, "ef_t_fill"],
    ["rec_hp_2", "优质荞愈胶囊", "ef_iron_bottle", "ef_plant_moss_powder_1", "ef_food_bottled_rec_hp_2", 10, "ef_t_fill"],
    ["rec_hp_3", "精选荞愈胶囊", "ef_iron_enr_bottle", "ef_plant_moss_enr_powder_1", "ef_food_bottled_rec_hp_3", 10, "ef_t_fill"],
    ["food_1", "柑实罐头", "ef_glass_bottle", "ef_plant_moss_powder_2", "ef_food_bottled_food_1", 5, "ef_t_fill"],
    ["food_2", "优质柑实罐头", "ef_iron_bottle", "ef_plant_moss_powder_2", "ef_food_bottled_food_2", 10, "ef_t_fill"],
    ["food_3", "精选柑实罐头", "ef_iron_enr_bottle", "ef_plant_moss_enr_powder_2", "ef_food_bottled_food_3", 10, "ef_t_fill"],
  ] as const).map(([key, label, bottle, powder, outId, qty, tech]) =>
    mk(`ef_fill_${key}`, label, "ef_filler", 10, "灌装", [[bottle, qty], [powder, qty]], [[outId, 1]], tech)),
  // ── 表 6 · 液体灌装（6 瓶 × 4 液 = 24 种满瓶，2s，30/min） ──
  ...([
    ["glass", "紫晶质瓶", "ef_glass_bottle", "P0"],
    ["iron", "蓝铁瓶", "ef_iron_bottle", "P0"],
    ["glassenr", "高晶质瓶", "ef_glass_enr_bottle", "P0"],
    ["ironenr", "钢质瓶", "ef_iron_enr_bottle", "P0"],
    ["copper", "赤铜瓶", "ef_copper_bottle", "P1"],
    ["copperenr", "赫铜瓶", "ef_copper_enr_bottle", "P1"],
  ] as const).flatMap(([bp, bn, bottle, tier]) => ([
    ["water", "清水", "ef_water", "water"],
    ["grass_1", "锦草溶液", "ef_liquid_plant_grass_1", "grass1"],
    ["grass_2", "芽针溶液", "ef_liquid_plant_grass_2", "grass2"],
    ["xiranite", "液化息壤", "ef_liquid_xiranite", "xiranite"],
  ] as const).map(([lp, ln, liquid, suffix]) => {
    const id = bp === "glass" && lp === "water" ? "ef_fill_glass_water"
      : bp === "glass" && lp === "grass_1" ? "ef_fill_glass_grass1"
      : `ef_fill_${bp}_${lp}`;
    return mk(id, `${bn}（${ln}）`, "ef_filler", 2, "液体灌装", [[bottle, 1], [liquid, 1]], [[`ef_fbottle_${bp}_${lp}`, 1]], "ef_t_fill", tier, "base", "derived");
  })),
  // ── 表 7 · 装备原件机（10 kW，10s → 6/min） ──
  mk("ef_winder_amethyst", "紫晶装备原件", "ef_winder", 10, "装备原件", [["ef_crystal_shell", 5], ["ef_amethyst_fiber", 5]], [["ef_equip_script_1", 1]], "ef_t_equip"),
  mk("ef_winder_blueiron", "蓝铁装备原件", "ef_winder", 10, "装备原件", [["ef_crystal_shell", 10], ["ef_blueiron_ingot", 10]], [["ef_equip_script_2", 1]], "ef_t_equip"),
  mk("ef_winder_high", "高晶装备原件", "ef_winder", 10, "装备原件", [["ef_crystal_enr", 10], ["ef_quartz_enr", 10]], [["ef_equip_script_3", 1]], "ef_t_equip"),
  mk("ef_winder_xiranite", "息壤装备原件", "ef_winder", 10, "装备原件", [["ef_crystal_enr", 10], ["ef_xiranite_powder", 10]], [["ef_equip_script_4", 1]], "ef_t_equip", "P1", "1.1", "derived"),
  mk("ef_winder_copper", "赤铜装备原件", "ef_winder", 10, "装备原件", [["ef_copper_cmpt", 10], ["ef_xiranite_powder", 10]], [["ef_equip_script_4_1", 1]], "ef_t_wuling2", "P1", "1.1", "derived"),
  // ── 表 8 · 采种机（10 kW）/ 种植机（20 kW），2s ──
  ...([
    ["moss_1", "荞花", "ef_plant_moss_1", "ef_plant_moss_seed_1", "荞花种子"],
    ["moss_2", "柑实", "ef_plant_moss_2", "ef_plant_moss_seed_2", "柑实种子"],
    ["moss_3", "砂叶", "ef_plant_moss_3", "ef_plant_moss_seed_3", "砂叶种子"],
    ["bbflower_1", "酮化灌木", "ef_plant_bbflower_1", "ef_plant_bbflower_seed_1", "酮化树种"],
    ["grass_1", "锦草", "ef_plant_grass_1", "ef_plant_grass_seed_1", "锦草种子"],
    ["grass_2", "芽针", "ef_plant_grass_2", "ef_plant_grass_seed_2", "芽针种子"],
    ["sp_1", "灰芦麦", "ef_plant_sp_1", "ef_plant_sp_seed_1", "灰芦麦种子"],
    ["sp_2", "苦叶椒", "ef_plant_sp_2", "ef_plant_sp_seed_2", "苦叶椒种子"],
    ["sp_3", "琼叶参", "ef_plant_sp_3", "ef_plant_sp_seed_3", "琼叶参种子"],
    ["sp_4", "金石稻", "ef_plant_sp_4", "ef_plant_sp_seed_4", "金石稻种子"],
  ] as const).flatMap(([key, label, crop, seed, seedLabel]) => [
    mk(`ef_seed_${key}`, `${seedLabel}（采种）`, "ef_seeder", 2, "采种", [[crop, 1]], [[seed, 2]], "ef_t_plant"),
    mk(`ef_plant_${key}`, `${label}（种植）`, "ef_planter", 2, "种植", [[seed, 1]], [[crop, 1]], "ef_t_plant"),
  ]),
  mk("ef_plant_grass1_liquid", "锦草（液体种植）", "ef_planter", 2, "液体种植", [["ef_plant_grass_seed_1", 1], ["ef_water", 1]], [["ef_plant_grass_1", 2]], "ef_t_fill"),
  mk("ef_plant_grass2_liquid", "芽针（液体种植）", "ef_planter", 2, "液体种植", [["ef_plant_grass_seed_2", 1], ["ef_water", 1]], [["ef_plant_grass_2", 2]], "ef_t_fill"),
  // ── 表 9 · 武陵一期（天有洪炉 / 液气转化机；气体散布机与 S12 留 M6） ──
  mk("ef_oven_xiranite", "息壤", "ef_xiran_oven", 2, "洪炉", [["ef_carbon_enr", 2], ["ef_water", 1]], [["ef_xiranite_powder", 1]], "ef_t_wuling1", "P0", "base", "verified"),
  mk("ef_oven_heavy_xiranite", "重息壤", "ef_xiran_oven", 2, "洪炉", [["ef_xiranite_powder", 2], ["ef_liquid_xiranite_poly", 1]], [["ef_xiranite_enr_powder", 1]], "ef_t_wuling1", "P1", "1.2", "placeholder"),
  mk("ef_conv_liquid_xiranite", "液化息壤→酸气 + 息壤气", "ef_conv_lg", 10, "液气转化", [["ef_liquid_xiranite", 1]], [["ef_gas_acid", 1], ["ef_gas_xiranite", 4]], "ef_t_wuling1", "P0", "base", "verified"),
  // ── M6 · 表 9 其余 P0 行 + 酸气链（散布机 / 沉积酸⇄酸气 / S12 环境约束） ──
  mk("ef_spread_acid", "酸气散布（酸气氛围 +1）", "ef_gas_spreader", 10, "气体散布", [["ef_gas_acid", 1]], [], "ef_t_wuling1", "P0", "base", "verified"),
  mk("ef_conv_precip_to_acid", "沉积酸→酸气", "ef_conv_lg", 2, "液气转化", [["ef_liquid_acid", 1]], [["ef_gas_acid", 1]], "ef_t_wuling1", "P1", "1.2", "verified"),
  mk("ef_conv_acid_to_precip", "酸气→沉积酸", "ef_conv_lg", 2, "液气转化", [["ef_gas_acid", 1]], [["ef_liquid_acid", 1]], "ef_t_wuling1", "P1", "1.2", "verified"),
  // S12：环境约束配方（酸气 ≥ 1）；灼铜线属 P2，此处作环境叠加验证用例
  mk("ef_smelt_burnt_copper", "灼铜块（酸气氛围）", "ef_smelter", 4, "精炼（酸气）", [["ef_copper_nugget", 1], ["ef_gas_acid", 1]], [["ef_copper_enr2", 1]], "ef_t_wuling2", "P2", "1.2", "placeholder", { acid: 1 }),
  // ── 表 10 · 反应池 R1 / R3 / R7 / R8（50 kW，2s，30/min） ──
  mk("ef_react_r1", "液化息壤", "ef_reactor", 2, "反应", [["ef_xiranite_powder", 1], ["ef_water", 1]], [["ef_liquid_xiranite", 1]], "ef_t_wuling1", "P0", "base", "verified"),
  // M8 补齐 R2（表 10 双输出：液化息壤 + 污水 → 壤晶废液 + 惰性壤晶废液），R2 → R3 / R6 的壤晶线自此可达。
  mk("ef_react_r2", "壤晶废液 + 惰性壤晶废液", "ef_reactor", 2, "反应", [["ef_liquid_xiranite", 1], ["ef_liquid_sewage", 1]], [["ef_liquid_xiranite_poly", 1], ["ef_liquid_xiranite_lowpoly", 1]], "ef_t_wuling1", "P1", "1.2", "derived"),
  mk("ef_react_r3", "壤晶 + 污水", "ef_reactor", 2, "反应", [["ef_liquid_xiranite_poly", 2], ["ef_blueiron_powder", 1]], [["ef_xiranite_poly", 1], ["ef_liquid_sewage", 1]], "ef_t_wuling1", "P1", "1.2", "derived"),
  mk("ef_react_r7", "锦草溶液", "ef_reactor", 2, "反应", [["ef_plant_grass_powder_1", 1], ["ef_water", 1]], [["ef_liquid_plant_grass_1", 1]], "ef_t_wuling1", "P0", "base", "verified"),
  mk("ef_react_r8", "芽针溶液", "ef_reactor", 2, "反应", [["ef_plant_grass_powder_2", 1], ["ef_water", 1]], [["ef_liquid_plant_grass_2", 1]], "ef_t_wuling1", "P0", "base", "verified"),
  // ── M8 · 表 10 R4 / R5 / R6（扩容反应池与反应池共用本表，2s / 30/min ✅） ──
  mk("ef_react_r4", "赤铜溶液", "ef_reactor", 2, "反应", [["ef_copper_powder", 1], ["ef_liquid_acid", 1]], [["ef_liquid_copper", 1]], "ef_t_wuling3", "P1", "1.2", "verified"),
  mk("ef_react_r5", "赫铜块 + 污水", "ef_reactor", 2, "反应", [["ef_liquid_copper_enr", 2], ["ef_blueiron_powder", 1]], [["ef_copper_enr", 1], ["ef_liquid_sewage", 1]], "ef_t_wuling3", "P1", "1.2", "verified"),
  mk("ef_react_r6", "液化重息壤", "ef_reactor", 2, "反应", [["ef_xiranite_enr_powder", 1], ["ef_liquid_acid", 1]], [["ef_liquid_xiranite_enr", 1]], "ef_t_wuling3", "P1", "1.2", "verified"),
  // ── M8 · 表 9 提纯机（赤铜溶液×4 → 赫铜溶液×1 + 沉积酸×1，2s / 30/min ✅） ──
  mk("ef_purify_copper", "赫铜溶液 + 沉积酸（提纯）", "ef_purifier", 2, "提纯", [["ef_liquid_copper", 4]], [["ef_liquid_copper_enr", 1], ["ef_liquid_acid", 1]], "ef_t_wuling3", "P1", "1.2", "verified"),
  // ── M8 · 表 5 中容武陵电池（原料含武陵线中间体，比例 ⚠️ 占位） ──
  mk("ef_pack_wuling_mid_battery", "中容武陵电池", "ef_packager", 10, "封装", [["ef_copper_enr_cmpt", 10], ["ef_originium_enr_powder", 15]], [["ef_wuling_mid_battery", 1]], "ef_t_wuling3", "P1", "1.2", "placeholder"),
  // 高容武陵电池：wiki 原文「衡息壤×5 + 致密源石粉末×20 → 1」（10s，6/min），原料属 1.5 明晦线（P2）。
  mk("ef_pack_wuling_high_battery", "高容武陵电池", "ef_packager", 10, "封装", [["ef_xiranite_enr_heng", 5], ["ef_originium_enr_powder", 20]], [["ef_wuling_high_battery", 1]], "ef_t_wuling3", "P1", "1.5", "derived"),
  // ── M8 · 表 6 武陵药剂线（锦草软饮 / 芽针针剂，10s 6/min ✅ wiki 直接给出） ──
  mk("ef_pack_drink_grass", "锦草软饮", "ef_packager", 10, "封装", [["ef_iron_part", 10], ["ef_fbottle_iron_grass_1", 5]], [["ef_food_bottled_food_4", 1]], "ef_t_fill", "P1", "base", "verified"),
  mk("ef_pack_drink_grass_2", "优质锦草软饮", "ef_packager", 10, "封装", [["ef_copper_cmpt", 10], ["ef_fbottle_copper_grass_1", 5]], [["ef_food_bottled_food_5", 1]], "ef_t_wuling2", "P1", "1.1", "verified"),
  mk("ef_pack_inject_grass", "芽针针剂", "ef_packager", 10, "封装", [["ef_iron_part", 10], ["ef_fbottle_iron_grass_2", 5]], [["ef_food_bottled_rec_hp_4", 1]], "ef_t_fill", "P1", "base", "verified"),
  mk("ef_pack_inject_grass_2", "优质芽针针剂", "ef_packager", 10, "封装", [["ef_copper_cmpt", 10], ["ef_fbottle_copper_grass_2", 5]], [["ef_food_bottled_rec_hp_5", 1]], "ef_t_wuling2", "P1", "1.1", "verified"),
  // ── M8 · 表 3 塑形机 · 赤铜耐压罐（wiki 原文：赤铜块×2 + 惰气×1 → 耐压罐×1，2s ✅） ──
  // 惰气来自惰气泉 + 气体收集泵，故门槛落在 `ef_t_gas`；满罐灌装/拆解需要 `ef_gasjar_*` 物品，
  // 本里程碑不新增物品（保持 290 主表口径），整条登记 placeholder-list.md 的 unreachable-pending。
  mk("ef_shape_copper_jar", "赤铜耐压罐", "ef_shaper", 2, "塑形", [["ef_copper_nugget", 2], ["ef_gas_inert", 1]], [["ef_copper_jar", 1]], "ef_t_gas", "P1", "1.5", "verified"),
  // ── M8 · 表 3 配件机 / 塑形机（赫铜线已在武陵三期段；灼铜线属 P2 占位） ──
  mk("ef_parts_copper_enr", "赫铜零件", "ef_parts", 2, "零件", [["ef_copper_enr", 1]], [["ef_copper_enr_cmpt", 1]], "ef_t_wuling3", "P1", "1.2", "derived"),
  mk("ef_shape_copper_enr_bottle", "赫铜瓶", "ef_shaper", 2, "塑形", [["ef_copper_enr", 2]], [["ef_copper_enr_bottle", 1]], "ef_t_wuling3", "P1", "1.2", "derived"),
  mk("ef_winder_copper_enr", "赫铜装备原件", "ef_winder", 10, "装备原件", [["ef_copper_enr_cmpt", 10], ["ef_xiranite_enr_powder", 10]], [["ef_equip_script_4_2", 1]], "ef_t_wuling3", "P1", "1.2", "derived"),
  // ── M8 · 气体工业（表 9 固气转化机：息壤气×1 ⇄ 息壤×1，2s ⚠️ 占位；两条配方实现双向） ──
  mk("ef_conv_sg_to_xiranite", "息壤气 → 息壤", "ef_conv_sg", 2, "固气转化", [["ef_gas_xiranite", 1]], [["ef_xiranite_powder", 1]], "ef_t_gas", "P2", "1.3", "placeholder"),
  mk("ef_conv_sg_to_gas", "息壤 → 息壤气", "ef_conv_sg", 2, "固气转化", [["ef_xiranite_powder", 1]], [["ef_gas_xiranite", 1]], "ef_t_gas", "P2", "1.3", "placeholder"),
  // ── M8 · 气体反应炉 / 废料处理机 / 平衡炉 / 明晦炉 / 分影明晦炉：配方未公开，整条 P2 占位（minimal 1 入 1 出，⚠️） ──
  mk("ef_react_gas_steam", "水蒸气", "ef_gas_reactor", 2, "气体反应", [["ef_water", 1]], [["ef_gas_water", 1]], "ef_t_gas", "P2", "1.3", "placeholder"),
  mk("ef_react_gas_xiranite_enr", "重息壤气", "ef_gas_reactor", 2, "气体反应", [["ef_xiranite_enr_powder", 1]], [["ef_gas_xiranite_enr", 1]], "ef_t_gas", "P2", "1.3", "placeholder"),
  mk("ef_react_gas_copper", "气态赤铜", "ef_gas_reactor", 2, "气体反应", [["ef_copper_nugget", 1]], [["ef_gas_copper", 1]], "ef_t_gas", "P2", "1.3", "placeholder"),
  mk("ef_waste_sewage", "废液处理", "ef_waste", 2, "废液处理", [["ef_liquid_xiranite_lowpoly", 1]], [["ef_liquid_sewage", 1]], "ef_t_array", "P2", "1.5", "placeholder"),
  mk("ef_balance_heng", "衡铜", "ef_balance", 2, "明晦中和", [["ef_copper_ming", 1]], [["ef_copper_enr_heng", 1]], "ef_t_array", "P2", "1.5", "placeholder"),
  mk("ef_magic1_ming", "明状息壤", "ef_magic1", 2, "阵列", [["ef_xiranite_powder", 1]], [["ef_xiranite_ming", 1]], "ef_t_array", "P2", "1.5", "placeholder"),
  mk("ef_magic2_hui", "晦状息壤", "ef_magic2", 2, "分影明晦", [["ef_xiranite_ming", 1]], [["ef_xiranite_hui", 1]], "ef_t_array", "P2", "1.5", "placeholder"),
  // ── M8 · 农场 9 作物（采种 / 种植，2s，同构 ⚠️；并入现有采种机 / 种植机） ──
  ...([
    ["corp_potato", "平薯", "ef_corp_potato_1", "ef_corp_potato_seed_1", "平薯块茎"],
    ["corp_tomato", "茄果", "ef_corp_tomato_1", "ef_corp_tomato_seed_1", "茄果种子"],
    ["corp_cabbage", "青菜", "ef_corp_cabbage_1", "ef_corp_cabbage_seed_1", "青菜种子"],
    ["corp_sugarcane", "脆蔗", "ef_corp_sugarcane_1", "ef_corp_sugarcane_seed_1", "脆蔗种子"],
    ["corp_bean", "球豆", "ef_corp_bean_1", "ef_corp_bean_seed_1", "球豆种子"],
    ["corp_mushroom", "多味菇", "ef_corp_mushroom_1", "ef_corp_mushroom_seed_1", "多味菇孢子"],
    ["corp_strawberry", "青叶莓", "ef_corp_strawberry_1", "ef_corp_strawberry_seed_1", "青叶莓种子"],
    ["corp_whitegourd", "白瓜", "ef_corp_whitegourd_1", "ef_corp_whitegourd_seed_1", "白瓜种子"],
    ["corp_canolaflower", "籽油花", "ef_corp_canolaflower_1", "ef_corp_canolaflower_seed_1", "籽油花种子"],
  ] as const).flatMap(([key, label, crop, seed, seedLabel]) => [
    mk(`ef_seed_${key}`, `${seedLabel}（采种）`, "ef_seeder", 2, "采种", [[crop, 1]], [[seed, 2]], "ef_t_agri", "P2", "agri", "placeholder"),
    mk(`ef_plant_${key}`, `${label}（种植）`, "ef_planter", 2, "种植", [[seed, 1]], [[crop, 1]], "ef_t_agri", "P2", "agri", "placeholder"),
  ]),
  // 种植副产：平薯 → 平薯叶、球豆 → 球豆壳。计划书口径是「每 N 次确定性副产」，但配方模型没有计数器，
  // 这里用「作物 ×2 → 副产 ×1」的独立配方近似（⚠️ 占位，等价于 1/2 产出率），不引入随机数。
  mk("ef_plant_potato_leaf", "平薯叶（副产）", "ef_planter", 2, "种植", [["ef_corp_potato_1", 2]], [["ef_byproduct_potato_1", 1]], "ef_t_agri", "P2", "agri", "placeholder"),
  mk("ef_plant_bean_shell", "球豆壳（副产）", "ef_planter", 2, "种植", [["ef_corp_bean_1", 2]], [["ef_byproduct_bean_1", 1]], "ef_t_agri", "P2", "agri", "placeholder"),
  // ── M8 · 农场食品中间体（粉碎机 / 反应池，同构 ⚠️；一百三十香配方未公开，登记 unreachable-pending） ──
  mk("ef_crush_flour", "面粉", "ef_crusher", 2, "粉碎", [["ef_plant_sp_1", 1]], [["ef_ingredient_flour_1", 2]], "ef_t_agri", "P2", "agri", "placeholder"),
  mk("ef_crush_paprika", "辣椒粉", "ef_crusher", 2, "粉碎", [["ef_plant_sp_2", 1]], [["ef_ingredient_paprika_1", 2]], "ef_t_agri", "P2", "agri", "placeholder"),
  mk("ef_crush_starch", "淀粉", "ef_crusher", 2, "粉碎", [["ef_corp_potato_1", 1]], [["ef_ingredient_starch_1", 2]], "ef_t_agri", "P2", "agri", "placeholder"),
  mk("ef_crush_sugar", "砂糖", "ef_crusher", 2, "粉碎", [["ef_corp_sugarcane_1", 1]], [["ef_ingredient_sugar_1", 2]], "ef_t_agri", "P2", "agri", "placeholder"),
  mk("ef_crush_byproduct_potato", "平薯叶粉末", "ef_crusher", 2, "粉碎", [["ef_byproduct_potato_1", 1]], [["ef_byproduct_potato_moss_1", 2]], "ef_t_agri", "P2", "agri", "placeholder"),
  mk("ef_crush_byproduct_bean", "球豆壳粉末", "ef_crusher", 2, "粉碎", [["ef_byproduct_bean_1", 1]], [["ef_byproduct_bean_moss_1", 2]], "ef_t_agri", "P2", "agri", "placeholder"),
  // 变种粉末：P1 混天配方（ef_simple_07 / ef_simple_09）的原料，补上粉碎来源以满足 P1 可达性。
  mk("ef_crush_grass_spc_1", "蓬茸锦草粉末", "ef_crusher", 2, "粉碎", [["ef_plant_grass_spc_1", 1]], [["ef_plant_grass_spc_powder_1", 2]], "ef_t_plant", "P1", "base", "derived"),
  mk("ef_crush_grass_spc_2", "荆刺芽针粉末", "ef_crusher", 2, "粉碎", [["ef_plant_grass_spc_2", 1]], [["ef_plant_grass_spc_powder_2", 2]], "ef_t_plant", "P1", "base", "derived"),
  // ── M8 · 表 10 R9 / R10 / R11（反应池与扩容反应池共用，2s ⚠️ 农场线） ──
  mk("ef_react_r9", "菜籽油", "ef_reactor", 2, "反应", [["ef_corp_canolaflower_1", 1], ["ef_water", 1]], [["ef_ingredient_oil_1", 1]], "ef_t_agri", "P2", "agri", "placeholder"),
  mk("ef_react_r10", "饱食饲料", "ef_reactor", 2, "反应", [["ef_byproduct_potato_moss_1", 1], ["ef_water", 1]], [["ef_ranch_fodder_1", 1]], "ef_t_agri", "P2", "agri", "placeholder"),
  mk("ef_react_r11", "双效饱食饲料", "ef_reactor", 2, "反应", [["ef_byproduct_bean_moss_1", 1], ["ef_water", 1]], [["ef_ranch_fodder_2", 1]], "ef_t_agri", "P2", "agri", "placeholder"),
  // ── M8 · 表 6 拆解机（任意满瓶 ×1 → 空瓶 ×1 + 内容液 ×1，2s ✅ 同构）──
  // 与 24 条液体灌装配方一一对称；输出空瓶本就在订单物品池中（由塑形机产出），
  // 内容液是 fluid 不进订单池，因此不改变 §4.7 订单物品池的集合。
  ...([
    ["glass", "紫晶质瓶", "ef_glass_bottle"],
    ["iron", "蓝铁瓶", "ef_iron_bottle"],
    ["glassenr", "高晶质瓶", "ef_glass_enr_bottle"],
    ["ironenr", "钢质瓶", "ef_iron_enr_bottle"],
    ["copper", "赤铜瓶", "ef_copper_bottle"],
    ["copperenr", "赫铜瓶", "ef_copper_enr_bottle"],
  ] as const).flatMap(([bp, bn, bottle]) => ([
    ["water", "清水", "ef_water"],
    ["grass_1", "锦草溶液", "ef_liquid_plant_grass_1"],
    ["grass_2", "芽针溶液", "ef_liquid_plant_grass_2"],
    ["xiranite", "液化息壤", "ef_liquid_xiranite"],
  ] as const).map(([lp, ln, liquid]) =>
    mk(`ef_dismantle_${bp}_${lp}`, `${bn}（${ln}）拆解`, "ef_dismantler", 2, "拆解",
      [[`ef_fbottle_${bp}_${lp}`, 1]], [[bottle, 1], [liquid, 1]], "ef_t_fill", "P0", "base", "derived"))),
  // ── C6 · 研究数据（研发站 ef_research，本作原创占位） ──
  mk("ef_research_basic", "工业数据·基础", "ef_research", 6, "研究", [["ef_originium_powder", 4], ["ef_crystal_shell", 2]], [["ef_research_data_basic", 2]], "ef_t_basic", "P0", "base", "placeholder"),
  mk("ef_research_advanced", "工业数据·进阶", "ef_research", 8, "研究", [["ef_research_data_basic", 1], ["ef_amethyst_part", 2]], [["ef_research_data_advanced", 1]], "ef_t_basic", "P0", "base", "placeholder"),
  mk("ef_research_precision", "工业数据·精密", "ef_research", 10, "研究", [["ef_research_data_advanced", 1], ["ef_crystal_shell", 2]], [["ef_research_data_precision", 1]], "ef_t_basic", "P0", "base", "placeholder"),
  // ── C6 · 研究模式：沿用上游 matrix_research 特殊流程（3s/批，无固定输入输出，按选中科技 costs 消耗研究数据推进进度） ──
  //     id 保持 "matrix_research"（引擎按此 id 分支）；不进入 290/73 的配方统计（属科技研究协议配方）。
  ...([["matrix_research", "研究模式", 3]] as const).map(([id, name, duration]) =>
    mk(id, name, "ef_research", duration, "研究", [], [], "ef_t_basic", "P0", "base", "placeholder")),
];
