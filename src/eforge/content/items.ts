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
 * M2 基础闭环物品（M4 用 §4.6 的 213 种物品全量表替换本表）。
 * 所有 ID 以 ef_ 开头；数值口径见 docs/IMPLEMENTATION-PLAN.md §4.6 / §4.7。
 */
export const EFORGE_ITEMS: EforgeItemDef[] = [
  // 矿物原料（区域图矿点）
  { id: "ef_originium_ore", name: "源矿", kind: "solid", category: "矿物原料", tier: "P0", version: "base", source: "verified", symbol: "源矿", color: "#e0a84e", description: "谷地最常见的矿物原料，可精炼为晶体外壳或粉碎为源石粉末。" },
  { id: "ef_amethyst_ore", name: "紫晶矿", kind: "solid", category: "矿物原料", tier: "P0", version: "base", source: "verified", symbol: "紫晶", color: "#b07fd6", description: "紫晶系原料，精炼为紫晶纤维。" },
  { id: "ef_blueiron_ore", name: "蓝铁矿", kind: "solid", category: "矿物原料", tier: "P0", version: "base", source: "verified", symbol: "蓝铁", color: "#6f9fd8", description: "蓝铁系原料，精炼为蓝铁块。" },
  // 粉末
  { id: "ef_originium_powder", name: "源石粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "源粉", color: "#e8c37a", description: "源矿粉碎而成，电池与多种中间体的基础原料。" },
  { id: "ef_amethyst_powder", name: "紫晶粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "紫粉", color: "#c79ae6", description: "紫晶矿粉碎而成。" },
  { id: "ef_blueiron_powder", name: "蓝铁粉末", kind: "solid", category: "粉末", tier: "P0", version: "base", source: "verified", symbol: "蓝粉", color: "#8fb6e6", description: "蓝铁矿粉碎而成。" },
  // 精炼与中间体
  { id: "ef_crystal_shell", name: "晶体外壳", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "晶壳", color: "#e6d9a8", description: "源矿精炼产物。" },
  { id: "ef_amethyst_fiber", name: "紫晶纤维", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "紫纤", color: "#b78fdc", description: "紫晶矿精炼产物，配件机的原料。" },
  { id: "ef_blueiron_ingot", name: "蓝铁块", kind: "solid", category: "精炼与中间体", tier: "P0", version: "base", source: "verified", symbol: "蓝块", color: "#7fa8d8", description: "蓝铁矿精炼产物。" },
  // 零件
  { id: "ef_amethyst_part", name: "紫晶零件", kind: "solid", category: "零件", tier: "P0", version: "base", source: "verified", symbol: "紫件", color: "#a97fd0", description: "紫晶纤维加工成的零件。" },
  { id: "ef_iron_part", name: "铁制零件", kind: "solid", category: "零件", tier: "P0", version: "base", source: "verified", symbol: "铁件", color: "#9aa7b0", description: "蓝铁块加工成的零件。" },
  // 电池（也是热能池燃料，§4.7 表 11）
  { id: "ef_low_battery", name: "低容谷地电池", kind: "solid", category: "电池", tier: "P0", version: "base", source: "verified", symbol: "低电", color: "#d9b84e", description: "谷地基础电池，可作热能池燃料（220 kW）。" },
  { id: "ef_mid_battery", name: "中容谷地电池", kind: "solid", category: "电池", tier: "P0", version: "base", source: "verified", symbol: "中电", color: "#d6a33e", description: "谷地中级电池，可作热能池燃料（420 kW）。" },
  { id: "ef_high_battery", name: "高容谷地电池", kind: "solid", category: "电池", tier: "P0", version: "base", source: "verified", symbol: "高电", color: "#d18f2f", description: "谷地高级电池，可作热能池燃料（1100 kW）。" },
  { id: "ef_wuling_low_battery", name: "低容武陵电池", kind: "solid", category: "电池", tier: "P1", version: "1.1", source: "verified", symbol: "武低", color: "#e3c15c", description: "武陵线基础电池，可作热能池燃料（1600 kW）。" },
  { id: "ef_wuling_mid_battery", name: "中容武陵电池", kind: "solid", category: "电池", tier: "P1", version: "1.2", source: "placeholder", symbol: "武中", color: "#e0b24a", description: "武陵线中级电池（数值占位）。" },
  { id: "ef_wuling_high_battery", name: "高容武陵电池", kind: "solid", category: "电池", tier: "P1", version: "1.5", source: "placeholder", symbol: "武高", color: "#dca83c", description: "武陵线高级电池（数值占位）。" },
  // 液体（区域图清水泉，M3 起由水泵抽取）
  { id: "ef_water", name: "清水", kind: "fluid", category: "液体", tier: "P0", version: "base", source: "verified", symbol: "水", color: "#5fb6e8", description: "区域图清水泉抽取的天然液体，经接入港送入基地。" },
];
