import type { EforgeItemKind, EforgeSource, EforgeTier, EforgeVersion } from "../types";

export interface EforgeItemDef {
  id: string;
  name: string;
  /** 逻辑物态：gas 在运行时映射为 fluid（走管道/储罐），eforgeKind 保留气体语义。 */
  kind: EforgeItemKind;
  category: string;
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
  symbol?: string;
  color?: string;
  description?: string;
}

/**
 * M1 最小测试内容（3 个测试物品）。M4 用 §4.6 的 213 种物品全量表替换本表。
 * 所有 ID 以 ef_ 开头；数值口径见 docs/IMPLEMENTATION-PLAN.md §4.6。
 */
export const EFORGE_ITEMS: EforgeItemDef[] = [
  { id: "ef_test_ore", name: "测试矿", kind: "solid", category: "测试", tier: "P0", version: "base", source: "placeholder", symbol: "测矿", color: "#8fb3c7", description: "M1 测试用原料。" },
  { id: "ef_test_powder", name: "测试粉末", kind: "solid", category: "测试", tier: "P0", version: "base", source: "placeholder", symbol: "测粉", color: "#c7b08f", description: "M1 测试用中间产物。" },
  { id: "ef_test_part", name: "测试零件", kind: "solid", category: "测试", tier: "P0", version: "base", source: "placeholder", symbol: "测件", color: "#a7c78f", description: "M1 测试用零件（也是测试传送带成本）。" },
];
