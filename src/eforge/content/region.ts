import type { EforgeRegionRules } from "../types";

/**
 * 区域图静态数据（C10，§4.2.1 / §4.2.7）。
 *
 * - 有限二维平面：128×80 格（原点左上，x 向右、y 向下；1 格 = 64 单位）。
 * - 30 个节点：1 主基地 + 2 前哨基座 + 3 据点 + 22 资源点（矿 13 / 泉 7 / 气 4 中的 6 类合计）+ 2 地热口。
 * - 所有坐标与成本均为 ⚠️ 占位（调优只改本文件）。
 * - 节点是静态数据，不进存档；存档只存采集站/链接/基地槽位解锁数（§4.2.7）。
 */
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
    { id: "res_acid_1", type: "resource", x: 108, y: 54, resource: "ef_precip_acid", purity: 1, requiredTechId: "ef_t_wuling3", requiredTechName: "武陵工业·三期", name: "沉积酸泉 A" },
    { id: "res_acid_2", type: "resource", x: 120, y: 52, resource: "ef_precip_acid", purity: 1, requiredTechId: "ef_t_wuling3", requiredTechName: "武陵工业·三期", name: "沉积酸泉 B" },
    // ── 惰气泉 2（气体工业解锁） ──
    { id: "res_inert_1", type: "resource", x: 100, y: 10, resource: "ef_inert_gas", purity: 1, requiredTechId: "ef_t_gas", requiredTechName: "气体工业", name: "惰气泉 A" },
    { id: "res_inert_2", type: "resource", x: 120, y: 18, resource: "ef_inert_gas", purity: 1, requiredTechId: "ef_t_gas", requiredTechName: "气体工业", name: "惰气泉 B" },
    // ── 息壤气泉 2（气体工业解锁） ──
    { id: "res_xirang_1", type: "resource", x: 12, y: 70, resource: "ef_xirang_gas", purity: 1, requiredTechId: "ef_t_gas", requiredTechName: "气体工业", name: "息壤气泉 A" },
    { id: "res_xirang_2", type: "resource", x: 44, y: 72, resource: "ef_xirang_gas", purity: 1, requiredTechId: "ef_t_gas", requiredTechName: "气体工业", name: "息壤气泉 B" },
    // ── 地热口 2 ──
    { id: "geo_1", type: "geothermal", x: 58, y: 60, name: "地热口 A" },
    { id: "geo_2", type: "geothermal", x: 88, y: 70, name: "地热口 B" },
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
      requiredTechId: "ef_t_mining2",
      requiredTechName: "基础工业·采掘 II",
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
      accepts: [{ nodeType: "resource", resource: "ef_precip_acid" }],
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
      accepts: [{ nodeType: "resource", resource: "ef_inert_gas" }, { nodeType: "resource", resource: "ef_xirang_gas" }],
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
      requiredTechId: "ef_t_power2",
      requiredTechName: "电力·二期",
      cost: { ef_iron_part: 10, ef_crystal_shell: 10 },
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
};
