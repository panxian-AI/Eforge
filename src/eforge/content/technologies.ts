import type { EforgeSource, EforgeVersion } from "../types";

export interface EforgeTechDef {
  id: string;
  name: string;
  group: string;
  summary: string;
  tier: number;
  prerequisites: string[];
  costs: { itemId: string; amount: number }[];
  unlocks?: string[];
  /** M4 仅入表、解锁内容随 M6/M8 接入（科技页标「后续开放」，不可研究）。 */
  planned?: boolean;
  version: EforgeVersion;
  source: EforgeSource;
}

/** 工业计划分组（科技页按此折叠，§4.9：基础 11 / 武陵 6 / 拓展 3）。 */
export const EFORGE_TECH_GROUPS = ["基础工业", "武陵工业", "拓展"] as const;

const BASIC = "ef_research_data_basic";
const ADVANCED = "ef_research_data_advanced";
const PRECISION = "ef_research_data_precision";
const cost = (basic = 0, advanced = 0, precision = 0): { itemId: string; amount: number }[] => [
  ...(basic ? [{ itemId: BASIC, amount: basic }] : []),
  ...(advanced ? [{ itemId: ADVANCED, amount: advanced }] : []),
  ...(precision ? [{ itemId: PRECISION, amount: precision }] : []),
];

/**
 * §4.9 科技树（20 节点：基础工业 11 / 武陵工业 6 / 拓展 3）。
 * 成本为研究数据 3 档（研发站 ef_research 生产，⚠️ 占位）；成本物品先于该科技可达。
 * ef_t_basic 无成本且初始完成；其余由 requiredTechId 绑定到配方/建筑后自动解锁。
 */
export const EFORGE_TECHNOLOGIES: EforgeTechDef[] = [
  // ── 基础工业（11 节点） ──
  {
    id: "ef_t_basic",
    name: "基础工业·一期",
    group: "基础工业",
    summary: "电驱矿机、便携源石矿机、精炼炉、粉碎机、传送带、热能池、协议核心、接入港、物流干线 Mk.I、电力线 Mk.I、供电桩、中继器。",
    tier: 0,
    prerequisites: [],
    costs: [],
    unlocks: ["ef_core", "ef_heatpool", "ef_relay", "ef_pole", "ef_smelter", "ef_crusher", "ef_gate", "ef_miner", "ef_portable_miner", "ef_pump", "ef_bio_collector", "ef_research", "ef_smelt_blueiron_ingot", "ef_smelt_amethyst_fiber", "ef_smelt_crystal_shell", "ef_crush_originium_powder", "ef_crush_amethyst_powder", "ef_crush_blueiron_powder", "ef_research_basic", "ef_research_advanced", "ef_research_precision"],
    version: "base",
    source: "verified",
  },
  {
    id: "ef_t_logistics",
    name: "物流分拣",
    group: "基础工业",
    summary: "分流器、物品准入口（限速）、仓库存货口/取货口、协议储存箱、高速传送带、系统蓝图「基础电池模块」。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: cost(8),
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_parts",
    name: "零件加工",
    group: "基础工业",
    summary: "配件机、塑形机、四种零件/瓶。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: cost(8),
    unlocks: ["ef_parts", "ef_shaper", "ef_parts_amethyst", "ef_parts_iron", "ef_shape_glass_bottle", "ef_shape_iron_bottle", "ef_crush_crystal_powder", "ef_crush_bbflower_powder"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_pack",
    name: "封装工艺",
    group: "基础工业",
    summary: "封装机、低/中/高容谷地电池、工业爆炸物。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: cost(12),
    unlocks: ["ef_packager", "ef_pack_low_battery", "ef_pack_mid_battery", "ef_pack_bomb"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_huntian",
    name: "混天合成",
    group: "基础工业",
    summary: "混天合成器 ef_huntian；杂项配方域（73 条简易制作：药剂 / 杂项 17 + 食品 50 + 简易粉末 6）。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: cost(8),
    unlocks: ["ef_huntian"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_plant",
    name: "种植调配",
    group: "基础工业",
    summary: "采种机、种植机、谷地种子循环、锦草/芽针液体种植；野采稀有变种解锁。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: cost(8),
    unlocks: ["ef_seeder", "ef_planter", "ef_seed_moss_1", "ef_plant_moss_1", "ef_seed_grass_1"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_grind",
    name: "研磨工艺",
    group: "基础工业",
    summary: "研磨机、致密/细磨粉末。",
    tier: 2,
    prerequisites: ["ef_t_parts"],
    costs: cost(12, 6),
    unlocks: ["ef_grinder", "ef_smelt_dense_crystal", "ef_smelt_high_fiber", "ef_smelt_stable_carbon", "ef_smelt_dense_crystal_powder", "ef_parts_high", "ef_shape_enr_bottle", "ef_grind_blueiron"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_fill",
    name: "灌装工艺",
    group: "基础工业",
    summary: "灌装机、荞愈胶囊/柑实罐头线、液体灌装、拆解机、系统蓝图「采种循环」。",
    tier: 2,
    prerequisites: ["ef_t_parts", "ef_t_plant"],
    costs: cost(14, 6),
    unlocks: ["ef_filler", "ef_dismantler", "ef_fill_rec_hp_1", "ef_fill_food_1", "ef_fill_glass_water", "ef_plant_grass1_liquid"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_equip",
    name: "装备原件",
    group: "基础工业",
    summary: "装备原件机、4 种基础装备原件。",
    tier: 2,
    prerequisites: ["ef_t_pack"],
    costs: cost(16, 4),
    unlocks: ["ef_winder", "ef_winder_amethyst", "ef_winder_blueiron", "ef_winder_high", "ef_winder_xiranite"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_power2",
    name: "电力·二期",
    group: "基础工业",
    summary: "电力线 Mk.II、地热发电站、次级核心（P1）。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: cost(10, 4),
    unlocks: ["ef_secondary_core", "ef_geothermal"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_blueiron",
    name: "蓝铁工业",
    group: "基础工业",
    summary: "二型电驱矿机、蓝铁线、钢块、钢制零件/瓶、高速传送带、高容谷地电池。",
    tier: 2,
    prerequisites: ["ef_t_pack"],
    costs: cost(18, 8),
    unlocks: ["ef_miner2", "ef_smelt_steel", "ef_parts_steel", "ef_shape_steel_bottle", "ef_pack_high_battery"],
    version: "base",
    source: "placeholder",
  },
  // ── 武陵工业（6 节点） ──
  {
    id: "ef_t_wuling1",
    name: "武陵工业·一期（洪炉）",
    group: "武陵工业",
    summary: "天有洪炉、息壤、液化息壤、液气转化机、反应池（溶液/液化息壤/壤晶线）、系统蓝图「酸气供料模块」。",
    tier: 2,
    prerequisites: ["ef_t_grind"],
    costs: cost(20, 10),
    unlocks: [
      "ef_xiran_oven", "ef_conv_lg", "ef_gas_spreader", "ef_reactor",
      "ef_oven_xiranite", "ef_conv_liquid_xiranite", "ef_spread_acid",
      "ef_conv_precip_to_acid", "ef_conv_acid_to_precip",
      "ef_react_r1", "ef_react_r7", "ef_react_r8", "ef_pack_wuling_low_battery",
    ],
    version: "1.1",
    source: "placeholder",
  },
  {
    id: "ef_t_wuling2",
    name: "武陵工业·二期",
    group: "武陵工业",
    summary: "水驱矿机、赤铜矿、赤铜粉末/块/零件/瓶、暗管入口/出口、物流干线 Mk.II、精炼炉液体模式、酸气氛围下的灼铜块。",
    tier: 3,
    prerequisites: ["ef_t_wuling1", "ef_t_logistics"],
    costs: cost(0, 16, 4),
    unlocks: [
      "ef_miner_water", "ef_smelt_copper_nugget", "ef_crush_copper_powder",
      "ef_parts_copper", "ef_shape_copper_bottle", "ef_smelt_burnt_copper",
      "ef_udpipe_in", "ef_udpipe_out",
    ],
    version: "1.1",
    source: "placeholder",
  },
  {
    id: "ef_t_wuling3",
    name: "武陵工业·三期",
    group: "武陵工业",
    summary: "二型耐酸水泵、沉积酸、扩容反应池、提纯机、赫铜线、重息壤、赤铜装备原件、中容/高容武陵电池、多口暗管、物流干线 Mk.III。",
    tier: 3,
    prerequisites: ["ef_t_wuling2", "ef_t_equip"],
    costs: cost(0, 24, 10),
    unlocks: [
      "ef_pump2",
      "ef_reactor_lg", "ef_purifier",
      "ef_react_r2", "ef_react_r4", "ef_react_r5", "ef_react_r6",
      "ef_purify_copper",
      // M8 口径：赤铜装备原件归武陵三期（§4.9「赤铜装备原件」）；赫铜线零件/瓶/装备原件同属本期。
      "ef_winder_copper", "ef_winder_copper_enr",
      "ef_parts_copper_enr", "ef_shape_copper_enr_bottle",
      "ef_pack_wuling_mid_battery", "ef_pack_wuling_high_battery",
      "ef_udpipe_in2", "ef_udpipe_out2",
    ],
    version: "1.2",
    source: "placeholder",
  },
  {
    id: "ef_t_dismantle",
    name: "拆解回收",
    group: "武陵工业",
    summary: "拆解机、溶液线、储液罐。（M8 口径：拆解机与满瓶拆解配方的实际门槛仍是灌装工艺 `ef_t_fill`，本节点负责储液罐与反向索引。）",
    tier: 3,
    prerequisites: ["ef_t_wuling1"],
    costs: cost(0, 8, 4),
    unlocks: ["ef_dismantler", "ef_tank"],
    version: "1.2",
    source: "placeholder",
  },
  {
    id: "ef_t_gas",
    name: "气体工业（向渊行）",
    group: "武陵工业",
    summary: "气体收集泵（惰气/息壤气）、固气转化机、气体反应炉、储气罐、气体产物（P2）。",
    tier: 4,
    prerequisites: ["ef_t_wuling3"],
    costs: cost(0, 0, 16),
    unlocks: [
      "ef_gas_pump", "ef_gas_tank", "ef_conv_sg", "ef_gas_reactor",
      "ef_shape_copper_jar",
      "ef_conv_sg_to_xiranite", "ef_conv_sg_to_gas",
      "ef_react_gas_steam", "ef_react_gas_xiranite_enr", "ef_react_gas_copper",
    ],
    version: "1.3",
    source: "placeholder",
  },
  {
    id: "ef_t_array",
    name: "阵列工业（明晦/重建）",
    group: "武陵工业",
    summary: "平衡炉、明晦炉、分影明晦炉、重建供应端口、重建物资（P2）。",
    tier: 4,
    prerequisites: ["ef_t_gas"],
    costs: cost(0, 0, 24),
    unlocks: [
      "ef_waste", "ef_balance", "ef_magic1", "ef_magic2", "ef_rebuild_port",
      "ef_waste_sewage", "ef_balance_heng", "ef_magic1_ming", "ef_magic2_hui",
    ],
    version: "1.5",
    source: "placeholder",
  },
  // ── 拓展（3 节点） ──
  {
    id: "ef_t_agri",
    name: "农场与食品",
    group: "拓展",
    summary: "农场 9 作物、面粉/淀粉/砂糖/菜籽油/饲料等（P2）。",
    tier: 2,
    prerequisites: ["ef_t_plant"],
    costs: cost(12, 6),
    unlocks: [
      "ef_plant_corp_potato", "ef_plant_corp_tomato", "ef_plant_corp_cabbage",
      "ef_plant_corp_sugarcane", "ef_plant_corp_bean", "ef_plant_corp_mushroom",
      "ef_plant_corp_strawberry", "ef_plant_corp_whitegourd", "ef_plant_corp_canolaflower",
      "ef_crush_flour", "ef_crush_paprika", "ef_crush_starch", "ef_crush_sugar",
      "ef_crush_byproduct_potato", "ef_crush_byproduct_bean",
      "ef_react_r9", "ef_react_r10", "ef_react_r11",
    ],
    version: "agri",
    source: "placeholder",
  },
  {
    id: "ef_t_module",
    name: "电驱模块",
    group: "拓展",
    summary: "电驱模块开关（采集站/矿机 +50% 产出、耗电×2）。",
    tier: 2,
    prerequisites: ["ef_t_basic", "ef_t_parts"],
    costs: cost(10, 4),
    // 无实体解锁项：本节点只放开采集站 / 矿机的 moduleOn 开关（见 flags.ts），不新增设备或配方。
    unlocks: [],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_outpost",
    name: "前哨基地与据点建设",
    group: "拓展",
    summary: "前哨基地槽位 ×2、基地↔基地 物流干线/电力线、据点订单与调度商店升级、息壤供电桩/中继器。",
    tier: 3,
    prerequisites: ["ef_t_wuling2", "ef_t_equip"],
    costs: cost(0, 20, 8),
    unlocks: ["ef_relay_x", "ef_pole_x"],
    version: "1.1",
    source: "placeholder",
  },
];
