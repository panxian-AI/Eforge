import type { EforgeItemKind, EforgeSource, EforgeTier, EforgeVersion } from "../types";

export interface EforgeItemDef {
  id: string;
  name: string;
  /** 逻辑物态：gas 在运行时映射为 fluid（走管道/储罐），eforgeKind 保留气体语义。 */
  kind: EforgeItemKind;
  category: string;
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
  symbol?: string;
  color?: string;
  description?: string;
}

/**
 * M2 基础闭环物品（M4 用 §4.6 的 213 种物品全量表替换本表）。
 * 所有 ID 以 ef_ 开头；数值口径见 docs/IMPLEMENTATION-PLAN.md §4.6 / §4.7。
 */
/**
 * §4.6 全量物品主表 244 项（第 1-17 类 213 + 第 18 类 25 + 第 20 类 6）。
 * 另 46 项第 19 类新食品见 content/huntian.ts（由 scripts/gen-huntian.mts 生成），合计 290。
 * 7 项待补来源输入见 EFORGE_PENDING_SOURCE_ITEMS，仅作配方占位、不阻塞 M4。
 * 所有 ID 以 ef_ 开头；名称按官方社区 wiki 校对（名称以 JSON 名称表为准）。
 */
/**
 * §4.6 全量物品主表 244 项（第 1-17 类 213 + 第 18 类 25 + 第 20 类 6）。
 * 另 46 项第 19 类新食品见 content/huntian.ts（由 scripts/gen-huntian.mts 生成），合计 290。
 * 7 项待补来源输入见 EFORGE_PENDING_SOURCE_ITEMS，仅作配方占位、不阻塞 M4。
 * 所有 ID 以 ef_ 开头；名称按官方社区 wiki 校对（名称以 JSON 名称表为准）。
 */
/**
 * §4.6 全量物品主表 244 项（第 1-17 类 213 + 第 18 类 25 + 第 20 类 6）。
 * 另 46 项第 19 类新食品见 content/huntian.ts（由 scripts/gen-huntian.mts 生成），合计 290。
 * 7 项待补来源输入见 EFORGE_PENDING_SOURCE_ITEMS，仅作配方占位、不阻塞 M4。
 * 所有 ID 以 ef_ 开头；名称按官方社区 wiki 校对（名称以 JSON 名称表为准）。
 */
export const EFORGE_ITEMS: EforgeItemDef[] = [
  // 矿物原料（区域图矿点）
  { id: "ef_originium_ore", name: "源矿", kind: "solid", category: "矿物原料", tier: "P0", version: "base", source: "verified", symbol: "源矿", color: "#e0a84e", description: "谷地最常见的矿物原料，可精炼为晶体外壳或粉碎为源石粉末。" },
  { id: "ef_amethyst_ore", name: "紫晶矿", kind: "solid", category: "矿物原料", tier: "P0", version: "base", source: "verified", symbol: "紫晶", color: "#b07fd6", description: "紫晶系原料，精炼为紫晶纤维。" },
  { id: "ef_blueiron_ore", name: "蓝铁矿", kind: "solid", category: "矿物原料", tier: "P0", version: "base", source: "verified", symbol: "蓝铁", color: "#6f9fd8", description: "蓝铁系原料，精炼为蓝铁块。" },
  // 粉末
  { id: "ef_originium_powder", name: "源石粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "源粉", color: "#e8c37a", description: "源矿粉碎而成，电池与多种中间体的基础原料。" },
  { id: "ef_amethyst_powder", name: "紫晶粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "紫粉", color: "#c79ae6", description: "紫晶矿粉碎而成。" },
  { id: "ef_blueiron_powder", name: "蓝铁粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "蓝粉", color: "#8fb6e6", description: "蓝铁矿粉碎而成。" },
  // 精炼与中间体
  { id: "ef_crystal_shell", name: "晶体外壳", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "晶壳", color: "#e6d9a8", description: "源矿精炼产物。" },
  { id: "ef_amethyst_fiber", name: "紫晶纤维", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "紫纤", color: "#b78fdc", description: "紫晶矿精炼产物，配件机的原料。" },
  { id: "ef_blueiron_ingot", name: "蓝铁块", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "蓝块", color: "#7fa8d8", description: "蓝铁矿精炼产物。" },
  // 零件
  { id: "ef_amethyst_part", name: "紫晶零件", kind: "solid", category: "零件", tier: "P0", version: "base", source: "verified", symbol: "紫件", color: "#a97fd0", description: "紫晶纤维加工成的零件。" },
  { id: "ef_iron_part", name: "铁制零件", kind: "solid", category: "零件", tier: "P0", version: "base", source: "verified", symbol: "铁件", color: "#9aa7b0", description: "蓝铁块加工成的零件。" },
  // 电池（也是热能池燃料，§4.7 表 11）
  { id: "ef_low_battery", name: "低容谷地电池", kind: "solid", category: "电池", tier: "P0", version: "base", source: "verified", symbol: "低电", color: "#d9b84e", description: "谷地基础电池，可作热能池燃料（220 kW）。" },
  { id: "ef_mid_battery", name: "中容谷地电池", kind: "solid", category: "电池", tier: "P0", version: "base", source: "verified", symbol: "中电", color: "#d6a33e", description: "谷地中级电池，可作热能池燃料（420 kW）。" },
  { id: "ef_high_battery", name: "高容谷地电池", kind: "solid", category: "电池", tier: "P0", version: "base", source: "verified", symbol: "高电", color: "#d18f2f", description: "谷地高级电池，可作热能池燃料（1100 kW）。" },
  { id: "ef_wuling_low_battery", name: "低容武陵电池", kind: "solid", category: "电池", tier: "P1", version: "1.1", source: "verified", symbol: "武低", color: "#e3c15c", description: "武陵线基础电池，可作热能池燃料（1600 kW）。" },
  { id: "ef_wuling_mid_battery", name: "中容武陵电池", kind: "solid", category: "电池", tier: "P1", version: "1.2", source: "placeholder", symbol: "武中", color: "#e0b24a", description: "武陵线中级电池（数值占位）。" },
  { id: "ef_wuling_high_battery", name: "高容武陵电池", kind: "solid", category: "电池", tier: "P1", version: "1.5", source: "placeholder", symbol: "武高", color: "#dca83c", description: "武陵线高级电池（数值占位）。" },
  // 液体（区域图清水泉，M3 起由水泵抽取）
  { id: "ef_water", name: "清水", kind: "fluid", category: "液体", tier: "P0", version: "base", source: "verified", symbol: "水", color: "#5fb6e8", description: "区域图清水泉抽取的天然液体，经接入港送入基地。" },

  // ────────────────────────── 第 18 类 生物野获（P1-A；区域图生物聚集区产出，ID 规则 ef_ + slug 去 item_） ──────────────────────────
  // 牙兽群栖地（eco_fang）
  { id: "ef_drop_dog_1", name: "兽肉", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "verified", symbol: "兽肉", color: "#c96f5a", description: "野生牙兽的常见掉落，可作为食品原料。" },
  { id: "ef_drop_erhound_1", name: "刺鼻干肉", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "干肉", color: "#b07050", description: "牙兽群栖地的野获（归属占位，待校对）。" },
  { id: "ef_drop_firebat_1", name: "异色油脂", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "油脂", color: "#d89a4a", description: "牙兽群栖地的稀有野获（归属占位，待校对）。" },
  // 虫鸣湿地（eco_swarm）
  { id: "ef_drop_slimeml_1", name: "虫肉", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "虫肉", color: "#9fb85a", description: "虫鸣湿地的常见野获。" },
  { id: "ef_drop_hsfly_1", name: "水灯虫的灯坠", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "灯坠", color: "#a7d0a0", description: "虫鸣湿地的野获。" },
  { id: "ef_drop_hscrane_1", name: "竹林虫蛹", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "虫蛹", color: "#9aa86a", description: "虫鸣湿地的野获。" },
  { id: "ef_bug_glow", name: "萤壳虫", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "萤虫", color: "#b6e37a", description: "虫鸣湿地采集的野外小虫，简易制作原料。" },
  { id: "ef_bug_scorch", name: "灼壳虫", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "灼虫", color: "#e08a5a", description: "虫鸣湿地采集的野外小虫，简易制作原料。" },
  // 浅湾水栖群落（eco_shoal）
  { id: "ef_drop_wgslime_1", name: "坚韧的水", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "韧水", color: "#6fb0c9", description: "浅湾水栖群落的常见野获。" },
  { id: "ef_drop_wgthorns_1", name: "天然气泡水", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "泡水", color: "#7fc4d8", description: "浅湾水栖群落的野获。" },
  { id: "ef_drop_wgshoal_1", name: "甜腻黑水", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "黑水", color: "#7f8fb0", description: "浅湾水栖群落的野获。" },
  { id: "ef_drop_wgabyss_1", name: "速成陈酿", kind: "solid", category: "生物野获", tier: "P1", version: "base", source: "derived", symbol: "陈酿", color: "#c99a6a", description: "浅湾水栖群落的稀有野获。" },
  // 山麓角兽群（eco_herd）
  { id: "ef_drop_hshog_1", name: "球刺兽的肝脏", kind: "solid", category: "生物野获", tier: "P1", version: "1.1", source: "derived", symbol: "肝脏", color: "#a86458", description: "山麓角兽群的常见野获。" },
  { id: "ef_drop_hstiger_1", name: "彪兽的长绒", kind: "solid", category: "生物野获", tier: "P1", version: "1.1", source: "derived", symbol: "长绒", color: "#c9b07a", description: "山麓角兽群的野获。" },
  { id: "ef_drop_hsbear_1", name: "咆兽的辫束", kind: "solid", category: "生物野获", tier: "P1", version: "1.1", source: "derived", symbol: "辫束", color: "#a8905a", description: "山麓角兽群的野获。" },
  { id: "ef_drop_sandb_1", name: "大斧角", kind: "solid", category: "生物野获", tier: "P1", version: "1.1", source: "derived", symbol: "斧角", color: "#b0a58a", description: "山麓角兽群的野获。" },
  { id: "ef_drop_jzogre_1", name: "尾尖金甲", kind: "solid", category: "生物野获", tier: "P1", version: "1.1", source: "derived", symbol: "金甲", color: "#d8b84a", description: "山麓角兽群的稀有野获。" },
  { id: "ef_drop_mimicw_1", name: "虬兽的须", kind: "solid", category: "生物野获", tier: "P1", version: "1.1", source: "derived", symbol: "虬须", color: "#8fa89a", description: "山麓角兽群的稀有野获。" },
  // 墨影兽群（eco_ink，P2 预留）
  { id: "ef_drop_inkbiter_1", name: "小墨团", kind: "solid", category: "生物野获", tier: "P2", version: "1.5", source: "derived", symbol: "墨团", color: "#5a5a7a", description: "墨影兽群的野获（P2 预留）。" },
  { id: "ef_drop_inklion_1", name: "敕律玉球", kind: "solid", category: "生物野获", tier: "P2", version: "1.5", source: "derived", symbol: "玉球", color: "#7a8fb0", description: "墨影兽群的野获（P2 预留）。" },
  { id: "ef_drop_inkkirin_1", name: "降劫雨露", kind: "solid", category: "生物野获", tier: "P2", version: "1.5", source: "derived", symbol: "雨露", color: "#8fa8c9", description: "墨影兽群的野获（P2 预留）。" },
  { id: "ef_drop_klcreatures_1", name: "影兽衔石", kind: "solid", category: "生物野获", tier: "P2", version: "1.5", source: "derived", symbol: "衔石", color: "#6a7a8a", description: "墨影兽群的野获（P2 预留）。" },
  // 异香兽群（eco_aroma，P2 预留）
  { id: "ef_drop_agmelee_1", name: "坚硬异香石", kind: "solid", category: "生物野获", tier: "P2", version: "1.2", source: "derived", symbol: "硬石", color: "#b08ad0", description: "异香兽群的野获（P2 预留）。" },
  { id: "ef_drop_agrange_1", name: "高能异香石", kind: "solid", category: "生物野获", tier: "P2", version: "1.2", source: "derived", symbol: "能石", color: "#c09ae0", description: "异香兽群的野获（P2 预留）。" },
  { id: "ef_drop_agfly_1", name: "中空异香石", kind: "solid", category: "生物野获", tier: "P2", version: "1.2", source: "derived", symbol: "空石", color: "#a07ac0", description: "异香兽群的野获（P2 预留）。" },

  // ────────────────────────── 第 20 类 野采原生植物（P1-C；区域图野采点产出 6 项） ──────────────────────────
  { id: "ef_drop_hsmob_1", name: "新笋", kind: "solid", category: "野采原生植物", tier: "P1", version: "1.1", source: "derived", symbol: "新笋", color: "#8fc47a", description: "武陵野外可采的原生植物，食品主原料。" },
  { id: "ef_plant_grass_spmushroom_1", name: "健谈的蘑菇", kind: "solid", category: "野采原生植物", tier: "P1", version: "1.1", source: "derived", symbol: "蘑菇", color: "#c9a07a", description: "武陵野外可采的菌类。" },
  { id: "ef_drop_babyents_1", name: "柔嫩苔藓", kind: "solid", category: "野采原生植物", tier: "P1", version: "base", source: "derived", symbol: "苔藓", color: "#7ab08a", description: "初始即可采集的原生植物。" },
  { id: "ef_drop_hsmino_1", name: "清波竹铃", kind: "solid", category: "野采原生植物", tier: "P1", version: "1.1", source: "derived", symbol: "竹铃", color: "#8fd0b0", description: "武陵野外可采的原生植物。" },
  { id: "ef_drop_slwood_1", name: "虫角嫩枝", kind: "solid", category: "野采原生植物", tier: "P1", version: "1.1", source: "derived", symbol: "嫩枝", color: "#a0b86a", description: "武陵野外可采的原生植物。" },
  { id: "ef_drop_mushro_1", name: "异彩菌块", kind: "solid", category: "野采原生植物", tier: "P1", version: "1.1", source: "derived", symbol: "菌块", color: "#b08ad8", description: "武陵野外可采的菌类。" },

  // ────────────────────────── 第 3 / 5 类 种植作物与变种（野采物种沿用这些既有物品；M4 扩充其余作物） ──────────────────────────
  { id: "ef_plant_moss_1", name: "荞花", kind: "solid", category: "种植作物", tier: "P0", version: "base", source: "verified", symbol: "荞花", color: "#e6c86a", description: "谷地常见作物；也可在区域图野采点采集。" },
  { id: "ef_plant_moss_2", name: "柑实", kind: "solid", category: "种植作物", tier: "P0", version: "base", source: "verified", symbol: "柑实", color: "#e0a34a", description: "谷地常见作物；也可在区域图野采点采集。" },
  { id: "ef_plant_moss_3", name: "砂叶", kind: "solid", category: "种植作物", tier: "P0", version: "base", source: "verified", symbol: "砂叶", color: "#c9b87a", description: "谷地常见作物；也可在区域图野采点采集。" },
  { id: "ef_plant_bbflower_1", name: "酮化灌木", kind: "solid", category: "种植作物", tier: "P0", version: "base", source: "verified", symbol: "酮灌", color: "#b8a05a", description: "谷地常见作物；也可在区域图野采点采集。" },
  { id: "ef_plant_grass_1", name: "锦草", kind: "solid", category: "种植作物", tier: "P0", version: "base", source: "verified", symbol: "锦草", color: "#7fc48a", description: "谷地常见作物；也可在区域图野采点采集。" },
  { id: "ef_plant_grass_2", name: "芽针", kind: "solid", category: "种植作物", tier: "P0", version: "base", source: "verified", symbol: "芽针", color: "#8ad0a0", description: "谷地常见作物；也可在区域图野采点采集。" },
  { id: "ef_plant_sp_1", name: "灰芦麦", kind: "solid", category: "种植作物", tier: "P1", version: "1.1", source: "derived", symbol: "灰麦", color: "#b8b07a", description: "武陵作物（需武陵工业·一期）。" },
  { id: "ef_plant_sp_2", name: "苦叶椒", kind: "solid", category: "种植作物", tier: "P1", version: "1.1", source: "derived", symbol: "苦椒", color: "#c97a5a", description: "武陵作物（需武陵工业·一期）。" },
  { id: "ef_plant_sp_3", name: "琼叶参", kind: "solid", category: "种植作物", tier: "P1", version: "1.1", source: "derived", symbol: "叶参", color: "#9ab87a", description: "武陵作物（需武陵工业·一期）。" },
  { id: "ef_plant_sp_4", name: "金石稻", kind: "solid", category: "种植作物", tier: "P1", version: "1.1", source: "derived", symbol: "金稻", color: "#d8b85a", description: "武陵作物（需武陵工业·一期）。" },
  { id: "ef_plant_moss_spc_1", name: "映火荞花", kind: "solid", category: "作物变种", tier: "P1", version: "base", source: "derived", symbol: "映荞", color: "#e0895a", description: "荞花的稀有变种。" },
  { id: "ef_plant_moss_spc_2", name: "黯银柑实", kind: "solid", category: "作物变种", tier: "P1", version: "base", source: "derived", symbol: "黯柑", color: "#b0b0c0", description: "柑实的稀有变种。" },
  { id: "ef_plant_grass_spc_1", name: "蓬茸锦草", kind: "solid", category: "作物变种", tier: "P1", version: "base", source: "derived", symbol: "蓬锦", color: "#a0c8a0", description: "锦草的稀有变种。" },
  { id: "ef_plant_grass_spc_2", name: "荆刺芽针", kind: "solid", category: "作物变种", tier: "P1", version: "base", source: "derived", symbol: "荆芽", color: "#8aa890", description: "芽针的稀有变种。" },


  // === GENERATED BELOW (scripts/gen-items.mts) ===
  { id: "ef_copper_ore", name: "赤铜矿", kind: "solid", category: "矿物原料", tier: "P1", version: "1.1", source: "verified", symbol: "赤铜", color: "#d8a85a" },
  { id: "ef_liquid_acid", name: "沉积酸", kind: "fluid", category: "天然液/气", tier: "P1", version: "1.2", source: "verified", symbol: "沉积", color: "#6fb8d8" },
  { id: "ef_gas_inert", name: "惰气", kind: "gas", category: "天然液/气", tier: "P1", version: "1.3", source: "verified", symbol: "惰气", color: "#6fb8d8" },
  { id: "ef_gas_xiranite", name: "息壤气", kind: "gas", category: "天然液/气", tier: "P0", version: "base", source: "verified", symbol: "息壤", color: "#6fb8d8" },
  { id: "ef_corp_potato_1", name: "平薯", kind: "solid", category: "种植作物", tier: "P2", version: "agri", source: "placeholder", symbol: "平薯", color: "#9ac86a" },
  { id: "ef_corp_tomato_1", name: "茄果", kind: "solid", category: "种植作物", tier: "P2", version: "agri", source: "placeholder", symbol: "茄果", color: "#9ac86a" },
  { id: "ef_corp_cabbage_1", name: "青菜", kind: "solid", category: "种植作物", tier: "P2", version: "agri", source: "placeholder", symbol: "青菜", color: "#9ac86a" },
  { id: "ef_corp_sugarcane_1", name: "脆蔗", kind: "solid", category: "种植作物", tier: "P2", version: "agri", source: "placeholder", symbol: "脆蔗", color: "#9ac86a" },
  { id: "ef_corp_bean_1", name: "球豆", kind: "solid", category: "种植作物", tier: "P2", version: "agri", source: "placeholder", symbol: "球豆", color: "#9ac86a" },
  { id: "ef_corp_mushroom_1", name: "多味菇", kind: "solid", category: "种植作物", tier: "P2", version: "agri", source: "placeholder", symbol: "多味", color: "#9ac86a" },
  { id: "ef_corp_strawberry_1", name: "青叶莓", kind: "solid", category: "种植作物", tier: "P2", version: "agri", source: "placeholder", symbol: "青叶", color: "#9ac86a" },
  { id: "ef_corp_whitegourd_1", name: "白瓜", kind: "solid", category: "种植作物", tier: "P2", version: "agri", source: "placeholder", symbol: "白瓜", color: "#9ac86a" },
  { id: "ef_corp_canolaflower_1", name: "籽油花", kind: "solid", category: "种植作物", tier: "P2", version: "agri", source: "placeholder", symbol: "籽油", color: "#9ac86a" },
  { id: "ef_plant_moss_seed_1", name: "荞花种子", kind: "solid", category: "种子", tier: "P0", version: "base", source: "verified", symbol: "荞花", color: "#b6c878" },
  { id: "ef_plant_moss_seed_2", name: "柑实种子", kind: "solid", category: "种子", tier: "P0", version: "base", source: "verified", symbol: "柑实", color: "#b6c878" },
  { id: "ef_plant_moss_seed_3", name: "砂叶种子", kind: "solid", category: "种子", tier: "P0", version: "base", source: "verified", symbol: "砂叶", color: "#b6c878" },
  { id: "ef_plant_bbflower_seed_1", name: "酮化树种", kind: "solid", category: "种子", tier: "P0", version: "base", source: "verified", symbol: "酮化", color: "#b6c878" },
  { id: "ef_plant_grass_seed_1", name: "锦草种子", kind: "solid", category: "种子", tier: "P0", version: "base", source: "verified", symbol: "锦草", color: "#b6c878" },
  { id: "ef_plant_grass_seed_2", name: "芽针种子", kind: "solid", category: "种子", tier: "P0", version: "base", source: "verified", symbol: "芽针", color: "#b6c878" },
  { id: "ef_plant_sp_seed_1", name: "灰芦麦种子", kind: "solid", category: "种子", tier: "P1", version: "1.1", source: "derived", symbol: "灰芦", color: "#b6c878" },
  { id: "ef_plant_sp_seed_2", name: "苦叶椒种子", kind: "solid", category: "种子", tier: "P1", version: "1.1", source: "derived", symbol: "苦叶", color: "#b6c878" },
  { id: "ef_plant_sp_seed_3", name: "琼叶参种子", kind: "solid", category: "种子", tier: "P1", version: "1.1", source: "derived", symbol: "琼叶", color: "#b6c878" },
  { id: "ef_plant_sp_seed_4", name: "金石稻种子", kind: "solid", category: "种子", tier: "P1", version: "1.1", source: "derived", symbol: "金石", color: "#b6c878" },
  { id: "ef_corp_potato_seed_1", name: "平薯块茎", kind: "solid", category: "种子", tier: "P2", version: "agri", source: "placeholder", symbol: "平薯", color: "#b6c878" },
  { id: "ef_corp_tomato_seed_1", name: "茄果种子", kind: "solid", category: "种子", tier: "P2", version: "agri", source: "placeholder", symbol: "茄果", color: "#b6c878" },
  { id: "ef_corp_cabbage_seed_1", name: "青菜种子", kind: "solid", category: "种子", tier: "P2", version: "agri", source: "placeholder", symbol: "青菜", color: "#b6c878" },
  { id: "ef_corp_sugarcane_seed_1", name: "脆蔗种子", kind: "solid", category: "种子", tier: "P2", version: "agri", source: "placeholder", symbol: "脆蔗", color: "#b6c878" },
  { id: "ef_corp_bean_seed_1", name: "球豆种子", kind: "solid", category: "种子", tier: "P2", version: "agri", source: "placeholder", symbol: "球豆", color: "#b6c878" },
  { id: "ef_corp_mushroom_seed_1", name: "多味菇孢子", kind: "solid", category: "种子", tier: "P2", version: "agri", source: "placeholder", symbol: "多味", color: "#b6c878" },
  { id: "ef_corp_strawberry_seed_1", name: "青叶莓种子", kind: "solid", category: "种子", tier: "P2", version: "agri", source: "placeholder", symbol: "青叶", color: "#b6c878" },
  { id: "ef_corp_whitegourd_seed_1", name: "白瓜种子", kind: "solid", category: "种子", tier: "P2", version: "agri", source: "placeholder", symbol: "白瓜", color: "#b6c878" },
  { id: "ef_corp_canolaflower_seed_1", name: "籽油花种子", kind: "solid", category: "种子", tier: "P2", version: "agri", source: "placeholder", symbol: "籽油", color: "#b6c878" },
  { id: "ef_byproduct_potato_1", name: "平薯叶", kind: "solid", category: "作物变种", tier: "P2", version: "agri", source: "placeholder", symbol: "平薯", color: "#c8a05a" },
  { id: "ef_byproduct_bean_1", name: "球豆壳", kind: "solid", category: "作物变种", tier: "P2", version: "agri", source: "placeholder", symbol: "球豆", color: "#c8a05a" },
  { id: "ef_carbon_powder", name: "碳粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "碳粉", color: "#d8c88a" },
  { id: "ef_crystal_powder", name: "晶体外壳粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "晶体", color: "#d8c88a" },
  { id: "ef_plant_moss_powder_3", name: "砂叶粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "砂叶", color: "#d8c88a" },
  { id: "ef_plant_bbflower_powder_1", name: "酮化灌木粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "酮化", color: "#d8c88a" },
  { id: "ef_plant_moss_powder_1", name: "荞花粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "荞花", color: "#d8c88a" },
  { id: "ef_plant_moss_powder_2", name: "柑实粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "柑实", color: "#d8c88a" },
  { id: "ef_plant_grass_powder_1", name: "锦草粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "锦草", color: "#d8c88a" },
  { id: "ef_plant_grass_powder_2", name: "芽针粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "芽针", color: "#d8c88a" },
  { id: "ef_copper_powder", name: "赤铜粉末", kind: "solid", category: "粉末", tier: "P1", version: "1.1", source: "derived", symbol: "赤铜", color: "#d8c88a" },
  { id: "ef_originium_enr_powder", name: "致密源石粉末", kind: "solid", category: "粉末", tier: "P1", version: "base", source: "verified", symbol: "致密", color: "#d8c88a" },
  { id: "ef_carbon_enr_powder", name: "致密碳粉末", kind: "solid", category: "粉末", tier: "P1", version: "base", source: "verified", symbol: "致密", color: "#d8c88a" },
  { id: "ef_crystal_enr_powder", name: "致密晶体粉末", kind: "solid", category: "粉末", tier: "P1", version: "base", source: "verified", symbol: "致密", color: "#d8c88a" },
  { id: "ef_iron_enr_powder", name: "致密蓝铁粉末", kind: "solid", category: "粉末", tier: "P1", version: "base", source: "verified", symbol: "致密", color: "#d8c88a" },
  { id: "ef_quartz_enr_powder", name: "高晶粉末", kind: "solid", category: "粉末", tier: "P1", version: "base", source: "verified", symbol: "高晶", color: "#d8c88a" },
  { id: "ef_plant_moss_enr_powder_1", name: "细磨荞花粉末", kind: "solid", category: "粉末", tier: "P1", version: "base", source: "verified", symbol: "细磨", color: "#d8c88a" },
  { id: "ef_plant_moss_enr_powder_2", name: "细磨柑实粉末", kind: "solid", category: "粉末", tier: "P1", version: "base", source: "verified", symbol: "细磨", color: "#d8c88a" },
  { id: "ef_byproduct_potato_moss_1", name: "平薯叶粉末", kind: "solid", category: "粉末", tier: "P2", version: "agri", source: "placeholder", symbol: "平薯", color: "#d8c88a" },
  { id: "ef_byproduct_bean_moss_1", name: "球豆壳粉末", kind: "solid", category: "粉末", tier: "P2", version: "agri", source: "placeholder", symbol: "球豆", color: "#d8c88a" },
  { id: "ef_plant_grass_spc_powder_1", name: "蓬茸锦草粉末", kind: "solid", category: "粉末", tier: "P1", version: "base", source: "derived", symbol: "蓬茸", color: "#d8c88a" },
  { id: "ef_plant_grass_spc_powder_2", name: "荆刺芽针粉末", kind: "solid", category: "粉末", tier: "P1", version: "base", source: "derived", symbol: "荆刺", color: "#d8c88a" },
  { id: "ef_ingredient_flour_1", name: "面粉", kind: "solid", category: "粉末", tier: "P2", version: "agri", source: "placeholder", symbol: "面粉", color: "#d8c88a" },
  { id: "ef_carbon_mtl", name: "碳块", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "碳块", color: "#a8b8c8" },
  { id: "ef_copper_nugget", name: "赤铜块", kind: "solid", category: "精炼与中间体", tier: "P1", version: "1.1", source: "derived", symbol: "赤铜", color: "#a8b8c8" },
  { id: "ef_carbon_enr", name: "稳定碳块", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "稳定", color: "#a8b8c8" },
  { id: "ef_crystal_enr", name: "密制晶体", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "密制", color: "#a8b8c8" },
  { id: "ef_quartz_enr", name: "高晶纤维", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "高晶", color: "#a8b8c8" },
  { id: "ef_iron_enr", name: "钢块", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "钢块", color: "#a8b8c8" },
  { id: "ef_copper_enr", name: "赫铜块", kind: "solid", category: "精炼与中间体", tier: "P1", version: "1.2", source: "derived", symbol: "赫铜", color: "#a8b8c8" },
  { id: "ef_xiranite_powder", name: "息壤", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "息壤", color: "#a8b8c8" },
  { id: "ef_xiranite_poly", name: "壤晶", kind: "solid", category: "精炼与中间体", tier: "P1", version: "1.2", source: "derived", symbol: "壤晶", color: "#a8b8c8" },
  { id: "ef_copper_enr2", name: "灼铜块", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.2", source: "placeholder", symbol: "灼铜", color: "#a8b8c8" },
  { id: "ef_copper_ming", name: "明状赤铜", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "明状", color: "#a8b8c8" },
  { id: "ef_copper_hui", name: "晦状赤铜", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "晦状", color: "#a8b8c8" },
  { id: "ef_copper_enr_heng", name: "衡铜", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "衡铜", color: "#a8b8c8" },
  { id: "ef_copper_bright", name: "辉铜", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "辉铜", color: "#a8b8c8" },
  { id: "ef_xiranite_enr_powder", name: "重息壤", kind: "solid", category: "精炼与中间体", tier: "P1", version: "1.2", source: "derived", symbol: "重息", color: "#a8b8c8" },
  { id: "ef_xiranite_ming", name: "明状息壤", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "明状", color: "#a8b8c8" },
  { id: "ef_xiranite_hui", name: "晦状息壤", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "晦状", color: "#a8b8c8" },
  { id: "ef_xiranite_enr_heng", name: "衡息壤", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "衡息", color: "#a8b8c8" },
  { id: "ef_xiranite_lowpoly", name: "轻壤晶", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "轻壤", color: "#a8b8c8" },
  { id: "ef_muck_xiranite_1", name: "膨地啪", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "膨地", color: "#a8b8c8" },
  { id: "ef_muck_xiranite_2", name: "增速膨地啪", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "增速", color: "#a8b8c8" },
  { id: "ef_muck_xiranite_3", name: "臻品膨地啪", kind: "solid", category: "精炼与中间体", tier: "P2", version: "1.5", source: "placeholder", symbol: "臻品", color: "#a8b8c8" },
  { id: "ef_gas_acid", name: "酸气", kind: "gas", category: "液体/气体中间体", tier: "P0", version: "base", source: "verified", symbol: "酸气", color: "#7cb8d0" },
  { id: "ef_gas_water", name: "水蒸气", kind: "gas", category: "液体/气体中间体", tier: "P2", version: "1.3", source: "placeholder", symbol: "水蒸", color: "#7cb8d0" },
  { id: "ef_gas_xiranite_enr", name: "重息壤气", kind: "gas", category: "液体/气体中间体", tier: "P2", version: "1.3", source: "placeholder", symbol: "重息", color: "#7cb8d0" },
  { id: "ef_gas_copper", name: "气态赤铜", kind: "gas", category: "液体/气体中间体", tier: "P2", version: "1.3", source: "placeholder", symbol: "气态", color: "#7cb8d0" },
  { id: "ef_gas_copper_enr", name: "气态赫铜", kind: "gas", category: "液体/气体中间体", tier: "P2", version: "1.3", source: "placeholder", symbol: "气态", color: "#7cb8d0" },
  { id: "ef_gas_copper_enr2", name: "气态灼铜", kind: "gas", category: "液体/气体中间体", tier: "P2", version: "1.3", source: "placeholder", symbol: "气态", color: "#7cb8d0" },
  { id: "ef_gas_copper_enr_heng", name: "气态衡铜", kind: "gas", category: "液体/气体中间体", tier: "P2", version: "1.3", source: "placeholder", symbol: "气态", color: "#7cb8d0" },
  { id: "ef_gas_xiranite_enr_heng", name: "气态衡息壤", kind: "gas", category: "液体/气体中间体", tier: "P2", version: "1.3", source: "placeholder", symbol: "气态", color: "#7cb8d0" },
  { id: "ef_gas_copper_bright_turbid", name: "浊型辉铜气", kind: "gas", category: "液体/气体中间体", tier: "P2", version: "1.3", source: "placeholder", symbol: "浊型", color: "#7cb8d0" },
  { id: "ef_gas_copper_bright_clear", name: "清型辉铜气", kind: "gas", category: "液体/气体中间体", tier: "P2", version: "1.3", source: "placeholder", symbol: "清型", color: "#7cb8d0" },
  { id: "ef_liquid_plant_grass_1", name: "锦草溶液", kind: "fluid", category: "液体/气体中间体", tier: "P0", version: "base", source: "verified", symbol: "锦草", color: "#7cb8d0" },
  { id: "ef_liquid_plant_grass_2", name: "芽针溶液", kind: "fluid", category: "液体/气体中间体", tier: "P0", version: "base", source: "verified", symbol: "芽针", color: "#7cb8d0" },
  { id: "ef_liquid_xiranite", name: "液化息壤", kind: "fluid", category: "液体/气体中间体", tier: "P0", version: "base", source: "verified", symbol: "液化", color: "#7cb8d0" },
  { id: "ef_liquid_xiranite_enr", name: "液化重息壤", kind: "fluid", category: "液体/气体中间体", tier: "P1", version: "1.2", source: "derived", symbol: "液化", color: "#7cb8d0" },
  { id: "ef_liquid_xiranite_poly", name: "壤晶废液", kind: "fluid", category: "液体/气体中间体", tier: "P1", version: "1.2", source: "derived", symbol: "壤晶", color: "#7cb8d0" },
  { id: "ef_liquid_xiranite_lowpoly", name: "惰性壤晶废液", kind: "fluid", category: "液体/气体中间体", tier: "P1", version: "1.2", source: "derived", symbol: "惰性", color: "#7cb8d0" },
  { id: "ef_liquid_copper", name: "赤铜溶液", kind: "fluid", category: "液体/气体中间体", tier: "P1", version: "1.1", source: "derived", symbol: "赤铜", color: "#7cb8d0" },
  { id: "ef_liquid_copper_enr", name: "赫铜溶液", kind: "fluid", category: "液体/气体中间体", tier: "P1", version: "1.2", source: "derived", symbol: "赫铜", color: "#7cb8d0" },
  { id: "ef_liquid_sewage", name: "污水", kind: "fluid", category: "液体/气体中间体", tier: "P1", version: "base", source: "derived", symbol: "污水", color: "#7cb8d0" },
  { id: "ef_glass_bottle", name: "紫晶质瓶", kind: "solid", category: "空容器", tier: "P0", version: "base", source: "verified", symbol: "紫晶", color: "#bfc8d0" },
  { id: "ef_iron_bottle", name: "蓝铁瓶", kind: "solid", category: "空容器", tier: "P0", version: "base", source: "verified", symbol: "蓝铁", color: "#bfc8d0" },
  { id: "ef_glass_enr_bottle", name: "高晶质瓶", kind: "solid", category: "空容器", tier: "P0", version: "base", source: "verified", symbol: "高晶", color: "#bfc8d0" },
  { id: "ef_iron_enr_bottle", name: "钢质瓶", kind: "solid", category: "空容器", tier: "P0", version: "base", source: "verified", symbol: "钢质", color: "#bfc8d0" },
  { id: "ef_copper_bottle", name: "赤铜瓶", kind: "solid", category: "空容器", tier: "P1", version: "1.1", source: "derived", symbol: "赤铜", color: "#bfc8d0" },
  { id: "ef_copper_enr_bottle", name: "赫铜瓶", kind: "solid", category: "空容器", tier: "P1", version: "1.2", source: "derived", symbol: "赫铜", color: "#bfc8d0" },
  { id: "ef_copper_jar", name: "赤铜耐压罐", kind: "solid", category: "空容器", tier: "P1", version: "1.5", source: "placeholder", symbol: "赤铜", color: "#bfc8d0" },
  { id: "ef_fbottle_glass_water", name: "紫晶质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "紫晶", color: "#9cc4d8" },
  { id: "ef_fbottle_glass_grass_1", name: "紫晶质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "紫晶", color: "#9cc4d8" },
  { id: "ef_fbottle_glass_grass_2", name: "紫晶质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "紫晶", color: "#9cc4d8" },
  { id: "ef_fbottle_glass_xiranite", name: "紫晶质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "紫晶", color: "#9cc4d8" },
  { id: "ef_fbottle_iron_water", name: "蓝铁瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "蓝铁", color: "#9cc4d8" },
  { id: "ef_fbottle_iron_grass_1", name: "蓝铁瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "蓝铁", color: "#9cc4d8" },
  { id: "ef_fbottle_iron_grass_2", name: "蓝铁瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "蓝铁", color: "#9cc4d8" },
  { id: "ef_fbottle_iron_xiranite", name: "蓝铁瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "蓝铁", color: "#9cc4d8" },
  { id: "ef_fbottle_glassenr_water", name: "高晶质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "高晶", color: "#9cc4d8" },
  { id: "ef_fbottle_glassenr_grass_1", name: "高晶质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "高晶", color: "#9cc4d8" },
  { id: "ef_fbottle_glassenr_grass_2", name: "高晶质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "高晶", color: "#9cc4d8" },
  { id: "ef_fbottle_glassenr_xiranite", name: "高晶质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "高晶", color: "#9cc4d8" },
  { id: "ef_fbottle_ironenr_water", name: "钢质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "钢质", color: "#9cc4d8" },
  { id: "ef_fbottle_ironenr_grass_1", name: "钢质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "钢质", color: "#9cc4d8" },
  { id: "ef_fbottle_ironenr_grass_2", name: "钢质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "钢质", color: "#9cc4d8" },
  { id: "ef_fbottle_ironenr_xiranite", name: "钢质瓶", kind: "fluid", category: "灌装容器", tier: "P0", version: "base", source: "derived", symbol: "钢质", color: "#9cc4d8" },
  { id: "ef_fbottle_copper_water", name: "赤铜瓶", kind: "fluid", category: "灌装容器", tier: "P1", version: "base", source: "derived", symbol: "赤铜", color: "#9cc4d8" },
  { id: "ef_fbottle_copper_grass_1", name: "赤铜瓶", kind: "fluid", category: "灌装容器", tier: "P1", version: "base", source: "derived", symbol: "赤铜", color: "#9cc4d8" },
  { id: "ef_fbottle_copper_grass_2", name: "赤铜瓶", kind: "fluid", category: "灌装容器", tier: "P1", version: "base", source: "derived", symbol: "赤铜", color: "#9cc4d8" },
  { id: "ef_fbottle_copper_xiranite", name: "赤铜瓶", kind: "fluid", category: "灌装容器", tier: "P1", version: "base", source: "derived", symbol: "赤铜", color: "#9cc4d8" },
  { id: "ef_fbottle_copperenr_water", name: "赫铜瓶", kind: "fluid", category: "灌装容器", tier: "P1", version: "base", source: "derived", symbol: "赫铜", color: "#9cc4d8" },
  { id: "ef_fbottle_copperenr_grass_1", name: "赫铜瓶", kind: "fluid", category: "灌装容器", tier: "P1", version: "base", source: "derived", symbol: "赫铜", color: "#9cc4d8" },
  { id: "ef_fbottle_copperenr_grass_2", name: "赫铜瓶", kind: "fluid", category: "灌装容器", tier: "P1", version: "base", source: "derived", symbol: "赫铜", color: "#9cc4d8" },
  { id: "ef_fbottle_copperenr_xiranite", name: "赫铜瓶", kind: "fluid", category: "灌装容器", tier: "P1", version: "base", source: "derived", symbol: "赫铜", color: "#9cc4d8" },
  { id: "ef_glass_enr_cmpt", name: "高晶零件", kind: "solid", category: "零件", tier: "P0", version: "base", source: "verified", symbol: "高晶", color: "#9aa7b0" },
  { id: "ef_iron_enr_cmpt", name: "钢制零件", kind: "solid", category: "零件", tier: "P0", version: "base", source: "verified", symbol: "钢制", color: "#9aa7b0" },
  { id: "ef_copper_cmpt", name: "赤铜零件", kind: "solid", category: "零件", tier: "P1", version: "1.1", source: "derived", symbol: "赤铜", color: "#9aa7b0" },
  { id: "ef_copper_enr_cmpt", name: "赫铜零件", kind: "solid", category: "零件", tier: "P1", version: "1.2", source: "derived", symbol: "赫铜", color: "#9aa7b0" },
  { id: "ef_copper_enr2_cmpt", name: "灼铜零件", kind: "solid", category: "零件", tier: "P2", version: "1.2", source: "placeholder", symbol: "灼铜", color: "#9aa7b0" },
  { id: "ef_copper_ming_cmpt", name: "明状赤铜零件", kind: "solid", category: "零件", tier: "P2", version: "1.5", source: "placeholder", symbol: "明状", color: "#9aa7b0" },
  { id: "ef_copper_hui_cmpt", name: "晦状赤铜零件", kind: "solid", category: "零件", tier: "P2", version: "1.5", source: "placeholder", symbol: "晦状", color: "#9aa7b0" },
  { id: "ef_copper_bright_cmpt", name: "辉铜零件", kind: "solid", category: "零件", tier: "P2", version: "1.5", source: "placeholder", symbol: "辉铜", color: "#9aa7b0" },
  { id: "ef_filter_core", name: "分离芯", kind: "solid", category: "元件/组件", tier: "P2", version: "1.5", source: "placeholder", symbol: "分离", color: "#b0a0d0" },
  { id: "ef_copper_xiranite_ming", name: "铜封明壤元件", kind: "solid", category: "元件/组件", tier: "P2", version: "1.5", source: "placeholder", symbol: "铜封", color: "#b0a0d0" },
  { id: "ef_copper_xiranite_hui", name: "铜封重装组件", kind: "solid", category: "元件/组件", tier: "P2", version: "1.5", source: "placeholder", symbol: "铜封", color: "#b0a0d0" },
  { id: "ef_copper_bright_cube", name: "辉铜能量块", kind: "solid", category: "元件/组件", tier: "P2", version: "1.5", source: "placeholder", symbol: "辉铜", color: "#b0a0d0" },
  { id: "ef_equip_script_1", name: "紫晶装备原件", kind: "solid", category: "装备原件", tier: "P0", version: "base", source: "verified", symbol: "紫晶", color: "#c8b070" },
  { id: "ef_equip_script_2", name: "蓝铁装备原件", kind: "solid", category: "装备原件", tier: "P0", version: "base", source: "verified", symbol: "蓝铁", color: "#c8b070" },
  { id: "ef_equip_script_3", name: "高晶装备原件", kind: "solid", category: "装备原件", tier: "P0", version: "base", source: "verified", symbol: "高晶", color: "#c8b070" },
  { id: "ef_equip_script_4", name: "息壤装备原件", kind: "solid", category: "装备原件", tier: "P0", version: "base", source: "verified", symbol: "息壤", color: "#c8b070" },
  { id: "ef_equip_script_4_1", name: "赤铜装备原件", kind: "solid", category: "装备原件", tier: "P1", version: "1.1", source: "derived", symbol: "赤铜", color: "#c8b070" },
  { id: "ef_equip_script_4_2", name: "赫铜装备原件", kind: "solid", category: "装备原件", tier: "P1", version: "1.2", source: "derived", symbol: "赫铜", color: "#c8b070" },
  { id: "ef_equip_script_4_3", name: "灼铜装备原件", kind: "solid", category: "装备原件", tier: "P2", version: "1.2", source: "placeholder", symbol: "灼铜", color: "#c8b070" },
  { id: "ef_food_bottled_rec_hp_1", name: "荞愈胶囊", kind: "solid", category: "药剂/成品", tier: "P0", version: "base", source: "verified", symbol: "荞愈", color: "#d8a0b8" },
  { id: "ef_food_bottled_rec_hp_2", name: "优质荞愈胶囊", kind: "solid", category: "药剂/成品", tier: "P0", version: "base", source: "verified", symbol: "优质", color: "#d8a0b8" },
  { id: "ef_food_bottled_rec_hp_3", name: "精选荞愈胶囊", kind: "solid", category: "药剂/成品", tier: "P1", version: "base", source: "derived", symbol: "精选", color: "#d8a0b8" },
  { id: "ef_food_bottled_food_1", name: "柑实罐头", kind: "solid", category: "药剂/成品", tier: "P0", version: "base", source: "verified", symbol: "柑实", color: "#d8a0b8" },
  { id: "ef_food_bottled_food_2", name: "优质柑实罐头", kind: "solid", category: "药剂/成品", tier: "P0", version: "base", source: "verified", symbol: "优质", color: "#d8a0b8" },
  { id: "ef_food_bottled_food_3", name: "精选柑实罐头", kind: "solid", category: "药剂/成品", tier: "P1", version: "base", source: "derived", symbol: "精选", color: "#d8a0b8" },
  { id: "ef_food_bottled_food_4", name: "锦草软饮", kind: "solid", category: "药剂/成品", tier: "P1", version: "base", source: "derived", symbol: "锦草", color: "#d8a0b8" },
  { id: "ef_food_bottled_food_5", name: "优质锦草软饮", kind: "solid", category: "药剂/成品", tier: "P1", version: "base", source: "derived", symbol: "优质", color: "#d8a0b8" },
  { id: "ef_food_bottled_rec_hp_4", name: "芽针针剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "base", source: "derived", symbol: "芽针", color: "#d8a0b8" },
  { id: "ef_food_bottled_rec_hp_5", name: "优质芽针针剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "base", source: "derived", symbol: "优质", color: "#d8a0b8" },
  { id: "ef_bottled_flower1spc_1", name: "小瓶荞复锭剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "小瓶", color: "#d8a0b8" },
  { id: "ef_bottled_flower1spc_2", name: "大瓶荞复锭剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "大瓶", color: "#d8a0b8" },
  { id: "ef_bottled_flower1spc_3", name: "精选荞复锭剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "精选", color: "#d8a0b8" },
  { id: "ef_bottled_flower2spc_1", name: "小瓶柑实冲剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "小瓶", color: "#d8a0b8" },
  { id: "ef_bottled_flower2spc_2", name: "大瓶柑实冲剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "大瓶", color: "#d8a0b8" },
  { id: "ef_bottled_flower2spc_3", name: "精选柑实冲剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "精选", color: "#d8a0b8" },
  { id: "ef_bottled_grass1spc_1", name: "锦草凉茶", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "锦草", color: "#d8a0b8" },
  { id: "ef_bottled_grass1spc_2", name: "大碗锦草凉茶", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "大碗", color: "#d8a0b8" },
  { id: "ef_bottled_grass2spc_1", name: "芽针喷剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "芽针", color: "#d8a0b8" },
  { id: "ef_bottled_grass2spc_2", name: "大瓶芽针喷剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "大瓶", color: "#d8a0b8" },
  { id: "ef_plant_moss_spc_powder_1", name: "荞愈药粉", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified", symbol: "荞愈", color: "#d8a0b8" },
  { id: "ef_proc_bomb_1", name: "工业爆炸物", kind: "solid", category: "药剂/成品", tier: "P0", version: "base", source: "verified", symbol: "工业", color: "#d8a0b8" },
  { id: "ef_bottled_insec1_1", name: "刻术瓶", kind: "solid", category: "药剂/成品", tier: "P2", version: "1.1", source: "placeholder", symbol: "刻术", color: "#d8a0b8" },
  { id: "ef_bottled_insec2_1", name: "附术瓶", kind: "solid", category: "药剂/成品", tier: "P2", version: "1.1", source: "placeholder", symbol: "附术", color: "#d8a0b8" },
  { id: "ef_bottled_moss_1_2_1", name: "意乱药剂", kind: "solid", category: "药剂/成品", tier: "P2", version: "1.1", source: "placeholder", symbol: "意乱", color: "#d8a0b8" },
  { id: "ef_ingredient_paprika_1", name: "辣椒粉", kind: "solid", category: "食品工业中间体", tier: "P2", version: "agri", source: "placeholder", symbol: "辣椒", color: "#d8b888" },
  { id: "ef_ingredient_starch_1", name: "淀粉", kind: "solid", category: "食品工业中间体", tier: "P2", version: "agri", source: "placeholder", symbol: "淀粉", color: "#d8b888" },
  { id: "ef_ingredient_sugar_1", name: "砂糖", kind: "solid", category: "食品工业中间体", tier: "P2", version: "agri", source: "placeholder", symbol: "砂糖", color: "#d8b888" },
  { id: "ef_ingredient_oil_1", name: "菜籽油", kind: "fluid", category: "食品工业中间体", tier: "P2", version: "agri", source: "placeholder", symbol: "菜籽", color: "#d8b888" },
  { id: "ef_ingredient_130spice", name: "一百三十香", kind: "solid", category: "食品工业中间体", tier: "P2", version: "agri", source: "placeholder", symbol: "一百", color: "#d8b888" },
  { id: "ef_ranch_fodder_1", name: "饱食饲料", kind: "solid", category: "食品工业中间体", tier: "P2", version: "agri", source: "placeholder", symbol: "饱食", color: "#d8b888" },
  { id: "ef_ranch_fodder_2", name: "双效饱食饲料", kind: "solid", category: "食品工业中间体", tier: "P2", version: "agri", source: "placeholder", symbol: "双效", color: "#d8b888" },
  { id: "ef_research_data_basic", name: "工业数据·基础", kind: "solid", category: "研究数据", tier: "P0", version: "base", source: "placeholder", symbol: "工业", color: "#80c8c0" },
  { id: "ef_research_data_advanced", name: "工业数据·进阶", kind: "solid", category: "研究数据", tier: "P0", version: "base", source: "placeholder", symbol: "工业", color: "#80c8c0" },
  { id: "ef_research_data_precision", name: "工业数据·精密", kind: "solid", category: "研究数据", tier: "P0", version: "base", source: "placeholder", symbol: "工业", color: "#80c8c0" },];

/** 7 项含待补来源的 P2 食品输入（登记 placeholder-list.md；不计入 290 主表）。 */
export const EFORGE_PENDING_SOURCE_ITEMS: EforgeItemDef[] = [
  { id: "ef_drop_lbmob_1", name: "草籽干粉", kind: "solid", category: "生物野获", tier: "P2", version: "1.1", source: "placeholder" },
  { id: "ef_drop_lbshamman_1", name: "软骨碎屑", kind: "solid", category: "生物野获", tier: "P2", version: "1.1", source: "placeholder" },
  { id: "ef_drop_ethillu_1", name: "回响尘埃", kind: "solid", category: "生物野获", tier: "P2", version: "1.1", source: "placeholder" },
  { id: "ef_drop_jzmonk_1", name: "百年陈皮", kind: "solid", category: "生物野获", tier: "P2", version: "1.1", source: "placeholder" },
  { id: "ef_drop_mushbug_1", name: "菌王之尘", kind: "solid", category: "生物野获", tier: "P2", version: "1.1", source: "placeholder" },
  { id: "ef_drop_klbuds_1", name: "残影露滴", kind: "solid", category: "生物野获", tier: "P2", version: "1.1", source: "placeholder" },
  { id: "ef_drop_lbshield_1", name: "苦涩麦粉", kind: "solid", category: "生物野获", tier: "P2", version: "1.1", source: "placeholder" },
];

/** 3 项 misc 药剂衍生（§4.7 表 12 配方引用但未列入 §4.6 第 15 类 25 项清单；不计入 290 主表）。 */
export const EFORGE_MISC_DERIVED_ITEMS: EforgeItemDef[] = [
  { id: "ef_bottled_insec1_2", name: "刻术铁瓶", kind: "solid", category: "药剂/成品", tier: "P2", version: "1.1", source: "verified" },
  { id: "ef_bottled_insec2_2", name: "附术铁瓶", kind: "solid", category: "药剂/成品", tier: "P2", version: "1.1", source: "verified" },
  { id: "ef_plant_moss_spc_powder_2", name: "柑实冲剂", kind: "solid", category: "药剂/成品", tier: "P1", version: "1.1", source: "verified" },
];
