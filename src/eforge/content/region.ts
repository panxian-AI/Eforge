import type {
  EforgeCreatureZoneRule,
  EforgeFaunaDropRule,
  EforgeForageSpeciesRule,
  EforgeForageSpotRule,
  EforgeRegionRules,
} from "../types";

/**
 * 区域图静态数据（C10，§4.2.1 / §4.2.7；v0.4 追加 P1-A 生物聚集区 + P1-C 零散植物野采点）。
 *
 * - 有限二维平面：128×80 格（原点左上，x 向右、y 向下；1 格 = 64 单位）。
 * - 36 个节点：1 主基地 + 2 前哨基座 + 3 据点 + 22 资源点 + 2 地热口 + 6 生物聚集区。
 * - 另有 56 处零散植物野采点（FORAGE_SPOTS）：**不是节点**，不建站/不通电/不连干线。
 * - 所有坐标与成本均为 ⚠️ 占位（调优只改本文件）。
 * - 节点是静态数据，不进存档；存档只存采集站/链接/基地槽位解锁数/野采再生（§4.2.7）。
 */

/** 动物类掉落白名单 FAUNA_DROPS（23 项；P1-A §1.3）。 */
export const EFORGE_FAUNA_DROPS: EforgeFaunaDropRule[] = [
  { id: "ef_drop_dog_1", wikiSlug: "item_drop_dog_1", name: "兽肉", group: "fang", tier: "P1", version: "base", source: "verified" },
  { id: "ef_drop_erhound_1", wikiSlug: "item_drop_erhound_1", name: "刺鼻干肉", group: "fang", tier: "P1", version: "base", source: "derived" },
  { id: "ef_drop_firebat_1", wikiSlug: "item_drop_firebat_1", name: "异色油脂", group: "fang", tier: "P1", version: "base", source: "derived" },
  { id: "ef_drop_slimeml_1", wikiSlug: "item_drop_slimeml_1", name: "虫肉", group: "swarm", tier: "P1", version: "base", source: "derived" },
  { id: "ef_drop_hsfly_1", wikiSlug: "item_drop_hsfly_1", name: "水灯虫的灯坠", group: "swarm", tier: "P1", version: "base", source: "derived" },
  { id: "ef_drop_hscrane_1", wikiSlug: "item_drop_hscrane_1", name: "竹林虫蛹", group: "swarm", tier: "P1", version: "base", source: "derived" },
  { id: "ef_drop_wgslime_1", wikiSlug: "item_drop_wgslime_1", name: "坚韧的水", group: "shoal", tier: "P1", version: "base", source: "derived" },
  { id: "ef_drop_wgthorns_1", wikiSlug: "item_drop_wgthorns_1", name: "天然气泡水", group: "shoal", tier: "P1", version: "base", source: "derived" },
  { id: "ef_drop_wgshoal_1", wikiSlug: "item_drop_wgshoal_1", name: "甜腻黑水", group: "shoal", tier: "P1", version: "base", source: "derived" },
  { id: "ef_drop_wgabyss_1", wikiSlug: "item_drop_wgabyss_1", name: "速成陈酿", group: "shoal", tier: "P1", version: "base", source: "derived" },
  { id: "ef_drop_hshog_1", wikiSlug: "item_drop_hshog_1", name: "球刺兽的肝脏", group: "herd", tier: "P1", version: "1.1", source: "derived" },
  { id: "ef_drop_hstiger_1", wikiSlug: "item_drop_hstiger_1", name: "彪兽的长绒", group: "herd", tier: "P1", version: "1.1", source: "derived" },
  { id: "ef_drop_hsbear_1", wikiSlug: "item_drop_hsbear_1", name: "咆兽的辫束", group: "herd", tier: "P1", version: "1.1", source: "derived" },
  { id: "ef_drop_jzogre_1", wikiSlug: "item_drop_jzogre_1", name: "尾尖金甲", group: "herd", tier: "P1", version: "1.1", source: "derived" },
  { id: "ef_drop_mimicw_1", wikiSlug: "item_drop_mimicw_1", name: "虬兽的须", group: "herd", tier: "P1", version: "1.1", source: "derived" },
  { id: "ef_drop_sandb_1", wikiSlug: "item_drop_sandb_1", name: "大斧角", group: "herd", tier: "P1", version: "1.1", source: "derived" },
  { id: "ef_drop_inkbiter_1", wikiSlug: "item_drop_inkbiter_1", name: "小墨团", group: "ink", tier: "P2", version: "1.5", source: "derived" },
  { id: "ef_drop_inklion_1", wikiSlug: "item_drop_inklion_1", name: "敕律玉球", group: "ink", tier: "P2", version: "1.5", source: "derived" },
  { id: "ef_drop_inkkirin_1", wikiSlug: "item_drop_inkkirin_1", name: "降劫雨露", group: "ink", tier: "P2", version: "1.5", source: "derived" },
  { id: "ef_drop_klcreatures_1", wikiSlug: "item_drop_klcreatures_1", name: "影兽衔石", group: "ink", tier: "P2", version: "1.5", source: "derived" },
  { id: "ef_drop_agmelee_1", wikiSlug: "item_drop_agmelee_1", name: "坚硬异香石", group: "aroma", tier: "P2", version: "1.2", source: "derived" },
  { id: "ef_drop_agrange_1", wikiSlug: "item_drop_agrange_1", name: "高能异香石", group: "aroma", tier: "P2", version: "1.2", source: "derived" },
  { id: "ef_drop_agfly_1", wikiSlug: "item_drop_agfly_1", name: "中空异香石", group: "aroma", tier: "P2", version: "1.2", source: "derived" },
];

/** 野外小虫（非掉落物，2 项）：归入第 18 类，由虫鸣湿地一并采集。 */
export const EFORGE_WILD_CRITTERS = ["ef_bug_glow", "ef_bug_scorch"] as const;

/** 不纳入生物聚集区白名单的 drop（审计用；7 项已知 id + 6 项人形/构装仅知名称）。 */
export const EFORGE_NON_FAUNA_DROP_IDS = [
  "ef_drop_lbmob_1",
  "ef_drop_lbshamman_1",
  "ef_drop_ethillu_1",
  "ef_drop_jzmonk_1",
  "ef_drop_mushbug_1",
  "ef_drop_klbuds_1",
  "ef_drop_lbshield_1",
] as const;
export const EFORGE_NON_FAUNA_DROP_NAMES = [
  "草籽干粉", "苦涩麦粉", "百年陈皮", "菌王之尘", "残影露滴",
  "崩碎斧刃", "浸雾大弩", "破城者拳甲", "破阵刀碎片", "导能肖像石", "天然晶城锭", "回响尘埃", "软骨碎屑",
] as const;

/** 生物聚集区掉落表（§4.2.2 / PATCH-01 §1.4）：slots 合计 20，按书写顺序展开 20 格循环。 */
export const EFORGE_CREATURE_ZONES: Record<string, EforgeCreatureZoneRule> = {
  eco_fang: {
    nodeId: "eco_fang", eco: "fang", baseCycleSeconds: 5, tier: "P1", version: "base", source: "placeholder",
    table: [
      { itemId: "ef_drop_dog_1", slots: 12 },
      { itemId: "ef_drop_erhound_1", slots: 6 },
      { itemId: "ef_drop_firebat_1", slots: 2 },
    ],
  },
  eco_swarm: {
    nodeId: "eco_swarm", eco: "swarm", baseCycleSeconds: 5, tier: "P1", version: "base", source: "placeholder",
    table: [
      { itemId: "ef_drop_slimeml_1", slots: 11 },
      { itemId: "ef_drop_hsfly_1", slots: 4 },
      { itemId: "ef_drop_hscrane_1", slots: 3 },
      { itemId: "ef_bug_glow", slots: 1 },
      { itemId: "ef_bug_scorch", slots: 1 },
    ],
  },
  eco_shoal: {
    nodeId: "eco_shoal", eco: "shoal", baseCycleSeconds: 5, tier: "P1", version: "base", source: "placeholder",
    table: [
      { itemId: "ef_drop_wgslime_1", slots: 10 },
      { itemId: "ef_drop_wgthorns_1", slots: 5 },
      { itemId: "ef_drop_wgshoal_1", slots: 3 },
      { itemId: "ef_drop_wgabyss_1", slots: 2 },
    ],
  },
  eco_herd: {
    nodeId: "eco_herd", eco: "herd", baseCycleSeconds: 5, tier: "P1", version: "1.1", source: "placeholder",
    table: [
      { itemId: "ef_drop_hshog_1", slots: 6 },
      { itemId: "ef_drop_hstiger_1", slots: 5 },
      { itemId: "ef_drop_hsbear_1", slots: 4 },
      { itemId: "ef_drop_sandb_1", slots: 3 },
      { itemId: "ef_drop_jzogre_1", slots: 1 },
      { itemId: "ef_drop_mimicw_1", slots: 1 },
    ],
  },
  // P2 预留区（M3 只显示灰态、不可建站）；表按等分占位。
  eco_ink: {
    nodeId: "eco_ink", eco: "ink", baseCycleSeconds: 5, tier: "P2", version: "1.5", source: "placeholder",
    table: [
      { itemId: "ef_drop_inkbiter_1", slots: 5 },
      { itemId: "ef_drop_inklion_1", slots: 5 },
      { itemId: "ef_drop_inkkirin_1", slots: 5 },
      { itemId: "ef_drop_klcreatures_1", slots: 5 },
    ],
  },
  eco_aroma: {
    nodeId: "eco_aroma", eco: "aroma", baseCycleSeconds: 5, tier: "P2", version: "1.2", source: "placeholder",
    table: [
      { itemId: "ef_drop_agmelee_1", slots: 7 },
      { itemId: "ef_drop_agrange_1", slots: 7 },
      { itemId: "ef_drop_agfly_1", slots: 6 },
    ],
  },
};

/** 野采物种 FORAGE_SPECIES（20 种；§4.2.10.2）。yield / respawnSteps 全部 ⚠️ 占位。 */
export const EFORGE_FORAGE_SPECIES: EforgeForageSpeciesRule[] = [
  { id: "moss", name: "荞花", itemId: "ef_plant_moss_1", wikiSlug: "item_plant_moss_1", group: "valley", yield: 2, respawnSteps: 600, tier: "P0", version: "base", source: "placeholder" },
  { id: "citrus", name: "柑实", itemId: "ef_plant_moss_2", wikiSlug: "item_plant_moss_2", group: "valley", yield: 2, respawnSteps: 600, tier: "P0", version: "base", source: "placeholder" },
  { id: "sandleaf", name: "砂叶", itemId: "ef_plant_moss_3", wikiSlug: "item_plant_moss_3", group: "valley", yield: 2, respawnSteps: 600, tier: "P0", version: "base", source: "placeholder" },
  { id: "ketone", name: "酮化灌木", itemId: "ef_plant_bbflower_1", wikiSlug: "item_plant_bbflower_1", group: "valley", yield: 2, respawnSteps: 900, tier: "P0", version: "base", source: "placeholder" },
  { id: "grass1", name: "锦草", itemId: "ef_plant_grass_1", wikiSlug: "item_plant_grass_1", group: "valley", yield: 2, respawnSteps: 600, tier: "P0", version: "base", source: "placeholder" },
  { id: "grass2", name: "芽针", itemId: "ef_plant_grass_2", wikiSlug: "item_plant_grass_2", group: "valley", yield: 2, respawnSteps: 600, tier: "P0", version: "base", source: "placeholder" },
  { id: "sp1", name: "灰芦麦", itemId: "ef_plant_sp_1", wikiSlug: "item_plant_sp_1", group: "wuling", requiredTechId: "ef_t_wuling1", requiredTechName: "武陵工业·一期", yield: 2, respawnSteps: 900, tier: "P1", version: "1.1", source: "placeholder" },
  { id: "sp2", name: "苦叶椒", itemId: "ef_plant_sp_2", wikiSlug: "item_plant_sp_2", group: "wuling", requiredTechId: "ef_t_wuling1", requiredTechName: "武陵工业·一期", yield: 2, respawnSteps: 900, tier: "P1", version: "1.1", source: "placeholder" },
  { id: "sp3", name: "琼叶参", itemId: "ef_plant_sp_3", wikiSlug: "item_plant_sp_3", group: "wuling", requiredTechId: "ef_t_wuling1", requiredTechName: "武陵工业·一期", yield: 2, respawnSteps: 900, tier: "P1", version: "1.1", source: "placeholder" },
  { id: "sp4", name: "金石稻", itemId: "ef_plant_sp_4", wikiSlug: "item_plant_sp_4", group: "wuling", requiredTechId: "ef_t_wuling1", requiredTechName: "武陵工业·一期", yield: 2, respawnSteps: 900, tier: "P1", version: "1.1", source: "placeholder" },
  { id: "bamboo", name: "新笋", itemId: "ef_drop_hsmob_1", wikiSlug: "item_drop_hsmob_1", group: "wild", requiredTechId: "ef_t_wuling1", requiredTechName: "武陵工业·一期", yield: 2, respawnSteps: 900, tier: "P1", version: "1.1", source: "placeholder" },
  { id: "mushroom", name: "健谈的蘑菇", itemId: "ef_plant_grass_spmushroom_1", wikiSlug: "item_plant_grass_spmushroom_1", group: "wild", requiredTechId: "ef_t_wuling1", requiredTechName: "武陵工业·一期", yield: 1, respawnSteps: 1200, tier: "P1", version: "1.1", source: "placeholder" },
  { id: "moss_y", name: "柔嫩苔藓", itemId: "ef_drop_babyents_1", wikiSlug: "item_drop_babyents_1", group: "wild", yield: 2, respawnSteps: 900, tier: "P1", version: "base", source: "placeholder" },
  { id: "bambell", name: "清波竹铃", itemId: "ef_drop_hsmino_1", wikiSlug: "item_drop_hsmino_1", group: "wild", requiredTechId: "ef_t_wuling1", requiredTechName: "武陵工业·一期", yield: 1, respawnSteps: 1200, tier: "P1", version: "1.1", source: "placeholder" },
  { id: "twig", name: "虫角嫩枝", itemId: "ef_drop_slwood_1", wikiSlug: "item_drop_slwood_1", group: "wild", requiredTechId: "ef_t_wuling1", requiredTechName: "武陵工业·一期", yield: 2, respawnSteps: 1200, tier: "P1", version: "1.1", source: "placeholder" },
  { id: "fungus", name: "异彩菌块", itemId: "ef_drop_mushro_1", wikiSlug: "item_drop_mushro_1", group: "wild", requiredTechId: "ef_t_wuling1", requiredTechName: "武陵工业·一期", yield: 1, respawnSteps: 1500, tier: "P1", version: "1.1", source: "placeholder" },
  { id: "var_moss", name: "映火荞花", itemId: "ef_plant_moss_spc_1", wikiSlug: "item_plant_moss_spc_1", group: "variant", requiredTechId: "ef_t_plant", requiredTechName: "种植技术", yield: 1, respawnSteps: 1800, tier: "P1", version: "base", source: "placeholder" },
  { id: "var_citrus", name: "黯银柑实", itemId: "ef_plant_moss_spc_2", wikiSlug: "item_plant_moss_spc_2", group: "variant", requiredTechId: "ef_t_plant", requiredTechName: "种植技术", yield: 1, respawnSteps: 1800, tier: "P1", version: "base", source: "placeholder" },
  { id: "var_grass1", name: "蓬茸锦草", itemId: "ef_plant_grass_spc_1", wikiSlug: "item_plant_grass_spc_1", group: "variant", requiredTechId: "ef_t_plant", requiredTechName: "种植技术", yield: 1, respawnSteps: 1800, tier: "P1", version: "base", source: "placeholder" },
  { id: "var_grass2", name: "荆刺芽针", itemId: "ef_plant_grass_spc_2", wikiSlug: "item_plant_grass_spc_2", group: "variant", requiredTechId: "ef_t_plant", requiredTechName: "种植技术", yield: 1, respawnSteps: 1800, tier: "P1", version: "base", source: "placeholder" },
];

/**
 * 野采点阵 FORAGE_SPOTS（56 处；§4.2.10.3 原样录入，个别坐标按“与节点/彼此间距 ≥ 4 格”微调：
 * forage_07→(10,46)、08→(15,73)、22→(54,58)、24→(59,69)、25→(71,29)、28→(87,33)、
 * 40→(79,71)、47→(116,50)、51→(28,20)、54→(117,15)、56→(123,15)）。
 */
export const EFORGE_FORAGE_SPOTS: EforgeForageSpotRule[] = [
  { id: "forage_01", species: "ketone", x: 4, y: 70 },
  { id: "forage_02", species: "ketone", x: 5, y: 43 },
  { id: "forage_03", species: "moss", x: 5, y: 55 },
  { id: "forage_04", species: "grass2", x: 6, y: 74 },
  { id: "forage_05", species: "sandleaf", x: 8, y: 26 },
  { id: "forage_06", species: "grass2", x: 9, y: 66 },
  { id: "forage_07", species: "sandleaf", x: 10, y: 46 },
  { id: "forage_08", species: "sandleaf", x: 15, y: 73 },
  { id: "forage_09", species: "grass1", x: 16, y: 25 },
  { id: "forage_10", species: "moss", x: 17, y: 67 },
  { id: "forage_11", species: "ketone", x: 21, y: 74 },
  { id: "forage_12", species: "grass1", x: 24, y: 67 },
  { id: "forage_13", species: "citrus", x: 25, y: 26 },
  { id: "forage_14", species: "sandleaf", x: 28, y: 57 },
  { id: "forage_15", species: "moss", x: 32, y: 62 },
  { id: "forage_16", species: "moss", x: 32, y: 70 },
  { id: "forage_17", species: "grass2", x: 37, y: 69 },
  { id: "forage_18", species: "citrus", x: 41, y: 25 },
  { id: "forage_19", species: "grass1", x: 41, y: 51 },
  { id: "forage_20", species: "ketone", x: 50, y: 63 },
  { id: "forage_21", species: "citrus", x: 57, y: 54 },
  { id: "forage_22", species: "citrus", x: 54, y: 58 },
  { id: "forage_23", species: "grass1", x: 60, y: 29 },
  { id: "forage_24", species: "grass2", x: 59, y: 69 },
  { id: "forage_25", species: "sp3", x: 71, y: 29 },
  { id: "forage_26", species: "sp4", x: 83, y: 37 },
  { id: "forage_27", species: "sp2", x: 87, y: 23 },
  { id: "forage_28", species: "sp4", x: 87, y: 33 },
  { id: "forage_29", species: "sp2", x: 93, y: 43 },
  { id: "forage_30", species: "sp1", x: 97, y: 36 },
  { id: "forage_31", species: "sp1", x: 100, y: 44 },
  { id: "forage_32", species: "sp1", x: 105, y: 5 },
  { id: "forage_33", species: "sp4", x: 107, y: 40 },
  { id: "forage_34", species: "sp3", x: 112, y: 8 },
  { id: "forage_35", species: "sp3", x: 116, y: 32 },
  { id: "forage_36", species: "sp2", x: 120, y: 39 },
  { id: "forage_37", species: "moss_y", x: 65, y: 56 },
  { id: "forage_38", species: "twig", x: 66, y: 67 },
  { id: "forage_39", species: "moss_y", x: 71, y: 67 },
  { id: "forage_40", species: "mushroom", x: 79, y: 71 },
  { id: "forage_41", species: "fungus", x: 82, y: 61 },
  { id: "forage_42", species: "bamboo", x: 90, y: 59 },
  { id: "forage_43", species: "fungus", x: 94, y: 55 },
  { id: "forage_44", species: "twig", x: 94, y: 69 },
  { id: "forage_45", species: "bambell", x: 99, y: 53 },
  { id: "forage_46", species: "bamboo", x: 105, y: 61 },
  { id: "forage_47", species: "mushroom", x: 116, y: 50 },
  { id: "forage_48", species: "bambell", x: 122, y: 69 },
  { id: "forage_49", species: "var_grass1", x: 13, y: 9 },
  { id: "forage_50", species: "var_grass2", x: 19, y: 8 },
  { id: "forage_51", species: "var_moss", x: 28, y: 20 },
  { id: "forage_52", species: "var_grass1", x: 31, y: 8 },
  { id: "forage_53", species: "var_grass2", x: 111, y: 13 },
  { id: "forage_54", species: "var_citrus", x: 117, y: 15 },
  { id: "forage_55", species: "var_moss", x: 119, y: 7 },
  { id: "forage_56", species: "var_citrus", x: 123, y: 15 },
];

export const EFORGE_REGION_RULES: EforgeRegionRules = {
  widthTiles: 128,
  heightTiles: 80,
  nodes: [
    // ── 基地 ──
    { id: "base_home", type: "base", slot: "home", x: 40, y: 40, name: "主基地" },
    { id: "base_slot_2", type: "base", slot: "verdant", x: 100, y: 22, requiredTechId: "ef_t_outpost", requiredTechName: "前哨基地", name: "前哨一号基座" },
    { id: "base_slot_3", type: "base", slot: "prairie", x: 98, y: 62, requiredTechId: "ef_t_outpost", requiredTechName: "前哨基地", name: "前哨二号基座" },
    // ── 据点（订单/调度券/地区建设入口，M7 接入逻辑） ──
    { id: "outpost_valley", type: "outpost", outpostId: "valley", x: 20, y: 18, name: "谷地据点" },
    { id: "outpost_wuling", type: "outpost", outpostId: "wuling", x: 86, y: 12, name: "武陵村据点" },
    { id: "outpost_aid", type: "outpost", outpostId: "aid", x: 112, y: 70, name: "援建点" },
    // ── 源矿 4（1× ×2、2× ×2） ──
    { id: "res_originium_1", type: "resource", x: 24, y: 34, resource: "ef_originium_ore", purity: 2, name: "源矿点 A" },
    { id: "res_originium_2", type: "resource", x: 52, y: 22, resource: "ef_originium_ore", purity: 1, name: "源矿点 B" },
    { id: "res_originium_3", type: "resource", x: 34, y: 54, resource: "ef_originium_ore", purity: 1, name: "源矿点 C" },
    { id: "res_originium_4", type: "resource", x: 62, y: 36, resource: "ef_originium_ore", purity: 2, name: "源矿点 D" },
    // ── 紫晶矿 3（1× ×1、2× ×2） ──
    { id: "res_amethyst_1", type: "resource", x: 32, y: 22, resource: "ef_amethyst_ore", purity: 2, name: "紫晶矿点 A" },
    { id: "res_amethyst_2", type: "resource", x: 46, y: 52, resource: "ef_amethyst_ore", purity: 1, name: "紫晶矿点 B" },
    { id: "res_amethyst_3", type: "resource", x: 68, y: 48, resource: "ef_amethyst_ore", purity: 2, name: "紫晶矿点 C" },
    // ── 蓝铁矿 3（1× ×2、2× ×1；需二型电驱矿机） ──
    { id: "res_blueiron_1", type: "resource", x: 14, y: 44, resource: "ef_blueiron_ore", purity: 1, name: "蓝铁矿点 A" },
    { id: "res_blueiron_2", type: "resource", x: 74, y: 26, resource: "ef_blueiron_ore", purity: 1, name: "蓝铁矿点 B" },
    { id: "res_blueiron_3", type: "resource", x: 84, y: 44, resource: "ef_blueiron_ore", purity: 2, name: "蓝铁矿点 C" },
    // ── 赤铜矿 3（1× ×2、2× ×1；武陵工业·二期解锁，M6 开放） ──
    { id: "res_copper_1", type: "resource", x: 74, y: 14, resource: "ef_copper_ore", purity: 1, requiredTechId: "ef_t_wuling2", requiredTechName: "武陵工业·二期", name: "赤铜矿点 A" },
    { id: "res_copper_2", type: "resource", x: 92, y: 34, resource: "ef_copper_ore", purity: 2, requiredTechId: "ef_t_wuling2", requiredTechName: "武陵工业·二期", name: "赤铜矿点 B" },
    { id: "res_copper_3", type: "resource", x: 110, y: 44, resource: "ef_copper_ore", purity: 1, requiredTechId: "ef_t_wuling2", requiredTechName: "武陵工业·二期", name: "赤铜矿点 C" },
    // ── 清水泉 3 ──
    { id: "res_water_1", type: "resource", x: 18, y: 58, resource: "ef_water", purity: 1, name: "清水泉 A" },
    { id: "res_water_2", type: "resource", x: 62, y: 72, resource: "ef_water", purity: 1, name: "清水泉 B" },
    { id: "res_water_3", type: "resource", x: 76, y: 74, resource: "ef_water", purity: 1, name: "清水泉 C" },
    // ── 沉积酸泉 2（武陵工业·三期解锁，M6/M8 开放） ──
    // resource 必须是真实物品 id（沉积酸 = ef_liquid_acid）；M8 修正历史上写成 ef_precip_acid 的悬空 id。
    { id: "res_acid_1", type: "resource", x: 108, y: 54, resource: "ef_liquid_acid", purity: 1, requiredTechId: "ef_t_wuling3", requiredTechName: "武陵工业·三期", name: "沉积酸泉 A" },
    { id: "res_acid_2", type: "resource", x: 120, y: 52, resource: "ef_liquid_acid", purity: 1, requiredTechId: "ef_t_wuling3", requiredTechName: "武陵工业·三期", name: "沉积酸泉 B" },
    // ── 惰气泉 2（气体工业解锁） ──
    { id: "res_inert_1", type: "resource", x: 100, y: 10, resource: "ef_gas_inert", purity: 1, requiredTechId: "ef_t_gas", requiredTechName: "气体工业", name: "惰气泉 A" },
    { id: "res_inert_2", type: "resource", x: 120, y: 18, resource: "ef_gas_inert", purity: 1, requiredTechId: "ef_t_gas", requiredTechName: "气体工业", name: "惰气泉 B" },
    // ── 息壤气泉 2（气体工业解锁） ──
    { id: "res_xirang_1", type: "resource", x: 12, y: 70, resource: "ef_gas_xiranite", purity: 1, requiredTechId: "ef_t_gas", requiredTechName: "气体工业", name: "息壤气泉 A" },
    { id: "res_xirang_2", type: "resource", x: 44, y: 72, resource: "ef_gas_xiranite", purity: 1, requiredTechId: "ef_t_gas", requiredTechName: "气体工业", name: "息壤气泉 B" },
    // ── 地热口 2 ──
    { id: "geo_1", type: "geothermal", x: 58, y: 60, name: "地热口 A" },
    { id: "geo_2", type: "geothermal", x: 88, y: 70, name: "地热口 B" },
    // ── 生物聚集区 6（P1-A；4 个 M3 可用 + 2 个 P2 灰态；坐标按“与其它节点间距 ≥ 8 格”微调 ⚠️） ──
    { id: "eco_fang", type: "creature", x: 10, y: 58, name: "牙兽群栖地", nameKey: "region.node.creature.fang" },
    { id: "eco_swarm", type: "creature", x: 52, y: 72, name: "虫鸣湿地", nameKey: "region.node.creature.swarm" },
    { id: "eco_shoal", type: "creature", x: 102, y: 48, name: "浅湾水栖群落", nameKey: "region.node.creature.shoal" },
    { id: "eco_herd", type: "creature", x: 76, y: 44, name: "山麓角兽群", nameKey: "region.node.creature.herd" },
    { id: "eco_ink", type: "creature", x: 68, y: 6, requiredTechId: "ef_t_array", requiredTechName: "阵列工业", name: "墨影兽群", nameKey: "region.node.creature.ink" },
    { id: "eco_aroma", type: "creature", x: 120, y: 26, requiredTechId: "ef_t_wuling3", requiredTechName: "武陵工业·三期", name: "异香兽群", nameKey: "region.node.creature.aroma" },
  ],
  extractors: [
    {
      buildingId: "ef_miner",
      name: "电驱矿机",
      shortName: "电驱矿机",
      accepts: [{ nodeType: "resource", resource: "ef_originium_ore" }, { nodeType: "resource", resource: "ef_amethyst_ore" }],
      powerDemandKw: 5,
      baseRatePerMin: 20,
      moduleAllowed: true,
      requiredTechId: "ef_t_basic",
      cost: { ef_iron_part: 5 },
    },
    {
      buildingId: "ef_miner2",
      name: "二型电驱矿机",
      shortName: "二型矿机",
      accepts: [
        { nodeType: "resource", resource: "ef_originium_ore" },
        { nodeType: "resource", resource: "ef_amethyst_ore" },
        { nodeType: "resource", resource: "ef_blueiron_ore" },
      ],
      powerDemandKw: 10,
      baseRatePerMin: 20,
      moduleAllowed: true,
      requiredTechId: "ef_t_blueiron",
      requiredTechName: "蓝铁工业",
      cost: { ef_iron_part: 10, ef_amethyst_part: 5 },
    },
    {
      buildingId: "ef_miner_water",
      name: "水驱矿机",
      shortName: "水驱矿机",
      accepts: [{ nodeType: "resource", resource: "ef_copper_ore" }],
      powerDemandKw: 0,
      baseRatePerMin: 20,
      selfPowered: true,
      requiredTechId: "ef_t_wuling2",
      requiredTechName: "武陵工业·二期",
      cost: { ef_iron_part: 10 },
    },
    {
      buildingId: "ef_portable_miner",
      name: "便携源石矿机",
      shortName: "便携矿机",
      accepts: [{ nodeType: "resource", resource: "ef_originium_ore" }],
      powerDemandKw: 0,
      baseRatePerMin: 20,
      selfPowered: true,
      requiredTechId: "ef_t_basic",
      cost: { ef_iron_part: 3 },
    },
    {
      buildingId: "ef_pump",
      name: "水泵",
      shortName: "水泵",
      accepts: [{ nodeType: "resource", resource: "ef_water" }],
      powerDemandKw: 10,
      baseRatePerMin: 20,
      requiredTechId: "ef_t_basic",
      cost: { ef_iron_part: 5 },
    },
    {
      buildingId: "ef_pump2",
      name: "二型耐酸水泵",
      shortName: "耐酸水泵",
      accepts: [{ nodeType: "resource", resource: "ef_liquid_acid" }],
      powerDemandKw: 10,
      baseRatePerMin: 20,
      requiredTechId: "ef_t_wuling3",
      requiredTechName: "武陵工业·三期",
      cost: { ef_iron_part: 10, ef_amethyst_part: 5 },
    },
    {
      buildingId: "ef_gas_pump",
      name: "气体收集泵",
      shortName: "集气泵",
      accepts: [{ nodeType: "resource", resource: "ef_gas_inert" }, { nodeType: "resource", resource: "ef_gas_xiranite" }],
      powerDemandKw: 10,
      baseRatePerMin: 20,
      requiredTechId: "ef_t_gas",
      requiredTechName: "气体工业",
      cost: { ef_iron_part: 10, ef_amethyst_part: 5 },
    },
    {
      buildingId: "ef_geothermal",
      name: "地热发电站",
      shortName: "地热站",
      accepts: [{ nodeType: "geothermal" }],
      powerDemandKw: 0,
      baseRatePerMin: 0,
      selfPowered: true,
      // ⚠️ 占位：§4.2.4 地热口注入上限 300 kW（单链接按档位封顶 min(300, capacity)）
      powerInjectionKw: 300,
      requiredTechId: "ef_t_power2",
      requiredTechName: "电力·二期",
      cost: { ef_iron_part: 10, ef_crystal_shell: 10 },
    },
    {
      buildingId: "ef_bio_collector",
      name: "生物收集器",
      shortName: "收集器",
      accepts: [{ nodeType: "creature" }],
      powerDemandKw: 10,
      baseRatePerMin: 12,
      baseCycleSeconds: 5,
      multiItem: true,
      moduleAllowed: true,
      requiredTechId: "ef_t_basic",
      cost: { ef_iron_part: 8, ef_amethyst_part: 8 },
    },
  ],
  linkTiers: [
    { kind: "logistics", tier: 1, capacity: 120, cost: { ef_amethyst_part: 20 }, requiredTechId: "ef_t_basic", name: "物流干线 Mk.I" },
    { kind: "logistics", tier: 2, capacity: 240, cost: { ef_amethyst_part: 40, ef_iron_part: 20 }, requiredTechId: "ef_t_wuling2", requiredTechName: "武陵工业·二期", name: "物流干线 Mk.II" },
    { kind: "logistics", tier: 3, capacity: 480, cost: { ef_iron_part: 40 }, requiredTechId: "ef_t_wuling3", requiredTechName: "武陵工业·三期", name: "物流干线 Mk.III" },
    { kind: "power", tier: 1, capacity: 100, cost: { ef_iron_part: 10 }, requiredTechId: "ef_t_basic", name: "电力线 Mk.I" },
    { kind: "power", tier: 2, capacity: 300, cost: { ef_iron_part: 20, ef_amethyst_part: 10 }, requiredTechId: "ef_t_power2", name: "电力线 Mk.II" },
    { kind: "power", tier: 3, capacity: 600, cost: { ef_iron_part: 30 }, requiredTechId: "ef_t_wuling3", requiredTechName: "武陵工业·三期", name: "电力线 Mk.III" },
  ],
  gate: {
    buildingId: "ef_gate",
    outputPorts: 4,
    inputPorts: 2,
    inputBufferSlots: 4,
    inputBufferPerSlot: 50,
    outputBufferPerSlot: 50,
    maxInLinks: 1,
    maxOutLinks: 1,
    cost: { ef_iron_part: 10, ef_crystal_shell: 10 },
  },
  outposts: [
    { id: "valley", nodeId: "outpost_valley", name: "谷地据点" },
    { id: "wuling", nodeId: "outpost_wuling", name: "武陵村据点" },
    { id: "aid", nodeId: "outpost_aid", name: "援建点" },
  ],
  creatureZones: EFORGE_CREATURE_ZONES,
  faunaDrops: EFORGE_FAUNA_DROPS,
  nonFaunaDrops: [...EFORGE_NON_FAUNA_DROP_IDS],
  forageSpecies: EFORGE_FORAGE_SPECIES,
  forageSpots: EFORGE_FORAGE_SPOTS,
};
