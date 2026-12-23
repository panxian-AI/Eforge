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

/** M1 最小测试内容（1 条测试配方）。M4 起按 §4.7 表 1–11 扩充。 */
export const EFORGE_RECIPES: EforgeRecipeDef[] = [
  {
    id: "ef_test_smelt",
    name: "测试熔炼",
    buildingId: "ef_test_smelter",
    duration: 2,
    processGroup: "测试",
    inputs: [{ itemId: "ef_test_ore", amount: 1 }],
    outputs: [{ itemId: "ef_test_powder", amount: 1 }],
    requiredTechId: "ef_t_basic",
    tier: "P0",
    version: "base",
    source: "placeholder",
  },
];
