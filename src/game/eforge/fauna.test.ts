/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { advanceSimulation, placeBuilding, removeEntity } from "../engine";
import { hashGameState } from "../benchmark";
import { exportGame, importGame } from "../storage";
import {
  EFORGE_CREATURE_ZONES,
  EFORGE_FAUNA_DROPS,
  EFORGE_NON_FAUNA_DROP_IDS,
  EFORGE_WILD_CRITTERS,
} from "../../eforge/content/region";
import { EFORGE_ITEMS } from "../../eforge/content/items";
import { EFORGE_PENDING_SOURCE_INPUTS } from "../../eforge/content/huntian";
import { EFORGE_TECHNOLOGIES } from "../../eforge/content/technologies";
import { ITEMS } from "../content";
import {
  BIO_BUFFER_PER_ITEM,
  CREATURE_SLOT_COUNT,
  createRegionLink,
  expandCreatureTable,
  getCreatureZone,
  getCreatureZones,
  getEforgeRegionRules,
  getRegionExtractorRule,
  getRegionNodes,
  placeExtractor,
  preparePowerDemands,
  removeExtractor,
  removeRegionLink,
  runRegionPhase,
  type RegionLinkRequest,
} from "./region";
import { getEforgeRegionReadModel, getEforgeRegionNodeReadout } from "./regionReadModel";
import type { RegionExtractorState } from "../../eforge/types";
import type { BuildingId, FactoryEntity, GameState } from "../types";

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function place(state: GameState, buildingId: string, x: number, y: number, count = 1): GameState {
  return placeBuilding(withStock(state, buildingId, count), buildingId as BuildingId, { x, y }, count);
}

function withTray(state: GameState, items: Record<string, number>): GameState {
  const tray = { ...(state.tray as unknown as Record<string, number>), ...items };
  return {
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
  };
}

function stockOf(map: object, itemId: string): number {
  return (map as Record<string, number | undefined>)[itemId] ?? 0;
}

function setInputs(state: GameState, entityId: string, inputs: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId ? { ...entity, inputs: { ...inputs } as FactoryEntity["inputs"] } : entity),
  };
}

function advanceWithSmelterLoad(state: GameState, seconds: number, chunk = 20): GameState {
  // 精炼炉堆叠 39 台 = 195 kW；输出槽 20×39 在 0.5 倍速下约 80 秒填满后机器会“不再要电”，
  // 因此按 20 秒分段推进并在段间清空精炼炉输出/补料，保持负载恒为 195 kW。
  let cursor = state;
  for (let elapsed = 0; elapsed < seconds; elapsed += chunk) {
    cursor = advanceSimulation(cursor, Math.min(chunk, seconds - elapsed));
    cursor = {
      ...cursor,
      entities: cursor.entities.map((entity) =>
        String(entity.buildingId) === "ef_smelter"
          ? { ...entity, outputs: {}, inputs: { ef_blueiron_ore: 5000 } as FactoryEntity["inputs"] }
          : entity,
      ),
    };
  }
  return cursor;
}

const DEFAULT_TRAY = { ef_iron_part: 100, ef_amethyst_part: 100, ef_crystal_shell: 100 };

/**
 * 哈希时剔除 orbitalStation（内部含开场随机/时间 ID）与 productionHistory（上游存档读写会重排/裁剪该段），
 * 两者与 Eforge 区域相位无关；其余字段全部参与哈希，保证写死哈希可复现且 roundtrip 可比较。
 */
function normalizedHash(state: GameState): string {
  const { orbitalStation: _orbitalStation, productionHistory: _productionHistory, ...rest } = state;
  return hashGameState({ ...rest, orbitalStation: null, productionHistory: [] } as unknown as GameState);
}

function baseRig(tray: Record<string, number> = DEFAULT_TRAY, seed = 20261223): GameState {
  let state = createEforgeInitialState(seed);
  state = withStock(state, "ef_gate", 8);
  state = withTray(state, tray);
  state = place(state, "ef_core", 0, 0);
  return state;
}

function gateIdsOf(state: GameState): string[] {
  return state.entities.filter((entity) => String(entity.buildingId) === "ef_gate").map((entity) => entity.id);
}

interface CreatureRigOptions {
  siteId?: string;
  links?: string[];
  power?: boolean;
  tray?: Record<string, number>;
  seed?: number;
}

/** 主基地核心 + 若干接入港 + 生物收集器 + 电力线（可选）+ 每条物品一条物流干线（可选）。 */
function creatureRig(options: CreatureRigOptions = {}) {
  const siteId = options.siteId ?? "eco_fang";
  let state = baseRig(options.tray ?? DEFAULT_TRAY, options.seed ?? 20261223);
  const linkItems = options.links ?? [];
  for (let index = 0; index < linkItems.length; index++) {
    state = place(state, "ef_gate", 300 * (index + 1), 0);
  }
  const gates = gateIdsOf(state);
  state = placeExtractor(state, siteId, "ef_bio_collector");
  if (options.power !== false) {
    state = createRegionLink(state, { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId } });
  }
  for (let index = 0; index < linkItems.length; index++) {
    const request: RegionLinkRequest = {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId },
      to: { kind: "base", slot: "home", gateId: gates[index] },
      itemId: linkItems[index],
    };
    const before = state;
    state = createRegionLink(state, request);
    if (state === before) throw new Error(`建立物流干线失败：${siteId} ${linkItems[index]}`);
  }
  return { state, gates, siteId };
}

/** 某聚集区的产出总量 = 所有接入港缓冲 + 该收集器的 buffers（不把基地库存算进来）。 */
function totalsOf(state: GameState, siteId: string, itemIds: readonly string[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const itemId of itemIds) totals[itemId] = 0;
  for (const entity of state.entities) {
    if (String(entity.buildingId) !== "ef_gate") continue;
    for (const [itemId, count] of Object.entries((entity.outputs ?? {}) as Record<string, number>)) {
      if (itemId in totals) totals[itemId] += count ?? 0;
    }
  }
  const extractor = state.eforge!.region.extractors[siteId];
  for (const [itemId, count] of Object.entries(extractor?.buffers ?? {})) {
    if (itemId in totals) totals[itemId] += count;
  }
  return totals;
}

describe("M3 追加 · P1-A 生物聚集区与生物收集器（§4.2.9 F1–F9）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  /* ────────────────────────── F1 比例 ────────────────────────── */

  it("F1 比例（确定性）：满供满电 600 步 = 120 槽 = 6 圈 → 各物品 == slots × 6（误差 0）；前 20 槽顺序 == table 展开", () => {
    const zone = getCreatureZone("eco_swarm")!;
    const itemIds = zone.table.map((entry) => entry.itemId);
    const expanded = expandCreatureTable(zone);
    expect(expanded).toHaveLength(CREATURE_SLOT_COUNT);
    expect(expanded).toEqual(itemIds.flatMap((itemId) => Array.from({ length: zone.table.find((entry) => entry.itemId === itemId)!.slots }, () => itemId)));

    const rig = creatureRig({
      siteId: "eco_swarm",
      links: ["ef_drop_slimeml_1", "ef_drop_hsfly_1", "ef_drop_hscrane_1", "ef_bug_glow", "ef_bug_scorch"],
      tray: { ef_iron_part: 100, ef_amethyst_part: 200, ef_crystal_shell: 100 },
    });

    // 前 20 槽顺序：逐步推进 100 秒（每 5 秒 1 槽），记录每次产出的物品
    const sequence: string[] = [];
    let cursor = rig.state;
    let previous = totalsOf(cursor, "eco_swarm", itemIds);
    for (let step = 0; step < 100; step++) {
      cursor = advanceSimulation(cursor, 1);
      const next = totalsOf(cursor, "eco_swarm", itemIds);
      for (const itemId of itemIds) {
        const delta = next[itemId] - previous[itemId];
        for (let count = 0; count < delta; count++) sequence.push(itemId);
      }
      previous = next;
    }
    expect(sequence).toEqual(expanded);
    expect(cursor.eforge!.region.extractors.eco_swarm.slotIndex).toBe(0);

    // 600 步 = 120 槽 = 6 圈：各物品计数 == slots × 6（gate 槽满 50 的部分留在 buffers）
    const after = advanceSimulation(rig.state, 600);
    const totals = totalsOf(after, "eco_swarm", itemIds);
    for (const entry of zone.table) expect(totals[entry.itemId]).toBe(entry.slots * 6);
    expect(Object.values(totals).reduce((sum, value) => sum + value, 0)).toBe(120);
    // 确定性：同一初始状态重跑结果一致
    expect(totalsOf(advanceSimulation(rig.state, 600), "eco_swarm", itemIds)).toEqual(totals);
    const extractor = after.eforge!.region.extractors.eco_swarm;
    expect(extractor.progress).toBe(0);
    expect(extractor.slotIndex).toBe(0);
  });

  /* ────────────────────────── F2 供电 ────────────────────────── */

  it("F2 供电：supplyFactor = 0.5 按比例降速且比例不变；无电力线 → 不产出且 reason = no_power", () => {
    const rig = creatureRig({
      links: ["ef_drop_dog_1", "ef_drop_erhound_1", "ef_drop_firebat_1"],
      tray: { ef_iron_part: 100, ef_amethyst_part: 150, ef_crystal_shell: 100 },
    });
    // 39 台 1 级精炼炉 = 195 kW；核心 200 kW，剩 5 kW 给 10 kW 外送 → factor = 0.5
    let loaded = withStock(rig.state, "ef_smelter", 39);
    loaded = place(loaded, "ef_smelter", 0, 300, 39);
    for (const entity of loaded.entities) {
      if (String(entity.buildingId) === "ef_smelter") {
        loaded = setInputs(loaded, entity.id, { ef_blueiron_ore: 5000 });
      }
    }
    const model = getEforgeRegionReadModel(loaded);
    const readout = model.nodes.find((entry) => entry.node.id === "eco_fang")!;
    expect(readout.extractor!.supplyFactor).toBeCloseTo(0.5, 6);
    expect(readout.extractor!.status).toBe("running");
    expect(readout.extractor!.theoreticalRatePerMin).toBe(12);
    expect(readout.extractor!.actualRatePerMin).toBeCloseTo(6, 3);
    expect(preparePowerDemands(loaded).get("home")!.exportLinks[0].demandKw).toBe(10);

    // 速度 0.5：每槽 10 步；120 步 = 12 槽（前 12 槽全是兽肉）
    const after120 = advanceWithSmelterLoad(loaded, 120);
    expect(getEforgeRegionNodeReadout(after120, "eco_fang")!.extractor!.supplyFactor).toBeCloseTo(0.5, 6);
    let totals = totalsOf(after120, "eco_fang", ["ef_drop_dog_1", "ef_drop_erhound_1", "ef_drop_firebat_1"]);
    expect(totals).toEqual({ ef_drop_dog_1: 12, ef_drop_erhound_1: 0, ef_drop_firebat_1: 0 });
    expect(after120.eforge!.region.extractors.eco_fang.slotIndex).toBe(12);
    expect(after120.eforge!.region.extractors.eco_fang.progress).toBeCloseTo(0, 6);

    // 400 步 → 40 槽 = 2 圈：比例与满速完全一致
    const after400 = advanceWithSmelterLoad(loaded, 400);
    totals = totalsOf(after400, "eco_fang", ["ef_drop_dog_1", "ef_drop_erhound_1", "ef_drop_firebat_1"]);
    expect(totals).toEqual({ ef_drop_dog_1: 24, ef_drop_erhound_1: 12, ef_drop_firebat_1: 4 });
    expect(after400.eforge!.region.extractors.eco_fang.slotIndex).toBe(0);

    // 无电力线：不产出，reason = no_power
    const dark = creatureRig({ links: ["ef_drop_dog_1"], power: false });
    const darkModel = getEforgeRegionReadModel(dark.state);
    const darkReadout = darkModel.nodes.find((entry) => entry.node.id === "eco_fang")!;
    expect(darkReadout.extractor!.status).toBe("no_power");
    expect(darkReadout.creature!.collector!.stallReason).toBe("no_power");
    expect(darkModel.alerts.some((alert) => alert.code === "extractor_no_power" && alert.siteId === "eco_fang")).toBe(true);
    const darkAfter = advanceSimulation(dark.state, 120);
    expect(totalsOf(darkAfter, "eco_fang", ["ef_drop_dog_1", "ef_drop_erhound_1", "ef_drop_firebat_1"])).toEqual({
      ef_drop_dog_1: 0, ef_drop_erhound_1: 0, ef_drop_firebat_1: 0,
    });
    expect(darkAfter.eforge!.region.extractors.eco_fang.slotIndex).toBe(0);
    expect(darkAfter.eforge!.region.extractors.eco_fang.progress).toBe(0);
  });

  /* ────────────────────────── F3 回压 ────────────────────────── */

  it("F3 回压：某物品无该物品干线 → 一直产到该物品缓冲 50 停槽（slotIndex / progress 不变）；建该物品干线拉走后恢复", () => {
    // 给刺鼻干肉 / 异色油脂建干线，不给兽肉建线（§1.5：完全无出港干线时 reason = no_link 不产出）
    const rig = creatureRig({ links: ["ef_drop_erhound_1", "ef_drop_firebat_1"] });
    // 4 圈 80 槽 = 400 步：兽肉 48；再 2 槽兽肉 49、50（410 步）；再 1 次尝试（415 步）时槽位 2 指向兽肉 → 满 50 停槽
    const stalled = advanceSimulation(rig.state, 500);
    const extractor = stalled.eforge!.region.extractors.eco_fang;
    expect(extractor.buffers).toEqual({ ef_drop_dog_1: BIO_BUFFER_PER_ITEM });
    expect(extractor.slotIndex).toBe(2);
    expect(extractor.progress).toBe(5);
    expect(extractor.buffer).toBe(0);
    // 刺鼻干肉 / 异色油脂已被各自干线搬走（gate：#1 刺鼻干肉 36？见下）；不欠账、不跳槽
    const totals = totalsOf(stalled, "eco_fang", ["ef_drop_dog_1", "ef_drop_erhound_1", "ef_drop_firebat_1"]);
    expect(totals.ef_drop_dog_1).toBe(50);
    expect(totals.ef_drop_erhound_1).toBe(24); // 4 圈 × 6
    expect(totals.ef_drop_firebat_1).toBe(8); // 4 圈 × 2

    const model = getEforgeRegionReadModel(stalled);
    const readout = model.nodes.find((entry) => entry.node.id === "eco_fang")!;
    expect(readout.extractor!.status).toBe("buffer_full");
    expect(readout.extractor!.statusLabel).toContain("堵塞");
    expect(readout.creature!.collector!.stallReason).toBe("buffer_full");
    expect(readout.creature!.collector!.stalledItemId).toBe("ef_drop_dog_1");
    expect(readout.creature!.currentSlotItemId).toBe("ef_drop_dog_1");
    const dogEntry = readout.creature!.table.find((entry) => entry.itemId === "ef_drop_dog_1")!;
    expect(dogEntry).toMatchObject({ buffer: 50, bufferCapacity: 50, full: true, isCurrentSlot: true });
    const alert = model.alerts.find((candidate) => candidate.code === "fauna_buffer_full")!;
    expect(alert).toBeDefined();
    expect(alert.message).toBe("生物收集器堵塞：牙兽群栖地 的 兽肉 已满 50/50 —— 建一条 兽肉 干线，或把已有干线升档。");
    expect(alert.siteId).toBe("eco_fang");
    expect(alert.itemId).toBe("ef_drop_dog_1");

    // 再多跑也不欠账：仍在槽位 2、progress 顶在 5
    const later = advanceSimulation(stalled, 60);
    expect(later.eforge!.region.extractors.eco_fang.slotIndex).toBe(2);
    expect(later.eforge!.region.extractors.eco_fang.progress).toBe(5);
    expect(later.eforge!.region.extractors.eco_fang.buffers).toEqual({ ef_drop_dog_1: 50 });

    // 建“兽肉”干线：拉走后下一步恢复并产出 1 件（不跳槽、不丢进度）
    let state = place(later, "ef_gate", 900, 0);
    const thirdGate = gateIdsOf(state)[2];
    state = withTray(state, { ef_amethyst_part: 100 });
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId: "eco_fang" },
      to: { kind: "base", slot: "home", gateId: thirdGate },
      itemId: "ef_drop_dog_1",
    });
    expect(state.eforge!.region.links.filter((link) => link.kind === "logistics")).toHaveLength(3);

    const resumed1 = advanceSimulation(state, 1);
    const ext1 = resumed1.eforge!.region.extractors.eco_fang;
    // 第 1 步：a 步仍堵（progress 5 → 6 - 5 = 1 → 兽肉 50 满 → 顶回 5）；b 步干线搬走 2 件
    expect(ext1.slotIndex).toBe(2);
    expect(ext1.progress).toBe(5);
    expect(ext1.buffers!.ef_drop_dog_1).toBe(48);
    const resumed2 = advanceSimulation(state, 2);
    const ext2 = resumed2.eforge!.region.extractors.eco_fang;
    // 第 2 步：恢复产出槽位 2 → 3（兽肉 48 → 49，随后被干线搬走 2 件），无跳槽
    expect(ext2.slotIndex).toBe(3);
    expect(ext2.progress).toBeCloseTo(1, 6);
    expect(ext2.buffers!.ef_drop_dog_1).toBe(47);
    const modelResumed = getEforgeRegionReadModel(resumed2);
    const resumedReadout = modelResumed.nodes.find((entry) => entry.node.id === "eco_fang")!;
    expect(resumedReadout.extractor!.status).toBe("running");
    expect(modelResumed.alerts.some((candidate) => candidate.code === "fauna_buffer_full")).toBe(false);

    // 完全无出港干线：reason = no_link 且不产出（§1.5 第 196 行）
    const noLink = creatureRig({ links: [] });
    const noLinkAfter = advanceSimulation(noLink.state, 120);
    expect(totalsOf(noLinkAfter, "eco_fang", ["ef_drop_dog_1", "ef_drop_erhound_1", "ef_drop_firebat_1"])).toEqual({
      ef_drop_dog_1: 0, ef_drop_erhound_1: 0, ef_drop_firebat_1: 0,
    });
    const noLinkModel = getEforgeRegionReadModel(noLink.state);
    const noLinkReadout = noLinkModel.nodes.find((entry) => entry.node.id === "eco_fang")!;
    expect(noLinkReadout.extractor!.status).toBe("no_link");
    expect(noLinkReadout.creature!.collector!.stallReason).toBe("no_link");
    expect(noLinkModel.alerts.some((alert) => alert.code === "fauna_no_link" && alert.siteId === "eco_fang")).toBe(true);
    expect(noLinkModel.alerts.find((alert) => alert.code === "fauna_no_link")!.message)
      .toBe("生物收集器已建好，但没有物流干线：从该聚集区拉一条干线到基地接入港。");
  });

  /* ────────────────────────── F4 单物品 ────────────────────────── */

  it("F4 单物品：只建兽肉干线 → 只有 buffers[兽肉] 被搬走，其它物品只增不减；gate 满 → 干线停", () => {
    const rig = creatureRig({ links: ["ef_drop_dog_1"] });
    const after = advanceSimulation(rig.state, 600);
    const extractor = after.eforge!.region.extractors.eco_fang;
    // 6 圈产出：兽肉 72 / 刺鼻干肉 36 / 异色油脂 12
    expect(extractor.buffers).toEqual({ ef_drop_dog_1: 22, ef_drop_erhound_1: 36, ef_drop_firebat_1: 12 });
    const gate = after.entities.find((entity) => entity.id === rig.gates[0])!;
    expect(gate.outputs).toEqual({ ef_drop_dog_1: 50 }); // 接入港单物品槽上限 50
    expect(stockOf(gate.outputs, "ef_drop_erhound_1")).toBe(0);
    expect(stockOf(gate.outputs, "ef_drop_firebat_1")).toBe(0);
    expect(extractor.slotIndex).toBe(0);
    expect(extractor.progress).toBe(0);

    const model = getEforgeRegionReadModel(after);
    const readout = model.nodes.find((entry) => entry.node.id === "eco_fang")!;
    expect(readout.extractor!.status).toBe("running"); // 当前槽位兽肉缓冲 22 < 50
    expect(readout.logisticsLinks[0].blocked).toBe(true); // gate 满 → 干线停
    expect(readout.logisticsLinks[0].movedPerMin).toBe(0);
    expect(model.alerts.some((alert) => alert.code === "gate_buffer_full")).toBe(true);
    expect(model.alerts.some((alert) => alert.code === "fauna_buffer_full")).toBe(false);
    // 读模型：单物品期望速率 = 12 × slots/20
    expect(readout.creature!.expectedRate.ef_drop_dog_1).toBeCloseTo(7.2, 6);
    expect(readout.creature!.expectedRate.ef_drop_erhound_1).toBeCloseTo(3.6, 6);
    expect(readout.creature!.expectedRate.ef_drop_firebat_1).toBeCloseTo(1.2, 6);
    expect(readout.creature!.directMax.ef_drop_dog_1).toBeCloseTo(7.2, 6);
    expect(readout.creature!.directMax.ef_drop_erhound_1).toBe(0);
  });

  /* ────────────────────────── F5 确定性与存档 ────────────────────────── */

  it("F5 确定性与存档：2 收集器 + 3 干线 600 步哈希写死；roundtrip 60 步一致；旧档缺省字段等同新档", () => {
    let state = baseRig({ ef_iron_part: 150, ef_amethyst_part: 200, ef_crystal_shell: 100 });
    for (let index = 0; index < 3; index++) state = place(state, "ef_gate", 300 * (index + 1), 0);
    const gates = gateIdsOf(state);
    state = placeExtractor(state, "eco_fang", "ef_bio_collector");
    state = placeExtractor(state, "eco_swarm", "ef_bio_collector");
    state = createRegionLink(state, { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId: "eco_fang" } });
    state = createRegionLink(state, { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId: "eco_swarm" } });
    state = createRegionLink(state, {
      kind: "logistics", tier: 1, from: { kind: "site", siteId: "eco_fang" },
      to: { kind: "base", slot: "home", gateId: gates[0] }, itemId: "ef_drop_dog_1",
    });
    state = createRegionLink(state, {
      kind: "logistics", tier: 1, from: { kind: "site", siteId: "eco_fang" },
      to: { kind: "base", slot: "home", gateId: gates[1] }, itemId: "ef_drop_erhound_1",
    });
    state = createRegionLink(state, {
      kind: "logistics", tier: 1, from: { kind: "site", siteId: "eco_swarm" },
      to: { kind: "base", slot: "home", gateId: gates[2] }, itemId: "ef_drop_slimeml_1",
    });
    expect(state.eforge!.region.extractors).toHaveProperty("eco_fang");
    expect(state.eforge!.region.extractors).toHaveProperty("eco_swarm");

    const after = advanceSimulation(state, 600);
    // M7：初始状态新增 3 个据点订单（eforge.orders 纳入哈希），600 步内未到 20 分钟刷新点故订单不变
    expect(normalizedHash(after)).toBe("31509f6a"); // M8 修遗留：EFORGE_PACK_VERSION 0.4.0 → 0.5.0（contentPacks 进状态哈希；前值 0e316b15）

    // 存档 roundtrip：buffers / slotIndex 精确保留，再跑 60 步哈希一致
    const mid = advanceSimulation(state, 137);
    const midExtractor = mid.eforge!.region.extractors.eco_fang;
    expect(midExtractor.slotIndex).toBeGreaterThan(0);
    const raw = exportGame(mid);
    const roundtrip = importGame(raw);
    expect(roundtrip).not.toBeNull();
    expect(roundtrip!.eforge!.region.extractors.eco_fang.buffers).toEqual(midExtractor.buffers);
    expect(roundtrip!.eforge!.region.extractors.eco_fang.slotIndex).toBe(midExtractor.slotIndex);
    expect(roundtrip!.eforge!.region.extractors.eco_fang.progress).toBe(midExtractor.progress);
    expect(normalizedHash(advanceSimulation(roundtrip!, 60))).toBe(normalizedHash(advanceSimulation(mid, 60)));

    // 旧档（无 buffers / slotIndex）：读入后行为等同新档
    const legacyExtractors: Record<string, RegionExtractorState> = {};
    for (const [siteId, extractor] of Object.entries(state.eforge!.region.extractors)) {
      const { buffers: _buffers, slotIndex: _slotIndex, ...rest } = extractor;
      legacyExtractors[siteId] = rest;
    }
    const legacy: GameState = {
      ...state,
      eforge: {
        ...state.eforge!,
        region: { ...state.eforge!.region, extractors: legacyExtractors },
      },
    };
    expect("buffers" in legacy.eforge!.region.extractors.eco_fang).toBe(false);
    const legacyModel = getEforgeRegionNodeReadout(legacy, "eco_fang")!;
    expect(legacyModel.creature!.collector!.slotIndex).toBe(0);
    expect(legacyModel.creature!.buffers).toEqual({});
    expect(normalizedHash(advanceSimulation(legacy, 300))).toBe(normalizedHash(advanceSimulation(state, 300)));
    const legacyRoundtrip = importGame(exportGame(legacy));
    expect(legacyRoundtrip).not.toBeNull();
    expect(normalizedHash(advanceSimulation(legacyRoundtrip!, 300))).toBe(normalizedHash(advanceSimulation(state, 300)));
  });

  /* ────────────────────────── F6 守恒 ────────────────────────── */

  it("F6 守恒：Σbuffers + gate 缓冲 + 基地库存 == 初始 + Σ产出（含拆除返还）", () => {
    const rig = creatureRig({ links: ["ef_drop_erhound_1"] });
    const initial = {
      ef_drop_dog_1: stockOf(rig.state.tray, "ef_drop_dog_1"),
      ef_drop_erhound_1: stockOf(rig.state.tray, "ef_drop_erhound_1"),
      ef_drop_firebat_1: stockOf(rig.state.tray, "ef_drop_firebat_1"),
      ef_iron_part: stockOf(rig.state.tray, "ef_iron_part"),
      ef_amethyst_part: stockOf(rig.state.tray, "ef_amethyst_part"),
      ef_crystal_shell: stockOf(rig.state.tray, "ef_crystal_shell"),
    };
    expect(initial).toEqual({
      ef_drop_dog_1: 0, ef_drop_erhound_1: 0, ef_drop_firebat_1: 0,
      ef_iron_part: 82, ef_amethyst_part: 72, ef_crystal_shell: 100,
    }); // 100 - 8 - 10 铁；100 - 8 - 20 紫晶

    const after = advanceSimulation(rig.state, 300); // 60 槽 = 3 圈
    const extractor = after.eforge!.region.extractors.eco_fang;
    const totals = totalsOf(after, "eco_fang", ["ef_drop_dog_1", "ef_drop_erhound_1", "ef_drop_firebat_1"]);
    expect(totals).toEqual({ ef_drop_dog_1: 36, ef_drop_erhound_1: 18, ef_drop_firebat_1: 6 });
    expect(extractor.buffers).toEqual({ ef_drop_dog_1: 36, ef_drop_firebat_1: 6 }); // 刺鼻干肉 18 已进 gate
    expect(stockOf(after.tray, "ef_drop_dog_1")).toBe(0);
    for (const itemId of ["ef_drop_dog_1", "ef_drop_erhound_1", "ef_drop_firebat_1"]) {
      const inTray = stockOf(after.tray, itemId);
      const inRegion = totals[itemId as keyof typeof totals];
      expect(inTray + inRegion).toBe(initial[itemId as keyof typeof initial] + totals[itemId as keyof typeof totals]);
    }

    // 全部拆除：链接 / 收集器 / 接入港返还 → 基地托盘恢复 初始 + 净产出
    let refunded = after;
    refunded = removeRegionLink(refunded, "link_1");
    refunded = removeRegionLink(refunded, "link_2");
    refunded = removeExtractor(refunded, "eco_fang");
    refunded = removeEntity(refunded, rig.gates[0]);
    expect(stockOf(refunded.tray, "ef_drop_dog_1")).toBe(36);
    expect(stockOf(refunded.tray, "ef_drop_erhound_1")).toBe(18);
    expect(stockOf(refunded.tray, "ef_drop_firebat_1")).toBe(6);
    expect(stockOf(refunded.tray, "ef_iron_part")).toBe(100);
    expect(stockOf(refunded.tray, "ef_amethyst_part")).toBe(100);
    expect(refunded.eforge!.region.links).toEqual([]);
    expect(refunded.eforge!.region.extractors).toEqual({});
  });

  /* ────────────────────────── F7 扣料 / 返还 ────────────────────────── */

  it("F7 扣料/返还：建站从出资基地仓库原子扣料（缺料不改状态）；拆除返还成本与 buffers 内物品", () => {
    // 缺料：铁零件 / 紫晶零件为 0 → 原子失败返回原 state
    const poor = baseRig({ ef_iron_part: 0, ef_amethyst_part: 0, ef_crystal_shell: 100 });
    expect(placeExtractor(poor, "eco_fang", "ef_bio_collector")).toBe(poor);
    // 只能建在 creature 节点；资源点 / 地热口不能放收集器
    const rich = baseRig({ ef_iron_part: 100, ef_amethyst_part: 100, ef_crystal_shell: 100 });
    expect(placeExtractor(rich, "res_originium_1", "ef_bio_collector")).toBe(rich);
    expect(placeExtractor(rich, "eco_fang", "ef_miner")).toBe(rich);

    // 正常建造：8 铁零件 + 8 紫晶零件；写入 buffers {} 与 slotIndex 0
    const built = placeExtractor(rich, "eco_fang", "ef_bio_collector");
    expect(built).not.toBe(rich);
    expect(stockOf(built.tray, "ef_iron_part")).toBe(92);
    expect(stockOf(built.tray, "ef_amethyst_part")).toBe(92);
    expect(stockOf(built.planetTrays.home, "ef_iron_part")).toBe(92);
    expect(built.eforge!.region.extractors.eco_fang).toEqual({
      siteId: "eco_fang",
      buildingId: "ef_bio_collector",
      enabled: true,
      progress: 0,
      buffer: 0,
      buffers: {},
      slotIndex: 0,
    });
    // 每节点 1 座：重复建造原样返回
    expect(placeExtractor(built, "eco_fang", "ef_bio_collector")).toBe(built);

    // 跑出两类未外运物品再拆除：成本 + buffers 内物品按件返还
    let state = place(built, "ef_gate", 300, 0);
    const gateId = gateIdsOf(state)[0];
    state = createRegionLink(state, { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId: "eco_fang" } });
    state = createRegionLink(state, {
      kind: "logistics", tier: 1, from: { kind: "site", siteId: "eco_fang" },
      to: { kind: "base", slot: "home", gateId }, itemId: "ef_drop_dog_1",
    });
    const after = advanceSimulation(state, 100); // 20 槽：兽肉 12 全被搬走；刺鼻干肉 6、异色油脂 2 留在 buffers
    expect(after.eforge!.region.extractors.eco_fang.buffers).toEqual({ ef_drop_erhound_1: 6, ef_drop_firebat_1: 2 });
    const trayBeforeRemove = {
      iron: stockOf(after.tray, "ef_iron_part"),
      amethyst: stockOf(after.tray, "ef_amethyst_part"),
      erhound: stockOf(after.tray, "ef_drop_erhound_1"),
      firebat: stockOf(after.tray, "ef_drop_firebat_1"),
    };
    const removed = removeExtractor(after, "eco_fang");
    expect(removed.eforge!.region.extractors.eco_fang).toBeUndefined();
    expect(stockOf(removed.tray, "ef_iron_part")).toBe(trayBeforeRemove.iron + 8);
    expect(stockOf(removed.tray, "ef_amethyst_part")).toBe(trayBeforeRemove.amethyst + 8);
    expect(stockOf(removed.tray, "ef_drop_erhound_1")).toBe(trayBeforeRemove.erhound + 6);
    expect(stockOf(removed.tray, "ef_drop_firebat_1")).toBe(trayBeforeRemove.firebat + 2);
    // 重复拆除原样返回
    expect(removeExtractor(removed, "eco_fang")).toBe(removed);
  });

  /* ────────────────────────── F8 审计 A1 ────────────────────────── */

  it("F8 审计 A1：白名单 / 不纳入 13 项不相交 / Σslots=20 / 坐标与间距 / source 字段 / ef_bio_collector 引用", () => {
    const zoneItemIds = new Set<string>([
      ...EFORGE_FAUNA_DROPS.map((drop) => drop.id),
      ...EFORGE_WILD_CRITTERS,
    ]);
    expect(EFORGE_FAUNA_DROPS).toHaveLength(23);
    expect(EFORGE_WILD_CRITTERS).toHaveLength(2);
    expect(zoneItemIds.size).toBe(25);
    const itemMap = ITEMS as unknown as Record<string, { name?: string; category?: string } | undefined>;
    const eforgeItemMap = new Map(EFORGE_ITEMS.map((item) => [item.id, item]));
    const eforgeItemIds = new Set(EFORGE_ITEMS.map((item) => item.id));
    for (const itemId of zoneItemIds) {
      expect(itemMap[itemId], `物品表缺少 ${itemId}`).toBeDefined();
      expect(eforgeItemIds.has(itemId)).toBe(true);
      expect(eforgeItemMap.get(itemId)!.category).toBe("生物野获");
      expect(eforgeItemMap.get(itemId)!.name).toBe(itemMap[itemId]!.name);
    }
    for (const drop of EFORGE_FAUNA_DROPS) {
      expect(itemMap[drop.id]!.name).toBe(drop.name);
      expect(drop.wikiSlug).toMatch(/^item_drop_/);
      expect(["P1", "P2"]).toContain(drop.tier);
      expect(["base", "1.1", "1.2", "1.3", "1.5", "agri"]).toContain(drop.version);
      expect(["verified", "derived", "placeholder"]).toContain(drop.source);
    }

    // 与「不纳入 13 项」不相交（M4 起这 7 项作为 PENDING_SOURCE_ITEMS 注册进物品表，供 misc 配方占位输入，但不进聚集区掉落表与主表 244）
    expect(EFORGE_NON_FAUNA_DROP_IDS).toHaveLength(7);
    expect([...EFORGE_NON_FAUNA_DROP_IDS].sort()).toEqual([...EFORGE_PENDING_SOURCE_INPUTS].sort());
    for (const id of EFORGE_NON_FAUNA_DROP_IDS) {
      expect(zoneItemIds.has(id)).toBe(false);
      expect(itemMap[id]).toBeDefined(); // 作为 PENDING_SOURCE_ITEMS 注册进物品表
      expect(EFORGE_ITEMS.some((item) => item.id === id)).toBe(false); // 不进 244 主表
      expect(EFORGE_ITEMS.some((item) => item.category === "野采原生植物" && item.id === id)).toBe(false);
    }

    const nodes = getRegionNodes();
    const techIds = new Set(EFORGE_TECHNOLOGIES.map((tech) => tech.id));
    const zones = getCreatureZones();
    expect(Object.keys(zones).sort()).toEqual(["eco_aroma", "eco_fang", "eco_herd", "eco_ink", "eco_shoal", "eco_swarm"]);
    const creatureNodes = nodes.filter((node) => node.type === "creature");
    expect(creatureNodes).toHaveLength(6);
    // 4 个 M3 可用 + 2 个 P2 锁定
    const unlockedCreatureIds = creatureNodes.filter((node) => !node.requiredTechId).map((node) => node.id).sort();
    expect(unlockedCreatureIds).toEqual(["eco_fang", "eco_herd", "eco_shoal", "eco_swarm"]);
    for (const node of creatureNodes) {
      const zone = zones[node.id];
      expect(zone, `节点 ${node.id} 缺少 CREATURE_ZONES 定义`).toBeDefined();
      expect(zone.nodeId).toBe(node.id);
      expect(["P1", "P2", "P0"]).toContain(zone.tier);
      expect(["base", "1.1", "1.2", "1.3", "1.5", "agri"]).toContain(zone.version);
      expect(["verified", "derived", "placeholder"]).toContain(zone.source);
      expect(zone.source.length).toBeGreaterThan(0);
      if (node.requiredTechId) expect(techIds.has(node.requiredTechId), `锁定聚集区 requiredTechId 不存在：${node.requiredTechId}`).toBe(true);
      // 坐标在 128×80 内、与其它节点间距 ≥ 8 格
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.x).toBeLessThan(128);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeLessThan(80);
      for (const other of nodes) {
        if (other.id === node.id) continue;
        const distance = Math.hypot(other.x - node.x, other.y - node.y);
        expect(distance, `${node.id} 与 ${other.id} 间距 ${distance.toFixed(2)} < 8`).toBeGreaterThanOrEqual(8);
      }
      // 掉落表
      expect(zone.table.length).toBeGreaterThanOrEqual(2);
      const slots = zone.table.reduce((sum, entry) => sum + entry.slots, 0);
      expect(slots).toBe(CREATURE_SLOT_COUNT);
      const expanded = expandCreatureTable(zone);
      expect(expanded).toHaveLength(CREATURE_SLOT_COUNT);
      for (const entry of zone.table) {
        expect(zoneItemIds.has(entry.itemId), `${node.id} 掉落表含白名单外物品：${entry.itemId}`).toBe(true);
        expect(entry.slots).toBeGreaterThan(0);
        expect(expanded.filter((itemId) => itemId === entry.itemId)).toHaveLength(entry.slots);
      }
    }
    // 4 个 M3 区的掉落表精确对齐 §4.2.2
    expect(zones.eco_fang.table).toEqual([
      { itemId: "ef_drop_dog_1", slots: 12 },
      { itemId: "ef_drop_erhound_1", slots: 6 },
      { itemId: "ef_drop_firebat_1", slots: 2 },
    ]);
    expect(zones.eco_swarm.table).toEqual([
      { itemId: "ef_drop_slimeml_1", slots: 11 },
      { itemId: "ef_drop_hsfly_1", slots: 4 },
      { itemId: "ef_drop_hscrane_1", slots: 3 },
      { itemId: "ef_bug_glow", slots: 1 },
      { itemId: "ef_bug_scorch", slots: 1 },
    ]);
    expect(zones.eco_shoal.table).toEqual([
      { itemId: "ef_drop_wgslime_1", slots: 10 },
      { itemId: "ef_drop_wgthorns_1", slots: 5 },
      { itemId: "ef_drop_wgshoal_1", slots: 3 },
      { itemId: "ef_drop_wgabyss_1", slots: 2 },
    ]);
    expect(zones.eco_herd.table).toEqual([
      { itemId: "ef_drop_hshog_1", slots: 6 },
      { itemId: "ef_drop_hstiger_1", slots: 5 },
      { itemId: "ef_drop_hsbear_1", slots: 4 },
      { itemId: "ef_drop_sandb_1", slots: 3 },
      { itemId: "ef_drop_jzogre_1", slots: 1 },
      { itemId: "ef_drop_mimicw_1", slots: 1 },
    ]);

    // ef_bio_collector：规则存在、仅 creature、周期 5 秒、12 件/分、成本 8+8、解锁科技存在
    const rule = getRegionExtractorRule("ef_bio_collector")!;
    expect(rule).toBeDefined();
    expect(rule.accepts).toEqual([{ nodeType: "creature" }]);
    expect(rule.powerDemandKw).toBe(10);
    expect(rule.baseRatePerMin).toBe(12);
    expect(rule.baseCycleSeconds).toBe(5);
    expect(rule.multiItem).toBe(true);
    expect(rule.moduleAllowed).toBe(true);
    expect(rule.cost).toEqual({ ef_iron_part: 8, ef_amethyst_part: 8 });
    expect(rule.requiredTechId).toBe("ef_t_basic");
    expect(techIds.has(rule.requiredTechId!)).toBe(true);
    const basicTech = EFORGE_TECHNOLOGIES.find((tech) => tech.id === "ef_t_basic")!;
    expect(basicTech.unlocks).toContain("ef_bio_collector");
    expect(basicTech.costs).toEqual([]);
    // 锁定聚集区的编码所需科技在科技表中存在
    expect(techIds.has("ef_t_array")).toBe(true);
    expect(techIds.has("ef_t_wuling3")).toBe(true);
    // 初始状态：4 个可用聚集区可建、2 个锁定区不可建
    const initial = createEforgeInitialState();
    expect(getEforgeRegionReadModel(initial).nodes.find((entry) => entry.node.id === "eco_fang")!.unlocked).toBe(true);
    expect(getEforgeRegionReadModel(initial).nodes.find((entry) => entry.node.id === "eco_ink")!.unlocked).toBe(false);
    expect(getEforgeRegionReadModel(initial).alerts.filter((alert) => alert.code === "fauna_locked")).toHaveLength(0);
    expect(getEforgeRegionReadModel(initial).nodes.find((entry) => entry.node.id === "eco_ink")!.lockReason).toContain("需工业计划");
  });

  /* ────────────────────────── F9 性能 ────────────────────────── */

  it("F9 性能：36 节点 / 6 收集器 / 200 采集站条目 区域 phase ≤ 0.5 ms/步（600 步均值）", () => {
    let state = baseRig({ ef_iron_part: 300, ef_amethyst_part: 300, ef_crystal_shell: 100 });
    for (let index = 0; index < 6; index++) state = place(state, "ef_gate", 300 * (index + 1), 0);
    const gates = gateIdsOf(state);
    const unlockedZones = ["eco_fang", "eco_swarm", "eco_shoal", "eco_herd"];
    let gateCursor = 0;
    for (const siteId of unlockedZones) {
      state = placeExtractor(state, siteId, "ef_bio_collector");
      state = createRegionLink(state, { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId } });
      const zone = getCreatureZone(siteId)!;
      state = createRegionLink(state, {
        kind: "logistics", tier: 1, from: { kind: "site", siteId },
        to: { kind: "base", slot: "home", gateId: gates[gateCursor++]! }, itemId: zone.table[0].itemId,
      });
    }
    // 6 收集器：额外注入 2 个锁定区（无有效干线 → 只走循环与 no_link 分支）
    const region = state.eforge!.region;
    const extractors = { ...region.extractors };
    for (const siteId of ["eco_ink", "eco_aroma"]) {
      extractors[siteId] = { siteId, buildingId: "ef_bio_collector", enabled: true, progress: 0, buffer: 0, buffers: {}, slotIndex: 0 };
    }
    // 200 采集站条目：注入 188 条占位采集站（不在节点表中 → 仅 {siteId} 排序 + 节点查找开销）
    for (let index = 0; index < 188; index++) {
      const siteId = `bench_site_${String(index).padStart(3, "0")}`;
      extractors[siteId] = { siteId, buildingId: "ef_miner", enabled: true, progress: 0, buffer: 0 };
    }
    expect(Object.keys(extractors)).toHaveLength(194); // 4 可用收集器 + 2 注入收集器 + 188 占位
    state = { ...state, eforge: { ...state.eforge!, region: { ...region, extractors } } };
    const powerLinkIds = state.eforge!.region.links.filter((link) => link.kind === "power").map((link) => link.id);
    const factors = new Map(powerLinkIds.map((linkId) => [linkId, 1]));
    expect(factors.size).toBe(4);

    const clones = Array.from({ length: 600 }, () => JSON.parse(JSON.stringify(state)) as GameState);
    const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
    let totalMs = 0;
    for (const clone of clones) {
      const startedAt = now();
      runRegionPhase(clone, 1, factors);
      totalMs += now() - startedAt;
    }
    const averageMs = totalMs / clones.length;
    expect(averageMs).toBeLessThanOrEqual(0.5);
    // 实际产出了东西（不是空转）
    const fang = clones[0].eforge!.region.extractors.eco_fang;
    expect(fang.progress + (fang.buffers?.ef_drop_dog_1 ?? 0)).toBeGreaterThan(0);
  });
});
