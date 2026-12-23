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

/** M1 最小测试内容（1 台测试设备）。M2 起按 §4.7 表 A–D 扩充。 */
export const EFORGE_BUILDINGS: EforgeBuildingDef[] = [
  {
    id: "ef_test_smelter",
    name: "测试熔炉",
    kind: "machine",
    family: "smelter",
    powerDemandKw: 5,
    speed: 1,
    inputCapacity: 20,
    outputCapacity: 20,
    accepts: "any",
    layoutWidth: 3,
    layoutHeight: 3,
    costs: [{ itemId: "ef_test_ore", amount: 10 }],
    requiredTechId: "ef_t_basic",
    description: "M1 测试设备：把测试矿炼成测试粉末。",
    tier: "P0",
    version: "base",
    source: "placeholder",
  },
];
