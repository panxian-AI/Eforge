import type { EforgeState } from "../types";

/** 开局物资（M1：少量测试矿；M2 起改为 §4.6 开局常量）。 */
export const EFORGE_STARTER_ITEMS: Record<string, number> = {
  ef_test_ore: 60,
};

/** 开局已完成的工业计划。 */
export const EFORGE_STARTER_TECH_IDS: string[] = ["ef_t_basic"];

/** 开局建造库存（建筑 ID → 数量）。M1：测试熔炉 2 台；M2 起改为核心/接入港/热能池等。 */
export const EFORGE_STARTER_CONSTRUCTION: Record<string, number> = {
  ef_test_smelter: 2,
  conveyor_belt_mk1: 10,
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
