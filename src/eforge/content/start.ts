import type { EforgeState } from "../types";

/** 开局物资（M2：少量源矿/紫晶矿过渡，M3 起由区域图采集站供给；零件/外壳为 M3 区域建造占位）。 */
export const EFORGE_STARTER_ITEMS: Record<string, number> = {
  ef_originium_ore: 120,
  ef_amethyst_ore: 60,
  ef_blueiron_ore: 40,
  ef_iron_part: 100,
  ef_amethyst_part: 60,
  ef_crystal_shell: 20,
};

/** 开局已完成的工业计划。 */
export const EFORGE_STARTER_TECH_IDS: string[] = ["ef_t_basic"];

/** 开局建造库存（建筑 ID → 数量）。 */
export const EFORGE_STARTER_CONSTRUCTION: Record<string, number> = {
  ef_core: 1,
  ef_heatpool: 1,
  ef_gate: 2,
  ef_smelter: 2,
  ef_crusher: 2,
  ef_relay: 4,
  ef_pole: 2,
  conveyor_belt_mk1: 20,
  conveyor_belt_mk2: 10,
};

export function createEmptyEforgeState(): EforgeState {
  return {
    region: {
      unlockedBaseSlots: 1,
      extractors: {},
      links: [],
    },
    regionLevel: 1,
    buildValue: 0,
    tokens: 0,
    orders: [],
    orderRefreshAtTick: 0,
    shopPurchases: {},
    claimedBlueprintIds: [],
    modules: {},
  };
}
