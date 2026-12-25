import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import {
  advanceSimulation,
  getEntityPowerFactor,
  placeBuilding,
  setActivePlanet,
  setEntityEnabled,
  setEntityPowerPriority,
} from "../engine";
import { getBuilding } from "../content";
import { hashGameState, runDeterminismCheck } from "../benchmark";
import { getEforgeBaseLockReason, getEforgeBaseSlots, isEforgeBaseSlotUnlocked } from "./flags";
import { preparePowerDemands, runRegionPhase } from "./region";
import {
  computeEforgePower,
  getEforgeFuelRule,
  getEforgePowerReadModel,
  isEforgeEntityCovered,
  isEforgePowerNode,
} from "./power";
import type { BuildingId, FactoryEntity, GameState, TechId } from "../types";

/** 与 eforge.core 规则一致：tileSize = 64 px（1 格）。 */
const TILE = 64;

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

function entityByBuilding(state: GameState, buildingId: string, nth = 0): FactoryEntity {
  return state.entities.filter((entity) => String(entity.buildingId) === buildingId)[nth];
}

function setInputs(state: GameState, entityId: string, inputs: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId ? { ...entity, inputs: { ...inputs } as FactoryEntity["inputs"] } : entity),
  };
}

/** 读任意字符串键的物品数量（eforge 物品 ID 不在上游 ItemId 联合类型里）。 */
function stockOf(map: object, itemId: string): number {
  return (map as Record<string, number | undefined>)[itemId] ?? 0;
}

function moveEntity(state: GameState, entityId: string, x: number, y: number): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId ? { ...entity, position: { x, y } } : entity),
  };
}

/**
 * 热能池测试台：协议核心(0,0) 200 kW + 热能池(1400,0) + 精炼炉堆叠(300,0)。
 * 总需求 = 200 + 期望出力，核心先供 200 kW，剩余需求由热能池按燃料表出力。
 */
function heatpoolRig(fuelItemId: string, fuelCount: number, smelterCount: number): GameState {
  let state = place(createEforgeInitialState(), "ef_core", 0, 0);
  state = place(state, "ef_heatpool", 1400, 0);
  state = place(state, "ef_smelter", 300, 0, smelterCount);
  const heatpool = entityByBuilding(state, "ef_heatpool");
  const smelter = entityByBuilding(state, "ef_smelter");
  state = setInputs(state, heatpool.id, { [fuelItemId]: fuelCount });
  state = setInputs(state, smelter.id, { ef_blueiron_ore: 5000 });
  return state;
}

describe("M2 · C2 Eforge 电力子系统（核心 200 kW / 设备耗电 / 优先级 / 覆盖 / 热能池）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("协议核心 200 kW 恒发电；供电充足满速，缺电按比例降速", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    const core = entityByBuilding(state, "ef_core");
    const smelter = entityByBuilding(state, "ef_smelter");
    state = setInputs(state, smelter.id, { ef_blueiron_ore: 10 });

    expect(getBuilding("ef_core" as BuildingId).powerGenerationKw).toBe(200);
    expect(getBuilding("ef_smelter" as BuildingId).powerDemandKw).toBe(5);
    expect(isEforgePowerNode(core)).toBe(true);
    expect(isEforgePowerNode(smelter)).toBe(false);

    const full = getEforgePowerReadModel(state, "home");
    expect(full.networks).toHaveLength(1);
    expect(full.networks[0]).toMatchObject({ id: "net-1", generationKw: 200, demandKw: 5 });
    expect(full.plan.factor).toBe(1);
    expect(full.coveredByEntity.get(smelter.id)).toBe(core.id);

    // 2 秒 1 个周期：满速产出 1 个蓝铁块
    const fullStep = advanceSimulation(state, 2);
    const smelterFull = fullStep.entities.find((entity) => entity.id === smelter.id)!;
    expect(smelterFull.powerFactor).toBe(1);
    expect(smelterFull.utilization).toBe(1);
    expect(stockOf(smelterFull.outputs, "ef_blueiron_ingot")).toBe(1);
    expect(getEntityPowerFactor(fullStep, smelterFull)).toBe(1);

    // 再并 20 台配件机（20 kW × 20 = 400 kW）：总需求 405 kW，供电 200 kW → 按比例降速
    let overloaded = withTech(state, "ef_t_parts");
    overloaded = place(overloaded, "ef_parts", 600, 0, 20);
    const parts = entityByBuilding(overloaded, "ef_parts");
    overloaded = setInputs(overloaded, parts.id, { ef_amethyst_fiber: 100 });
    const expectedFactor = 200 / 405;
    const plan = getEforgePowerReadModel(overloaded, "home").plan;
    expect(plan.demandKw).toBe(405);
    expect(plan.generationKw).toBe(200);
    expect(plan.factor).toBeCloseTo(expectedFactor, 4);
    expect(plan.factorByEntity.get(parts.id)).toBeCloseTo(expectedFactor, 4);

    const stepped = advanceSimulation(overloaded, 1);
    const partsAfter = stepped.entities.find((entity) => entity.id === parts.id)!;
    expect(partsAfter.powerFactor).toBeCloseTo(expectedFactor, 4);
    expect(partsAfter.utilization).toBeCloseTo(expectedFactor, 4);
    // 20 堆叠 × 0.5 周期/秒 × factor ≈ 4.938 → 完成 4 个周期
    expect(stockOf(partsAfter.outputs, "ef_amethyst_part")).toBe(4);
    expect(partsAfter.progress).toBeCloseTo(10 * expectedFactor - 4, 3);
    expect(getEntityPowerFactor(stepped, partsAfter)).toBeCloseTo(expectedFactor, 4);
  });

  it("缺电按优先级 1→2→3 分配；关闭 3 级设备不耗电，其余设备恢复满速", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0, 10); // 50 kW
    state = place(state, "ef_smelter", 600, 0, 20); // 100 kW
    state = place(state, "ef_smelter", 900, 0, 20); // 100 kW
    const [p1, p2, p3] = state.entities.filter((entity) => String(entity.buildingId) === "ef_smelter");
    state = setEntityPowerPriority(state, p1.id, 1);
    state = setEntityPowerPriority(state, p2.id, 2);
    state = setEntityPowerPriority(state, p3.id, 3);
    state = setInputs(state, p1.id, { ef_blueiron_ore: 100 });
    state = setInputs(state, p2.id, { ef_blueiron_ore: 100 });
    state = setInputs(state, p3.id, { ef_blueiron_ore: 100 });

    const model = getEforgePowerReadModel(state, "home");
    expect(model.plan.demandKw).toBe(250);
    expect(model.plan.factor).toBeCloseTo(0.8, 4);
    expect(model.plan.factorByEntity.get(p1.id)).toBe(1);
    expect(model.plan.factorByEntity.get(p2.id)).toBe(1);
    expect(model.plan.factorByEntity.get(p3.id)).toBeCloseTo(0.5, 4);
    expect(model.networks[0].factorByPriority).toEqual({ 1: 1, 2: 1, 3: 0.5 });

    const stepped = advanceSimulation(state, 1);
    expect(stepped.entities.find((entity) => entity.id === p1.id)!.powerFactor).toBe(1);
    expect(stepped.entities.find((entity) => entity.id === p2.id)!.powerFactor).toBe(1);
    const p3Stepped = stepped.entities.find((entity) => entity.id === p3.id)!;
    expect(p3Stepped.powerFactor).toBe(0.5);
    // p1（10 堆叠 → 5 周期/秒）满速 5 个；p3（20 堆叠 → 10 周期/秒）半速 5 个
    expect(stockOf(stepped.entities.find((entity) => entity.id === p1.id)!.outputs, "ef_blueiron_ingot")).toBe(5);
    expect(stockOf(p3Stepped.outputs, "ef_blueiron_ingot")).toBe(5);

    // 关闭 3 级设备：需求 250 → 150，全局恢复 100%，被关闭设备 factor 0 且进度冻结
    const disabled = setEntityEnabled(stepped, p3.id, false);
    expect(disabled).not.toBe(stepped);
    expect(disabled.entities.find((entity) => entity.id === p3.id)!.eforgeEnabled).toBe(false);
    expect(setEntityEnabled(disabled, p3.id, false)).toBe(disabled);
    const disabledModel = getEforgePowerReadModel(disabled, "home");
    expect(disabledModel.plan.demandKw).toBe(150);
    expect(disabledModel.plan.factor).toBe(1);
    expect(disabledModel.plan.factorByEntity.get(p3.id)).toBe(0);

    const frozen = advanceSimulation(disabled, 2);
    const p3Frozen = frozen.entities.find((entity) => entity.id === p3.id)!;
    expect(p3Frozen.powerFactor).toBe(0);
    expect(p3Frozen.utilization).toBe(0);
    expect(p3Frozen.progress).toBe(0);
    expect(stockOf(p3Frozen.outputs, "ef_blueiron_ingot")).toBe(5);
    expect(stockOf(p3Frozen.inputs, "ef_blueiron_ore")).toBe(95);

    // 重新开启：移除标记字段，恢复半速
    const reenabled = setEntityEnabled(disabled, p3.id, true);
    expect("eforgeEnabled" in reenabled.entities.find((entity) => entity.id === p3.id)!).toBe(false);
    const resumed = advanceSimulation(reenabled, 1);
    const p3Resumed = resumed.entities.find((entity) => entity.id === p3.id)!;
    expect(p3Resumed.powerFactor).toBe(0.5);
    expect(stockOf(p3Resumed.outputs, "ef_blueiron_ingot")).toBe(10);

    // 3 台同级（3 级）设备共 300 kW 争 200 kW：各 2/3；关掉 1 台后其余 2 台恢复满速
    let p3Only = place(createEforgeInitialState(), "ef_core", 0, 0);
    p3Only = place(p3Only, "ef_smelter", 300, 0, 20);
    p3Only = place(p3Only, "ef_smelter", 600, 0, 20);
    p3Only = place(p3Only, "ef_smelter", 900, 0, 20);
    const three = p3Only.entities.filter((entity) => String(entity.buildingId) === "ef_smelter");
    for (const entity of three) {
      p3Only = setEntityPowerPriority(p3Only, entity.id, 3);
      p3Only = setInputs(p3Only, entity.id, { ef_blueiron_ore: 50 });
    }
    const tight = getEforgePowerReadModel(p3Only, "home");
    expect(tight.plan.demandKw).toBe(300);
    expect(tight.plan.factorByEntity.get(three[0].id)).toBeCloseTo(2 / 3, 4);
    expect(tight.plan.factorByEntity.get(three[2].id)).toBeCloseTo(2 / 3, 4);
    const freed = setEntityEnabled(p3Only, three[2].id, false);
    const recovered = getEforgePowerReadModel(freed, "home");
    expect(recovered.plan.demandKw).toBe(200);
    expect(recovered.plan.factor).toBe(1);
    expect(recovered.plan.factorByEntity.get(three[0].id)).toBe(1);
    expect(recovered.plan.factorByEntity.get(three[1].id)).toBe(1);
    expect(recovered.plan.factorByEntity.get(three[2].id)).toBe(0);
  });

  it("节点自动连线 100 格成网（中继器链）；超出 100 格断网断电", () => {
    // 合法放置（都在主基地辖区内）后再移动到远距离坐标，检验拓扑规则本身
    let base = place(createEforgeInitialState(), "ef_core", 0, 0);
    base = place(base, "ef_relay", 2240, 0);
    base = place(base, "ef_relay", 2240, 0);
    base = place(base, "ef_pole", 2240, 0);
    base = place(base, "ef_smelter", 2240, 0);
    const core = entityByBuilding(base, "ef_core");
    const [relay1, relay2] = base.entities.filter((entity) => String(entity.buildingId) === "ef_relay");
    const pole = entityByBuilding(base, "ef_pole");
    const smelter = entityByBuilding(base, "ef_smelter");

    // 核心(0) —100格— 中继器1(6400) —100格— 中继器2(12800) —50格内— 供电桩(15800) —12格内— 精炼炉(16100)
    let chain = moveEntity(base, relay1.id, 100 * TILE, 0);
    chain = moveEntity(chain, relay2.id, 200 * TILE, 0);
    chain = moveEntity(chain, pole.id, 200 * TILE + 3000, 0);
    chain = moveEntity(chain, smelter.id, 200 * TILE + 3300, 0);
    chain = setInputs(chain, smelter.id, { ef_blueiron_ore: 5 });

    const linked = getEforgePowerReadModel(chain, "home");
    expect(linked.networks).toHaveLength(1);
    expect(linked.nodeNetworkByEntity.get(core.id)).toBe("net-1");
    expect(linked.nodeNetworkByEntity.get(relay1.id)).toBe("net-1");
    expect(linked.nodeNetworkByEntity.get(relay2.id)).toBe("net-1");
    expect(linked.nodeNetworkByEntity.get(pole.id)).toBe("net-1");
    expect(linked.coveredByEntity.get(smelter.id)).toBe(pole.id);
    expect(linked.plan.factorByEntity.get(smelter.id)).toBe(1);
    expect(linked.plan.demandKw).toBe(5);
    const linkedStep = advanceSimulation(chain, 1);
    const linkedSmelter = linkedStep.entities.find((entity) => entity.id === smelter.id)!;
    expect(getEntityPowerFactor(linkedStep, linkedSmelter)).toBe(1);
    expect(linkedSmelter.progress).toBeCloseTo(0.5, 3);

    // 中继器2 距中继器1 100 格 + 1 px：脱网；其孤网（中继器2 + 供电桩）无电源 → 精炼炉 factor 0
    let cut = moveEntity(chain, relay2.id, 200 * TILE + 1, 0);
    cut = moveEntity(cut, pole.id, 200 * TILE + 3001, 0);
    cut = moveEntity(cut, smelter.id, 200 * TILE + 3301, 0);
    const cutModel = getEforgePowerReadModel(cut, "home");
    expect(cutModel.networks).toHaveLength(2);
    expect(cutModel.nodeNetworkByEntity.get(core.id)).not.toBe(cutModel.nodeNetworkByEntity.get(relay2.id));
    expect(cutModel.nodeNetworkByEntity.get(relay2.id)).toBe(cutModel.nodeNetworkByEntity.get(pole.id));
    expect(cutModel.plan.factorByEntity.get(smelter.id)).toBe(0);
    const cutStep = advanceSimulation(cut, 1);
    const cutSmelter = cutStep.entities.find((entity) => entity.id === smelter.id)!;
    expect(cutSmelter.powerFactor).toBe(0);
    expect(cutSmelter.progress).toBe(0);
    expect(stockOf(cutSmelter.outputs, "ef_blueiron_ingot")).toBe(0);
    expect(getEntityPowerFactor(cutStep, cutSmelter)).toBe(0);
  });

  it("覆盖半径：核心 24 格（1536 px）、供电桩 12 格（768 px）；未覆盖设备 factor 0", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_pole", -1400, 0);
    state = place(state, "ef_smelter", 1536, 0); // 距核心恰 24 格 → 覆盖
    state = place(state, "ef_smelter", 1537, 0); // 核心覆盖外，距供电桩 2937 px → 未覆盖
    state = place(state, "ef_smelter", -2168, 0); // 距供电桩恰 12 格 → 覆盖
    state = place(state, "ef_smelter", -2169, 0); // 距供电桩 769 px，距核心 2169 px → 未覆盖
    const core = entityByBuilding(state, "ef_core");
    const pole = entityByBuilding(state, "ef_pole");
    const [coreEdge, outside, poleEdge, poleOutside] = state.entities.filter((entity) => String(entity.buildingId) === "ef_smelter");
    state = setInputs(state, coreEdge.id, { ef_blueiron_ore: 5 });
    state = setInputs(state, outside.id, { ef_blueiron_ore: 5 });
    state = setInputs(state, poleEdge.id, { ef_blueiron_ore: 5 });
    state = setInputs(state, poleOutside.id, { ef_blueiron_ore: 5 });

    expect(isEforgePowerNode(pole)).toBe(true);
    expect(isEforgeEntityCovered(state, coreEdge)).toBe(true);
    expect(isEforgeEntityCovered(state, outside)).toBe(false);
    expect(isEforgeEntityCovered(state, poleEdge)).toBe(true);
    expect(isEforgeEntityCovered(state, poleOutside)).toBe(false);

    const model = getEforgePowerReadModel(state, "home");
    expect(model.coveredByEntity.get(coreEdge.id)).toBe(core.id);
    expect(model.coveredByEntity.get(outside.id)).toBeUndefined();
    expect(model.coveredByEntity.get(poleEdge.id)).toBe(pole.id);
    expect(model.coveredByEntity.get(poleOutside.id)).toBeUndefined();
    expect(model.plan.factorByEntity.get(coreEdge.id)).toBe(1);
    expect(model.plan.factorByEntity.get(poleEdge.id)).toBe(1);
    expect(model.plan.factorByEntity.get(outside.id)).toBe(0);
    expect(model.plan.factorByEntity.get(poleOutside.id)).toBe(0);
    expect(model.plan.demandKw).toBe(10);
    expect(model.plan.disconnectedEntities).toBe(2);

    const stepped = advanceSimulation(state, 1);
    const outsideAfter = stepped.entities.find((entity) => entity.id === outside.id)!;
    expect(outsideAfter.powerFactor).toBe(0);
    expect(outsideAfter.progress).toBe(0);
    expect(stockOf(outsideAfter.outputs, "ef_blueiron_ingot")).toBe(0);
    expect(getEntityPowerFactor(stepped, outsideAfter)).toBe(0);
    expect(stepped.entities.find((entity) => entity.id === coreEdge.id)!.progress).toBeCloseTo(0.5, 3);
    expect(stepped.entities.find((entity) => entity.id === poleEdge.id)!.progress).toBeCloseTo(0.5, 3);
  });

  it("热能池燃料表：源矿 50 kW、电池 220/420/1100/1600/2200/3000 kW，出力取 min(额定, 剩余需求)", () => {
    const expectedFuels: Array<{ itemId: string; energyMj: number; maxOutputKw: number }> = [
      { itemId: "ef_originium_ore", energyMj: 0.4, maxOutputKw: 50 },
      { itemId: "ef_low_battery", energyMj: 8.8, maxOutputKw: 220 },
      { itemId: "ef_mid_battery", energyMj: 16.8, maxOutputKw: 420 },
      { itemId: "ef_high_battery", energyMj: 44, maxOutputKw: 1100 },
      { itemId: "ef_wuling_low_battery", energyMj: 64, maxOutputKw: 1600 },
      { itemId: "ef_wuling_mid_battery", energyMj: 88, maxOutputKw: 2200 },
      { itemId: "ef_wuling_high_battery", energyMj: 120, maxOutputKw: 3000 },
    ];
    for (const expected of expectedFuels) {
      expect(getEforgeFuelRule(expected.itemId)).toEqual(expected);
      const smelterCount = (200 + expected.maxOutputKw) / 5;
      const state = heatpoolRig(expected.itemId, 5, smelterCount);
      const heatpool = entityByBuilding(state, "ef_heatpool");
      const model = getEforgePowerReadModel(state, "home");
      expect(model.plan.powerOutputByEntity.get(heatpool.id)).toBeCloseTo(expected.maxOutputKw, 2);
      expect(model.plan.generationKw).toBeCloseTo(200 + expected.maxOutputKw, 2);
      expect(model.plan.factor).toBe(1);
      expect(model.networks[0].heatpoolOutputKw).toBeCloseTo(expected.maxOutputKw, 2);

      const stepped = advanceSimulation(state, 1);
      const hpAfter = stepped.entities.find((entity) => entity.id === heatpool.id)!;
      expect(hpAfter.powerOutputKw).toBeCloseTo(expected.maxOutputKw, 2);
      expect(hpAfter.fuelItemId).toBe(expected.itemId);
      expect(stockOf(hpAfter.inputs, expected.itemId)).toBe(4);
      // 1 秒消耗 = kW / 1000 MJ
      expect(hpAfter.fuelRemainingMj).toBeCloseTo(expected.energyMj - expected.maxOutputKw / 1000, 4);
      expect(hpAfter.utilization).toBe(1);
    }
    expect(getEforgeFuelRule("ef_amethyst_ore")).toBeUndefined();
  });

  it("热能池燃料消耗 = kW×60÷热值；当前燃料耗尽后自动切换下一种", () => {
    // 源矿 0.4 MJ = 400 kJ：50 kW 烧 16 秒 = 0.8 MJ = 2 件（折合 7.5 件/分）
    const state = heatpoolRig("ef_originium_ore", 20, 50);
    const heatpool = entityByBuilding(state, "ef_heatpool");
    const after = advanceSimulation(state, 16);
    const hpAfter = after.entities.find((entity) => entity.id === heatpool.id)!;
    expect(hpAfter.powerOutputKw).toBeCloseTo(50, 2);
    expect(hpAfter.fuelItemId).toBe("ef_originium_ore");
    expect(stockOf(hpAfter.inputs, "ef_originium_ore")).toBe(18);
    expect(hpAfter.fuelRemainingMj).toBeCloseTo(0, 4);
    const netBurnedItems = (20 - stockOf(hpAfter.inputs, "ef_originium_ore")) - (hpAfter.fuelRemainingMj ?? 0) / 0.4;
    expect(netBurnedItems).toBeCloseTo(50 * 16 / (0.4 * 1000), 4); // 0.8 MJ = 2 件
    expect(netBurnedItems * 60 / 16).toBeCloseTo(50 * 60 / (0.4 * 1000), 3); // 7.5 件/分

    // 源矿只剩 1 件（8 秒烧完）后自动切到低容电池
    let switching = heatpoolRig("ef_originium_ore", 1, 50);
    const hp = entityByBuilding(switching, "ef_heatpool");
    switching = setInputs(switching, hp.id, { ef_originium_ore: 1, ef_low_battery: 5 });
    const switched = advanceSimulation(switching, 9);
    const hpSwitched = switched.entities.find((entity) => entity.id === hp.id)!;
    expect(hpSwitched.fuelItemId).toBe("ef_low_battery");
    expect(stockOf(hpSwitched.inputs, "ef_originium_ore")).toBe(0);
    expect(stockOf(hpSwitched.inputs, "ef_low_battery")).toBe(4);
    expect(hpSwitched.fuelRemainingMj).toBeCloseTo(8.8 - 0.05, 3);
  });

  it("getEforgePowerReadModel 纯读：不烧燃料、不改写状态", () => {
    const state = heatpoolRig("ef_originium_ore", 10, 50);
    const before = JSON.stringify(state);
    const model = getEforgePowerReadModel(state, "home");
    expect(model.plan.powerOutputByEntity.get(entityByBuilding(state, "ef_heatpool").id)).toBeCloseTo(50, 2);
    expect(model.plan.generationKw).toBeCloseTo(250, 2);
    expect(JSON.stringify(state)).toBe(before);
    expect(getEforgePowerReadModel(state, "verdant").networks).toHaveLength(0);
  });

  it("区域耦合：外送链接按优先级 3 分配，并网注入计入主电网", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0, 20); // 100 kW
    const smelter = entityByBuilding(state, "ef_smelter");
    state = setEntityPowerPriority(state, smelter.id, 1);
    state = setInputs(state, smelter.id, { ef_blueiron_ore: 50 });
    const external = { exportLinks: [{ id: "link_1", capacityKw: 150, demandKw: 150 }], importSupplyKw: 0 };
    const plan = computeEforgePower(state, "home", 1, state.entities, external, false);
    expect(plan.demandKw).toBe(250);
    expect(plan.generationKw).toBe(200);
    expect(plan.factorByEntity.get(smelter.id)).toBe(1);
    expect(plan.networks[0].factorByPriority[1]).toBe(1);
    expect(plan.networks[0].factorByPriority[3]).toBeCloseTo(100 / 150, 4);
    expect(plan.factor).toBeCloseTo(0.8, 4);
    // 外送容量上限生效：capacity 40 < demand 150 → 只计 40 kW
    const capped = computeEforgePower(state, "home", 1, state.entities, {
      exportLinks: [{ id: "link_1", capacityKw: 40, demandKw: 150 }],
      importSupplyKw: 0,
    }, false);
    expect(capped.demandKw).toBe(140);
    // 并网注入 100 kW → 总发电 300 kW，全部满足
    const imported = computeEforgePower(state, "home", 1, state.entities, { ...external, importSupplyKw: 100 }, false);
    expect(imported.generationKw).toBe(300);
    expect(imported.factor).toBe(1);
    expect(imported.networks[0].factorByPriority[3]).toBe(1);
  });

  it("确定性：同一初始态跑 60 秒哈希一致；空区域相位不改 eforge 段任何字段", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_heatpool", 1400, 0);
    state = place(state, "ef_smelter", 300, 0, 50);
    state = place(state, "ef_crusher", 600, 0, 10);
    const heatpool = entityByBuilding(state, "ef_heatpool");
    const smelter = entityByBuilding(state, "ef_smelter");
    const crusher = entityByBuilding(state, "ef_crusher");
    state = setInputs(state, heatpool.id, { ef_originium_ore: 20 });
    state = setInputs(state, smelter.id, { ef_blueiron_ore: 5000 });
    state = setInputs(state, crusher.id, { ef_originium_ore: 5000 });
    const eforgeBefore = JSON.stringify(state.eforge);

    expect(preparePowerDemands(state).size).toBe(0);
    const first = advanceSimulation(state, 60);
    const second = advanceSimulation(state, 60);
    expect(hashGameState(first)).toBe(hashGameState(second));
    expect(runDeterminismCheck(state, 60).deterministic).toBe(true);
    // 热能池确实烧了源矿（否则这个确定性场景没有覆盖电力子系统）
    expect(first.entities.find((entity) => entity.id === heatpool.id)!.fuelItemId).toBe("ef_originium_ore");

    expect(first.eforge).toEqual(JSON.parse(eforgeBefore));
    expect(JSON.stringify(first.eforge)).toBe(eforgeBefore);
    runRegionPhase(first, 60);
    expect(JSON.stringify(first.eforge)).toBe(eforgeBefore);
  });

  it("基地切换：前哨槽位未解锁时拒绝切换并给出锁定提示；解锁后切到空画布", () => {
    const initial = place(createEforgeInitialState(), "ef_core", 0, 0);
    expect(getEforgeBaseSlots().map((slot) => slot.planetId)).toEqual(["home", "verdant", "prairie"]);
    expect(getEforgeBaseLockReason(initial, "home")).toBeNull();
    expect(getEforgeBaseLockReason(initial, "verdant")).toBe("未解锁：需前哨基地");
    expect(getEforgeBaseLockReason(initial, "prairie")).toBe("未解锁：需前哨基地");
    expect(getEforgeBaseLockReason(initial, "not-a-slot")).toBe("不是可用基地槽位");
    expect(isEforgeBaseSlotUnlocked(initial, "home")).toBe(true);
    expect(isEforgeBaseSlotUnlocked(initial, "verdant")).toBe(false);
    expect(setActivePlanet(initial, "verdant")).toBe(initial);
    expect(setActivePlanet(initial, "prairie")).toBe(initial);

    const unlocked: GameState = {
      ...initial,
      eforge: { ...initial.eforge!, region: { ...initial.eforge!.region, unlockedBaseSlots: 2 } },
    };
    expect(getEforgeBaseLockReason(unlocked, "verdant")).toBeNull();
    expect(getEforgeBaseLockReason(unlocked, "prairie")).toBe("未解锁：需前哨基地");
    const switched = setActivePlanet(unlocked, "verdant");
    expect(switched).not.toBe(unlocked);
    expect(switched.activePlanetId).toBe("verdant");
    // 前哨基地是空画布：主基地实体不跟随，也没有电网
    expect(switched.entities.filter((entity) => entity.planetId === "verdant")).toHaveLength(0);
    expect(switched.entities.some((entity) => entity.planetId === "home" && String(entity.buildingId) === "ef_core")).toBe(true);
    expect(getEforgePowerReadModel(switched, "verdant").networks).toHaveLength(0);
    // 在前哨基地放核心后可建立独立辖区与电网
    const outpost = place(switched, "ef_core", 0, 0);
    expect(outpost.entities.filter((entity) => entity.planetId === "verdant" && String(entity.buildingId) === "ef_core")).toHaveLength(1);
    expect(getEforgePowerReadModel(outpost, "verdant").networks).toHaveLength(1);
    expect(getEforgePowerReadModel(outpost, "verdant").plan.generationKw).toBe(200);
    expect(setActivePlanet(outpost, "home").activePlanetId).toBe("home");
  });
});
