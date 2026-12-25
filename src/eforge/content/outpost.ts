import type { EforgeSource, EforgeTier, EforgeVersion } from "../types";

/**
 * M7 · 据点 / 地区建设（C9，§4.12）静态配置。
 * 地区等级、订单槽、订单刷新间隔、调度商店货架；数值均为 ⚠️ 占位（sources.md / placeholder-list.md 已登记）。
 */

/** 订单槽数量（§4.12：3 槽）。 */
export const EFORGE_ORDER_SLOT_COUNT = 3;
/** 订单刷新间隔（模拟秒；§4.12：20 分钟）。 */
export const EFORGE_ORDER_REFRESH_SECONDS = 20 * 60;

export interface EforgeRegionLevelDef {
  level: number;
  name: string;
  /** 达到该等级所需的累计建设值（⚠️ 占位）。 */
  requiredBuildValue: number;
  /** 该等级解锁的基地槽位数（1..3；主基地恒解锁）。 */
  unlockedBaseSlots: 1 | 2 | 3;
  /** 订单需求量倍率（1 = L1 基准）。 */
  orderAmountScale: number;
  description: string;
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
}

export const EFORGE_REGION_LEVELS: EforgeRegionLevelDef[] = [
  {
    level: 1,
    name: "谷地前哨",
    requiredBuildValue: 0,
    unlockedBaseSlots: 1,
    orderAmountScale: 1,
    description: "据点初建：主基地槽位可用，订单为初级工业品。",
    tier: "P1",
    version: "base",
    source: "placeholder",
  },
  {
    level: 2,
    name: "武陵前哨",
    requiredBuildValue: 10,
    unlockedBaseSlots: 2,
    orderAmountScale: 1.5,
    description: "解锁前哨一号基座槽位与「前哨基地基座」货架。",
    tier: "P1",
    version: "base",
    source: "placeholder",
  },
  {
    level: 3,
    name: "集成工业区",
    requiredBuildValue: 40,
    unlockedBaseSlots: 3,
    orderAmountScale: 2,
    description: "解锁前哨二号基座槽位，订单需求提高。",
    tier: "P1",
    version: "1.1",
    source: "placeholder",
  },
  {
    level: 4,
    name: "区域工业枢纽",
    requiredBuildValue: 100,
    unlockedBaseSlots: 3,
    orderAmountScale: 3,
    description: "高阶订单批量更大，调度券收益更高。",
    tier: "P1",
    version: "1.1",
    source: "placeholder",
  },
  {
    level: 5,
    name: "武陵中枢",
    requiredBuildValue: 200,
    unlockedBaseSlots: 3,
    orderAmountScale: 4,
    description: "地区建设满级，订单批量最大。",
    tier: "P1",
    version: "1.2",
    source: "placeholder",
  },
];

export type EforgeShopGrant =
  | { kind: "module"; moduleId: string }
  | { kind: "item"; itemId: string; amount: number }
  | { kind: "research"; itemId: string; amount: number }
  | { kind: "outpostSlot" };

export interface EforgeShopOfferDef {
  id: string;
  name: string;
  description: string;
  /** 价格（调度券，⚠️ 占位）。 */
  priceTokens: number;
  /** 解锁所需地区等级。 */
  requiredLevel: number;
  /** 可购买次数上限（缺省不限）。 */
  limit?: number;
  grant: EforgeShopGrant;
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
}

export const EFORGE_SHOP_OFFERS: EforgeShopOfferDef[] = [
  {
    id: "shop_drive_module",
    name: "电驱模块",
    description: "调度券兑换的电驱模块：记录为已拥有，供区域采集站与设备开启电驱（+50% 产出、耗电 ×2）。",
    priceTokens: 30,
    requiredLevel: 1,
    limit: 1,
    grant: { kind: "module", moduleId: "drive_module" },
    tier: "P1",
    version: "base",
    source: "placeholder",
  },
  {
    id: "shop_research_basic",
    name: "研究数据·基础 ×5",
    description: "直接送入出资基地仓库的基础研究数据，用于工业计划研究。",
    priceTokens: 20,
    requiredLevel: 1,
    grant: { kind: "research", itemId: "ef_research_data_basic", amount: 5 },
    tier: "P0",
    version: "base",
    source: "placeholder",
  },
  {
    id: "shop_iron_part",
    name: "铁零件补给 ×10",
    description: "调度券兑换的少量原料：铁零件 ×10 送入出资基地仓库。",
    priceTokens: 12,
    requiredLevel: 1,
    grant: { kind: "item", itemId: "ef_iron_part", amount: 10 },
    tier: "P0",
    version: "base",
    source: "placeholder",
  },
  {
    id: "shop_outpost_base",
    name: "前哨基地基座",
    description: "地区等级 2 解锁：多开 1 个前哨基地槽位（最多 3 个基地槽位）。",
    priceTokens: 80,
    requiredLevel: 2,
    limit: 1,
    grant: { kind: "outpostSlot" },
    tier: "P1",
    version: "1.1",
    source: "placeholder",
  },
  // ── M8 修遗留 · 农场线种子补给（9 种）──
  // 农场线原本不可达：9 种作物的种子只能由「采种机：作物 ×1 → 种子 ×2」产出，
  // 而作物只能由「种植机：种子 ×1 → 作物 ×1」产出，两者互为前置、缺外部初始来源，
  // 形成整条闭环死锁（28 项 P2 全部不可达）。这里给据点商店补 9 条**不限次**的种子补给，
  // 作为「外部初始来源」把整条链打开：买 1 份种子 → 种植得作物 → 采种得 2 份种子（自增殖）。
  // 不限次（不设 limit）是刻意设计：种子是消耗品，玩家扩产时要能反复买。
  ...([
    ["potato", "平薯块茎", "ef_corp_potato_seed_1", 3, 8],
    ["tomato", "茄果种子", "ef_corp_tomato_seed_1", 3, 8],
    ["cabbage", "青菜种子", "ef_corp_cabbage_seed_1", 3, 8],
    ["sugarcane", "脆蔗种子", "ef_corp_sugarcane_seed_1", 3, 8],
    ["bean", "球豆种子", "ef_corp_bean_seed_1", 3, 8],
    ["mushroom", "多味菇孢子", "ef_corp_mushroom_seed_1", 3, 8],
    ["strawberry", "青叶莓种子", "ef_corp_strawberry_seed_1", 3, 8],
    ["whitegourd", "白瓜种子", "ef_corp_whitegourd_seed_1", 3, 8],
    ["canolaflower", "籽油花种子", "ef_corp_canolaflower_seed_1", 3, 8],
  ] as const).map(([key, label, itemId, amount, price]): EforgeShopOfferDef => ({
    id: `shop_seed_${key}`,
    name: `${label} ×${amount}`,
    description: `农场线种子补给：${label} ×${amount} 送入仓库。作物与种子互为前置，需由此获得初始种子后才能自增殖。`,
    priceTokens: price,
    requiredLevel: 2,
    grant: { kind: "item", itemId, amount },
    tier: "P2",
    version: "agri",
    source: "placeholder",
  })),
];

export function getRegionLevelDef(level: number): EforgeRegionLevelDef {
  const safe = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const exact = EFORGE_REGION_LEVELS.find((entry) => entry.level === safe);
  if (exact) return exact;
  return safe > EFORGE_REGION_LEVELS[EFORGE_REGION_LEVELS.length - 1].level
    ? EFORGE_REGION_LEVELS[EFORGE_REGION_LEVELS.length - 1]
    : EFORGE_REGION_LEVELS[0];
}

export function getNextRegionLevelDef(level: number): EforgeRegionLevelDef | undefined {
  const next = Math.max(1, Math.floor(level)) + 1;
  return EFORGE_REGION_LEVELS.find((entry) => entry.level === next);
}

export function getShopOfferDef(offerId: string): EforgeShopOfferDef | undefined {
  return EFORGE_SHOP_OFFERS.find((offer) => offer.id === offerId);
}
