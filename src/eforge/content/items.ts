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
];
