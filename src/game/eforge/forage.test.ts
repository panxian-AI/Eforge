/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { advanceSimulation } from "../engine";
import { hashGameState } from "../benchmark";
import { exportGame, importGame } from "../storage";
import { ITEMS } from "../content";
import {
  EFORGE_FAUNA_DROPS,
  EFORGE_FORAGE_SPECIES,
  EFORGE_FORAGE_SPOTS,
  EFORGE_WILD_CRITTERS,
} from "../../eforge/content/region";
import { EFORGE_ITEMS } from "../../eforge/content/items";
import { EFORGE_TECHNOLOGIES } from "../../eforge/content/technologies";
import {
  buildForageReadout,
  buildMissingPlantForageHint,
  getEforgeRegionReadModel,
} from "./regionReadModel";
import {
  getForageSpecies,
  getForageSpots,
  getRegionNodes,
  harvestAllReadyForage,
  harvestForageSpot,
  runRegionPhase,
  type HarvestOk,
  type HarvestResult,
} from "./region";
import type { GameState, PlanetId, TechId } from "../types";

function stockOf(map: object | undefined, itemId: string): number {
  return (map as Record<string, number | undefined> | undefined)?.[itemId] ?? 0;
}

function expectOk(result: HarvestResult): HarvestOk {
  if (!result.ok) throw new Error(`期望采集成功，实际失败：${result.reason}`);
  return result;
}

function withHomeTray(state: GameState, items: Record<string, number>): GameState {
  const tray = { ...(state.tray as unknown as Record<string, number>), ...items };
  const home = { ...(state.planetTrays.home as unknown as Record<string, number>), ...items };
  return {
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: home as GameState["planetTrays"][PlanetId] },
  };
}

interface BaseOptions {
  techs?: string[];
  unlockedBaseSlots?: 1 | 2 | 3;
  tray?: Record<string, number>;
  limits?: Record<string, number>;
}

function baseState(options: BaseOptions = {}): GameState {
  let state = createEforgeInitialState(20261223);
  if (options.techs && options.techs.length > 0) {
    state = {
      ...state,
      research: {
        ...state.research,
        completedTechIds: [...new Set([...state.research.completedTechIds, ...(options.techs as TechId[])])],
      },
    };
  }
  if (options.unlockedBaseSlots !== undefined) {
    state = {
      ...state,
      eforge: { ...state.eforge!, region: { ...state.eforge!.region, unlockedBaseSlots: options.unlockedBaseSlots } },
    };
  }
  if (options.tray) state = withHomeTray(state, options.tray);
  if (options.limits) {
    state = {
      ...state,
      planetTrayItemLimits: {
        ...state.planetTrayItemLimits,
        ...options.limits,
      } as GameState["planetTrayItemLimits"],
    };
  }
  return state;
}

function withForage(state: GameState, forage: Record<string, { regrow: number }>): GameState {
  return {
    ...state,
    eforge: { ...state.eforge!, region: { ...state.eforge!.region, forage } },
  };
}

function stripForage(state: GameState): GameState {
  const region = { ...state.eforge!.region };
  delete region.forage;
  return { ...state, eforge: { ...state.eforge!, region } };
}

/**
 * 哈希时剔除 orbitalStation（内部含开场随机/时间 ID）与 productionHistory（上游存档读写会重排/裁剪该段），
 * 两者与 Eforge 野采相位无关；其余字段全部参与哈希，保证写死哈希可复现且 roundtrip 可比较。
 */
function normalizedHash(state: GameState): string {
  const { orbitalStation: _orbitalStation, productionHistory: _productionHistory, ...rest } = state;
  return hashGameState({ ...rest, orbitalStation: null, productionHistory: [] } as unknown as GameState);
}

const ALL_FORAGE_TECHS = ["ef_t_wuling1", "ef_t_plant"];

describe("M3 追加 · P1-C 零散植物野采点（§4.2.10.9 W1–W8）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  /* ────────────────────────── W1 采集成功 ────────────────────────── */

  it("W1 采集成功：就绪点入库 +yield 件、forage[id].regrow == respawnSteps、返回 {ok:true,…}、原状态不被修改", () => {
    const state = baseState();
    expect(state.eforge!.region.forage).toBeUndefined();
    // 荞花（forage_03）：无科技要求，×2 / 600 步
    const moss = expectOk(harvestForageSpot(state, "forage_03"));
    expect(moss).toMatchObject({
      ok: true,
      spotId: "forage_03",
      itemId: "ef_plant_moss_1",
      qty: 2,
      baseSlot: "home",
    });
    expect(stockOf(moss.state.tray, "ef_plant_moss_1")).toBe(2);
    expect(stockOf(moss.state.planetTrays.home, "ef_plant_moss_1")).toBe(2);
    expect(moss.state.eforge!.region.forage).toEqual({ forage_03: { regrow: 600 } });
    // 原状态不被修改（原子返回新状态）
    expect(state.eforge!.region.forage).toBeUndefined();
    expect(stockOf(state.tray, "ef_plant_moss_1")).toBe(0);

    // 柔嫩苔藓（forage_37，wild 组但无科技要求）：×2 / 900 步
    const mossY = expectOk(harvestForageSpot(state, "forage_37"));
    expect(mossY).toMatchObject({ ok: true, spotId: "forage_37", itemId: "ef_drop_babyents_1", qty: 2, baseSlot: "home" });
    expect(stockOf(mossY.state.tray, "ef_drop_babyents_1")).toBe(2);
    expect(mossY.state.eforge!.region.forage).toEqual({ forage_37: { regrow: 900 } });

    // 默认 baseSlot = home；显式传 home 等价
    expect(expectOk(harvestForageSpot(state, "forage_09", "home"))).toMatchObject({ baseSlot: "home", itemId: "ef_plant_grass_1", qty: 2 });

    // 解锁武陵（ef_t_wuling1）与种植（ef_t_plant）后可采对应物种
    const unlocked = baseState({ techs: ALL_FORAGE_TECHS });
    const sp1 = expectOk(harvestForageSpot(unlocked, "forage_30")); // 灰芦麦
    expect(sp1).toMatchObject({ ok: true, spotId: "forage_30", itemId: "ef_plant_sp_1", qty: 2 });
    expect(sp1.state.eforge!.region.forage).toEqual({ forage_30: { regrow: 900 } });
    const variant = expectOk(harvestForageSpot(unlocked, "forage_51")); // 映火荞花
    expect(variant).toMatchObject({ ok: true, spotId: "forage_51", itemId: "ef_plant_moss_spc_1", qty: 1 });
    expect(variant.state.eforge!.region.forage).toEqual({ forage_51: { regrow: 1800 } });

    // 连续采两个点：forage 累积两个 key，互不影响
    const two = expectOk(harvestForageSpot(moss.state, "forage_10")); // 荞花第二处
    expect(two.state.eforge!.region.forage).toEqual({ forage_03: { regrow: 600 }, forage_10: { regrow: 600 } });
    expect(stockOf(two.state.tray, "ef_plant_moss_1")).toBe(4);
  });

  /* ────────────────────────── W2 校验顺序与原子性 ────────────────────────── */

  it("W2 校验顺序与原子性：unknown_spot → locked → not_ready → base_locked → warehouse_full，失败不改任何状态", () => {
    const fresh = baseState();

    const assertFail = (state: GameState, spotId: string, baseSlot: "home" | "verdant" | "prairie" | undefined, reason: string) => {
      const before = JSON.stringify(state);
      const result = baseSlot === undefined ? harvestForageSpot(state, spotId) : harvestForageSpot(state, spotId, baseSlot);
      expect(result).toMatchObject({ ok: false, spotId, reason });
      expect(JSON.stringify(state)).toBe(before);
    };

    // 1）unknown_spot
    assertFail(fresh, "forage_999", undefined, "unknown_spot");
    assertFail(fresh, "", undefined, "unknown_spot");
    assertFail(fresh, "forage_03", "verdant", "base_locked"); // 先于 base_locked 的是存在的点

    // 2）locked：初始仅 ef_t_basic → 武陵（sp1/sp2/sp3/sp4/bamboo/mushroom/bambell/twig/fungus）与变种（var_*）均锁定
    assertFail(fresh, "forage_30", undefined, "locked"); // sp1 灰芦麦 需 ef_t_wuling1
    assertFail(fresh, "forage_25", undefined, "locked"); // sp3 琼叶参 需 ef_t_wuling1
    assertFail(fresh, "forage_40", undefined, "locked"); // 健谈的蘑菇 需 ef_t_wuling1
    assertFail(fresh, "forage_51", undefined, "locked"); // var_moss 映火荞花 需 ef_t_plant
    assertFail(fresh, "forage_49", undefined, "locked"); // var_grass1 蓬茸锦草 需 ef_t_plant
    // locked 先于 not_ready：锁定物种 + 预设再生计时 + 锁定收纳基地 → 仍报 locked
    const lockedRegrowing = withForage(fresh, { forage_30: { regrow: 5 } });
    assertFail(lockedRegrowing, "forage_30", "verdant", "locked");
    // 只解锁武陵时：sp1 可采，var_* 仍 locked
    const wulingOnly = baseState({ techs: ["ef_t_wuling1"] });
    expect(expectOk(harvestForageSpot(wulingOnly, "forage_30")).ok).toBe(true);
    assertFail(wulingOnly, "forage_51", undefined, "locked"); // 仍缺 ef_t_plant
    // 只解锁种植时：sp1 仍 locked
    const plantOnly = baseState({ techs: ["ef_t_plant"] });
    assertFail(plantOnly, "forage_30", undefined, "locked");
    expect(expectOk(harvestForageSpot(plantOnly, "forage_51")).ok).toBe(true);

    // 3）not_ready：再生中再点；先于 base_locked 与 warehouse_full
    const harvested = expectOk(harvestForageSpot(fresh, "forage_03"));
    assertFail(harvested.state, "forage_03", undefined, "not_ready");
    assertFail(harvested.state, "forage_03", "verdant", "not_ready"); // not_ready 先于 base_locked

    // 4）base_locked：baseSlot:"verdant" 而 unlockedBaseSlots = 1
    assertFail(fresh, "forage_09", "verdant", "base_locked");
    assertFail(fresh, "forage_37", "prairie", "base_locked");
    // 解锁 2 槽后 verdant 可用、prairie 仍 base_locked
    const twoSlots = baseState({ unlockedBaseSlots: 2 });
    expect(expectOk(harvestForageSpot(twoSlots, "forage_09", "verdant")).ok).toBe(true);
    assertFail(twoSlots, "forage_09", "prairie", "base_locked");

    // 5）warehouse_full：上限按物品独立计算（用测试钩子把 home 荞花托盘填到 1999/2000，yield=2 → 只剩 1 格）
    const fullMoss = baseState({ limits: { home: 2000 }, tray: { ef_plant_moss_1: 1999 } });
    assertFail(fullMoss, "forage_03", undefined, "warehouse_full");
    // 同一状态下别的物品不受影响（锦草 0/2000 可采）
    expect(expectOk(harvestForageSpot(fullMoss, "forage_09")).itemId).toBe("ef_plant_grass_1");
    // 剩 1 格时，yield=1 的物种仍能采（健谈的蘑菇 ×1，需 ef_t_wuling1）
    const fullLimit1 = baseState({
      techs: ALL_FORAGE_TECHS,
      limits: { home: 2000 },
      tray: { ef_plant_grass_spmushroom_1: 1999 },
    });
    expect(expectOk(harvestForageSpot(fullLimit1, "forage_40")).qty).toBe(1);
    // 正好剩余 == yield：可采并恰好填满
    const exact = baseState({ limits: { home: 2000 }, tray: { ef_plant_moss_1: 1998 } });
    const exactOk = expectOk(harvestForageSpot(exact, "forage_03"));
    expect(stockOf(exactOk.state.tray, "ef_plant_moss_1")).toBe(2000);
    expect(stockOf(exactOk.state.planetTrays.home, "ef_plant_moss_1")).toBe(2000);
    // not_ready 先于 warehouse_full：同一状态同一再生点再点（既再生又满仓）→ not_ready
    assertFail(exactOk.state, "forage_03", undefined, "not_ready");
    // 采同物品（不同点）→ warehouse_full
    assertFail(exactOk.state, "forage_10", undefined, "warehouse_full");
  });

  /* ────────────────────────── W3 再生 ────────────────────────── */

  it("W3 再生：respawnSteps-1 步仍 not_ready、第 respawnSteps 步就绪、再多跑 100 步不欠账（无该 key）", () => {
    const start = baseState();
    // 荞花 ×2 / 600 步
    const harvested = expectOk(harvestForageSpot(start, "forage_03"));
    expect(harvested.state.eforge!.region.forage).toEqual({ forage_03: { regrow: 600 } });

    const almost = advanceSimulation(harvested.state, 599);
    expect(almost.eforge!.region.forage).toEqual({ forage_03: { regrow: 1 } });
    expect(harvestForageSpot(almost, "forage_03")).toMatchObject({ ok: false, reason: "not_ready" });
    expect(buildForageReadout(almost).spots.find((spot) => spot.spotId === "forage_03")!.ready).toBe(false);

    const ready = advanceSimulation(almost, 1);
    expect(ready.eforge!.region.forage).toBeUndefined();
    expect(harvestForageSpot(ready, "forage_03")).toMatchObject({ ok: true, spotId: "forage_03", qty: 2 });
    const readySpot = buildForageReadout(ready).spots.find((spot) => spot.spotId === "forage_03")!;
    expect(readySpot).toMatchObject({ ready: true, regrow: 0, ratio: 1 });

    // 就绪后多跑 100 步不会“攒次数”：forage 仍无 key，只能采一次
    const extra = advanceSimulation(ready, 100);
    expect(extra.eforge!.region.forage).toBeUndefined();
    const readoutExtra = buildForageReadout(extra);
    expect(readoutExtra.totals).toMatchObject({ total: 56, ready: 56, regrowing: 0, harvestable: 26 });
    const again = expectOk(harvestForageSpot(extra, "forage_03"));
    expect(again.state.eforge!.region.forage).toEqual({ forage_03: { regrow: 600 } });
    expect(stockOf(extra.tray, "ef_plant_moss_1")).toBe(2);
    expect(stockOf(again.state.tray, "ef_plant_moss_1")).toBe(4);
    // 采后再跑 100 步仍 regrow = 500（不欠账、不重复计时）
    const later = advanceSimulation(again.state, 100);
    expect(later.eforge!.region.forage).toEqual({ forage_03: { regrow: 500 } });
    expect(harvestForageSpot(later, "forage_03")).toMatchObject({ ok: false, reason: "not_ready" });

    // 长再生物种：柔嫩苔藓 900 步（forage_37）
    const longHarvest = expectOk(harvestForageSpot(start, "forage_37"));
    const longAlmost = advanceSimulation(longHarvest.state, 899);
    expect(longAlmost.eforge!.region.forage).toEqual({ forage_37: { regrow: 1 } });
    const longReady = advanceSimulation(longAlmost, 1);
    expect(longReady.eforge!.region.forage).toBeUndefined();
    const longHarvestAgain = expectOk(harvestForageSpot(longReady, "forage_37"));
    expect(longHarvestAgain.state.eforge!.region.forage).toEqual({ forage_37: { regrow: 900 } });
  });

  /* ────────────────────────── W4 全部采集 ────────────────────────── */

  it("W4 全部采集：初始 56 点全就绪 → 一次收 56 次（顺序 == FORAGE_SPOTS 升序）；再次调用 0 次；托盘满时失败项进 skipped 且状态不变", () => {
    const state = baseState({ techs: ALL_FORAGE_TECHS });
    const initialReadout = buildForageReadout(state);
    expect(initialReadout.totals).toEqual({ total: 56, ready: 56, regrowing: 0, locked: 0, harvestable: 56 });

    const all = harvestAllReadyForage(state);
    expect(all.harvested).toHaveLength(56);
    expect(all.skipped).toEqual([]);
    const expectedOrder = getForageSpots().map((spot) => spot.id).slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    expect(all.harvested.map((entry) => entry.spotId)).toEqual(expectedOrder);
    expect(expectedOrder[0]).toBe("forage_01");
    expect(expectedOrder[55]).toBe("forage_56");

    // 每项都成功、入库数量 == 物种 yield、forage 记录 respawnSteps
    const speciesById = new Map(getForageSpecies().map((species) => [species.id, species]));
    const trayTotals: Record<string, number> = {};
    for (const entry of all.harvested) {
      expect(entry.ok).toBe(true);
      expect(entry.baseSlot).toBe("home");
      const spot = getForageSpots().find((candidate) => candidate.id === entry.spotId)!;
      const species = speciesById.get(spot.species)!;
      expect(entry.itemId).toBe(species.itemId);
      expect(entry.qty).toBe(species.yield);
      expect(all.state.eforge!.region.forage![entry.spotId]).toEqual({ regrow: species.respawnSteps });
      trayTotals[species.itemId] = (trayTotals[species.itemId] ?? 0) + species.yield;
    }
    expect(Object.keys(all.state.eforge!.region.forage!)).toHaveLength(56);
    for (const [itemId, count] of Object.entries(trayTotals)) {
      expect(stockOf(all.state.tray, itemId), `托盘 ${itemId} 数量`).toBe(count);
      expect(stockOf(all.state.planetTrays.home, itemId)).toBe(count);
    }
    // 原状态不变
    expect(state.eforge!.region.forage).toBeUndefined();
    expect(stockOf(state.tray, "ef_plant_moss_1")).toBe(0);
    expect(buildForageReadout(all.state).totals).toEqual({ total: 56, ready: 0, regrowing: 56, locked: 0, harvestable: 0 });

    // 立刻再调一次：0 次成功，56 项 skipped（not_ready），状态不变
    const beforeSecond = JSON.stringify(all.state.eforge!.region.forage);
    const again = harvestAllReadyForage(all.state);
    expect(again.harvested).toEqual([]);
    expect(again.skipped).toHaveLength(56);
    expect(again.skipped.every((entry) => entry.reason === "not_ready")).toBe(true);
    expect(JSON.stringify(again.state.eforge!.region.forage)).toBe(beforeSecond);
    expect(JSON.stringify(again.state.tray)).toBe(JSON.stringify(all.state.tray));

    // 中途托盘满：荞花托盘 1998/2000 → 第 1 个荞花点（forage_03）成功填满，后续 3 个荞花点 skipped(warehouse_full)
    const nearFull = baseState({
      techs: ALL_FORAGE_TECHS,
      limits: { home: 2000 },
      tray: { ef_plant_moss_1: 1998 },
    });
    const partial = harvestAllReadyForage(nearFull);
    expect(partial.harvested).toHaveLength(53);
    expect(partial.skipped).toEqual([
      { spotId: "forage_10", reason: "warehouse_full" },
      { spotId: "forage_15", reason: "warehouse_full" },
      { spotId: "forage_16", reason: "warehouse_full" },
    ]);
    expect(stockOf(partial.state.tray, "ef_plant_moss_1")).toBe(2000);
    // 失败项状态不变：forage 中无 forage_10/15/16；成功项都有记录
    const partialForage = partial.state.eforge!.region.forage!;
    for (const skipped of partial.skipped) expect(partialForage[skipped.spotId]).toBeUndefined();
    expect(partialForage.forage_03).toEqual({ regrow: 600 });
    expect(Object.keys(partialForage)).toHaveLength(53);
    // 其余物品照常入库
    expect(stockOf(partial.state.tray, "ef_plant_moss_2")).toBe(8); // 柑实 4 点 × 2
    expect(stockOf(partial.state.tray, "ef_drop_babyents_1")).toBe(4); // 柔嫩苔藓 2 点 × 2
    // 被跳过的点仍是就绪态（可稍后重试）
    const afterPartialReadout = buildForageReadout(partial.state);
    for (const skipped of partial.skipped) {
      expect(afterPartialReadout.spots.find((spot) => spot.spotId === skipped.spotId)!.ready).toBe(true);
    }
    expect(afterPartialReadout.bySpecies.find((species) => species.speciesId === "moss")).toMatchObject({
      total: 4, ready: 3, nextRegrow: 600,
    });
  });

  /* ────────────────────────── W5 收纳基地 ────────────────────────── */

  it("W5 收纳基地：unlockedBaseSlots=2 时 baseSlot:'verdant' → 物品进 verdant 托盘、不进 home 托盘", () => {
    const state = baseState({ unlockedBaseSlots: 2 });
    const homeBefore = stockOf(state.tray, "ef_plant_moss_1");
    const homePlanetBefore = stockOf(state.planetTrays.home, "ef_plant_moss_1");
    const verdantBefore = stockOf(state.planetTrays.verdant, "ef_plant_moss_1");
    expect(homeBefore).toBe(0);
    expect(homePlanetBefore).toBe(0);
    expect(verdantBefore).toBe(0);

    const harvested = expectOk(harvestForageSpot(state, "forage_03", "verdant"));
    expect(harvested).toMatchObject({ ok: true, spotId: "forage_03", itemId: "ef_plant_moss_1", qty: 2, baseSlot: "verdant" });
    expect(stockOf(harvested.state.planetTrays.verdant, "ef_plant_moss_1")).toBe(2);
    expect(stockOf(harvested.state.tray, "ef_plant_moss_1")).toBe(0);
    expect(stockOf(harvested.state.planetTrays.home, "ef_plant_moss_1")).toBe(0);
    expect(harvested.state.eforge!.region.forage).toEqual({ forage_03: { regrow: 600 } });

    // 同一状态采另一物种到 verdant：仍只进 verdant
    const second = expectOk(harvestForageSpot(harvested.state, "forage_37", "verdant"));
    expect(stockOf(second.state.planetTrays.verdant, "ef_drop_babyents_1")).toBe(2);
    expect(stockOf(second.state.tray, "ef_drop_babyents_1")).toBe(0);
    expect(stockOf(second.state.planetTrays.home, "ef_drop_babyents_1")).toBe(0);

    // 同一状态采到 home：进 home，不动 verdant
    const homeHarvest = expectOk(harvestForageSpot(second.state, "forage_09", "home"));
    expect(stockOf(homeHarvest.state.tray, "ef_plant_grass_1")).toBe(2);
    expect(stockOf(homeHarvest.state.planetTrays.home, "ef_plant_grass_1")).toBe(2);
    expect(stockOf(homeHarvest.state.planetTrays.verdant, "ef_plant_grass_1")).toBe(0);

    // 全部采集到 verdant（全科技）：所有物品只进 verdant 托盘
    const full = baseState({ unlockedBaseSlots: 2, techs: ALL_FORAGE_TECHS });
    const allToVerdant = harvestAllReadyForage(full, "verdant");
    expect(allToVerdant.harvested).toHaveLength(56);
    expect(allToVerdant.skipped).toEqual([]);
    expect(allToVerdant.harvested.every((entry) => entry.baseSlot === "verdant")).toBe(true);
    expect(stockOf(allToVerdant.state.planetTrays.verdant, "ef_plant_moss_1")).toBe(8); // 荞花 4 点 × 2
    expect(stockOf(allToVerdant.state.planetTrays.verdant, "ef_plant_sp_1")).toBe(6); // 灰芦麦 3 点 × 2
    expect(stockOf(allToVerdant.state.tray, "ef_plant_moss_1")).toBe(0);
    expect(stockOf(allToVerdant.state.planetTrays.home, "ef_plant_moss_1")).toBe(0);
    expect(stockOf(allToVerdant.state.planetTrays.home, "ef_plant_sp_1")).toBe(0);

    // 未解锁基地（verdant，unlockedBaseSlots=1）仍 base_locked
    const locked = baseState();
    expect(harvestForageSpot(locked, "forage_03", "verdant")).toMatchObject({ ok: false, reason: "base_locked" });
  });

  /* ────────────────────────── W6 确定性与存档 ────────────────────────── */

  it("W6 确定性与存档：脚本（采 8 点 → 123 步 → 全部采集 → 477 步，合计 600 步）哈希写死；roundtrip 后 forage 相同且 60 步哈希一致；旧档无 forage 等同新档", () => {
    const SCRIPT_SPOTS = ["forage_03", "forage_10", "forage_15", "forage_16", "forage_09", "forage_12", "forage_13", "forage_37"];
    const runScript = () => {
      let state = baseState();
      for (const spotId of SCRIPT_SPOTS) {
        const result = expectOk(harvestForageSpot(state, spotId));
        state = result.state;
      }
      const afterEight = state;
      expect(Object.keys(afterEight.eforge!.region.forage!).sort()).toEqual(SCRIPT_SPOTS.slice().sort());
      state = advanceSimulation(afterEight, 123);
      expect(state.eforge!.region.forage).toMatchObject({
        forage_03: { regrow: 477 },
        forage_09: { regrow: 477 },
        forage_13: { regrow: 477 },
        forage_37: { regrow: 777 },
      });
      const all = harvestAllReadyForage(state);
      expect(all.harvested).toHaveLength(18); // 26 个已解锁点 − 8 个再生中
      expect(all.skipped).toHaveLength(38); // 8 个 not_ready + 30 个 locked
      expect(all.skipped.filter((entry) => entry.reason === "not_ready")).toHaveLength(8);
      expect(all.skipped.filter((entry) => entry.reason === "locked")).toHaveLength(30);
      state = all.state;
      state = advanceSimulation(state, 477); // 123 + 477 = 600 步（§4.2.10.9 W6）
      return { state, afterEight };
    };

    const first = runScript();
    const second = runScript();
    // M7：初始状态新增 3 个据点订单（eforge.orders 纳入哈希），600 步内未到 20 分钟刷新点故订单不变
    expect(normalizedHash(first.state)).toBe("0ee58c61"); // M8 修遗留：EFORGE_PACK_VERSION 0.4.0 → 0.5.0（contentPacks 进状态哈希；前值 e481732a）
    expect(normalizedHash(first.state)).toBe(normalizedHash(second.state));
    // 脚本 600 步：最终 26 个点全部在再生中（无就绪），30 个锁定点仍就绪
    const finalReadout = buildForageReadout(first.state);
    expect(finalReadout.totals).toEqual({ total: 56, ready: 37, regrowing: 19, locked: 30, harvestable: 7 });
    expect(finalReadout.nextRegrow).toBe(123); // 最早成熟：t=123 采的 600 步物种（600 − 477 = 123）

    // 存档 roundtrip：forage 精确保留，再跑 60 步哈希一致
    const mid = advanceSimulation(first.afterEight, 50);
    const midForage = mid.eforge!.region.forage!;
    expect(midForage.forage_03).toEqual({ regrow: 550 });
    const raw = exportGame(mid);
    const roundtrip = importGame(raw);
    expect(roundtrip).not.toBeNull();
    expect(roundtrip!.eforge!.region.forage).toEqual(midForage);
    expect(roundtrip!.eforge!.region.forage!.forage_03.regrow).toBe(550);
    expect(normalizedHash(advanceSimulation(roundtrip!, 60))).toBe(normalizedHash(advanceSimulation(mid, 60)));
    // 离线/连续一致：roundtrip 后跑 50 + 60 步与直接跑 110 步的野采倒计时相同
    const continuous = advanceSimulation(first.afterEight, 110);
    expect(advanceSimulation(roundtrip!, 60).eforge!.region.forage).toEqual(continuous.eforge!.region.forage);

    // 旧档（无 forage 字段）：载入后全部就绪、行为 == 新档
    const fresh = baseState();
    expect("forage" in fresh.eforge!.region).toBe(false);
    const legacyRaw = stripForage(fresh);
    expect("forage" in legacyRaw.eforge!.region).toBe(false);
    const legacyLoaded = importGame(exportGame(legacyRaw));
    expect(legacyLoaded).not.toBeNull();
    expect("forage" in legacyLoaded!.eforge!.region).toBe(false);
    expect(buildForageReadout(legacyLoaded!).totals).toEqual({ total: 56, ready: 56, regrowing: 0, locked: 30, harvestable: 26 });

    const freshResult = expectOk(harvestForageSpot(fresh, "forage_03"));
    const legacyResult = expectOk(harvestForageSpot(legacyLoaded!, "forage_03"));
    expect(legacyResult.itemId).toBe(freshResult.itemId);
    expect(legacyResult.qty).toBe(freshResult.qty);
    expect(normalizedHash(legacyResult.state)).toBe(normalizedHash(freshResult.state));
    expect(normalizedHash(advanceSimulation(legacyResult.state, 60))).toBe(normalizedHash(advanceSimulation(freshResult.state, 60)));
    expect(advanceSimulation(legacyResult.state, 60).eforge!.region.forage).toEqual(advanceSimulation(freshResult.state, 60).eforge!.region.forage);
    const legacyRoundtrip = importGame(exportGame(legacyResult.state));
    expect(legacyRoundtrip).not.toBeNull();
    expect(normalizedHash(advanceSimulation(legacyRoundtrip!, 60))).toBe(normalizedHash(advanceSimulation(freshResult.state, 60)));
  });

  /* ────────────────────────── W7 审计 A4 ────────────────────────── */

  it("W7 审计 A4：20 物种 / 56 点 / 坐标与间距 / 科技与物品存在 / 分组计数 / 与生物聚集区产出不相交 / 存档校验", () => {
    const speciesList = getForageSpecies();
    expect(speciesList).toHaveLength(20);
    expect(new Set(speciesList.map((species) => species.id)).size).toBe(20);
    expect(EFORGE_FORAGE_SPECIES).toHaveLength(20);
    const techIds = new Set(EFORGE_TECHNOLOGIES.map((tech) => tech.id));
    const eforgeItemIds = new Set(EFORGE_ITEMS.map((item) => item.id));
    const upstreamItems = ITEMS as unknown as Record<string, { name?: string } | undefined>;
    for (const species of speciesList) {
      expect(eforgeItemIds.has(species.itemId), `物品表缺少 ${species.itemId}`).toBe(true);
      expect(upstreamItems[species.itemId], `运行时物品表缺少 ${species.itemId}`).toBeDefined();
      expect(Number.isInteger(species.respawnSteps) && species.respawnSteps > 0, `${species.id} respawnSteps`).toBe(true);
      expect(Number.isInteger(species.yield) && species.yield >= 1, `${species.id} yield`).toBe(true);
      if (species.requiredTechId !== undefined) {
        expect(techIds.has(species.requiredTechId), `${species.id} requiredTechId 不存在：${species.requiredTechId}`).toBe(true);
      }
      expect(["P0", "P1", "P2"]).toContain(species.tier);
      expect(["base", "1.1", "1.2", "1.3", "1.5", "agri"]).toContain(species.version);
      expect(["verified", "derived", "placeholder"]).toContain(species.source);
      expect(species.source.length).toBeGreaterThan(0);
      expect(species.name.length).toBeGreaterThan(0);
    }
    // 分组物种数：valley 6 / wuling 4 / wild 6 / variant 4
    const speciesByGroup = speciesList.reduce<Record<string, number>>((acc, species) => {
      acc[species.group] = (acc[species.group] ?? 0) + 1;
      return acc;
    }, {});
    expect(speciesByGroup).toEqual({ valley: 6, wuling: 4, wild: 6, variant: 4 });

    // 野生组中只有 moss_y 无科技要求（其余 5 种需 ef_t_wuling1）
    expect(speciesList.filter((species) => species.group === "wild" && !species.requiredTechId).map((species) => species.id)).toEqual(["moss_y"]);
    expect(speciesList.filter((species) => species.group === "wuling").every((species) => species.requiredTechId === "ef_t_wuling1")).toBe(true);
    expect(speciesList.filter((species) => species.group === "variant").every((species) => species.requiredTechId === "ef_t_plant")).toBe(true);
    expect(speciesList.filter((species) => species.group === "valley").every((species) => !species.requiredTechId)).toBe(true);

    // 56 点：id 依次 forage_01..forage_56 唯一
    const spots = getForageSpots();
    expect(spots).toHaveLength(56);
    expect(EFORGE_FORAGE_SPOTS).toHaveLength(56);
    expect(spots.map((spot) => spot.id)).toEqual(Array.from({ length: 56 }, (_, index) => `forage_${String(index + 1).padStart(2, "0")}`));
    expect(new Set(spots.map((spot) => spot.id)).size).toBe(56);

    const speciesIds = new Set(speciesList.map((species) => species.id));
    const regionNodes = getRegionNodes();
    expect(regionNodes).toHaveLength(36);

    for (let index = 0; index < spots.length; index++) {
      const spot = spots[index];
      expect(speciesIds.has(spot.species), `${spot.id} species 不存在：${spot.species}`).toBe(true);
      expect(Number.isInteger(spot.x) && spot.x >= 0 && spot.x < 128, `${spot.id} x=${spot.x}`).toBe(true);
      expect(Number.isInteger(spot.y) && spot.y >= 0 && spot.y < 80, `${spot.id} y=${spot.y}`).toBe(true);
      // 野采点两两距离 ≥ 4 格
      for (let other = index + 1; other < spots.length; other++) {
        const distance = Math.hypot(spots[other].x - spot.x, spots[other].y - spot.y);
        expect(distance, `${spot.id} 与 ${spots[other].id} 间距 ${distance.toFixed(2)} < 4`).toBeGreaterThanOrEqual(4 - 1e-9);
      }
      // 与 RegionNode 距离 ≥ 4 格
      for (const node of regionNodes) {
        const distance = Math.hypot(node.x - spot.x, node.y - spot.y);
        expect(distance, `${spot.id} 与节点 ${node.id} 间距 ${distance.toFixed(2)} < 4`).toBeGreaterThanOrEqual(4 - 1e-9);
      }
    }
    // 分组点位数：valley 24 / wuling 12 / wild 12 / variant 8
    const speciesGroup = new Map(speciesList.map((species) => [species.id, species.group]));
    const spotsByGroup: Record<string, number> = {};
    for (const spot of spots) {
      const group = speciesGroup.get(spot.species)!;
      spotsByGroup[group] = (spotsByGroup[group] ?? 0) + 1;
    }
    expect(spotsByGroup).toEqual({ valley: 24, wuling: 12, wild: 12, variant: 8 });

    // 野采产出 itemId 集合 ⋂ 生物聚集区产出（ZONE_ITEM_IDS：动物掉落 23 + 野生小虫 2）= ∅
    const zoneItemIds = new Set<string>([
      ...EFORGE_FAUNA_DROPS.map((drop) => drop.id),
      ...EFORGE_WILD_CRITTERS,
    ]);
    expect(zoneItemIds.size).toBe(25);
    const forageItemIds = new Set(speciesList.map((species) => species.itemId));
    expect(forageItemIds.size).toBe(20);
    for (const itemId of forageItemIds) expect(zoneItemIds.has(itemId), `野采产出与聚集区产出重叠：${itemId}`).toBe(false);
    // 20 个物种 itemId 互不相同
    expect(forageItemIds.size).toBe(20);

    // 新物品第 20 类「野采原生植物」6 项
    const forageCategoryItems = EFORGE_ITEMS.filter((item) => item.category === "野采原生植物");
    expect(forageCategoryItems).toHaveLength(6);
    expect(forageCategoryItems.map((item) => item.id).sort()).toEqual([
      "ef_drop_babyents_1",
      "ef_drop_hsmino_1",
      "ef_drop_hsmob_1",
      "ef_drop_mushro_1",
      "ef_drop_slwood_1",
      "ef_plant_grass_spmushroom_1",
    ]);
    // 这 6 项都出现在野采物种表中（野生组 6 种）
    for (const item of forageCategoryItems) {
      expect(speciesList.some((species) => species.itemId === item.id && species.group === "wild"), `${item.id} 不在野生组`).toBe(true);
    }

    // 存档校验：forage 的每个 key ∈ FORAGE_SPOTS 且 regrow > 0
    const badForage: Record<string, { regrow: number }> = {
      forage_03: { regrow: 120 },
      forage_56: { regrow: 1800 },
      forage_999: { regrow: 50 },
      forage_10: { regrow: 0 },
      forage_15: { regrow: -5 },
    };
    const dirty = {
      ...baseState({ techs: ALL_FORAGE_TECHS }),
      eforge: {
        ...baseState({ techs: ALL_FORAGE_TECHS }).eforge!,
        region: {
          ...baseState({ techs: ALL_FORAGE_TECHS }).eforge!.region,
          forage: badForage,
        },
      },
    };
    const cleaned = importGame(exportGame(dirty));
    expect(cleaned).not.toBeNull();
    expect(cleaned!.eforge!.region.forage).toEqual({ forage_03: { regrow: 120 }, forage_56: { regrow: 1800 } });
    // 读模型只统计合法点位（56 处中 54 就绪、2 再生中）
    expect(buildForageReadout(cleaned!).totals).toMatchObject({ total: 56, ready: 54, regrowing: 2, locked: 0, harvestable: 54 });
  });

  /* ────────────────────────── W7 补充：读模型 / 提示 ────────────────────────── */

  it("W7 补充：野采读模型（spots / bySpecies / totals / nextRegrow）与缺料提示文案", () => {
    const state = baseState();
    const readout = buildForageReadout(state);
    expect(readout.spots).toHaveLength(56);
    expect(readout.bySpecies).toHaveLength(20);
    expect(readout.totals).toEqual({ total: 56, ready: 56, regrowing: 0, locked: 30, harvestable: 26 });
    expect(readout.nextRegrow).toBe(0);
    const mossSpot = readout.spots.find((spot) => spot.spotId === "forage_03")!;
    expect(mossSpot).toMatchObject({
      spotId: "forage_03", species: "moss", itemId: "ef_plant_moss_1", name: "荞花", group: "valley",
      x: 5, y: 55, unlocked: true, lockReason: null, ready: true, regrow: 0, regrowTotal: 600, ratio: 1, yieldQty: 2,
    });
    // 未解锁点：locked / lockReason 含科技名；顶栏 ready 口径含未解锁点
    const sp1Spot = readout.spots.find((spot) => spot.spotId === "forage_30")!;
    expect(sp1Spot).toMatchObject({ unlocked: false, lockReason: "需工业计划「武陵工业·一期」", ready: true });
    const variantSpot = readout.spots.find((spot) => spot.spotId === "forage_51")!;
    expect(variantSpot).toMatchObject({ unlocked: false, lockReason: "需工业计划「种植技术」" });
    const mossSpecies = readout.bySpecies.find((species) => species.speciesId === "moss")!;
    expect(mossSpecies).toMatchObject({ itemId: "ef_plant_moss_1", name: "荞花", group: "valley", yieldQty: 2, respawnSteps: 600, unlocked: true, total: 4, ready: 4, nextRegrow: 0 });
    const sp1Species = readout.bySpecies.find((species) => species.speciesId === "sp1")!;
    expect(sp1Species).toMatchObject({ itemId: "ef_plant_sp_1", name: "灰芦麦", group: "wuling", yieldQty: 2, respawnSteps: 900, unlocked: false, total: 3, ready: 3 });

    // 采后读数：再生中比例 = 1 - regrow/regrowTotal，nextRegrow 为最小剩余步数
    const harvested = expectOk(harvestForageSpot(state, "forage_03"));
    const after125 = advanceSimulation(harvested.state, 125);
    const regrowReadout = buildForageReadout(after125);
    expect(regrowReadout.totals).toEqual({ total: 56, ready: 55, regrowing: 1, locked: 30, harvestable: 25 });
    expect(regrowReadout.nextRegrow).toBe(475);
    const spot = regrowReadout.spots.find((entry) => entry.spotId === "forage_03")!;
    expect(spot).toMatchObject({ ready: false, regrow: 475, regrowTotal: 600 });
    expect(spot.ratio).toBeCloseTo(1 - 475 / 600, 6);
    const mossSpeciesAfter = regrowReadout.bySpecies.find((species) => species.speciesId === "moss")!;
    expect(mossSpeciesAfter).toMatchObject({ total: 4, ready: 3, nextRegrow: 475 });

    // 区域读模型带 forage 字段，且 forage_ready 提示仅在已解锁就绪点 > 0 时出现
    const model = getEforgeRegionReadModel(state);
    expect(model.forage.totals).toEqual(readout.totals);
    const alert = model.alerts.find((entry) => entry.code === "forage_ready")!;
    expect(alert).toBeDefined();
    expect(alert.severity).toBe("info");
    expect(alert.message).toBe("野采点有 26 处已成熟，可在区域图采集。");
    const allDone = harvestAllReadyForage(state, "home").state; // 只采掉已解锁 26 点
    const doneModel = getEforgeRegionReadModel(allDone);
    expect(doneModel.forage.totals.harvestable).toBe(0);
    expect(doneModel.alerts.some((entry) => entry.code === "forage_ready")).toBe(false);

    // 缺料·植物提示文案（缺 荞花：区域图有 n 处野采点已成熟）
    const hint = buildMissingPlantForageHint(state, "ef_plant_moss_1")!;
    expect(hint).toMatchObject({
      code: "missing_plant_forage",
      severity: "info",
      itemId: "ef_plant_moss_1",
      message: "缺 荞花：区域图有 4 处野采点已成熟，或建采种 + 种植线量产",
    });
    expect(buildMissingPlantForageHint(state, "ef_drop_dog_1")).toBeNull();
    // 未解锁物种的成熟点不计入（灰芦麦 3 处存在但未解锁 → 0）
    const sp1Hint = buildMissingPlantForageHint(state, "ef_plant_sp_1")!;
    expect(sp1Hint.message).toBe("缺 灰芦麦：区域图有 0 处野采点已成熟，或建采种 + 种植线量产");
    const unlockedHint = buildMissingPlantForageHint(baseState({ techs: ["ef_t_wuling1"] }), "ef_plant_sp_1")!;
    expect(unlockedHint.message).toBe("缺 灰芦麦：区域图有 3 处野采点已成熟，或建采种 + 种植线量产");
  });

  /* ────────────────────────── W8 性能（E2E 部分见 m3 区域流 e2e） ────────────────────────── */

  it("W8 性能：56 野采点全部在倒计时下区域 phase ≤ 0.5 ms/步（600 步均值）", () => {
    const state = baseState({ techs: ALL_FORAGE_TECHS });
    const all = harvestAllReadyForage(state);
    expect(all.harvested).toHaveLength(56);
    const active = all.state;
    expect(Object.keys(active.eforge!.region.forage!)).toHaveLength(56);
    const factors = new Map<string, number>();
    const clones = Array.from({ length: 600 }, () => JSON.parse(JSON.stringify(active)) as GameState);
    const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    let totalMs = 0;
    for (const clone of clones) {
      const startedAt = now();
      runRegionPhase(clone, 1, factors);
      totalMs += now() - startedAt;
    }
    const averageMs = totalMs / clones.length;
    expect(averageMs).toBeLessThanOrEqual(0.5);
    // 倒计时确实推进了（不是空转）：单步 1 秒后 600 → 599
    expect(clones[0].eforge!.region.forage!.forage_03.regrow).toBe(599);
    const species = getForageSpecies();
    expect(species.length).toBe(20);
  });
});
