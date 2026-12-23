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
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
}

/**
 * M2 基础闭环配方（§4.7 表 1–3、表 5 的 P0 子集）；M4 起按表 1–11 扩充。
 * 数值：精炼/粉碎/配件 2s 1:1 → 30/min；封装 10s → 6/min。
 */
export const EFORGE_RECIPES: EforgeRecipeDef[] = [
  // 表 1 · 精炼炉
  {
    id: "ef_smelt_blueiron_ingot",
    name: "蓝铁块",
    buildingId: "ef_smelter",
    duration: 2,
    processGroup: "精炼",
    inputs: [{ itemId: "ef_blueiron_ore", amount: 1 }],
    outputs: [{ itemId: "ef_blueiron_ingot", amount: 1 }],
    requiredTechId: "ef_t_basic",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_smelt_amethyst_fiber",
    name: "紫晶纤维",
    buildingId: "ef_smelter",
    duration: 2,
    processGroup: "精炼",
    inputs: [{ itemId: "ef_amethyst_ore", amount: 1 }],
    outputs: [{ itemId: "ef_amethyst_fiber", amount: 1 }],
    requiredTechId: "ef_t_basic",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_smelt_crystal_shell",
    name: "晶体外壳",
    buildingId: "ef_smelter",
    duration: 2,
    processGroup: "精炼",
    inputs: [{ itemId: "ef_originium_ore", amount: 1 }],
    outputs: [{ itemId: "ef_crystal_shell", amount: 1 }],
    requiredTechId: "ef_t_basic",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  // 表 2 · 粉碎机
  {
    id: "ef_crush_originium_powder",
    name: "源石粉末",
    buildingId: "ef_crusher",
    duration: 2,
    processGroup: "粉碎",
    inputs: [{ itemId: "ef_originium_ore", amount: 1 }],
    outputs: [{ itemId: "ef_originium_powder", amount: 1 }],
    requiredTechId: "ef_t_basic",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_crush_amethyst_powder",
    name: "紫晶粉末",
    buildingId: "ef_crusher",
    duration: 2,
    processGroup: "粉碎",
    inputs: [{ itemId: "ef_amethyst_ore", amount: 1 }],
    outputs: [{ itemId: "ef_amethyst_powder", amount: 1 }],
    requiredTechId: "ef_t_basic",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_crush_blueiron_powder",
    name: "蓝铁粉末",
    buildingId: "ef_crusher",
    duration: 2,
    processGroup: "粉碎",
    inputs: [{ itemId: "ef_blueiron_ore", amount: 1 }],
    outputs: [{ itemId: "ef_blueiron_powder", amount: 1 }],
    requiredTechId: "ef_t_basic",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  // 表 3 · 配件机
  {
    id: "ef_parts_amethyst",
    name: "紫晶零件",
    buildingId: "ef_parts",
    duration: 2,
    processGroup: "零件",
    inputs: [{ itemId: "ef_amethyst_fiber", amount: 1 }],
    outputs: [{ itemId: "ef_amethyst_part", amount: 1 }],
    requiredTechId: "ef_t_parts",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_parts_iron",
    name: "铁制零件",
    buildingId: "ef_parts",
    duration: 2,
    processGroup: "零件",
    inputs: [{ itemId: "ef_blueiron_ingot", amount: 1 }],
    outputs: [{ itemId: "ef_iron_part", amount: 1 }],
    requiredTechId: "ef_t_parts",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  // 表 5 · 封装机
  {
    id: "ef_pack_low_battery",
    name: "低容谷地电池",
    buildingId: "ef_packager",
    duration: 10,
    processGroup: "封装",
    inputs: [{ itemId: "ef_amethyst_part", amount: 5 }, { itemId: "ef_originium_powder", amount: 10 }],
    outputs: [{ itemId: "ef_low_battery", amount: 1 }],
    requiredTechId: "ef_t_pack",
    tier: "P0",
    version: "base",
    source: "verified",
  },
  {
    id: "ef_pack_mid_battery",
    name: "中容谷地电池",
    buildingId: "ef_packager",
    duration: 10,
    processGroup: "封装",
    inputs: [{ itemId: "ef_iron_part", amount: 10 }, { itemId: "ef_originium_powder", amount: 15 }],
    outputs: [{ itemId: "ef_mid_battery", amount: 1 }],
    requiredTechId: "ef_t_pack",
    tier: "P0",
    version: "base",
    source: "verified",
  },
];
