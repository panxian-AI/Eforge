/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import {
  advanceSimulation,
  getEntityPowerFactor,
  placeBuilding,
  removeEntity,
  setActivePlanet,
  setEntityEnabled,
  setEntityPowerPriority,
  settleCompletedResearchBoundaries,
  selectTechnology,
} from "../engine";
import { getTechnology } from "../content";
import { getEforgeBaseLockReason, getEforgeBaseSlotMax, isEforgeBaseSlotUnlocked } from "./flags";
import { hashGameState, runDeterminismCheck } from "../benchmark";
import { exportGame, importGame } from "../storage";
import {
  EXTRACTOR_BUFFER_CAPACITY,
  allocateEforgePowerLinks,
  computeRegionSiteSupplyFactors,
  createRegionLink,
  getEforgeRegionRules,
  getExtractorCandidates,
  getExtractorLockReason,
  getGeothermalInjectionKw,
  getRegionExtractorRule,
  getRegionLinkTierRule,
  getRegionNode,
  getRegionNodeLockReason,
  getRegionNodes,
  getSiteExtractorDemandKw,
  placeExtractor,
  preparePowerDemands,
  previewRegionLink,
  removeExtractor,
  removeRegionLink,
  resolveLogisticsLink,
  runRegionPhase,
  setExtractorEnabled,
  setExtractorModule,
  setRegionLinkEnabled,
  type RegionLinkRequest,
} from "./region";
import { getEforgeRegionReadModel, getEforgeRegionNodeReadout } from "./regionReadModel";
import { getEforgePowerReadModel } from "./power";
import { getGateBuffer, getGateFreeCapacityForItem, getGateRemovalBlockReason } from "./gates";
import type { BuildingId, FactoryEntity, GameState, TechId } from "../types";

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function place(state: GameState, buildingId: string, x: number, y: number, count = 1): GameState {
  return placeBuilding(withStock(state, buildingId, count), buildingId as BuildingId, { x, y }, count);
}

function withTech(state: GameState, ...techIds: string[]): GameState {
  return {
    ...state,
    research: { ...state.research, completedTechIds: [...new Set([...state.research.completedTechIds, ...(techIds as TechId[])])] },
  };
}

function withTray(state: GameState, items: Record<string, number>): GameState {
  const tray = { ...(state.tray as unknown as Record<string, number>), ...items };
  return {
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
  };
}

/** 直接抬升已解锁基地槽位（跳过科技流程；科技路径由 4c 覆盖）。 */
function withBaseSlots(state: GameState, unlockedBaseSlots: 1 | 2 | 3): GameState {
  return {
    ...state,
    eforge: { ...state.eforge!, region: { ...state.eforge!.region, unlockedBaseSlots } },
  };
}

function stockOf(map: object, itemId: string): number {
  return (map as Record<string, number | undefined>)[itemId] ?? 0;
}

function entityByBuilding(state: GameState, buildingId: string, nth = 0): FactoryEntity {
  return state.entities.filter((entity) => String(entity.buildingId) === buildingId)[nth];
}

function setInputs(state: GameState, entityId: string, inputs: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId ? { ...entity, inputs: { ...inputs } as FactoryEntity["inputs"] } : entity),
  };
}

function setGateOutputs(state: GameState, gateId: string, outputs: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === gateId ? { ...entity, outputs: { ...outputs } as FactoryEntity["outputs"] } : entity),
  };
}

function withExtractorBuffer(state: GameState, siteId: string, buffer: number): GameState {
  return {
    ...state,
    eforge: {
      ...state.eforge!,
      region: {
        ...state.eforge!.region,
        extractors: {
          ...state.eforge!.region.extractors,
          [siteId]: { ...state.eforge!.region.extractors[siteId], buffer },
        },
      },
    },
  };
}

const RICH_TRAY = { ef_iron_part: 100, ef_amethyst_part: 100, ef_crystal_shell: 100 };

function logisticsRequest(siteId: string, gateId: string, tier: 1 | 2 | 3 = 1, itemId?: string): RegionLinkRequest {
  const node = getRegionNode(siteId)!;
  return {
    kind: "logistics",
    tier,
    from: { kind: "site", siteId },
    to: { kind: "base", slot: "home", gateId },
    itemId: itemId ?? node.resource,
  };
}

function powerRequest(siteId: string, tier: 1 | 2 | 3 = 1): RegionLinkRequest {
  return { kind: "power", tier, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId } };
}

interface SiteRigOptions {
  siteId?: string;
  extractor?: string;
  power?: boolean;
  logistics?: boolean;
  tech?: string[];
  tray?: Record<string, number>;
  seed?: number;
}

/** 主基地核心 + 接入港 + 资源点采集站（+ 电力线/物流干线）。 */
function siteRig(options: SiteRigOptions = {}) {
  const siteId = options.siteId ?? "res_originium_1";
  const extractor = options.extractor ?? "ef_miner";
  let state = createEforgeInitialState(options.seed);
  if (options.tech?.length) state = withTech(state, ...options.tech);
  state = withTray(state, { ...RICH_TRAY, ...options.tray });
  state = place(state, "ef_core", 0, 0);
  state = place(state, "ef_gate", 300, 0);
  const gateId = entityByBuilding(state, "ef_gate").id;
  state = placeExtractor(state, siteId, extractor);
  if (options.logistics !== false) state = createRegionLink(state, logisticsRequest(siteId, gateId));
  if (options.power !== false) state = createRegionLink(state, powerRequest(siteId));
  return { state, gateId, siteId };
}

describe("M3 · C10 区域图与资源链接一期（§4.2.9 验收 1–3、5、7–9）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  /* ────────────────────────── 静态数据与解锁 ────────────────────────── */

  it("区域静态数据：128×80 格、36 节点（3 基地 + 3 据点 + 22 资源点 + 2 地热口 + 6 生物聚集区）、9 种采集站、Mk.I–III 档位", () => {
    const rules = getEforgeRegionRules()!;
    expect(rules.widthTiles).toBe(128);
    expect(rules.heightTiles).toBe(80);
    const nodes = getRegionNodes();
    expect(nodes).toHaveLength(36);
    const count = (type: string) => nodes.filter((node) => node.type === type).length;
    expect(count("base")).toBe(3);
    expect(count("outpost")).toBe(3);
    expect(count("resource")).toBe(22);
    expect(count("geothermal")).toBe(2);
    expect(count("creature")).toBe(6);
    expect(rules.extractors).toHaveLength(9);
    expect(rules.linkTiers.map((tier) => `${tier.kind}-${tier.tier}:${tier.capacity}`)).toEqual([
      "logistics-1:120",
      "logistics-2:240",
      "logistics-3:480",
      "power-1:100",
      "power-2:300",
      "power-3:600",
    ]);
    expect(getRegionLinkTierRule("logistics", 1)?.name).toBe("物流干线 Mk.I");
    expect(getRegionLinkTierRule("power", 1)?.name).toBe("电力线 Mk.I");
    expect(getRegionLinkTierRule("logistics", 2)?.requiredTechId).toBe("ef_t_wuling2");
    expect(rules.gate).toMatchObject({ buildingId: "ef_gate", inputBufferSlots: 4, inputBufferPerSlot: 50 });

    const state = createEforgeInitialState();
    // 未开发节点以灰态显示并提示所需工业计划
    expect(getRegionNodeLockReason(state, getRegionNode("res_copper_1")!)).toBe("未解锁：需工业计划「武陵工业·二期」");
    expect(getRegionNodeLockReason(state, getRegionNode("res_acid_1")!)).toBe("未解锁：需工业计划「武陵工业·三期」");
    expect(getRegionNodeLockReason(state, getRegionNode("res_inert_1")!)).toBe("未解锁：需工业计划「气体工业」");
    expect(getRegionNodeLockReason(state, getRegionNode("base_slot_2")!)).toBe("未解锁：需前哨基地");
    expect(getRegionNodeLockReason(state, getRegionNode("res_originium_1")!)).toBeNull();
    expect(getRegionNodeLockReason(state, getRegionNode("outpost_valley")!)).toBeNull();

    // 采集站科技锁
    const candidates = getExtractorCandidates(state, "res_blueiron_1");
    expect(candidates.map((candidate) => candidate.rule.buildingId)).toEqual(["ef_miner2"]);
    expect(candidates[0].lockReason).toBe("未解锁：需工业计划「蓝铁工业」");
    expect(getExtractorLockReason(state, getRegionExtractorRule("ef_geothermal")!)).toBe("未解锁：需工业计划「电力·二期」");
    expect(getExtractorLockReason(state, getRegionExtractorRule("ef_pump")!)).toBeNull();
  });

  /* ────────────────────────── 出资基地仓库：扣料 / 返还 / 原子失败 ────────────────────────── */

  it("建造/拆除从出资基地仓库扣料/返还；缺料与未解锁槽位原子失败返回原 state", () => {
    let state = withTray(place(createEforgeInitialState(), "ef_core", 0, 0), RICH_TRAY);
    expect(stockOf(state.tray, "ef_iron_part")).toBe(100);
    state = place(state, "ef_gate", 300, 0);
    const gateId = entityByBuilding(state, "ef_gate").id;

    // 建采集站：扣 铁零件 ×5（tray 与 planetTrays.home 同步）
    const placed = placeExtractor(state, "res_originium_1", "ef_miner");
    expect(placed).not.toBe(state);
    expect(stockOf(placed.tray, "ef_iron_part")).toBe(95);
    expect(stockOf(placed.planetTrays.home, "ef_iron_part")).toBe(95);
    expect(placed.eforge!.region.extractors.res_originium_1).toEqual({
      siteId: "res_originium_1",
      buildingId: "ef_miner",
      enabled: true,
      progress: 0,
      buffer: 0,
    });
    // 同一资源点不能重复建采集站
    expect(placeExtractor(placed, "res_originium_1", "ef_miner")).toBe(placed);
    // 规则不匹配（电驱矿机不能采蓝铁）→ 原子失败
    expect(placeExtractor(state, "res_blueiron_1", "ef_miner")).toBe(state);
    // 未解锁工业计划的节点 → 原子失败
    const withBlueiron = withTech(state, "ef_t_blueiron");
    const blueiron = placeExtractor(withBlueiron, "res_blueiron_1", "ef_miner2");
    expect(blueiron).not.toBe(withBlueiron);
    expect(blueiron.eforge!.region.extractors.res_blueiron_1.buildingId).toBe("ef_miner2");
    expect(stockOf(blueiron.tray, "ef_iron_part")).toBe(90);
    expect(stockOf(blueiron.tray, "ef_amethyst_part")).toBe(95);
    // 未解锁出资基地 → 原子失败
    expect(placeExtractor(state, "res_originium_1", "ef_miner", "verdant")).toBe(state);

    // 缺料：只给 2 个铁零件 → 失败且状态不变
    const poor = withTray(place(createEforgeInitialState(), "ef_core", 0, 0), { ef_iron_part: 2 });
    expect(placeExtractor(poor, "res_originium_1", "ef_miner")).toBe(poor);
    const poorCandidates = getExtractorCandidates(poor, "res_originium_1");
    const minerCandidate = poorCandidates.find((candidate) => candidate.rule.buildingId === "ef_miner")!;
    expect(minerCandidate.lockReason).toBeNull();
    expect(minerCandidate.missing).toEqual([{ itemId: "ef_iron_part", amount: 5, have: 2, missing: 3 }]);

    // 拆除采集站：全额返还
    const removed = removeExtractor(placed, "res_originium_1");
    expect(stockOf(removed.tray, "ef_iron_part")).toBe(100);
    expect(removed.eforge!.region.extractors.res_originium_1).toBeUndefined();
    expect(removeExtractor(removed, "res_originium_1")).toBe(removed);

    // 链接：缺料原子失败；成功扣料并绑定 gate；拆除返还并解绑
    const noParts = withTray(place(createEforgeInitialState(), "ef_core", 0, 0), { ef_iron_part: 5, ef_amethyst_part: 0, ef_crystal_shell: 0 });
    const noPartsGateState = place(noParts, "ef_gate", 300, 0);
    const noPartsGateId = entityByBuilding(noPartsGateState, "ef_gate").id;
    const blockedPreview = previewRegionLink(noPartsGateState, logisticsRequest("res_originium_1", noPartsGateId));
    expect(blockedPreview.ok).toBe(false);
    expect(blockedPreview.reason).toBe("材料不足：紫晶零件 缺 20");
    expect(blockedPreview.cost).toEqual([{ itemId: "ef_amethyst_part", amount: 20, have: 0, missing: 20 }]);
    expect(createRegionLink(noPartsGateState, logisticsRequest("res_originium_1", noPartsGateId))).toBe(noPartsGateState);
    expect(entityByBuilding(noPartsGateState, "ef_gate").inLinkId).toBeUndefined();

    const linked = createRegionLink(placed, logisticsRequest("res_originium_1", gateId));
    expect(stockOf(linked.tray, "ef_amethyst_part")).toBe(80);
    expect(linked.eforge!.region.links).toHaveLength(1);
    expect(linked.eforge!.region.links[0]).toMatchObject({
      id: "link_1",
      kind: "logistics",
      tier: 1,
      enabled: true,
      itemId: "ef_originium_ore",
      acc: 0,
      from: { kind: "site", siteId: "res_originium_1" },
      to: { kind: "base", slot: "home", gateId },
    });
    expect(linked.entities.find((entity) => entity.id === gateId)!.inLinkId).toBe("link_1");

    const powerLinked = createRegionLink(linked, powerRequest("res_originium_1"));
    expect(stockOf(powerLinked.tray, "ef_iron_part")).toBe(85);
    expect(powerLinked.eforge!.region.links.map((link) => link.id)).toEqual(["link_1", "link_2"]);
    expect(powerLinked.eforge!.region.links[1]).toMatchObject({ id: "link_2", kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId: "res_originium_1" } });

    const removedLink = removeRegionLink(powerLinked, "link_1");
    expect(stockOf(removedLink.tray, "ef_amethyst_part")).toBe(100);
    expect(removedLink.eforge!.region.links.map((link) => link.id)).toEqual(["link_2"]);
    expect(removedLink.entities.find((entity) => entity.id === gateId)!.inLinkId).toBeUndefined();
    expect(removeRegionLink(removedLink, "link_1")).toBe(removedLink);
  });

  /* ────────────────────────── 1. 物流容量 ────────────────────────── */

  it("物流容量（验收 1）：Mk.I 120/min 接 40/min 源矿 → gate 入港 40/min；20/min 节点 20/min；误差 0", () => {
    const { state, gateId } = siteRig();
    expect(getRegionNode("res_originium_1")!.purity).toBe(2);
    const gate = state.entities.find((entity) => entity.id === gateId)!;
    expect(getGateFreeCapacityForItem(gate, "ef_amethyst_ore")).toBe(50);

    const after = advanceSimulation(state, 60);
    const gateAfter = after.entities.find((entity) => entity.id === gateId)!;
    // 纯度 ×2：20/min × 2 = 40/min；60 步（1 秒/步）入港 40 件
    expect(stockOf(gateAfter.outputs, "ef_originium_ore")).toBe(40);
    expect(stockOf(after.tray, "ef_originium_ore")).toBe(120);
    const extractor = after.eforge!.region.extractors.res_originium_1;
    expect(extractor.buffer).toBe(0);
    expect(extractor.progress).toBe(0);
    const link = after.eforge!.region.links.find((candidate) => candidate.kind === "logistics")!;
    expect(link.acc).toBeLessThan(1000); // 未用容量不无限累积（acc 上限 < 1 件）
    expect(link.acc).toBe(999);
    // 60 步均值误差 ≤ 1 件/分
    const meanPerMin = stockOf(gateAfter.outputs, "ef_originium_ore") / 1;
    expect(Math.abs(meanPerMin - 40)).toBeLessThanOrEqual(1);

    // 纯度 ×1 节点：20/min → 60 步 20 件
    const low = siteRig({ siteId: "res_originium_2" });
    const lowAfter = advanceSimulation(low.state, 60);
    expect(stockOf(lowAfter.entities.find((entity) => entity.id === low.gateId)!.outputs, "ef_originium_ore")).toBe(20);
  });

  it("物流容量（验收 1）：Mk.III 480/min 以 8 件/秒整数定点搬运（acc 无漂移）", () => {
    const { state, gateId } = siteRig({ tech: ["ef_t_wuling3"] });
    const tier3Preview = previewRegionLink(state, logisticsRequest("res_originium_1", gateId, 3));
    expect(tier3Preview.ok).toBe(false); // 该 gate 已被 Mk.I 绑定
    expect(tier3Preview.reason).toBe("该接入港已绑定物流干线，请选择其它空闲接入港");

    // 第二个空闲接入港 + Mk.III 干线（480/min）
    let rich = place(state, "ef_gate", 600, 0);
    const gate2Id = entityByBuilding(rich, "ef_gate", 1).id;
    rich = withTray(rich, { ef_iron_part: 100 });
    const preview = previewRegionLink(rich, logisticsRequest("res_originium_1", gate2Id, 3));
    expect(preview.ok).toBe(true);
    expect(preview.capacity).toBe(480);
    expect(preview.cost).toEqual([{ itemId: "ef_iron_part", amount: 40, have: 100, missing: 0 }]);
    rich = createRegionLink(rich, logisticsRequest("res_originium_1", gate2Id, 3));
    expect(stockOf(rich.tray, "ef_iron_part")).toBe(60);

    // 预置采集站缓冲 50 件：每步最多搬 8 件（480/min ÷ 60），acc 精确归零
    let seeded = withExtractorBuffer(rich, "res_originium_1", 50);
    seeded = setRegionLinkEnabled(seeded, "link_1", false); // 只保留 Mk.III 干线
    const after1 = advanceSimulation(seeded, 1);
    expect(stockOf(after1.entities.find((entity) => entity.id === gate2Id)!.outputs, "ef_originium_ore")).toBe(8);
    expect(after1.eforge!.region.links.find((link) => link.kind === "logistics" && link.enabled)!.acc).toBe(0);
    expect(after1.eforge!.region.extractors.res_originium_1.buffer).toBe(42);

    const after3 = advanceSimulation(seeded, 3);
    expect(stockOf(after3.entities.find((entity) => entity.id === gate2Id)!.outputs, "ef_amethyst_ore")).toBe(0);
    expect(stockOf(after3.entities.find((entity) => entity.id === gate2Id)!.outputs, "ef_originium_ore")).toBe(24);
  });

  /* ────────────────────────── 2. 单物品 ────────────────────────── */

  it("单物品（验收 2）：资源点只能运该点资源；链接物品被篡改时停机且不串货", () => {
    const { state, gateId } = siteRig();
    const wrongItem = previewRegionLink(state, logisticsRequest("res_originium_1", gateId, 1, "ef_amethyst_ore"));
    expect(wrongItem.ok).toBe(false);
    expect(wrongItem.reason).toBe("该资源点只能运输源矿点 A的产物");

    const after = advanceSimulation(state, 60);
    const gate = after.entities.find((entity) => entity.id === gateId)!;
    expect(Object.keys(gate.outputs)).toEqual(["ef_originium_ore"]);
    expect(getGateBuffer(gate)).toEqual([{ itemId: "ef_originium_ore", count: 40 }]);

    // 篡改链接物品 → resolveLogisticsLink 返回 null，读模型停机，采集站不再产出
    const tampered: GameState = {
      ...state,
      eforge: {
        ...state.eforge!,
        region: {
          ...state.eforge!.region,
          links: state.eforge!.region.links.map((link) => link.kind === "logistics" ? { ...link, itemId: "ef_amethyst_ore" } : link),
        },
      },
    };
    const tamperedLink = tampered.eforge!.region.links.find((link) => link.kind === "logistics")!;
    expect(resolveLogisticsLink(tampered, tamperedLink)).toBeNull();
    const readout = getEforgeRegionNodeReadout(tampered, "res_originium_1")!;
    expect(readout.logisticsLinks[0].valid).toBe(false);
    expect(readout.logisticsLinks[0].blocked).toBe(true);
    expect(readout.logisticsLinks[0].movedPerMin).toBe(0);
    const tamperedAfter = advanceSimulation(tampered, 10);
    expect(stockOf(tamperedAfter.entities.find((entity) => entity.id === gateId)!.outputs, "ef_amethyst_ore")).toBe(0);
    expect(tamperedAfter.eforge!.region.extractors.res_originium_1.buffer).toBe(0);
  });

  /* ────────────────────────── 3. 回压 ────────────────────────── */

  it("回压（验收 3）：gate 缓冲满 → 干线停 → 采集站缓冲满 buffer_full；清空后恢复", () => {
    const rig = siteRig();
    // 先把接入港的源矿槽堵满 50/50
    let state = setGateOutputs(rig.state, rig.gateId, { ef_originium_ore: 50 });
    let model = getEforgeRegionReadModel(state);
    let homeBase = model.bases.find((base) => base.slot === "home")!;
    expect(homeBase.gates[0].full).toBe(true);
    expect(homeBase.gates[0].bound).toBe(true);
    let nodeReadout = model.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(nodeReadout.logisticsLinks[0].blocked).toBe(true);
    expect(model.alerts.some((alert) => alert.code === "gate_buffer_full")).toBe(true);
    const fullAlert = model.alerts.find((alert) => alert.code === "gate_buffer_full")!;
    expect(fullAlert.message).toContain("接入港缓冲已满");

    // 堵 90 秒：采集站产出 60 件但只能存 50 → buffer 50，status buffer_full
    const blocked = advanceSimulation(state, 90);
    expect(blocked.eforge!.region.extractors.res_originium_1.buffer).toBe(EXTRACTOR_BUFFER_CAPACITY);
    expect(stockOf(blocked.entities.find((entity) => entity.id === rig.gateId)!.outputs, "ef_originium_ore")).toBe(50);
    model = getEforgeRegionReadModel(blocked);
    nodeReadout = model.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(nodeReadout.extractor!.status).toBe("buffer_full");
    expect(nodeReadout.extractor!.statusLabel).toBe("缓冲已满");
    expect(nodeReadout.extractor!.actualRatePerMin).toBe(0);
    expect(nodeReadout.logisticsLinks[0].blocked).toBe(true);
    expect(nodeReadout.logisticsLinks[0].movedPerMin).toBe(0);
    expect(model.alerts.some((alert) => alert.code === "gate_buffer_full")).toBe(true);

    // 清空接入港 → 2 步内恢复搬运，采集站恢复 running
    const cleared = setGateOutputs(blocked, rig.gateId, {});
    const resumed = advanceSimulation(cleared, 2);
    const gateAfter = resumed.entities.find((entity) => entity.id === rig.gateId)!;
    expect(stockOf(gateAfter.outputs, "ef_originium_ore")).toBe(4);
    expect(resumed.eforge!.region.extractors.res_originium_1.buffer).toBeLessThan(EXTRACTOR_BUFFER_CAPACITY);
    model = getEforgeRegionReadModel(resumed);
    nodeReadout = model.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(nodeReadout.extractor!.status).toBe("running");
    expect(nodeReadout.logisticsLinks[0].blocked).toBe(false);
    expect(model.alerts.some((alert) => alert.code === "gate_buffer_full")).toBe(false);
  });

  /* ────────────────────────── 4. 供电 ────────────────────────── */

  it("供电（验收 4）：无电力线不产出并告警“未通电”；建电力线后恢复满速", () => {
    const noPower = siteRig({ power: false });
    expect(noPower.state.eforge!.region.links.filter((link) => link.kind === "power")).toHaveLength(0);
    expect(preparePowerDemands(noPower.state).size).toBe(0);

    let model = getEforgeRegionReadModel(noPower.state);
    let readout = model.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(readout.extractor!.status).toBe("no_power");
    expect(readout.extractor!.statusLabel).toBe("未通电");
    expect(readout.extractor!.supplyFactor).toBe(0);
    expect(readout.extractor!.actualRatePerMin).toBe(0);
    const powerAlert = model.alerts.find((alert) => alert.code === "extractor_no_power")!;
    expect(powerAlert).toBeDefined();
    expect(powerAlert.message).toContain("未通电：源矿点 A");
    expect(powerAlert.message).toContain("在区域图从基地拉一条电力线到该点");

    const dark = advanceSimulation(noPower.state, 30);
    expect(dark.eforge!.region.extractors.res_originium_1.buffer).toBe(0);
    expect(stockOf(dark.entities.find((entity) => entity.id === noPower.gateId)!.outputs, "ef_originium_ore")).toBe(0);

    // 从主基地拉一条电力线（Mk.I 100 kW / 10 铁零件）
    const powered = createRegionLink(noPower.state, powerRequest("res_originium_1"));
    expect(stockOf(powered.tray, "ef_iron_part")).toBe(85);
    const demands = preparePowerDemands(powered);
    expect(demands.get("home")).toEqual({
      exportLinks: [{ id: "link_2", capacityKw: 100, demandKw: 5 }],
      importSupplyKw: 0,
    });
    expect(getSiteExtractorDemandKw(powered, "res_originium_1")).toBe(5);
    model = getEforgeRegionReadModel(powered);
    readout = model.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(readout.extractor!.status).toBe("running");
    expect(readout.extractor!.supplyFactor).toBe(1);
    expect(readout.extractor!.actualRatePerMin).toBe(40);
    expect(model.alerts.some((alert) => alert.code === "extractor_no_power")).toBe(false);
    const lit = advanceSimulation(powered, 60);
    expect(stockOf(lit.entities.find((entity) => entity.id === noPower.gateId)!.outputs, "ef_originium_ore")).toBe(40);
  });

  it("供电（验收 4）：基地缺电 → 外送按优先级 3 先削、采集站按比例降速；关 3 级设备后恢复", () => {
    const rig = siteRig();
    let state = withStock(rig.state, "ef_smelter", 60);
    state = withTray(state, RICH_TRAY);
    // 优先级 1：20 台精炼炉 = 100 kW；优先级 3：40 台精炼炉 = 200 kW；外送 5 kW
    state = place(state, "ef_smelter", 600, 0, 20);
    state = place(state, "ef_smelter", 900, 0, 40);
    const [p1, p3] = state.entities.filter((entity) => String(entity.buildingId) === "ef_smelter");
    state = setEntityPowerPriority(state, p1.id, 1);
    state = setEntityPowerPriority(state, p3.id, 3);
    state = setInputs(state, p1.id, { ef_blueiron_ore: 5000 });
    state = setInputs(state, p3.id, { ef_blueiron_ore: 5000 });

    const demand = preparePowerDemands(state).get("home")!;
    expect(demand.exportLinks).toEqual([{ id: "link_2", capacityKw: 100, demandKw: 5 }]);
    const planWithout = getEforgePowerReadModel(state, "home").plan;
    expect(planWithout.demandKw).toBe(300); // 基地自身负载（外送前）
    const plan = getEforgePowerReadModel(state, "home", demand).plan;
    expect(plan.generationKw).toBe(200);
    expect(plan.demandKw).toBe(305); // 100 + 200 + 外送 5
    const expectedFactor = 100 / 205; // 1 级 100 已占，剩 100 给 3 级 200 + 外送 5
    expect(plan.networks[0].factorByPriority[1]).toBe(1);
    expect(plan.networks[0].factorByPriority[3]).toBeCloseTo(expectedFactor, 4);
    expect(plan.factorByEntity.get(p1.id)).toBe(1);
    expect(plan.factorByEntity.get(p3.id)).toBeCloseTo(expectedFactor, 4);
    expect(plan.exportLinkFactorByLinkId.get("link_2")).toBeCloseTo(expectedFactor, 4);

    // 读模型：外送链接供电比例 = 0.4878 → 采集站按比例降速
    const model = getEforgeRegionReadModel(state);
    expect(model.linkFactors.get("link_2")).toBeCloseTo(expectedFactor, 4);
    expect(model.supplyFactors.get("res_originium_1")).toBeCloseTo(expectedFactor, 4);
    const readout = model.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(readout.extractor!.status).toBe("running");
    expect(readout.extractor!.supplyFactor).toBeCloseTo(expectedFactor, 4);
    expect(readout.extractor!.actualRatePerMin).toBeCloseTo(40 * expectedFactor, 3);
    expect(readout.powerLinks[0].factor).toBeCloseTo(expectedFactor, 4);

    // 6 秒：进度 6×0.4878=2.9268 → 产出 1 件（floor(2.9268/1.5)）
    const stepped = advanceSimulation(state, 6);
    expect(stockOf(stepped.entities.find((entity) => entity.id === rig.gateId)!.outputs, "ef_originium_ore")).toBe(1);
    expect(stepped.eforge!.region.extractors.res_originium_1.progress).toBeCloseTo(6 * expectedFactor - 1.5, 3);
    expect(stepped.eforge!.region.links.find((link) => link.id === "link_1")!.acc).toBeLessThan(1000);
    expect(getEntityPowerFactor(stepped, stepped.entities.find((entity) => entity.id === p1.id)!)).toBe(1);
    expect(getEntityPowerFactor(stepped, stepped.entities.find((entity) => entity.id === p3.id)!)).toBeCloseTo(expectedFactor, 3);

    // 关闭 3 级设备：需求 305 → 105，外送恢复满供，采集站满速
    const freed = setEntityEnabled(state, p3.id, false);
    const freedModel = getEforgeRegionReadModel(freed);
    expect(freedModel.linkFactors.get("link_2")).toBe(1);
    expect(freedModel.supplyFactors.get("res_originium_1")).toBe(1);
    const freedReadout = freedModel.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(freedReadout.extractor!.actualRatePerMin).toBe(40);
    const freedAfter = advanceSimulation(freed, 60);
    expect(stockOf(freedAfter.entities.find((entity) => entity.id === rig.gateId)!.outputs, "ef_originium_ore")).toBe(40);
  });

  /* ────────────────────────── 4b. 地热并网（M8） ────────────────────────── */

  it("供电（验收 4 · M8 地热并网）：地热发电站经电力线注入 importSupplyKw = min(300, 档位容量)；停用/拆链/未解锁归零", () => {
    expect(getExtractorLockReason(createEforgeInitialState(), getRegionExtractorRule("ef_geothermal")!))
      .toBe("未解锁：需工业计划「电力·二期」");
    expect(getGeothermalInjectionKw(createEforgeInitialState(), "geo_1")).toBe(0);

    // 建站：ef_t_power2 + 10 铁零件 + 10 晶壳（主基地核心 + 足够库存）
    let state = withTray(place(createEforgeInitialState(), "ef_core", 0, 0), RICH_TRAY);
    state = withTech(state, "ef_t_power2");
    const before = state;
    state = placeExtractor(state, "geo_1", "ef_geothermal");
    expect(state.eforge!.region.extractors.geo_1.buildingId).toBe("ef_geothermal");
    expect(stockOf(state.tray, "ef_iron_part")).toBe(stockOf(before.tray, "ef_iron_part") - 10);
    expect(getGeothermalInjectionKw(state, "geo_1")).toBe(300);

    // 未接电力线：并网注入 0
    expect(allocateEforgePowerLinks(state).demands.size).toBe(0);
    let model = getEforgeRegionReadModel(state);
    let geoReadout = model.nodes.find((entry) => entry.node.id === "geo_1")!;
    expect(geoReadout.extractor!.status).toBe("idle");
    expect(geoReadout.extractor!.statusLabel).toBe("待机");
    expect(geoReadout.extractor!.powerInjectionKw).toBe(300);
    expect(geoReadout.extractor!.injectionKw).toBe(0);
    expect(model.alerts.some((alert) => alert.code === "extractor_no_power")).toBe(false);

    // 接一条 Mk.I 电力线（100 kW）到主基地：注入封顶 100 kW
    const geoRequest = (tier: 1 | 2 | 3): RegionLinkRequest => ({
      kind: "power", tier, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId: "geo_1" },
    });
    let linked = createRegionLink(state, geoRequest(1));
    let alloc = allocateEforgePowerLinks(linked);
    const linkId = linked.eforge!.region.links[linked.eforge!.region.links.length - 1].id;
    expect(alloc.demands.get("home")).toEqual({ exportLinks: [], importSupplyKw: 100 });
    expect(alloc.geothermalLinks.get(linkId)).toEqual({ basePlanetId: "home", capacityKw: 100, injectionKw: 100 });
    expect(getEforgePowerReadModel(linked, "home", alloc.demands.get("home")).plan.generationKw).toBe(300);

    model = getEforgeRegionReadModel(linked);
    geoReadout = model.nodes.find((entry) => entry.node.id === "geo_1")!;
    expect(geoReadout.extractor!.status).toBe("grid_tie");
    expect(geoReadout.extractor!.statusLabel).toBe("并网中");
    expect(geoReadout.extractor!.injectionKw).toBe(100);
    expect(geoReadout.powerLinks[0].factor).toBe(1);
    expect(geoReadout.powerLinks[0].injectionKw).toBe(100);
    expect(geoReadout.logisticsLinks).toEqual([]);
    expect(model.alerts.some((alert) => alert.code === "extractor_no_power")).toBe(false);
    expect(model.alerts.some((alert) => alert.code === "fauna_no_link")).toBe(false);

    // 主基地核心在网：advanceSimulation 后电网总发电 = 200（核心）+ 100（并网注入）
    const stepped = advanceSimulation(linked, 1);
    expect(stepped.planetMetrics.home.generationKw).toBe(300);
    expect(stepped.powerGridMetrics.home["grid-a"].generationKw).toBe(300);

    // 停用地热站：注入归零、demands 为空、状态 disabled
    const disabled = setExtractorEnabled(linked, "geo_1", false);
    expect(getGeothermalInjectionKw(disabled, "geo_1")).toBe(0);
    expect(allocateEforgePowerLinks(disabled).demands.size).toBe(0);
    expect(allocateEforgePowerLinks(disabled).geothermalLinks.size).toBe(0);
    const disabledReadout = getEforgeRegionReadModel(disabled).nodes.find((entry) => entry.node.id === "geo_1")!;
    expect(disabledReadout.extractor!.status).toBe("disabled");
    expect(disabledReadout.extractor!.injectionKw).toBe(0);
    expect(disabledReadout.powerLinks[0].factor).toBe(0);

    // 重新启用（采集站 + 链接）+ 升到 Mk.II（300 kW）：注入 300 kW
    const tier2 = createRegionLink(setRegionLinkEnabled(setExtractorEnabled(disabled, "geo_1", true), linkId, true), geoRequest(2));
    expect(tier2.eforge!.region.links.filter((link) => link.kind === "power")).toHaveLength(2);
    // 第一条链接（Mk.I）先按链接 id 顺序分配 100，第二条 Mk.II 分到剩余 200
    const alloc2 = allocateEforgePowerLinks(tier2);
    expect(alloc2.demands.get("home")).toEqual({ exportLinks: [], importSupplyKw: 300 });
    expect(alloc2.geothermalLinks.size).toBe(2);
    expect(Array.from(alloc2.geothermalLinks.values()).map((entry) => entry.injectionKw).sort((a, b) => a - b)).toEqual([100, 200]);
    expect(getEforgeRegionReadModel(tier2).nodes.find((entry) => entry.node.id === "geo_1")!.extractor!.injectionKw).toBe(300);

    // 单条 Mk.II 300 kW 即满额 300
    let solo = setRegionLinkEnabled(linked, linkId, false);
    solo = createRegionLink(solo, geoRequest(2));
    const soloLink = solo.eforge!.region.links[solo.eforge!.region.links.length - 1].id;
    expect(allocateEforgePowerLinks(solo).geothermalLinks.get(soloLink)).toEqual({ basePlanetId: "home", capacityKw: 300, injectionKw: 300 });

    // 拆链后归零
    const removed = removeRegionLink(solo, soloLink);
    expect(allocateEforgePowerLinks(removed).demands.size).toBe(0);
  });

  it("供电（验收 4 · M8 地热并网）：外送负载优先级 3 先削（并网注入折入 constantGeneration，不影响优先级）；地热口与外送共存", () => {
    // 主基地核心 200 kW；20 台精炼炉优先级 1（100 kW）+ 40 台精炼炉优先级 3（200 kW）+ 外送 5 kW + 地热注入 100 kW
    const rig = siteRig();
    let state = withStock(rig.state, "ef_smelter", 60);
    state = withStock(state, "ef_geothermal", 1);
    state = withTech(state, "ef_t_power2");
    state = withTray(state, RICH_TRAY);
    state = placeExtractor(state, "geo_1", "ef_geothermal");
    state = createRegionLink(state, { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId: "geo_1" } });
    const smeltersBefore = state.entities.filter((entity) => String(entity.buildingId) === "ef_smelter").length;
    // 优先级 1：20 台精炼炉 = 100 kW；优先级 3：40 台精炼炉 = 200 kW；外送 5 kW
    state = place(state, "ef_smelter", 600, 0, 20);
    state = place(state, "ef_smelter", 900, 0, 40);
    const smelters = state.entities.filter((entity) => String(entity.buildingId) === "ef_smelter");
    expect(smelters.length).toBeGreaterThanOrEqual(smeltersBefore + 2);
    const p1 = smelters[smeltersBefore];
    const p3 = smelters[smelters.length - 1];
    state = setEntityPowerPriority(state, p1.id, 1);
    state = setEntityPowerPriority(state, p3.id, 3);
    state = setInputs(state, p1.id, { ef_blueiron_ore: 5000 });
    state = setInputs(state, p3.id, { ef_blueiron_ore: 5000 });

    const demand = preparePowerDemands(state).get("home")!;
    expect(demand.exportLinks).toEqual([{ id: "link_2", capacityKw: 100, demandKw: 5 }]);
    expect(demand.importSupplyKw).toBe(100);
    const plan = getEforgePowerReadModel(state, "home", demand).plan;
    // 发电 = 核心 200 + 并网 100 = 300；需求 = 100 + 200 + 外送 5 = 305
    expect(plan.generationKw).toBe(300);
    expect(plan.demandKw).toBe(305);
    // 优先级 1 满供 100；剩 200 给优先级 3（200）+ 外送 5 → 200/205
    const expectedFactor = 200 / 205;
    expect(plan.networks[0].factorByPriority[1]).toBe(1);
    expect(plan.networks[0].factorByPriority[3]).toBeCloseTo(expectedFactor, 4);
    expect(plan.factorByEntity.get(p1.id)).toBe(1);
    expect(plan.factorByEntity.get(p3.id)).toBeCloseTo(expectedFactor, 4);
    expect(plan.exportLinkFactorByLinkId.get("link_2")).toBeCloseTo(expectedFactor, 4);

    const model = getEforgeRegionReadModel(state);
    expect(model.supplyFactors.get("res_originium_1")).toBeCloseTo(expectedFactor, 4);
    // 并网链接不进外送负载表，地热站读数仍为并网中
    const geoReadout = model.nodes.find((entry) => entry.node.id === "geo_1")!;
    expect(geoReadout.extractor!.status).toBe("grid_tie");
    expect(geoReadout.extractor!.injectionKw).toBe(100);
    expect(model.alerts.some((alert) => alert.code === "extractor_no_power")).toBe(false);

    // 实际模拟 1 秒：并网注入提高 factor
    const stepped = advanceSimulation(state, 1);
    expect(getEntityPowerFactor(stepped, stepped.entities.find((entity) => entity.id === p3.id)!)).toBeCloseTo(expectedFactor, 4);
  });

  /* ────────────────────────── 4c. 多基地（M8） ────────────────────────── */

  it("多基地（M8）：unlockedBaseSlots=2 解锁 verdant；基地间电网与负载隔离；ef_t_outpost 保底解锁到 2；多基地只跑已解锁槽位", () => {
    // 主基地：核心 + 采集站 + 外送负载（5 kW），资源点无电力线（缺电）
    const rig = siteRig({ power: false });
    const homeBefore = preparePowerDemands(rig.state).size;
    expect(homeBefore).toBe(0);

    // 完成前哨基地科技（模拟 selectTechnology + 进度结算 → completeTechnology 保底 unlockedBaseSlots=2）
    const outpostTech = getTechnology("ef_t_outpost" as TechId)!;
    let researching = withTech(rig.state, ...outpostTech.prerequisites as string[]);
    researching = selectTechnology(researching, "ef_t_outpost" as TechId);
    expect(researching.research.selectedTechId).toBe("ef_t_outpost");
    const progress: Record<string, number> = {};
    for (const cost of outpostTech.costs) progress[cost.itemId] = cost.amount;
    researching = { ...researching, research: { ...researching.research, progressByTech: { ...researching.research.progressByTech, ["ef_t_outpost" as TechId]: progress } } };
    const settled = settleCompletedResearchBoundaries(researching);
    expect(settled.research.completedTechIds).toContain("ef_t_outpost");
    expect(settled.eforge!.region.unlockedBaseSlots).toBe(2);
    expect(isEforgeBaseSlotUnlocked(settled, "verdant")).toBe(true);
    expect(isEforgeBaseSlotUnlocked(settled, "prairie")).toBe(false);
    expect(getEforgeBaseSlotMax(settled)).toBe(2);
    expect(getEforgeBaseLockReason(settled, "verdant")).toBeNull();
    expect(getEforgeBaseLockReason(settled, "prairie")).toBe("未解锁：需前哨基地");

    // 幂等：再次调用 completeTechnology 边界不降级
    expect(settleCompletedResearchBoundaries(settled)).toBe(settled);

    // 在 verdant 建第二座核心（200 kW）+ 接入港；主基地停电不影响 verdant 电网
    let twoBases = withTray(settled, RICH_TRAY);
    expect(twoBases.entities.filter((entity) => String(entity.buildingId) === "ef_core")).toHaveLength(1);
    twoBases = setActivePlanet(twoBases, "verdant");
    twoBases = place(twoBases, "ef_core", 0, 0);
    twoBases = place(twoBases, "ef_gate", 300, 0);
    twoBases = setActivePlanet(twoBases, "home");
    expect(twoBases.entities.filter((entity) => String(entity.buildingId) === "ef_core")).toHaveLength(2);
    expect(twoBases.entities.filter((entity) => entity.planetId === "verdant")).toHaveLength(2);

    // 每个基地拿到自己的 demands：home 无外送/并网，verdant 也无
    expect(preparePowerDemands(twoBases).size).toBe(0);
    const readModel = getEforgeRegionReadModel(twoBases);
    expect(readModel.bases.map((base) => [base.slot, base.unlocked])).toEqual([["home", true], ["verdant", true], ["prairie", false]]);
    expect(readModel.bases.find((base) => base.slot === "verdant")!.totalGates).toBe(1);

    // home 的采集站缺电告警不波及 verdant；两个基地都有各自的核心发电
    const stepped = advanceSimulation(twoBases, 1);
    expect(stepped.planetMetrics.home.generationKw).toBe(200);
    expect(stepped.planetMetrics.verdant.generationKw).toBe(200);
    // 无实体星球（未解锁的 prairie / 上游 legacy 星球）不被跑：metrics 保持初始值而非每步重写
    expect(stepped.planetMetrics.prairie.generationKw).toBe(createEforgeInitialState().planetMetrics.prairie.generationKw);
    expect(stepped.planetMetrics.ashen.generationKw).toBe(createEforgeInitialState().planetMetrics.ashen.generationKw);
  });

  /* ────────────────────────── 4d. 基地↔基地链接（M8） ────────────────────────── */

  it("基地↔基地（M8）：两端各占空闲接入港、出港缓冲 1 槽 ≤50、40/min 调拨、删除拦截、告警与电力线", () => {
    // 主基地 + 前哨一号（verdant）各一座核心 + 一座接入港
    let state = withTray(createEforgeInitialState(), RICH_TRAY);
    state = withBaseSlots(state, 2);
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    const homeGateId = entityByBuilding(state, "ef_gate").id;
    state = setActivePlanet(state, "verdant");
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    state = setActivePlanet(state, "home");
    const verdantGateId = state.entities.filter((entity) => entity.planetId === "verdant" && String(entity.buildingId) === "ef_gate")[0].id;

    // ── 预览校验 ──
    const baseBase = (over: Partial<RegionLinkRequest> = {}): RegionLinkRequest => ({
      kind: "logistics",
      tier: 1,
      from: { kind: "base", slot: "home", gateId: homeGateId },
      to: { kind: "base", slot: "verdant", gateId: verdantGateId },
      itemId: "ef_iron_part",
      ...over,
    });
    expect(previewRegionLink(state, baseBase()).ok).toBe(true);
    expect(previewRegionLink(state, baseBase({ from: { kind: "base", slot: "home", gateId: homeGateId }, to: { kind: "base", slot: "home", gateId: homeGateId } })).reason)
      .toBe("基地↔基地干线需连接两个不同的基地");
    expect(previewRegionLink(state, baseBase({ itemId: undefined })).reason).toBe("请选择基地↔基地调拨的物品");
    expect(previewRegionLink(state, baseBase({ from: { kind: "base", slot: "home" } })).reason).toBe("请选择源基地的出港接入港");
    expect(previewRegionLink(state, baseBase({ to: { kind: "base", slot: "verdant" } })).reason).toBe("请选择目标基地的入港接入港");
    // 归属错误：把对方基地的接入港填到自己这一侧（需要第三座 gate 才能避开「共用同一座」拦截）
    state = place(state, "ef_gate", 600, 0);
    const homeGate2Id = state.entities.filter((entity) => entity.planetId === "home" && String(entity.buildingId) === "ef_gate")[1].id;
    expect(previewRegionLink(state, baseBase({ from: { kind: "base", slot: "home", gateId: verdantGateId }, to: { kind: "base", slot: "verdant", gateId: homeGate2Id } })).reason)
      .toBe("源基地接入港不存在或不属于该基地");
    expect(previewRegionLink(state, baseBase({ to: { kind: "base", slot: "verdant", gateId: homeGate2Id } })).reason)
      .toBe("目标基地接入港不存在或不属于该基地");

    // ── 建链：两端各绑一座 gate（源 outLinkId / 目标 inLinkId） ──
    state = createRegionLink(state, baseBase());
    const link = state.eforge!.region.links.find((entry) => entry.from.kind === "base" && entry.to.kind === "base")!;
    expect(link.itemId).toBe("ef_iron_part");
    expect(link.acc).toBe(0);
    const homeGate = () => state.entities.find((entity) => entity.id === homeGateId)!;
    const verdantGate = () => state.entities.find((entity) => entity.id === verdantGateId)!;
    expect(homeGate().outLinkId).toBe(link.id);
    expect(homeGate().inLinkId).toBeUndefined();
    expect(verdantGate().inLinkId).toBe(link.id);
    expect(verdantGate().outLinkId).toBeUndefined();

    // 两端都已占用 → 再建一条同 gate 的链接被拦
    expect(previewRegionLink(state, baseBase({ itemId: "ef_amethyst_part" })).reason)
      .toBe("该接入港已绑定物流干线，请选择其它空闲接入港");

    // ── 出港缓冲（entity.inputs，1 槽 ≤ 50） → 目标入港缓冲（outputs，4 槽×50） ──
    state = setInputs(state, homeGateId, { ef_iron_part: 40 });
    runRegionPhase(state, 60);
    // 档位 120/min，但源端只有 40 件：一分钟搬完 40 件（≈40/min）
    expect(stockOf(state.entities.find((entity) => entity.id === homeGateId)!.inputs, "ef_iron_part")).toBe(0);
    expect(stockOf(state.entities.find((entity) => entity.id === verdantGateId)!.outputs, "ef_iron_part")).toBe(40);

    // 满速：清空目标入港缓冲，源端放 200 件，20 秒按 120/min 搬 40 件
    state = setGateOutputs(state, verdantGateId, {});
    state = setInputs(state, homeGateId, { ef_iron_part: 200 });
    runRegionPhase(state, 20);
    expect(stockOf(state.entities.find((entity) => entity.id === homeGateId)!.inputs, "ef_iron_part")).toBe(160);
    expect(stockOf(state.entities.find((entity) => entity.id === verdantGateId)!.outputs, "ef_iron_part")).toBe(40);

    // ── 读模型：baseLinks 两端各挂一份，读数按 linkId 唯一 ──
    const model = getEforgeRegionReadModel(state);
    const homeReadout = model.bases.find((base) => base.slot === "home")!;
    const verdantReadout = model.bases.find((base) => base.slot === "verdant")!;
    expect(homeReadout.baseLinks.map((entry) => entry.link.id)).toContain(link.id);
    expect(verdantReadout.baseLinks.map((entry) => entry.link.id)).toContain(link.id);
    const baseLinkReadout = homeReadout.baseLinks.find((entry) => entry.link.id === link.id)!;
    expect(baseLinkReadout.capacity).toBe(120);
    expect(baseLinkReadout.sourceGateId).toBe(homeGateId);
    expect(baseLinkReadout.targetGateId).toBe(verdantGateId);
    expect(baseLinkReadout.valid).toBe(true);

    // ── 出港缓冲满告警（1 槽 50） ──
    let fullState = setInputs(state, homeGateId, { ef_iron_part: 50 });
    const fullModel = getEforgeRegionReadModel(fullState);
    const fullAlert = fullModel.alerts.find((alert) => alert.code === "gate_out_buffer_full")!;
    expect(fullAlert).toBeDefined();
    expect(fullAlert.message).toContain("出港缓冲已满");
    expect(fullAlert.message).toContain("50/50");
    expect(fullModel.bases.find((base) => base.slot === "home")!.gates[0].outFull).toBe(true);

    // ── 删除已绑定的接入港被拦截（两端各一条） ──
    expect(getGateRemovalBlockReason(fullState, homeGateId))
      .toContain("主基地");
    expect(getGateRemovalBlockReason(fullState, verdantGateId))
      .toContain("前哨一号");
    expect(removeEntity(fullState, homeGateId)).toBe(fullState);
    expect(removeEntity(fullState, verdantGateId)).toBe(fullState);

    // ── 目标 gate 缺失 → missing_gate；删链后两端解绑 ──
    let brokenState: GameState = {
      ...fullState,
      entities: fullState.entities.filter((entity) => entity.id !== verdantGateId),
    };
    const brokenModel = getEforgeRegionReadModel(brokenState);
    const missingAlerts = brokenModel.alerts.filter((alert) => alert.code === "missing_gate");
    expect(missingAlerts).toHaveLength(1);
    expect(missingAlerts[0].message).toContain("主基地 → 前哨一号");
    expect(brokenModel.bases.find((base) => base.slot === "home")!.baseLinks[0].valid).toBe(false);

    const unlinked = removeRegionLink(fullState, link.id);
    expect(unlinked.eforge!.region.links.some((entry) => entry.id === link.id)).toBe(false);
    expect(unlinked.entities.find((entity) => entity.id === homeGateId)!.outLinkId).toBeUndefined();
    expect(unlinked.entities.find((entity) => entity.id === verdantGateId)!.inLinkId).toBeUndefined();
    // 拆链后出港缓冲货物仍在（由玩家处理），但不再搬运
    runRegionPhase(unlinked, 60);
    expect(stockOf(unlinked.entities.find((entity) => entity.id === homeGateId)!.inputs, "ef_iron_part")).toBe(50);

    // ── 基地↔基地电力线：源基地优先级 3 外送、目标基地并网注入 ──
    // home 加一台 3 级负载把电吃紧：先建一条基地↔基地电力线，确认不占 gate
    let powerState = createRegionLink(state, {
      kind: "power",
      tier: 1,
      from: { kind: "base", slot: "home" },
      to: { kind: "base", slot: "verdant" },
    });
    const powerLink = powerState.eforge!.region.links.find((entry) => entry.kind === "power" && entry.from.kind === "base" && entry.to.kind === "base")!;
    expect(powerLink).toBeDefined();
    // 不占 gate：两座 gate 的绑定仍是那条物流干线
    expect(powerState.entities.find((entity) => entity.id === homeGateId)!.outLinkId).toBe(link.id);
    expect(powerState.entities.find((entity) => entity.id === verdantGateId)!.inLinkId).toBe(link.id);

    // 目标基地无缺口（自身 200 kW 发电 ≥ 需求）→ 不产生外送需求
    expect(allocateEforgePowerLinks(powerState).baseLinks.has(powerLink.id)).toBe(false);
    const noDeficit = preparePowerDemands(powerState);
    expect(noDeficit.get("home")?.exportLinks ?? []).toHaveLength(0);

    // verdant 加一排精炼炉（每台 5 kW，敞开输入后计需求）超过 200 kW 核心发电 → 出现缺口，home 开始外送
    powerState = setActivePlanet(powerState, "verdant");
    powerState = place(powerState, "ef_smelter", 400, 0, 50);
    powerState = setActivePlanet(powerState, "home");
    // 给这些精炼炉喂原料，使 machineWantsPower 为真（否则待机需求为 0）
    powerState = {
      ...powerState,
      entities: powerState.entities.map((entity) =>
        entity.planetId === "verdant" && String(entity.buildingId) === "ef_smelter"
          ? { ...entity, inputs: { ...entity.inputs, ef_blueiron_ore: 200 } as FactoryEntity["inputs"] }
          : entity),
    };
    const allocations = allocateEforgePowerLinks(powerState);
    const powerAllocation = allocations.baseLinks.get(powerLink.id)!;
    expect(powerAllocation).toBeDefined();
    expect(powerAllocation.sourceSlot).toBe("home");
    expect(powerAllocation.targetSlot).toBe("verdant");
    expect(powerAllocation.demandKw).toBeGreaterThan(0);
    expect(powerAllocation.demandKw).toBeLessThanOrEqual(100);
    expect(allocations.demands.get("home")!.exportLinks.some((entry) => entry.id === powerLink.id)).toBe(true);
    expect(allocations.demands.get("verdant")!.importSupplyKw).toBeCloseTo(powerAllocation.injectionKw, 6);
  });

  /* ────────────────────────── 5. 嵌合校验 ────────────────────────── */

  it("嵌合（验收 5）：链接预览/绑定/空闲接入港/重复绑定/解绑；删除已绑定接入港被拦截", () => {
    let state = withTray(place(createEforgeInitialState(), "ef_core", 0, 0), RICH_TRAY);
    state = place(state, "ef_gate", 300, 0);
    const gateId = entityByBuilding(state, "ef_gate").id;
    state = placeExtractor(state, "res_originium_1", "ef_miner");

    // 未选接入港 / 不存在的接入港
    const noGate: RegionLinkRequest = { kind: "logistics", tier: 1, from: { kind: "site", siteId: "res_originium_1" }, to: { kind: "base", slot: "home" } };
    expect(previewRegionLink(state, noGate).reason).toBe("请选择基地端的空闲接入港");
    const ghostGate: RegionLinkRequest = { ...noGate, to: { kind: "base", slot: "home", gateId: "entity_missing" } };
    expect(previewRegionLink(state, ghostGate).reason).toBe("接入港不存在或不属于该基地");
    // 方向错误（基地 → 资源点）与目标不是资源点
    const reversed: RegionLinkRequest = { kind: "logistics", tier: 1, from: { kind: "base", slot: "home", gateId }, to: { kind: "site", siteId: "res_originium_1" } };
    expect(previewRegionLink(state, reversed).ok).toBe(false);
    const toOutpost: RegionLinkRequest = { kind: "logistics", tier: 1, from: { kind: "site", siteId: "outpost_valley" }, to: { kind: "base", slot: "home", gateId } };
    expect(previewRegionLink(state, toOutpost).reason).toBe("只能在资源点或生物聚集区建立物流干线");

    // 正常预览：距离/在途/容量/成本
    const request = logisticsRequest("res_originium_1", gateId);
    const preview = previewRegionLink(state, request);
    expect(preview).toMatchObject({
      ok: true,
      fundingSlot: "home",
      capacity: 120,
      distanceTiles: 17.09,
      etaSeconds: 1.82,
      gateId,
    });
    expect(preview.cost).toEqual([{ itemId: "ef_amethyst_part", amount: 20, have: 100, missing: 0 }]);
    expect(Math.hypot(24 - 40, 34 - 40)).toBeCloseTo(17.088, 3);

    // 档位科技锁：Mk.II 需武陵工业·二期
    const lockedTier = previewRegionLink(state, logisticsRequest("res_originium_1", gateId, 2));
    expect(lockedTier.ok).toBe(false);
    expect(lockedTier.reason).toBe("未解锁：需工业计划「武陵工业·二期」");
    expect(lockedTier.capacity).toBe(240);
    // 未解锁资源点
    const lockedSite = previewRegionLink(state, logisticsRequest("res_copper_1", gateId));
    expect(lockedSite.ok).toBe(false);
    expect(lockedSite.reason).toBe("未解锁：需工业计划「武陵工业·二期」");

    // 创建后 gate 绑定 link_1；再次绑定同 gate 被拒且不改状态
    state = createRegionLink(state, request);
    expect(state.eforge!.region.links[0].id).toBe("link_1");
    expect(entityByBuilding(state, "ef_gate").inLinkId).toBe("link_1");
    const duplicate = previewRegionLink(state, request);
    expect(duplicate.ok).toBe(false);
    expect(duplicate.reason).toBe("该接入港已绑定物流干线，请选择其它空闲接入港");
    expect(createRegionLink(state, request)).toBe(state);

    // 删除拦截
    const blockedRemoval = removeEntity(state, gateId);
    expect(blockedRemoval).toBe(state);
    expect(state.entities.some((entity) => entity.id === gateId)).toBe(true);

    // 第二座接入港 → 可绑定 link_2
    const twoGates = place(state, "ef_gate", 600, 0);
    const gate2Id = entityByBuilding(twoGates, "ef_gate", 1).id;
    const second = createRegionLink(twoGates, logisticsRequest("res_amethyst_1", gate2Id));
    expect(second.eforge!.region.links.map((link) => link.id)).toEqual(["link_1", "link_2"]);
    expect(entityByBuilding(second, "ef_gate", 1).inLinkId).toBe("link_2");

    // 区域读模型：空闲接入港计数与 no_free_gate 告警
    const model = getEforgeRegionReadModel(second);
    const home = model.bases.find((base) => base.slot === "home")!;
    expect(home.totalGates).toBe(2);
    expect(home.freeGateCount).toBe(0);
    expect(home.gates.every((gate) => gate.bound)).toBe(true);
    expect(model.alerts.some((alert) => alert.code === "no_free_gate")).toBe(true);
    const noFree = model.alerts.find((alert) => alert.code === "no_free_gate")!;
    expect(noFree.message).toContain("主基地没有空闲的接入港");

    // 解绑 link_1 后：gate 可删、空闲接入港 +1、告警消失
    const unbound = removeRegionLink(second, "link_1");
    expect(stockOf(unbound.tray, "ef_amethyst_part")).toBe(80);
    expect(unbound.entities.find((entity) => entity.id === gateId)!.inLinkId).toBeUndefined();
    const model2 = getEforgeRegionReadModel(unbound);
    expect(model2.bases.find((base) => base.slot === "home")!.freeGateCount).toBe(1);
    expect(model2.alerts.some((alert) => alert.code === "no_free_gate")).toBe(false);
    const removedGate = removeEntity(unbound, gateId);
    expect(removedGate.entities.some((entity) => entity.id === gateId)).toBe(false);
    expect(removedGate.construction.ef_gate).toBe(1); // 另一座接入港仍在场
  });

  it("嵌合（验收 5）：链接引用不存在的接入港 → missing_gate 报错并停机", () => {
    const rig = siteRig();
    const corrupted: GameState = { ...rig.state, entities: rig.state.entities.filter((entity) => entity.id !== rig.gateId) };
    const link = corrupted.eforge!.region.links.find((candidate) => candidate.kind === "logistics")!;
    expect(resolveLogisticsLink(corrupted, link)).toBeNull();

    const model = getEforgeRegionReadModel(corrupted);
    const alert = model.alerts.find((candidate) => candidate.code === "missing_gate")!;
    expect(alert).toBeDefined();
    expect(alert.severity).toBe("error");
    expect(alert.linkId).toBe("link_1");
    expect(alert.message).toContain("链接引用了不存在的接入港，已停机");
    const readout = model.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(readout.logisticsLinks[0].valid).toBe(false);
    expect(readout.logisticsLinks[0].blocked).toBe(true);
    expect(readout.logisticsLinks[0].movedPerMin).toBe(0);

    const after = advanceSimulation(corrupted, 10);
    expect(after.eforge!.region.extractors.res_originium_1.buffer).toBe(0);
  });

  it("区域告警（4 条）：link_full（源产出超过干线容量）与启停开关", () => {
    const rig = siteRig();
    // 合成场景：临时把 Mk.I 容量压到 30/min（< 源 40/min）以验证 link_full 告警路径
    const rules = getEforgeRegionRules()!;
    const tier1 = rules.linkTiers.find((rule) => rule.kind === "logistics" && rule.tier === 1)!;
    const originalCapacity = tier1.capacity;
    try {
      tier1.capacity = 30;
      const model = getEforgeRegionReadModel(rig.state);
      const alert = model.alerts.find((candidate) => candidate.code === "link_full")!;
      expect(alert).toBeDefined();
      expect(alert.severity).toBe("warning");
      expect(alert.linkId).toBe("link_1");
      expect(alert.message).toContain("干线已满：源矿点 A → 主基地");
      expect(alert.message).toContain("30/30 每分钟");
      const readout = model.nodes.find((entry) => entry.node.id === "res_originium_1")!;
      expect(readout.logisticsLinks[0].utilization).toBe(1);
    } finally {
      tier1.capacity = originalCapacity;
    }

    // 停用物流干线：采集站不产出（no_link）
    let disabledLink = setRegionLinkEnabled(rig.state, "link_1", false);
    expect(disabledLink).not.toBe(rig.state);
    expect(setRegionLinkEnabled(disabledLink, "link_1", false)).toBe(disabledLink);
    const offModel = getEforgeRegionReadModel(disabledLink);
    const offReadout = offModel.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(offReadout.extractor!.status).toBe("no_link");
    expect(offReadout.extractor!.statusLabel).toBe("未接物流干线");
    expect(offReadout.logisticsLinks[0].valid).toBe(false);
    expect(advanceSimulation(disabledLink, 10).eforge!.region.extractors.res_originium_1.buffer).toBe(0);

    // 停用采集站：disabled，不产出
    const disabledExtractor = setExtractorEnabled(rig.state, "res_originium_1", false);
    expect(disabledExtractor).not.toBe(rig.state);
    expect(setExtractorEnabled(disabledExtractor, "res_originium_1", false)).toBe(disabledExtractor);
    const extOff = getEforgeRegionReadModel(disabledExtractor).nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(extOff.extractor!.status).toBe("disabled");
    expect(extOff.extractor!.supplyFactor).toBe(0);
    expect(advanceSimulation(disabledExtractor, 10).eforge!.region.extractors.res_originium_1.buffer).toBe(0);

    // 停用电力线：preparePowerDemands 忽略 → 采集站 no_power
    const noPower = setRegionLinkEnabled(rig.state, "link_2", false);
    expect(preparePowerDemands(noPower).size).toBe(0);
    expect(computeRegionSiteSupplyFactors(noPower).get("res_originium_1")).toBeUndefined();
    const noPowerReadout = getEforgeRegionReadModel(noPower).nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(noPowerReadout.extractor!.status).toBe("no_power");
  });

  it("电驱模块开关：moduleOn 需求翻倍（5→10 kW）、产出 ×1.5（40→60/min）；不支持模块的采集站忽略", () => {
    // M8 同步：setExtractorModule 现在要求 ef_t_module 科技或据点商店 drive_module 解锁（交接 §5 第 6 条）。
    // 前后值：原「任何状态都可直接开启」→ 现「需解锁后才可开启」，关闭始终允许。
    const locked = siteRig();
    expect(setExtractorModule(locked.state, "res_originium_1", true)).toBe(locked.state);

    const rig = siteRig({ tech: ["ef_t_module"] });
    const withModule = setExtractorModule(rig.state, "res_originium_1", true);
    expect(withModule).not.toBe(rig.state);
    expect(withModule.eforge!.region.extractors.res_originium_1.moduleOn).toBe(true);
    expect(setExtractorModule(withModule, "res_originium_1", true)).toBe(withModule);
    expect(getSiteExtractorDemandKw(withModule, "res_originium_1")).toBe(10);
    expect(preparePowerDemands(withModule).get("home")!.exportLinks[0].demandKw).toBe(10);

    const model = getEforgeRegionReadModel(withModule);
    const readout = model.nodes.find((entry) => entry.node.id === "res_originium_1")!;
    expect(readout.extractor!.theoreticalRatePerMin).toBe(60);
    expect(readout.extractor!.actualRatePerMin).toBe(60);

    // 60 秒产 60 件：接入港 50 件满槽，剩余 10 件留在采集站缓冲
    const after = advanceSimulation(withModule, 60);
    expect(stockOf(after.entities.find((entity) => entity.id === rig.gateId)!.outputs, "ef_amethyst_ore")).toBe(0);
    expect(stockOf(after.entities.find((entity) => entity.id === rig.gateId)!.outputs, "ef_originium_ore")).toBe(50);
    expect(after.eforge!.region.extractors.res_originium_1.buffer).toBe(10);
    const off = setExtractorModule(withModule, "res_originium_1", false);
    expect("moduleOn" in off.eforge!.region.extractors.res_originium_1).toBe(false);

    // 水泵不支持模块：原样返回
    const pumpRig = siteRig({ siteId: "res_water_1", extractor: "ef_pump" });
    expect(setExtractorModule(pumpRig.state, "res_water_1", true)).toBe(pumpRig.state);

    // 另一条解锁路径：据点商店购买 drive_module（无 ef_t_module 科技）也能开启
    const shopUnlocked = siteRig();
    const withShopModule: GameState = {
      ...shopUnlocked.state,
      eforge: { ...shopUnlocked.state.eforge!, modules: { ...shopUnlocked.state.eforge!.modules, drive_module: true } },
    };
    const shopOn = setExtractorModule(withShopModule, "res_originium_1", true);
    expect(shopOn).not.toBe(withShopModule);
    expect(shopOn.eforge!.region.extractors.res_originium_1.moduleOn).toBe(true);
  });

  /* ────────────────────────── 7. 确定性 ────────────────────────── */

  it("确定性（验收 7）：固定种子脚本化操作 60 步哈希一致；存档 roundtrip 后 60 步哈希一致", () => {
    const rig = siteRig({ seed: 20261223 });
    let state = withStock(rig.state, "ef_smelter", 2);
    state = place(state, "ef_smelter", 600, 0);
    state = setInputs(state, entityByBuilding(state, "ef_smelter").id, { ef_blueiron_ore: 50 });

    const first = advanceSimulation(state, 60);
    const second = advanceSimulation(state, 60);
    expect(hashGameState(first)).toBe(hashGameState(second));
    expect(runDeterminismCheck(state, 60).deterministic).toBe(true);
    expect(stockOf(first.entities.find((entity) => entity.id === rig.gateId)!.outputs, "ef_originium_ore")).toBe(40);

    const raw = exportGame(state);
    const roundtrip = importGame(raw);
    expect(roundtrip).not.toBeNull();
    expect(roundtrip!.eforge!.region.links).toHaveLength(2);
    expect(roundtrip!.eforge!.region.extractors.res_originium_1.buildingId).toBe("ef_miner");
    expect(hashGameState(advanceSimulation(roundtrip!, 60))).toBe(hashGameState(first));
  });

  /* ────────────────────────── 8. 守恒 ────────────────────────── */

  it("守恒（验收 8）：区域 buffer + gate 缓冲 + 基地库存 = 初始 + 产出；拆建返还后回到初始 + 净产出", () => {
    const rig = siteRig();
    const initialTray = {
      ore: stockOf(rig.state.tray, "ef_originium_ore"),
      iron: stockOf(rig.state.tray, "ef_iron_part"),
      amethyst: stockOf(rig.state.tray, "ef_amethyst_part"),
    };
    expect(initialTray).toEqual({ ore: 120, iron: 85, amethyst: 80 }); // 100-5-10 铁零件；100-20 紫晶零件

    const after = advanceSimulation(rig.state, 60);
    const gate = after.entities.find((entity) => entity.id === rig.gateId)!;
    const extractor = after.eforge!.region.extractors.res_originium_1;
    const produced = 40; // floor(60 / 1.5)
    expect(Object.keys(gate.outputs)).toEqual(["ef_originium_ore"]);
    expect(stockOf(after.tray, "ef_originium_ore") + stockOf(gate.outputs, "ef_originium_ore") + extractor.buffer)
      .toBe(initialTray.ore + produced);
    expect(stockOf(after.tray, "ef_iron_part")).toBe(initialTray.iron);
    expect(stockOf(after.tray, "ef_amethyst_part")).toBe(initialTray.amethyst);

    // 全部拆除：链接/采集站返还成本；接入港把缓冲物品返还托盘
    let refunded = removeRegionLink(after, "link_1");
    refunded = removeRegionLink(refunded, "link_2");
    refunded = removeExtractor(refunded, "res_originium_1");
    refunded = removeEntity(refunded, rig.gateId);
    expect(stockOf(refunded.tray, "ef_iron_part")).toBe(100);
    expect(stockOf(refunded.tray, "ef_amethyst_part")).toBe(100);
    expect(stockOf(refunded.tray, "ef_originium_ore")).toBe(initialTray.ore + produced);
    expect(refunded.eforge!.region.links).toEqual([]);
    expect(refunded.eforge!.region.extractors).toEqual({});
    expect(refunded.construction.ef_gate).toBe(2);
  });

  /* ────────────────────────── 9. 性能 ────────────────────────── */

  it("性能（验收 9）：区域 phase ≤ 0.5 ms/步（3 个资源点 + 3 条物流干线 + 3 条电力线，600 步均值）", () => {
    let state = withStock(createEforgeInitialState(), "ef_gate", 5);
    state = withTray(state, RICH_TRAY);
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    state = place(state, "ef_gate", 600, 0);
    state = place(state, "ef_gate", 900, 0);
    const gates = state.entities.filter((entity) => String(entity.buildingId) === "ef_gate");
    state = placeExtractor(state, "res_originium_1", "ef_miner");
    state = placeExtractor(state, "res_amethyst_1", "ef_miner");
    state = placeExtractor(state, "res_water_1", "ef_pump");
    state = createRegionLink(state, logisticsRequest("res_originium_1", gates[0].id));
    state = createRegionLink(state, powerRequest("res_originium_1"));
    state = createRegionLink(state, logisticsRequest("res_amethyst_1", gates[1].id));
    state = createRegionLink(state, powerRequest("res_amethyst_1"));
    state = createRegionLink(state, logisticsRequest("res_water_1", gates[2].id));
    state = createRegionLink(state, powerRequest("res_water_1"));
    expect(state.eforge!.region.extractors).toHaveProperty("res_originium_1");
    expect(state.eforge!.region.links).toHaveLength(6);

    const factors = new Map<string, number>([["link_2", 1], ["link_4", 1], ["link_6", 1]]);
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
  });

  it("getEforgeRegionReadModel 纯读：不修改 state（含外送负载计算）", () => {
    const rig = siteRig();
    const before = JSON.stringify(rig.state);
    const model = getEforgeRegionReadModel(rig.state);
    expect(model.nodes).toHaveLength(36);
    expect(model.bases).toHaveLength(3);
    expect(model.demands.get("home")?.exportLinks).toHaveLength(1);
    expect(model.supplyFactors.get("res_originium_1")).toBe(1);
    expect(JSON.stringify(rig.state)).toBe(before);
    // 读模型中的告警/读数均来自派生计算，不落盘
    expect(rig.state.eforge!.region.links).toHaveLength(2);
  });
});
