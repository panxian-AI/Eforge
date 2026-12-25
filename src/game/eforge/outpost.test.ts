import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { advanceSimulation } from "../engine";
import { ITEMS, RECIPES, getItem } from "../content";
import { exportGame, importGame } from "../storage";
import { isEforgeBaseSlotUnlocked } from "./flags";
import {
  advanceEforgeOutpostPhase,
  deliverEforgeOrder,
  generateEforgeOrders,
  getEforgeOrderItemPool,
  getEforgeOutpostReadModel,
  getUnlockedBaseSlotChoices,
  purchaseEforgeShopOffer,
  resolveRegionLevel,
  seedEforgeOrders,
} from "./outpost";
import { EFORGE_ORDER_REFRESH_SECONDS, EFORGE_SHOP_OFFERS, getShopOfferDef } from "../../eforge/content/outpost";
import { EFORGE_RECIPES } from "../../eforge/content/recipes";
import type { GameState, TechId } from "../types";

/**
 * M7 · C9 据点 / 地区建设（§4.12）验收：
 * 订单确定性生成与到点刷新 / 交付原子扣仓库（不足报告缺多少且不改状态）/ 任选出资基地 /
 * 建设值升级与槽位解锁 / 调度商店 / 读模型 / 存档 roundtrip / 演示链。
 */

function withTray(state: GameState, items: Record<string, number>): GameState {
  const tray = { ...(state.tray as unknown as Record<string, number>), ...items };
  return {
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
  };
}

function withTech(state: GameState, ...techIds: string[]): GameState {
  return {
    ...state,
    research: { ...state.research, completedTechIds: [...new Set([...state.research.completedTechIds, ...(techIds as TechId[])])] },
  };
}

function withEforge(state: GameState, patch: Partial<NonNullable<GameState["eforge"]>>): GameState {
  return { ...state, eforge: { ...state.eforge!, ...patch } };
}

function stockOf(map: object, itemId: string): number {
  return (map as Record<string, number | undefined>)[itemId] ?? 0;
}

describe("M7 · C9 据点 / 地区建设（订单 / 调度券 / 建设值 / 地区等级 / 调度商店）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  afterEach(() => {
    resetEforgeBootstrapForTests();
  });

  /* ────────────────────────── 订单生成 ────────────────────────── */

  it("新开局即生成 3 个订单（确定性、tick 0 写死）；不同种子开局订单一致", () => {
    const state = createEforgeInitialState(20261224);
    expect(state.eforge!.orders).toEqual([
      { slot: 0, outpostId: "aid", itemId: "ef_plant_grass_powder_1", amount: 7, rewardTokens: 7, rewardBuild: 10 },
      { slot: 1, outpostId: "aid", itemId: "ef_plant_grass_powder_2", amount: 5, rewardTokens: 5, rewardBuild: 10 },
      { slot: 2, outpostId: "wuling", itemId: "ef_blueiron_ingot", amount: 7, rewardTokens: 7, rewardBuild: 10 },
    ]);
    expect(state.eforge!.orderRefreshAtTick).toBe(EFORGE_ORDER_REFRESH_SECONDS);

    // 确定性：同一状态重复生成 / 不同种子开局结果完全一致（订单只由 tick / 槽位 / 券 / 建设值 / 等级决定）
    expect(generateEforgeOrders(state, 0)).toEqual(state.eforge!.orders);
    expect(createEforgeInitialState(777).eforge!.orders).toEqual(state.eforge!.orders);
    expect(createEforgeInitialState(1).eforge!.orderRefreshAtTick).toBe(1200);

    // 奖励口径：按物品档位（P0=1/P1=2/P2=3 券/件）× 数量，建设值 = 券 × 0.8（下限 10）
    for (const order of state.eforge!.orders) {
      expect(order.amount).toBeGreaterThanOrEqual(4);
      expect(order.amount).toBeLessThanOrEqual(10);
      expect(order.rewardTokens).toBeGreaterThanOrEqual(5);
      expect(order.rewardBuild).toBeGreaterThanOrEqual(10);
      expect(order.rewardBuild).toBe(Math.max(10, Math.round(order.rewardTokens * 0.8)));
    }
  });

  it("订单物品池：只含已解锁工业配方的固体产物（排除研究数据 / misc），随科技扩充", () => {
    const base = createEforgeInitialState();
    const basePool = getEforgeOrderItemPool(base);
    expect(basePool).toContain("ef_blueiron_ingot");
    expect(basePool).toContain("ef_plant_grass_powder_1");
    // 未解锁武陵二期：赤铜块不在池内
    expect(basePool).not.toContain("ef_copper_nugget");
    expect(basePool).not.toContain("ef_copper_enr2");
    expect(basePool.every((itemId) => !itemId.startsWith("ef_research_data"))).toBe(true);
    expect(basePool.every((itemId) => (getItem(itemId as never) as unknown as { kind?: string }).kind === "solid")).toBe(true);
    expect(basePool).toEqual([...basePool].sort());

    // 解锁武陵二期后：赤铜块等进入池
    const expanded = withTech(base, "ef_t_wuling2");
    const expandedPool = getEforgeOrderItemPool(expanded);
    expect(expandedPool).toContain("ef_copper_nugget");
    expect(expandedPool.length).toBeGreaterThan(basePool.length);
    // 池内物品都来自 ef_ 前缀的非 misc 配方
    const outputIds = new Set<string>();
    for (const recipe of Object.values(RECIPES)) {
      if (!recipe || !String(recipe.id).startsWith("ef_") || recipe.domain === "misc") continue;
      for (const output of recipe.outputs) outputIds.add(String(output.itemId));
    }
    expect(expandedPool.every((itemId) => outputIds.has(itemId))).toBe(true);
    expect((ITEMS as unknown as Record<string, unknown>)["ef_research_data_basic"]).toBeDefined();
  });

  /* ────────────────────────── 刷新与旧档 ────────────────────────── */

  it("订单到点刷新：tick < orderRefreshAtTick 不变；到点整批刷新并顺延 20 分钟；旧档（orders 空）下一步自动补单", () => {
    const state = createEforgeInitialState();
    const original = state.eforge!.orders;

    // 未到点：不变
    const early = { ...state, elapsedSeconds: 1199 };
    advanceEforgeOutpostPhase(early);
    expect(early.eforge!.orders).toEqual(original);
    expect(early.eforge!.orderRefreshAtTick).toBe(1200);

    // 到点：整批刷新（tick 1200 重新生成，刷新点顺延到 2400）
    const due = { ...state, elapsedSeconds: 1200 };
    advanceEforgeOutpostPhase(due);
    expect(due.eforge!.orders).toHaveLength(3);
    expect(due.eforge!.orders).not.toEqual(original);
    expect(due.eforge!.orders.map((order) => order.slot)).toEqual([0, 1, 2]);
    expect(due.eforge!.orderRefreshAtTick).toBe(2400);
    // 同一 tick 两个克隆刷新结果一致
    const dueClone = { ...state, elapsedSeconds: 1200 };
    advanceEforgeOutpostPhase(dueClone);
    expect(dueClone.eforge!.orders).toEqual(due.eforge!.orders);

    // 引擎接线：推进到 t=1200 后下一步触发刷新
    const atBoundary = advanceSimulation({ ...state, elapsedSeconds: 1200 }, 1);
    expect(atBoundary.eforge!.orders).not.toEqual(original);
    expect(atBoundary.eforge!.orderRefreshAtTick).toBe(2400);

    // 旧档（orders 空 / refreshAtTick 0）：下一步自动生成
    const legacy = withEforge(state, { orders: [], orderRefreshAtTick: 0 });
    const resumed = advanceSimulation({ ...legacy, elapsedSeconds: 50 }, 1);
    expect(resumed.eforge!.orders).toHaveLength(3);
    expect(resumed.eforge!.orderRefreshAtTick).toBe(50 + EFORGE_ORDER_REFRESH_SECONDS);
  });

  it("seedEforgeOrders：按当前 tick 生成并设置刷新点", () => {
    const state = withEforge(createEforgeInitialState(), { orders: [], orderRefreshAtTick: 0 });
    const copy = { ...state, elapsedSeconds: 30 };
    seedEforgeOrders(copy);
    expect(copy.eforge!.orders).toHaveLength(3);
    expect(copy.eforge!.orderRefreshAtTick).toBe(30 + EFORGE_ORDER_REFRESH_SECONDS);
  });

  /* ────────────────────────── 交付：原子扣仓库 ────────────────────────── */

  it("交付原子性：库存不足报告缺多少且不改状态；未知槽位 / 未解锁基地分别拒绝", () => {
    const state = createEforgeInitialState();
    const before = JSON.stringify(state.eforge);
    const trayBefore = JSON.stringify(state.tray);

    // 槽位 0：ef_plant_grass_powder_1 × 7，仓库现有 0
    const none = deliverEforgeOrder(state, 0, "home");
    expect(none).toEqual({
      ok: false,
      reason: "insufficient_items",
      missing: [{ itemId: "ef_plant_grass_powder_1", need: 7, have: 0 }],
    });
    expect("state" in none).toBe(false);
    // 原状态完全未被修改
    expect(JSON.stringify(state.eforge)).toBe(before);
    expect(JSON.stringify(state.tray)).toBe(trayBefore);

    // 部分库存（3/7）：报告还缺多少，且不扣走已有 3 件
    const partial = withTray(state, { ef_plant_grass_powder_1: 3 });
    const partialBefore = JSON.stringify(partial.eforge);
    const failed = deliverEforgeOrder(partial, 0, "home");
    expect(failed).toEqual({
      ok: false,
      reason: "insufficient_items",
      missing: [{ itemId: "ef_plant_grass_powder_1", need: 7, have: 3 }],
    });
    expect(stockOf(partial.tray, "ef_plant_grass_powder_1")).toBe(3);
    expect(JSON.stringify(partial.eforge)).toBe(partialBefore);

    // 未知槽位
    expect(deliverEforgeOrder(state, 9, "home")).toEqual({ ok: false, reason: "order_not_found", missing: [] });
    // 未解锁基地
    const lockedBase = withTray(state, { ef_plant_grass_powder_1: 10 });
    expect(deliverEforgeOrder(lockedBase, 0, "verdant")).toEqual({ ok: false, reason: "base_locked", missing: [] });
    // 无 eforge 段
    const { eforge: _eforge, ...noEforge } = state;
    expect(deliverEforgeOrder(noEforge as GameState, 0, "home")).toEqual({ ok: false, reason: "no_eforge", missing: [] });
  });

  it("交付成功：原子扣仓库 + 加调度券 / 建设值 + 该槽位换新订单；原状态不可变", () => {
    const state = withTray(createEforgeInitialState(), { ef_plant_grass_powder_1: 10 });
    const beforeTray = JSON.stringify(state.tray);
    const beforeOrders = JSON.stringify(state.eforge!.orders);

    const result = deliverEforgeOrder(state, 0, "home");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.slot).toBe(0);
    expect(result.outpostId).toBe("aid");
    expect(result.itemId).toBe("ef_plant_grass_powder_1");
    expect(result.amount).toBe(7);
    expect(result.baseSlot).toBe("home");
    expect(result.tokensGained).toBe(7);
    expect(result.buildGained).toBe(10);
    expect(result.levelBefore).toBe(1);
    expect(result.levelAfter).toBe(2);
    expect(result.upgraded).toBe(true);
    expect(result.unlockedBaseSlots).toBe(2);

    // 扣仓库（10 → 3），tokens 0 → 7，buildValue 0 → 10
    expect(stockOf(result.state.tray, "ef_plant_grass_powder_1")).toBe(3);
    expect(stockOf(result.state.planetTrays.home, "ef_plant_grass_powder_1")).toBe(3);
    expect(result.state.eforge!.tokens).toBe(7);
    expect(result.state.eforge!.buildValue).toBe(10);
    expect(result.state.eforge!.regionLevel).toBe(2);
    expect(result.state.eforge!.region.unlockedBaseSlots).toBe(2);
    // 等级解锁生效：verdant 槽位可用了
    expect(isEforgeBaseSlotUnlocked(state, "verdant")).toBe(false);
    expect(isEforgeBaseSlotUnlocked(result.state, "verdant")).toBe(true);

    // 槽位 0 换新订单（其余槽位不变）
    expect(result.nextOrder).not.toBeNull();
    expect(result.nextOrder!.slot).toBe(0);
    expect(result.state.eforge!.orders).toHaveLength(3);
    expect(result.state.eforge!.orders.find((order) => order.slot === 0)).toEqual(result.nextOrder);
    expect(result.state.eforge!.orders.find((order) => order.slot === 1)).toEqual(state.eforge!.orders[1]);
    expect(result.state.eforge!.orders.find((order) => order.slot === 2)).toEqual(state.eforge!.orders[2]);

    // 原状态未被修改
    expect(JSON.stringify(state.tray)).toBe(beforeTray);
    expect(JSON.stringify(state.eforge!.orders)).toBe(beforeOrders);
    expect(state.eforge!.tokens).toBe(0);
    expect(state.eforge!.buildValue).toBe(0);
  });

  it("任选出资基地：解锁后可从 verdant 托盘扣料，home 托盘不变；读模型按基地列库存", () => {
    const base = withTray(createEforgeInitialState(), { ef_plant_grass_powder_1: 2 });
    const unlocked = withEforge(base, {
      region: { ...base.eforge!.region, unlockedBaseSlots: 2 },
    });
    const verdantStock = { ef_plant_grass_powder_1: 9 };
    const withVerdant: GameState = {
      ...unlocked,
      planetTrays: { ...unlocked.planetTrays, verdant: { ...verdantStock } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
    };

    // 读模型：两基地库存分别列出，仅 verdant 可交付
    const readout = getEforgeOutpostReadModel(withVerdant);
    const orderRow = readout.orders.find((row) => row.order.slot === 0)!;
    expect(orderRow.stockByBase.home).toBe(2);
    expect(orderRow.stockByBase.verdant).toBe(9);
    expect(orderRow.deliverableBases).toEqual(["verdant"]);
    expect(orderRow.canDeliver).toBe(true);
    expect(orderRow.missing).toEqual([]);

    const result = deliverEforgeOrder(withVerdant, 0, "verdant");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.baseSlot).toBe("verdant");
    // verdant 9 → 2；home 保持 2 不变
    expect(stockOf(result.state.planetTrays.verdant, "ef_plant_grass_powder_1")).toBe(2);
    expect(stockOf(result.state.tray, "ef_plant_grass_powder_1")).toBe(2);
    expect(stockOf(result.state.planetTrays.home, "ef_plant_grass_powder_1")).toBe(2);
    expect(getUnlockedBaseSlotChoices(withVerdant).map((choice) => choice.slot)).toEqual(["home", "verdant"]);
    expect(getUnlockedBaseSlotChoices(base).map((choice) => choice.slot)).toEqual(["home"]);
  });

  /* ────────────────────────── 等级 ────────────────────────── */

  it("建设值 → 地区等级：阈值 0/10/40/100/200，对应解锁基地槽位 1/2/3/3/3；跨级交付一次解锁多槽", () => {
    expect(resolveRegionLevel(0)).toEqual({ level: 1, unlockedBaseSlots: 1 });
    expect(resolveRegionLevel(9)).toEqual({ level: 1, unlockedBaseSlots: 1 });
    expect(resolveRegionLevel(10)).toEqual({ level: 2, unlockedBaseSlots: 2 });
    expect(resolveRegionLevel(39)).toEqual({ level: 2, unlockedBaseSlots: 2 });
    expect(resolveRegionLevel(40)).toEqual({ level: 3, unlockedBaseSlots: 3 });
    expect(resolveRegionLevel(99)).toEqual({ level: 3, unlockedBaseSlots: 3 });
    expect(resolveRegionLevel(100)).toEqual({ level: 4, unlockedBaseSlots: 3 });
    expect(resolveRegionLevel(199)).toEqual({ level: 4, unlockedBaseSlots: 3 });
    expect(resolveRegionLevel(200)).toEqual({ level: 5, unlockedBaseSlots: 3 });
    expect(resolveRegionLevel(99999)).toEqual({ level: 5, unlockedBaseSlots: 3 });
    expect(resolveRegionLevel(-5)).toEqual({ level: 1, unlockedBaseSlots: 1 });

    // 跨级：build 35 + 订单奖励 10 = 45 → 等级 2 → 3，槽位 2 → 3
    let state = withTray(createEforgeInitialState(), { ef_plant_grass_powder_1: 7 });
    state = withEforge(state, {
      buildValue: 35,
      regionLevel: 2,
      region: { ...state.eforge!.region, unlockedBaseSlots: 2 },
    });
    const result = deliverEforgeOrder(state, 0, "home");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.levelBefore).toBe(2);
    expect(result.levelAfter).toBe(3);
    expect(result.upgraded).toBe(true);
    expect(result.unlockedBaseSlots).toBe(3);
    expect(result.state.eforge!.buildValue).toBe(45);
    expect(isEforgeBaseSlotUnlocked(result.state, "prairie")).toBe(true);

    // 未跨级：build 10 + 10 = 20，等级保持 2，槽位保持 2
    let stay = withTray(createEforgeInitialState(), { ef_plant_grass_powder_1: 7 });
    stay = withEforge(stay, { buildValue: 10, regionLevel: 2, region: { ...stay.eforge!.region, unlockedBaseSlots: 2 } });
    const stayResult = deliverEforgeOrder(stay, 0, "home");
    expect(stayResult.ok).toBe(true);
    if (!stayResult.ok) return;
    expect(stayResult.upgraded).toBe(false);
    expect(stayResult.levelAfter).toBe(2);
    expect(stayResult.unlockedBaseSlots).toBe(2);
    expect(stayResult.state.eforge!.buildValue).toBe(20);
  });

  /* ────────────────────────── 调度商店 ────────────────────────── */

  it("调度商店：校验等级 / 限购 / 调度券 / 已拥有 / 槽位上限；购买原子扣券并发放", () => {
    const state = createEforgeInitialState();
    // M8 修遗留：新增 9 条农场种子补给（不限次，L2 解锁），商店从 4 条变 13 条。
    expect(EFORGE_SHOP_OFFERS.map((offer) => `${offer.id}:${offer.priceTokens}:L${offer.requiredLevel}`)).toEqual([
      "shop_drive_module:30:L1",
      "shop_research_basic:20:L1",
      "shop_iron_part:12:L1",
      "shop_outpost_base:80:L2",
      "shop_seed_potato:8:L2",
      "shop_seed_tomato:8:L2",
      "shop_seed_cabbage:8:L2",
      "shop_seed_sugarcane:8:L2",
      "shop_seed_bean:8:L2",
      "shop_seed_mushroom:8:L2",
      "shop_seed_strawberry:8:L2",
      "shop_seed_whitegourd:8:L2",
      "shop_seed_canolaflower:8:L2",
    ]);
    // 种子补给不限次（无 limit）+ 目标是 item grant，且 9 条都指向真实种子物品。
    const seedOffers = EFORGE_SHOP_OFFERS.filter((offer) => offer.id.startsWith("shop_seed_"));
    expect(seedOffers).toHaveLength(9);
    for (const offer of seedOffers) {
      expect(offer.limit, `${offer.id} 种子补给应不限次`).toBeUndefined();
      expect(offer.grant.kind).toBe("item");
    }
    expect(getShopOfferDef("shop_drive_module")?.grant).toEqual({ kind: "module", moduleId: "drive_module" });

    // 券不足：不改状态
    const poor = purchaseEforgeShopOffer(state, "shop_drive_module", "home");
    expect(poor).toMatchObject({ ok: false, reason: "insufficient_tokens", missingTokens: 30, offerId: "shop_drive_module" });
    expect(poor.state).toBe(state);
    expect(state.eforge!.tokens).toBe(0);
    expect(poor.state.eforge!.shopPurchases).toEqual({});
    expect(poor.state.eforge!.modules).toEqual({});

    // 未知商品
    expect(purchaseEforgeShopOffer(withEforge(state, { tokens: 100 }), "shop_nope", "home")).toMatchObject({ ok: false, reason: "unknown_offer" });

    // 等级锁：前哨基地基座需 L2
    const levelLocked = purchaseEforgeShopOffer(withEforge(state, { tokens: 100 }), "shop_outpost_base", "home");
    expect(levelLocked).toMatchObject({ ok: false, reason: "level_locked" });
    expect(levelLocked.state.eforge!.tokens).toBe(100);

    // 买电驱模块：30 券 → 5 券；modules.drive_module = true；限购 1 次
    const rich = withEforge(state, { tokens: 35 });
    const moduleBought = purchaseEforgeShopOffer(rich, "shop_drive_module", "home");
    expect(moduleBought.ok).toBe(true);
    expect(moduleBought.tokensSpent).toBe(30);
    expect(moduleBought.grantText).toContain("电驱模块");
    expect(moduleBought.state.eforge!.tokens).toBe(5);
    expect(moduleBought.state.eforge!.modules.drive_module).toBe(true);
    expect(moduleBought.state.eforge!.shopPurchases.shop_drive_module).toBe(1);
    expect(rich.eforge!.tokens).toBe(35);
    expect(rich.eforge!.modules).toEqual({});
    // 再次购买：已售罄（限购 1）
    expect(purchaseEforgeShopOffer(withEforge(moduleBought.state, { tokens: 100 }), "shop_drive_module", "home")).toMatchObject({ ok: false, reason: "limit_reached" });
    // 已拥有（未购买记录但 modules 已有）
    const preowned = withEforge(state, { tokens: 100, modules: { drive_module: true } });
    expect(purchaseEforgeShopOffer(preowned, "shop_drive_module", "home")).toMatchObject({ ok: false, reason: "already_owned" });

    // 研究数据：20 券 → 5 份入托盘
    const researchBought = purchaseEforgeShopOffer(withEforge(state, { tokens: 20 }), "shop_research_basic", "home");
    expect(researchBought.ok).toBe(true);
    if (!researchBought.ok) return;
    expect(researchBought.state.eforge!.tokens).toBe(0);
    expect(stockOf(researchBought.state.tray, "ef_research_data_basic")).toBe(5);
    expect(stockOf(researchBought.state.planetTrays.home, "ef_research_data_basic")).toBe(5);
    expect(researchBought.grantText).toContain("研究数据");

    // 原料补给：12 券 → 铁零件 +10（初始 100 → 110）
    const ironBought = purchaseEforgeShopOffer(withEforge(state, { tokens: 12 }), "shop_iron_part", "home");
    expect(ironBought.ok).toBe(true);
    if (!ironBought.ok) return;
    expect(stockOf(ironBought.state.tray, "ef_iron_part")).toBe(110);

    // 物品类商品选未解锁基地出资 → base_locked
    expect(purchaseEforgeShopOffer(withEforge(state, { tokens: 20 }), "shop_research_basic", "verdant")).toMatchObject({ ok: false, reason: "base_locked" });

    // 前哨基地基座：L2 + 80 券 → unlockedBaseSlots 1 → 2；再买限购；满 3 槽报 base_slot_max
    const l2 = withEforge(state, { tokens: 80, regionLevel: 2 });
    const slotBought = purchaseEforgeShopOffer(l2, "shop_outpost_base", "home");
    expect(slotBought.ok).toBe(true);
    if (!slotBought.ok) return;
    expect(slotBought.state.eforge!.tokens).toBe(0);
    expect(slotBought.state.eforge!.region.unlockedBaseSlots).toBe(2);
    expect(slotBought.grantText).toContain("前哨基地槽位");
    expect(isEforgeBaseSlotUnlocked(slotBought.state, "verdant")).toBe(true);
    expect(purchaseEforgeShopOffer(withEforge(slotBought.state, { tokens: 100 }), "shop_outpost_base", "home")).toMatchObject({ ok: false, reason: "limit_reached" });
    const maxed = withEforge(state, {
      tokens: 100,
      regionLevel: 3,
      region: { ...state.eforge!.region, unlockedBaseSlots: 3 },
    });
    expect(purchaseEforgeShopOffer(maxed, "shop_outpost_base", "home")).toMatchObject({ ok: false, reason: "base_slot_max" });
  });

  /* ────────────────────────── M8 修遗留 · 农场线种子补给 ────────────────────────── */

  it("农场线种子补给：9 条不限次、L2 解锁、购买后送入托盘，可反复买（外部初始来源）", () => {
    const state = createEforgeInitialState();
    const seedOffers = EFORGE_SHOP_OFFERS.filter((offer) => offer.id.startsWith("shop_seed_"));
    expect(seedOffers).toHaveLength(9);
    // 9 条全部 L2、8 券、不限次（无 limit），且都指向真实种子物品。
    for (const offer of seedOffers) {
      expect(offer.requiredLevel, `${offer.id} 应 L2 解锁`).toBe(2);
      expect(offer.priceTokens, `${offer.id} 应 8 券`).toBe(8);
      expect(offer.limit, `${offer.id} 种子补给应不限次`).toBeUndefined();
      expect(getItem((offer.grant.kind === "item" ? offer.grant.itemId : "") as Parameters<typeof getItem>[0])).toBeTruthy();
    }

    // L1 买不了种子（等级锁）
    expect(purchaseEforgeShopOffer(withEforge(state, { tokens: 100 }), "shop_seed_potato", "home")).toMatchObject({ ok: false, reason: "level_locked" });

    // L2 买平薯块茎：8 券 → 种子 ×3 入托盘
    const l2 = withEforge(state, { tokens: 100, regionLevel: 2 });
    const bought = purchaseEforgeShopOffer(l2, "shop_seed_potato", "home");
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(bought.state.eforge!.tokens).toBe(92);
    expect(stockOf(bought.state.tray, "ef_corp_potato_seed_1")).toBe(3);

    // 不限次：同一份存档可以反复买（第二次仍成功，券再扣 8）
    const again = purchaseEforgeShopOffer(bought.state, "shop_seed_potato", "home");
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.state.eforge!.tokens).toBe(84);
    expect(stockOf(again.state.tray, "ef_corp_potato_seed_1")).toBe(6);
  });

  it("农场线互锁已解：买种子 → 种植得作物 → 采种得双倍种子，整条链自增殖", () => {
    const state = createEforgeInitialState();
    // 只需 L2 + 券；买 1 份平薯块茎（3 个）作为外部初始来源。
    const bought = purchaseEforgeShopOffer(withEforge(state, { tokens: 8, regionLevel: 2 }), "shop_seed_potato", "home");
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    expect(stockOf(bought.state.tray, "ef_corp_potato_seed_1")).toBe(3);

    // 种子与作物配方存在且互相指向（这就是原互锁的两条边）。
    const seedRecipe = EFORGE_RECIPES.find((r) => r.id === "ef_seed_corp_potato")!;
    const plantRecipe = EFORGE_RECIPES.find((r) => r.id === "ef_plant_corp_potato")!;
    expect(seedRecipe.inputs).toEqual([{ itemId: "ef_corp_potato_1", amount: 1 }]);
    expect(seedRecipe.outputs).toEqual([{ itemId: "ef_corp_potato_seed_1", amount: 2 }]);
    expect(plantRecipe.inputs).toEqual([{ itemId: "ef_corp_potato_seed_1", amount: 1 }]);
    expect(plantRecipe.outputs).toEqual([{ itemId: "ef_corp_potato_1", amount: 1 }]);
    // 关键：从商店买入 3 个种子 → 种植 3 次得 3 个作物 → 采种 3 次得 6 个种子（净增 3），闭环成立。
    // 这里用配方比例直接验证净增殖，不依赖机器摆位与电力。
    expect(seedRecipe.outputs[0].amount).toBeGreaterThan(plantRecipe.inputs[0].amount);
  });

  /* ────────────────────────── 读模型 ────────────────────────── */

  it("读模型：等级进度 / 刷新倒计时 / 订单缺料与可交付基地 / 商店锁定原因", () => {
    const state = createEforgeInitialState();
    const initial = getEforgeOutpostReadModel(state);
    expect(initial).toMatchObject({
      level: 1,
      levelName: "谷地前哨",
      buildValue: 0,
      levelFloor: 0,
      nextLevel: { level: 2, name: "武陵前哨", requiredBuildValue: 10 },
      buildValueToNext: 10,
      levelProgress: 0,
      tokens: 0,
      unlockedBaseSlots: 1,
      orderRefreshAtTick: 1200,
      orderRefreshInSeconds: 1200,
    });
    expect(initial.orders).toHaveLength(3);
    expect(initial.orders.map((row) => row.order.slot)).toEqual([0, 1, 2]);
    expect(initial.orders[0]).toMatchObject({
      outpostName: "援建点",
      itemName: "锦草粉末",
      canDeliver: false,
      deliverableBases: [],
      missing: [{ itemId: "ef_plant_grass_powder_1", need: 7, have: 0 }],
    });
    expect(initial.orders[0].stockByBase).toEqual({ home: 0, verdant: 0, prairie: 0 });
    expect(initial.orders[2].outpostName).toBe("武陵村据点");

    const driveRow = initial.shop.find((row) => row.offer.id === "shop_drive_module")!;
    expect(driveRow).toMatchObject({ unlocked: true, affordable: false, lockReason: "还差 30 调度券", remaining: 1 });
    const baseRow = initial.shop.find((row) => row.offer.id === "shop_outpost_base")!;
    expect(baseRow).toMatchObject({ unlocked: false, affordable: false, lockReason: "地区等级 2 解锁" });

    // 中途进度：buildValue 5 → 1 级内 50%；t=600 → 倒计时 600
    const mid = getEforgeOutpostReadModel(withEforge({ ...state, elapsedSeconds: 600 }, { buildValue: 5 }));
    expect(mid.level).toBe(1);
    expect(mid.levelProgress).toBe(0.5);
    expect(mid.buildValueToNext).toBe(5);
    expect(mid.orderRefreshInSeconds).toBe(600);

    // 满级：无 nextLevel、进度恒 1
    const max = getEforgeOutpostReadModel(withEforge(state, { buildValue: 250, regionLevel: 5 }));
    expect(max.level).toBe(5);
    expect(max.levelName).toBe("武陵中枢");
    expect(max.nextLevel).toBeUndefined();
    expect(max.buildValueToNext).toBe(0);
    expect(max.levelProgress).toBe(1);

    // 购买后：限购商品显示已售罄；拥有模块显示已拥有（未买记录时）
    const bought = withEforge(state, { tokens: 35 });
    const afterBuy = purchaseEforgeShopOffer(bought, "shop_drive_module", "home");
    expect(afterBuy.ok).toBe(true);
    const boughtModel = getEforgeOutpostReadModel(afterBuy.state);
    expect(boughtModel.shop.find((row) => row.offer.id === "shop_drive_module")).toMatchObject({
      purchased: 1, remaining: 0, lockReason: "已售罄",
    });
    expect(boughtModel.modules.drive_module).toBe(true);
    const ownedModel = getEforgeOutpostReadModel(withEforge(state, { tokens: 35, modules: { drive_module: true } }));
    expect(ownedModel.shop.find((row) => row.offer.id === "shop_drive_module")).toMatchObject({ lockReason: "已拥有" });

    // 库存足够时：订单可交付、缺料清空
    const stocked = getEforgeOutpostReadModel(withTray(state, { ef_plant_grass_powder_1: 9 }));
    expect(stocked.orders[0]).toMatchObject({ canDeliver: true, deliverableBases: ["home"], missing: [] });
    expect(stocked.orders[1].canDeliver).toBe(false);
  });

  /* ────────────────────────── 存档 roundtrip ────────────────────────── */

  it("存档 roundtrip：tokens / buildValue / 等级 / 订单 / 刷新点 / 已购次数 / 模块 / 基地槽位全部保留", () => {
    let state = withTray(createEforgeInitialState(), { ef_plant_grass_powder_1: 20 });
    state = withEforge(state, { tokens: 40 });
    const delivered = deliverEforgeOrder(state, 0, "home");
    expect(delivered.ok).toBe(true);
    if (!delivered.ok) return;
    const bought = purchaseEforgeShopOffer(delivered.state, "shop_drive_module", "home");
    expect(bought.ok).toBe(true);
    const before = bought.state;

    const raw = exportGame(before);
    const roundtrip = importGame(raw);
    expect(roundtrip).not.toBeNull();
    expect(roundtrip!.eforge!.tokens).toBe(before.eforge!.tokens);
    expect(roundtrip!.eforge!.buildValue).toBe(before.eforge!.buildValue);
    expect(roundtrip!.eforge!.regionLevel).toBe(before.eforge!.regionLevel);
    expect(roundtrip!.eforge!.orders).toEqual(before.eforge!.orders);
    expect(roundtrip!.eforge!.orderRefreshAtTick).toBe(before.eforge!.orderRefreshAtTick);
    expect(roundtrip!.eforge!.shopPurchases).toEqual(before.eforge!.shopPurchases);
    expect(roundtrip!.eforge!.modules).toEqual(before.eforge!.modules);
    expect(roundtrip!.eforge!.region.unlockedBaseSlots).toBe(before.eforge!.region.unlockedBaseSlots);
  });

  /* ────────────────────────── 演示链 ────────────────────────── */

  it("演示：完成一份订单 → 调度券 → 商店买电驱模块 → 建设值升级 → 解锁前哨基地槽位（unlockedBaseSlots=2）", () => {
    // 初始 25 调度券（模拟此前经营所得）+ 订单槽 0 所需锦草粉末 ×7
    let state = withTray(createEforgeInitialState(), { ef_plant_grass_powder_1: 7 });
    state = withEforge(state, { tokens: 25 });
    expect(state.eforge!.region.unlockedBaseSlots).toBe(1);
    expect(state.eforge!.regionLevel).toBe(1);

    // ① 完成一份订单：锦草粉末 ×7 → +7 调度券、+10 建设值，换新订单
    const delivered = deliverEforgeOrder(state, 0, "home");
    expect(delivered.ok).toBe(true);
    if (!delivered.ok) return;
    state = delivered.state;
    expect(state.eforge!.tokens).toBe(32);
    expect(state.eforge!.buildValue).toBe(10);
    // ② 建设值 10 达到 L2 阈值 → 地区等级升至 2，解锁前哨基地槽位（unlockedBaseSlots = 2）
    expect(delivered.upgraded).toBe(true);
    expect(state.eforge!.regionLevel).toBe(2);
    expect(state.eforge!.region.unlockedBaseSlots).toBe(2);
    expect(isEforgeBaseSlotUnlocked(state, "verdant")).toBe(true);
    expect(getUnlockedBaseSlotChoices(state).map((choice) => choice.slot)).toEqual(["home", "verdant"]);

    // ③ 调度券 32 → 商店买电驱模块（30 券）
    const bought = purchaseEforgeShopOffer(state, "shop_drive_module", "home");
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    state = bought.state;
    expect(state.eforge!.tokens).toBe(2);
    expect(state.eforge!.modules.drive_module).toBe(true);
    expect(state.eforge!.shopPurchases.shop_drive_module).toBe(1);

    // ④ 读模型反映演示结果
    const model = getEforgeOutpostReadModel(state);
    expect(model.level).toBe(2);
    expect(model.levelName).toBe("武陵前哨");
    expect(model.unlockedBaseSlots).toBe(2);
    expect(model.tokens).toBe(2);
    expect(model.buildValue).toBe(10);
    expect(model.buildValueToNext).toBe(30);
    expect(model.orders).toHaveLength(3);
    expect(model.shop.find((row) => row.offer.id === "shop_outpost_base")?.unlocked).toBe(true);
  });
});
