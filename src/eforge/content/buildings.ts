import type { EforgeSource, EforgeTier, EforgeVersion } from "../types";

export interface EforgeBuildingDef {
  id: string;
  name: string;
  shortName?: string;
  kind: "machine" | "miner" | "power" | "storage" | "splitter" | "station";
  family?: "smelter" | "assembler" | "chemical";
  powerDemandKw?: number;
  powerGenerationKw?: number;
  speed?: number;
  inputCapacity?: number;
  outputCapacity?: number;
  accepts?: "solid" | "fluid" | "any";
  layoutWidth?: number;
  layoutHeight?: number;
  layoutClearance?: number;
  costs?: { itemId: string; amount: number }[];
  requiredTechId?: string;
  description?: string;
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
}

/**
 * M2 基础设备：核心与电力（§4.7 表 C）+ 合成一期最小设备（表 B）。
 * costs 均为 ⚠️ 占位（M4/M8 调平）。
 */
export const EFORGE_BUILDINGS: EforgeBuildingDef[] = [
  // ── 表 C · 核心与电力 ──
  {
    id: "ef_core",
    name: "协议核心",
    shortName: "核心",
    kind: "power",
    powerGenerationKw: 200,
    inputCapacity: 100,
    outputCapacity: 100,
    accepts: "any",
    layoutWidth: 5,
    layoutHeight: 5,
    costs: [{ itemId: "ef_crystal_shell", amount: 10 }, { itemId: "ef_iron_part", amount: 10 }],
    requiredTechId: "ef_t_basic",
    description: "基地中枢：发电 200 kW，无线覆盖 24 格，连线半径 100 格；周围 70×70 格为集成核心区域（可建造辖区）。",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_secondary_core",
    name: "次级核心",
    shortName: "次级核心",
    kind: "power",
    powerGenerationKw: 100,
    inputCapacity: 60,
    outputCapacity: 60,
    accepts: "any",
    layoutWidth: 3,
    layoutHeight: 3,
    costs: [{ itemId: "ef_crystal_shell", amount: 20 }, { itemId: "ef_iron_part", amount: 10 }],
    requiredTechId: "ef_t_power2",
    description: "在画布任意位置新增一片 70×70 格可建造辖区；发电 100 kW（占位），同一基地最多 2 座。",
    tier: "P1",
    version: "base",
    source: "placeholder",
  },
  {
    id: "ef_heatpool",
    name: "热能池",
    shortName: "热能池",
    kind: "power",
    inputCapacity: 20,
    outputCapacity: 10,
    accepts: "any",
    layoutWidth: 3,
    layoutHeight: 3,
    costs: [{ itemId: "ef_iron_part", amount: 10 }, { itemId: "ef_amethyst_part", amount: 5 }],
    requiredTechId: "ef_t_basic",
    description: "按本电网需求烧燃料出力：源矿 50 kW，电池 220/420/1100/1600 kW（§4.7 表 11）；连线半径 100 格。",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_relay",
    name: "中继器",
    shortName: "中继器",
    kind: "power",
    layoutWidth: 1,
    layoutHeight: 1,
    costs: [{ itemId: "ef_iron_part", amount: 5 }],
    requiredTechId: "ef_t_basic",
    description: "仅输电：连线半径 100 格，范围内电力节点自动成网。",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_pole",
    name: "供电桩",
    shortName: "供电桩",
    kind: "power",
    layoutWidth: 1,
    layoutHeight: 1,
    costs: [{ itemId: "ef_iron_part", amount: 5 }],
    requiredTechId: "ef_t_basic",
    description: "无线供电：覆盖半径 12 格，连线半径 50 格。",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  // ── 表 C · 嵌合点：接入港（区域图物流干线的基地端） ──
  {
    id: "ef_gate",
    name: "接入港",
    shortName: "接入港",
    kind: "storage",
    inputCapacity: 200,
    outputCapacity: 200,
    accepts: "any",
    layoutWidth: 3,
    layoutHeight: 3,
    costs: [{ itemId: "ef_iron_part", amount: 10 }, { itemId: "ef_crystal_shell", amount: 10 }],
    requiredTechId: "ef_t_basic",
    description: "区域图物流干线的基地端：入港缓冲 4 槽×50，4 个输出口可接传送带；删除前需先解绑链接。",
    tier: "P0",
    version: "base",
    source: "placeholder",
  },
  // ── 表 B · 基地生产设备（M2 最小集） ──
  {
    id: "ef_smelter",
    name: "精炼炉",
    shortName: "精炼炉",
    kind: "machine",
    family: "smelter",
    powerDemandKw: 5,
    speed: 1,
    inputCapacity: 20,
    outputCapacity: 20,
    accepts: "any",
    layoutWidth: 3,
    layoutHeight: 3,
    costs: [{ itemId: "ef_iron_part", amount: 5 }],
    requiredTechId: "ef_t_basic",
    description: "精炼工序：2 秒 1:1 产出（30/min），耗电 5 kW。",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_crusher",
    name: "粉碎机",
    shortName: "粉碎机",
    kind: "machine",
    family: "smelter",
    powerDemandKw: 5,
    speed: 1,
    inputCapacity: 20,
    outputCapacity: 20,
    accepts: "any",
    layoutWidth: 3,
    layoutHeight: 3,
    costs: [{ itemId: "ef_iron_part", amount: 5 }],
    requiredTechId: "ef_t_basic",
    description: "粉碎工序：2 秒产出粉末，耗电 5 kW。",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_parts",
    name: "配件机",
    shortName: "配件机",
    kind: "machine",
    family: "assembler",
    powerDemandKw: 20,
    speed: 1,
    inputCapacity: 20,
    outputCapacity: 20,
    accepts: "any",
    layoutWidth: 3,
    layoutHeight: 3,
    costs: [{ itemId: "ef_iron_part", amount: 10 }, { itemId: "ef_amethyst_part", amount: 5 }],
    requiredTechId: "ef_t_parts",
    description: "零件工序：2 秒 1:1 产出，耗电 20 kW。",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_packager",
    name: "封装机",
    shortName: "封装机",
    kind: "machine",
    family: "assembler",
    powerDemandKw: 20,
    speed: 1,
    inputCapacity: 20,
    outputCapacity: 20,
    accepts: "any",
    layoutWidth: 3,
    layoutHeight: 3,
    costs: [{ itemId: "ef_iron_part", amount: 10 }, { itemId: "ef_amethyst_part", amount: 10 }],
    requiredTechId: "ef_t_pack",
    description: "封装工序：10 秒产出电池，耗电 20 kW。",
    tier: "P0",
    version: "base",
    source: "verified",
  },
];
