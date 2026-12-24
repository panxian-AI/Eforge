import { ITEMS, RECIPES, getItem } from "../content";
import type { GameState } from "../types";
import type { EforgeOrder, RegionBaseSlot } from "../../eforge/types";
import {
  EFORGE_ORDER_REFRESH_SECONDS,
  EFORGE_ORDER_SLOT_COUNT,
  EFORGE_SHOP_OFFERS,
  getNextRegionLevelDef,
  getRegionLevelDef,
  getShopOfferDef,
  type EforgeShopOfferDef,
} from "../../eforge/content/outpost";
import { getEforgeBaseSlots, getEforgeRules, isEforgeBaseSlotUnlocked } from "./flags";
import { getEforgeRegionRules, getBaseTray } from "./region";

/**
 * M7 · C9 据点与地区建设（§4.12）：订单 / 调度券 / 建设值 / 地区等级 / 调度商店。
 *
 * 不变量：
 * - 订单、调度券、建设值、地区等级、已购次数都是玩家决策 → 落盘在 `state.eforge`（v48 既有段，无新字段）。
 * - 订单生成完全确定（FNV 哈希种子，不掷骰子）；订单物品池 = 已解锁工业配方的固体产物（随科技扩充）。
 * - 交付从出资基地核心仓库（托盘）原子扣料：不足时返回缺多少并原样返回 state（同一引用）。
 * - 建设值达到阈值 → 地区等级 +1 → 解锁更高档订单批量、商店货架与前哨基地槽位（unlockedBaseSlots）。
 */

const EPSILON = 1e-6;

/* ────────────────────────── 订单生成 ────────────────────────── */

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function itemName(itemId: string): string {
  return (ITEMS as unknown as Record<string, { name?: string } | undefined>)[itemId]?.name ?? itemId;
}

function itemTier(itemId: string): "P0" | "P1" | "P2" {
  const tier = (ITEMS as unknown as Record<string, { eforgeTier?: string } | undefined>)[itemId]?.eforgeTier;
  return tier === "P1" ? "P1" : tier === "P2" ? "P2" : "P0";
}

/** 订单物品池：已解锁（requiredTechId 缺省或已完成）工业配方的固体产物，去掉研究数据，按 id 排序。 */
export function getEforgeOrderItemPool(state: Pick<GameState, "research">): string[] {
  const completed = new Set<string>(state.research.completedTechIds);
  const pool = new Set<string>();
  for (const recipe of Object.values(RECIPES)) {
    if (!recipe || !String(recipe.id).startsWith("ef_")) continue;
    if (recipe.domain === "misc") continue;
    if (recipe.requiredTechId && !completed.has(String(recipe.requiredTechId))) continue;
    for (const output of recipe.outputs) {
      const itemId = String(output.itemId);
      if (itemId.startsWith("ef_research_data")) continue;
      const item = getItem(output.itemId) as unknown as { kind?: string; eforgeKind?: string } | undefined;
      if (!item || item.kind !== "solid" || item.eforgeKind === "gas") continue;
      pool.add(itemId);
    }
  }
  return [...pool].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function getOutpostList(): { id: string; name: string }[] {
  const rules = getEforgeRegionRules();
  const outposts = rules?.outposts;
  if (outposts && outposts.length > 0) return outposts.map((entry) => ({ id: entry.id, name: entry.name }));
  return [{ id: "valley", name: "谷地据点" }];
}

/** 订单奖励单位价格（调度券/件，⚠️ 占位）：按物品档位 P0=1 / P1=2 / P2=3。 */
function unitTokensFor(itemId: string): number {
  const tier = itemTier(itemId);
  return tier === "P2" ? 3 : tier === "P1" ? 2 : 1;
}

function makeOrder(state: GameState, slot: number, tick: number, variant = ""): EforgeOrder | null {
  const eforge = state.eforge;
  if (!eforge) return null;
  const pool = getEforgeOrderItemPool(state);
  if (pool.length === 0) return null;
  const outposts = getOutpostList();
  const level = Math.max(1, eforge.regionLevel);
  const levelDef = getRegionLevelDef(level);
  const seed = `${tick}:${slot}:${variant}:${eforge.tokens}:${eforge.buildValue}:${level}`;
  const itemId = pool[fnv1a(`${seed}:item`) % pool.length];
  const outpost = outposts[fnv1a(`${seed}:outpost`) % outposts.length];
  const scale = levelDef.orderAmountScale;
  const minAmount = Math.max(2, Math.round(4 * scale));
  const span = Math.max(1, Math.round(6 * scale));
  const amount = minAmount + (fnv1a(`${seed}:amount`) % (span + 1));
  const rewardTokens = Math.max(5, Math.round(amount * unitTokensFor(itemId)));
  const rewardBuild = Math.max(10, Math.round(rewardTokens * 0.8));
  return {
    slot,
    outpostId: outpost.id,
    itemId,
    amount,
    rewardTokens,
    rewardBuild,
  };
}

/** 生成当前 tick 的全部订单（3 槽，按槽位升序；确定性）。 */
export function generateEforgeOrders(state: GameState, tick: number): EforgeOrder[] {
  const orders: EforgeOrder[] = [];
  for (let slot = 0; slot < EFORGE_ORDER_SLOT_COUNT; slot += 1) {
    const order = makeOrder(state, slot, tick);
    if (order) orders.push(order);
  }
  return orders;
}

/** 新开局 / 首次进入时填充订单（不消耗时间）。 */
export function seedEforgeOrders(state: GameState): void {
  const eforge = state.eforge;
  if (!eforge) return;
  const tick = Math.floor(state.elapsedSeconds);
  eforge.orders = generateEforgeOrders(state, tick);
  eforge.orderRefreshAtTick = tick + EFORGE_ORDER_REFRESH_SECONDS;
}

/**
 * 每步据点相位（引擎 eforge 分支内调用，就地修改 state）：
 * 订单为空时首次生成；到达 orderRefreshAtTick 时整批刷新。
 */
export function advanceEforgeOutpostPhase(state: GameState): void {
  if (!getEforgeRules()) return;
  const eforge = state.eforge;
  if (!eforge) return;
  const tick = Math.floor(state.elapsedSeconds);
  if (eforge.orders.length === 0) {
    eforge.orders = generateEforgeOrders(state, tick);
    eforge.orderRefreshAtTick = tick + EFORGE_ORDER_REFRESH_SECONDS;
    return;
  }
  if (tick >= eforge.orderRefreshAtTick) {
    eforge.orders = generateEforgeOrders(state, tick);
    eforge.orderRefreshAtTick = tick + EFORGE_ORDER_REFRESH_SECONDS;
  }
}

/* ────────────────────────── 仓库（基地托盘）扣减 ────────────────────────── */

type LooseTray = Record<string, number>;

function applyTrayDelta(next: GameState, baseSlot: RegionBaseSlot, delta: Record<string, number>): void {
  const planetId = getBaseSlotPlanetIdSafe(baseSlot);
  const apply = (tray: LooseTray) => {
    for (const [itemId, amount] of Object.entries(delta)) {
      const value = Math.floor((tray[itemId] ?? 0) + amount + EPSILON);
      if (value <= 0) delete tray[itemId];
      else tray[itemId] = value;
    }
  };
  if (planetId === next.activePlanetId) {
    const tray: LooseTray = { ...(next.tray as unknown as LooseTray) };
    apply(tray);
    next.tray = tray as GameState["tray"];
    next.planetTrays = { ...next.planetTrays, [planetId]: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] };
  } else {
    const tray: LooseTray = { ...((next.planetTrays[planetId] ?? {}) as unknown as LooseTray) };
    apply(tray);
    next.planetTrays = { ...next.planetTrays, [planetId]: tray as GameState["planetTrays"][keyof GameState["planetTrays"]] };
  }
}

function getBaseSlotPlanetIdSafe(slot: RegionBaseSlot): "home" | "verdant" | "prairie" {
  const match = getEforgeBaseSlots().find((base) => base.slot === slot);
  return (match?.planetId ?? slot) as "home" | "verdant" | "prairie";
}

/* ────────────────────────── 等级 ────────────────────────── */

/** 按累计建设值解析地区等级（不写状态）。 */
export function resolveRegionLevel(buildValue: number): { level: number; unlockedBaseSlots: 1 | 2 | 3 } {
  const value = Math.max(0, Math.floor(Number.isFinite(buildValue) ? buildValue : 0));
  let level = 1;
  for (const def of [1, 2, 3, 4, 5]) {
    if (value >= getRegionLevelDef(def).requiredBuildValue) level = def;
  }
  return { level, unlockedBaseSlots: getRegionLevelDef(level).unlockedBaseSlots };
}

/* ────────────────────────── 订单交付 ────────────────────────── */

export type DeliverOrderFailReason = "no_eforge" | "order_not_found" | "base_locked" | "insufficient_items";

export interface DeliverOrderMissing {
  itemId: string;
  need: number;
  have: number;
}

export interface DeliverOrderSuccess {
  ok: true;
  state: GameState;
  slot: number;
  outpostId: string;
  itemId: string;
  amount: number;
  baseSlot: RegionBaseSlot;
  tokensGained: number;
  buildGained: number;
  levelBefore: number;
  levelAfter: number;
  upgraded: boolean;
  unlockedBaseSlots: 1 | 2 | 3;
  nextOrder: EforgeOrder | null;
}

export interface DeliverOrderFailure {
  ok: false;
  reason: DeliverOrderFailReason;
  missing: DeliverOrderMissing[];
}

export type DeliverOrderResult = DeliverOrderSuccess | DeliverOrderFailure;

/**
 * 交付订单（原子）：校验出资基地与库存 → 扣仓库 → +调度券 +建设值 → 结算地区等级 / 前哨槽位 → 刷新该槽订单。
 * 失败时 `state` 不变（调用方保持原引用即可）。
 */
export function deliverEforgeOrder(
  state: GameState,
  orderSlot: number,
  baseSlot: RegionBaseSlot = "home",
): DeliverOrderResult {
  const eforge = state.eforge;
  if (!eforge) return { ok: false, reason: "no_eforge", missing: [] };
  const order = eforge.orders.find((entry) => entry.slot === orderSlot);
  if (!order) return { ok: false, reason: "order_not_found", missing: [] };
  if (!isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetIdSafe(baseSlot))) {
    return { ok: false, reason: "base_locked", missing: [] };
  }
  const tray = getBaseTray(state, baseSlot);
  const have = Math.floor(Math.max(0, tray[order.itemId] ?? 0));
  const need = Math.max(1, Math.floor(order.amount));
  if (have < need) {
    return { ok: false, reason: "insufficient_items", missing: [{ itemId: order.itemId, need, have }] };
  }

  const levelBefore = Math.max(1, eforge.regionLevel);
  const buildValue = Math.max(0, Math.floor(eforge.buildValue)) + Math.max(0, Math.floor(order.rewardBuild));
  const tokens = Math.max(0, Math.floor(eforge.tokens)) + Math.max(0, Math.floor(order.rewardTokens));
  const resolved = resolveRegionLevel(buildValue);
  const levelAfter = Math.max(levelBefore, resolved.level);
  const upgraded = levelAfter > levelBefore;
  const unlockedBaseSlots = Math.max(eforge.region.unlockedBaseSlots, resolved.unlockedBaseSlots) as 1 | 2 | 3;

  const next: GameState = {
    ...state,
    eforge: {
      ...eforge,
      region: { ...eforge.region, unlockedBaseSlots },
      regionLevel: levelAfter,
      buildValue,
      tokens,
      orders: eforge.orders.map((entry) => ({ ...entry })),
    },
  };
  applyTrayDelta(next, baseSlot, { [order.itemId]: -need });
  const tick = Math.floor(state.elapsedSeconds);
  const nextOrder = makeOrder(next, order.slot, tick, "complete");
  if (nextOrder) {
    const index = next.eforge!.orders.findIndex((entry) => entry.slot === order.slot);
    if (index >= 0) next.eforge!.orders[index] = nextOrder;
  } else {
    next.eforge!.orders = next.eforge!.orders.filter((entry) => entry.slot !== order.slot);
  }

  return {
    ok: true,
    state: next,
    slot: order.slot,
    outpostId: order.outpostId,
    itemId: order.itemId,
    amount: need,
    baseSlot,
    tokensGained: Math.max(0, Math.floor(order.rewardTokens)),
    buildGained: Math.max(0, Math.floor(order.rewardBuild)),
    levelBefore,
    levelAfter,
    upgraded,
    unlockedBaseSlots,
    nextOrder,
  };
}

/* ────────────────────────── 调度商店 ────────────────────────── */

export type PurchaseFailReason =
  | "no_eforge"
  | "unknown_offer"
  | "level_locked"
  | "limit_reached"
  | "insufficient_tokens"
  | "base_locked"
  | "already_owned"
  | "base_slot_max";

export interface PurchaseResult {
  ok: boolean;
  state: GameState;
  offerId: string;
  reason?: PurchaseFailReason;
  missingTokens?: number;
  tokensSpent?: number;
  grantText?: string;
}

/** 调度商店购买（原子）：校验等级 / 限购 / 调度券 → 扣券 → 发放（物品送入出资基地仓库）。 */
export function purchaseEforgeShopOffer(
  state: GameState,
  offerId: string,
  baseSlot: RegionBaseSlot = "home",
): PurchaseResult {
  const eforge = state.eforge;
  if (!eforge) return { ok: false, state, offerId, reason: "no_eforge" };
  const offer = getShopOfferDef(offerId);
  if (!offer) return { ok: false, state, offerId, reason: "unknown_offer" };
  if (eforge.regionLevel < offer.requiredLevel) return { ok: false, state, offerId, reason: "level_locked" };
  const purchased = Math.floor(eforge.shopPurchases[offer.id] ?? 0);
  if (offer.limit !== undefined && purchased >= offer.limit) return { ok: false, state, offerId, reason: "limit_reached" };
  const tokens = Math.max(0, Math.floor(eforge.tokens));
  if (tokens < offer.priceTokens) {
    return { ok: false, state, offerId, reason: "insufficient_tokens", missingTokens: offer.priceTokens - tokens };
  }
  if (offer.grant.kind === "module" && eforge.modules[offer.grant.moduleId]) {
    return { ok: false, state, offerId, reason: "already_owned" };
  }
  if (offer.grant.kind === "outpostSlot" && eforge.region.unlockedBaseSlots >= 3) {
    return { ok: false, state, offerId, reason: "base_slot_max" };
  }
  if ((offer.grant.kind === "item" || offer.grant.kind === "research") && !isEforgeBaseSlotUnlocked(state, getBaseSlotPlanetIdSafe(baseSlot))) {
    return { ok: false, state, offerId, reason: "base_locked" };
  }

  const next: GameState = {
    ...state,
    eforge: {
      ...eforge,
      region: { ...eforge.region },
      tokens: tokens - offer.priceTokens,
      shopPurchases: { ...eforge.shopPurchases, [offer.id]: purchased + 1 },
      modules: { ...eforge.modules },
    },
  };
  let grantText = `已购买「${offer.name}」`;
  if (offer.grant.kind === "module") {
    next.eforge!.modules[offer.grant.moduleId] = true;
  } else if (offer.grant.kind === "item" || offer.grant.kind === "research") {
    applyTrayDelta(next, baseSlot, { [offer.grant.itemId]: offer.grant.amount });
    grantText = `已购买「${offer.name}」：${itemName(offer.grant.itemId)} ×${offer.grant.amount} 已送入仓库`;
  } else if (offer.grant.kind === "outpostSlot") {
    next.eforge!.region.unlockedBaseSlots = Math.min(3, eforge.region.unlockedBaseSlots + 1) as 1 | 2 | 3;
    grantText = `已购买「${offer.name}」：前哨基地槽位已解锁（${next.eforge!.region.unlockedBaseSlots}/3）`;
  }
  return { ok: true, state: next, offerId, tokensSpent: offer.priceTokens, grantText };
}

/* ────────────────────────── 读数（不落盘） ────────────────────────── */

export interface EforgeOutpostOrderReadout {
  order: EforgeOrder;
  outpostName: string;
  itemName: string;
  /** 各基地槽位仓库现有数量。 */
  stockByBase: Record<RegionBaseSlot, number>;
  /** 库存足够、可选择为出资基地的槽位。 */
  deliverableBases: RegionBaseSlot[];
  canDeliver: boolean;
  missing: DeliverOrderMissing[];
}

export interface EforgeShopOfferReadout {
  offer: EforgeShopOfferDef;
  purchased: number;
  remaining: number | null;
  unlocked: boolean;
  affordable: boolean;
  lockReason?: string;
}

export interface EforgeOutpostReadModel {
  level: number;
  levelName: string;
  levelDescription: string;
  buildValue: number;
  /** 当前等级的门槛（累计建设值）。 */
  levelFloor: number;
  nextLevel?: { level: number; name: string; requiredBuildValue: number };
  buildValueToNext: number;
  /** 当前等级内的进度 0..1（满级恒 1）。 */
  levelProgress: number;
  tokens: number;
  unlockedBaseSlots: 1 | 2 | 3;
  orderRefreshAtTick: number;
  /** 距下次刷新剩余模拟秒数。 */
  orderRefreshInSeconds: number;
  orders: EforgeOutpostOrderReadout[];
  shop: EforgeShopOfferReadout[];
  /** 已拥有的电驱模块（modules 记录）。 */
  modules: Record<string, boolean>;
}

export function getEforgeOutpostReadModel(state: GameState): EforgeOutpostReadModel {
  const eforge = state.eforge;
  const baseSlots = getEforgeBaseSlots();
  if (!eforge) {
    return {
      level: 1,
      levelName: getRegionLevelDef(1).name,
      levelDescription: getRegionLevelDef(1).description,
      buildValue: 0,
      levelFloor: 0,
      buildValueToNext: 10,
      levelProgress: 0,
      tokens: 0,
      unlockedBaseSlots: 1,
      orderRefreshAtTick: 0,
      orderRefreshInSeconds: 0,
      orders: [],
      shop: [],
      modules: {},
    };
  }
  const level = Math.max(1, eforge.regionLevel);
  const levelDef = getRegionLevelDef(level);
  const nextDef = getNextRegionLevelDef(level);
  const buildValue = Math.max(0, Math.floor(eforge.buildValue));
  const buildValueToNext = nextDef ? Math.max(0, nextDef.requiredBuildValue - buildValue) : 0;
  const levelProgress = nextDef
    ? Math.max(0, Math.min(1, (buildValue - levelDef.requiredBuildValue) / Math.max(1, nextDef.requiredBuildValue - levelDef.requiredBuildValue)))
    : 1;
  const tick = Math.floor(state.elapsedSeconds);
  const ordersSource = eforge.orders.length > 0 ? eforge.orders : generateEforgeOrders(state, tick);
  const outposts = getOutpostList();
  const outpostNameById = new Map(outposts.map((entry) => [entry.id, entry.name]));
  const unlockedSlots = baseSlots.filter((base) => isEforgeBaseSlotUnlocked(state, base.planetId));
  const orders: EforgeOutpostOrderReadout[] = ordersSource
    .slice()
    .sort((a, b) => a.slot - b.slot)
    .map((order) => {
      const stockByBase = {} as Record<RegionBaseSlot, number>;
      const deliverableBases: RegionBaseSlot[] = [];
      for (const base of baseSlots) {
        const slot = base.slot as RegionBaseSlot;
        const tray = getBaseTray(state, slot) as unknown as LooseTray;
        const have = Math.floor(Math.max(0, tray[order.itemId] ?? 0));
        stockByBase[slot] = have;
        if (unlockedSlots.some((entry) => entry.slot === base.slot) && have >= order.amount) deliverableBases.push(slot);
      }
      const missing: DeliverOrderMissing[] = deliverableBases.length > 0
        ? []
        : [{ itemId: order.itemId, need: order.amount, have: Math.max(0, ...unlockedSlots.map((base) => stockByBase[base.slot as RegionBaseSlot] ?? 0)) }];
      return {
        order,
        outpostName: outpostNameById.get(order.outpostId) ?? order.outpostId,
        itemName: itemName(order.itemId),
        stockByBase,
        deliverableBases,
        canDeliver: deliverableBases.length > 0,
        missing,
      };
    });
  const shop: EforgeShopOfferReadout[] = EFORGE_SHOP_OFFERS.map((offer) => {
    const purchased = Math.floor(eforge.shopPurchases[offer.id] ?? 0);
    const remaining = offer.limit !== undefined ? Math.max(0, offer.limit - purchased) : null;
    const unlocked = level >= offer.requiredLevel;
    const affordable = Math.floor(eforge.tokens) >= offer.priceTokens;
    let lockReason: string | undefined;
    if (!unlocked) lockReason = `地区等级 ${offer.requiredLevel} 解锁`;
    else if (remaining !== null && remaining <= 0) lockReason = "已售罄";
    else if (offer.grant.kind === "module" && eforge.modules[offer.grant.moduleId]) lockReason = "已拥有";
    else if (!affordable) lockReason = `还差 ${offer.priceTokens - Math.floor(eforge.tokens)} 调度券`;
    return { offer, purchased, remaining, unlocked, affordable, ...(lockReason ? { lockReason } : {}) };
  });
  return {
    level,
    levelName: levelDef.name,
    levelDescription: levelDef.description,
    buildValue,
    levelFloor: levelDef.requiredBuildValue,
    ...(nextDef ? { nextLevel: { level: nextDef.level, name: nextDef.name, requiredBuildValue: nextDef.requiredBuildValue } } : {}),
    buildValueToNext,
    levelProgress,
    tokens: Math.max(0, Math.floor(eforge.tokens)),
    unlockedBaseSlots: eforge.region.unlockedBaseSlots,
    orderRefreshAtTick: eforge.orderRefreshAtTick,
    orderRefreshInSeconds: Math.max(0, eforge.orderRefreshAtTick - tick),
    orders,
    shop,
    modules: { ...eforge.modules },
  };
}

/** 便捷查询：订单物品名（导出给面板 / 测试）。 */
export function getOrderItemName(itemId: string): string {
  return itemName(itemId);
}

/** 当前已解锁的基地槽位列表（面板选择出资基地用）。 */
export function getUnlockedBaseSlotChoices(state: GameState): { slot: RegionBaseSlot; name: string }[] {
  return getEforgeBaseSlots()
    .filter((base) => isEforgeBaseSlotUnlocked(state, base.planetId))
    .map((base) => ({ slot: base.slot as RegionBaseSlot, name: base.name }));
}
