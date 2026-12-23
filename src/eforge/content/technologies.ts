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
  version: EforgeVersion;
  source: EforgeSource;
}

/** 工业计划分组（科技页按此折叠）。 */
export const EFORGE_TECH_GROUPS = ["基础工业", "武陵工业", "拓展"] as const;

/**
 * M2：基础工业一期（初始已完成）+ 电力二期（次级核心前置）。
 * M4 起按 §4.9 扩充到 19 节点；成本均为占位，研究数据物品在 M4 加入。
 */
export const EFORGE_TECHNOLOGIES: EforgeTechDef[] = [
  {
    id: "ef_t_basic",
    name: "基础工业·一期",
    group: "基础工业",
    summary: "电驱矿机、精炼炉、粉碎机、传送带、热能池、协议核心、接入港、物流干线 Mk.I、电力线 Mk.I、供电桩、中继器。",
    tier: 0,
    prerequisites: [],
    costs: [],
    unlocks: ["ef_core", "ef_heatpool", "ef_relay", "ef_pole", "ef_smelter", "ef_crusher", "ef_gate", "ef_miner", "ef_portable_miner", "ef_pump", "ef_bio_collector", "ef_smelt_blueiron_ingot", "ef_smelt_amethyst_fiber", "ef_smelt_crystal_shell", "ef_crush_originium_powder", "ef_crush_amethyst_powder", "ef_crush_blueiron_powder"],
    version: "base",
    source: "verified",
  },
  {
    id: "ef_t_parts",
    name: "零件加工",
    group: "基础工业",
    summary: "配件机、塑形机、四种零件/瓶。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: [],
    unlocks: ["ef_parts", "ef_parts_amethyst", "ef_parts_iron"],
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
    costs: [],
    unlocks: ["ef_packager", "ef_pack_low_battery", "ef_pack_mid_battery"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_mining2",
    name: "基础工业·采掘 II",
    group: "基础工业",
    summary: "二型电驱矿机：可开采蓝铁矿（10 kW，20/min）。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: [],
    unlocks: ["ef_miner2"],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_power2",
    name: "电力·二期",
    group: "基础工业",
    summary: "电力线 Mk.II、地热发电站、次级核心。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: [],
    unlocks: ["ef_secondary_core", "ef_geothermal"],
    version: "base",
    source: "placeholder",
  },
  // ── M3 占位声明（区域图锁定态 / 野采点解锁判定引用；M4 起按 §4.9 补齐成本、解锁内容与研究数据） ──
  {
    id: "ef_t_wuling1",
    name: "武陵工业·一期",
    group: "武陵工业",
    summary: "武陵线基础（后续里程碑开放）。",
    tier: 1,
    prerequisites: ["ef_t_basic"],
    costs: [],
    version: "1.1",
    source: "placeholder",
  },
  {
    id: "ef_t_wuling2",
    name: "武陵工业·二期",
    group: "武陵工业",
    summary: "赤铜矿、水驱矿机、物流干线 Mk.II（后续里程碑开放）。",
    tier: 2,
    prerequisites: ["ef_t_wuling1"],
    costs: [],
    version: "1.1",
    source: "placeholder",
  },
  {
    id: "ef_t_wuling3",
    name: "武陵工业·三期",
    group: "武陵工业",
    summary: "沉积酸、二型耐酸水泵、物流干线 Mk.III（后续里程碑开放）。",
    tier: 3,
    prerequisites: ["ef_t_wuling2"],
    costs: [],
    version: "1.2",
    source: "placeholder",
  },
  {
    id: "ef_t_gas",
    name: "气体工业",
    group: "武陵工业",
    summary: "惰气 / 息壤气采集与气体工业（后续里程碑开放）。",
    tier: 2,
    prerequisites: ["ef_t_wuling1"],
    costs: [],
    version: "1.3",
    source: "placeholder",
  },
  {
    id: "ef_t_plant",
    name: "种植技术",
    group: "拓展",
    summary: "采种机与种植机；野采稀有变种解锁（后续里程碑开放）。",
    tier: 2,
    prerequisites: ["ef_t_basic"],
    costs: [],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_outpost",
    name: "前哨基地",
    group: "拓展",
    summary: "前哨基地槽位（后续里程碑开放）。",
    tier: 2,
    prerequisites: ["ef_t_basic"],
    costs: [],
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_t_array",
    name: "阵列工业",
    group: "拓展",
    summary: "明晦/阵列系设备与墨影兽群（后续里程碑开放）。",
    tier: 3,
    prerequisites: ["ef_t_wuling3"],
    costs: [],
    version: "1.5",
    source: "placeholder",
  },
];
