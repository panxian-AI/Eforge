import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { advanceSimulation, connectBelt, placeBuilding, removeEntities, removeEntity } from "../engine";
import {
  addItemsToGate,
  getGateBuffer,
  getGateBufferLimits,
  getGateFreeCapacityForItem,
  getGateInLinkId,
  getGateRemovalBlockReason,
  getGateRule,
  isEforgeGate,
  isGateBufferFull,
} from "./gates";
import { createRegionLink, placeExtractor, removeRegionLink } from "./region";
import type { BuildingId, FactoryEntity, GameState, ItemId } from "../types";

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

function entityById(state: GameState, entityId: string): FactoryEntity {
  return state.entities.find((entity) => entity.id === entityId)!;
}

describe("M3 · C10 接入港 ef_gate（4 槽 × 50 缓冲 / 绑定 / 删除拦截）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("规则：4 出 2 入、入港缓冲 4 槽 × 50；新局施工库存含 ef_gate ×2", () => {
    expect(getGateRule()).toMatchObject({
      buildingId: "ef_gate",
      outputPorts: 4,
      inputPorts: 2,
      inputBufferSlots: 4,
      inputBufferPerSlot: 50,
    });
    expect(getGateBufferLimits()).toEqual({ slots: 4, perSlot: 50 });
    const initial = createEforgeInitialState();
    expect(initial.construction.ef_gate).toBe(2);
    expect(isEforgeGate(undefined)).toBe(false);
    expect(isEforgeGate({ buildingId: "ef_core" as BuildingId })).toBe(false);
  });

  it("入港缓冲：同物品单槽上限 50，最多 4 种物品，第 5 种拒收；isGateBufferFull 仅在 4 槽全满时为真", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    const gate = state.entities.find((entity) => String(entity.buildingId) === "ef_gate")!;
    expect(isEforgeGate(gate)).toBe(true);
    expect(gate.kind).toBe("storage");
    expect(getGateBuffer(gate)).toEqual([]);
    expect(getGateFreeCapacityForItem(gate, "ef_originium_ore")).toBe(50);

    // 单物品最多接收 50 件；多余部分拒收
    expect(addItemsToGate(gate, "ef_originium_ore", 60)).toBe(50);
    expect(stockOf(gate.outputs, "ef_originium_ore")).toBe(50);
    expect(getGateFreeCapacityForItem(gate, "ef_originium_ore")).toBe(0);
    expect(addItemsToGate(gate, "ef_originium_ore", 10)).toBe(0);
    // 同槽已满不影响其它物品占用新槽
    expect(getGateFreeCapacityForItem(gate, "ef_amethyst_ore")).toBe(50);

    // 4 种物品各 10 件 → 4 槽已占，第 5 种拒收
    addItemsToGate(gate, "ef_amethyst_ore", 10);
    addItemsToGate(gate, "ef_blueiron_ore", 10);
    addItemsToGate(gate, "ef_iron_part", 10);
    expect(getGateBuffer(gate).map((slot) => slot.itemId)).toEqual([
      "ef_amethyst_ore",
      "ef_blueiron_ore",
      "ef_iron_part",
      "ef_originium_ore",
    ]);
    expect(getGateFreeCapacityForItem(gate, "ef_amethyst_part")).toBe(0);
    expect(addItemsToGate(gate, "ef_amethyst_part", 5)).toBe(0);
    expect(isGateBufferFull(gate)).toBe(false);

    // 把 4 槽全部填到 50 → 满
    addItemsToGate(gate, "ef_amethyst_ore", 40);
    addItemsToGate(gate, "ef_blueiron_ore", 40);
    addItemsToGate(gate, "ef_iron_part", 40);
    expect(isGateBufferFull(gate)).toBe(true);
    expect(getGateBuffer(gate).map((slot) => slot.count)).toEqual([50, 50, 50, 50]);
    // 非整数件数按向下取整入账，不会出现小数
    expect(addItemsToGate(gate, "ef_originium_ore", 3.9)).toBe(0);
  });

  it("放置扣施工库存、拆除返还；空接入港可直接拆除并返还 ef_gate ×1", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    expect(state.construction.ef_gate).toBe(2);
    state = place(state, "ef_gate", 300, 0);
    expect(state.construction.ef_gate).toBe(1);
    const gate = state.entities.find((entity) => String(entity.buildingId) === "ef_gate")!;
    expect(getGateRemovalBlockReason(state, gate.id)).toBeNull();
    expect(getGateRemovalBlockReason(state, "not-a-gate")).toBeNull();

    const removed = removeEntity(state, gate.id);
    expect(removed).not.toBe(state);
    expect(removed.entities.some((entity) => entity.id === gate.id)).toBe(false);
    expect(removed.construction.ef_gate).toBe(2);
  });

  it("绑定物流干线后禁止删除接入港；解绑后可删，缓冲物品返还基地托盘", () => {
    let state = withTray(place(createEforgeInitialState(), "ef_core", 0, 0), {
      ef_iron_part: 100,
      ef_amethyst_part: 100,
    });
    state = place(state, "ef_gate", 300, 0);
    const gateId = state.entities.find((entity) => String(entity.buildingId) === "ef_gate")!.id;
    state = placeExtractor(state, "res_originium_1", "ef_miner");
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId: "res_originium_1" },
      to: { kind: "base", slot: "home", gateId },
      itemId: "ef_originium_ore",
    });
    const boundGate = entityById(state, gateId);
    expect(boundGate.inLinkId).toBe("link_1");
    expect(getGateInLinkId(boundGate)).toBe("link_1");

    const blockReason = getGateRemovalBlockReason(state, gateId);
    expect(blockReason).toContain("该接入港仍绑定 1 条物流干线");
    expect(blockReason).toContain("源矿点 A → 主基地");
    expect(blockReason).toContain("请先在区域图删除或改绑这条链接");
    expect(removeEntity(state, gateId)).toBe(state);
    expect(removeEntities(state, [gateId])).toBe(state);
    expect(state.entities.some((entity) => entity.id === gateId)).toBe(true);

    // 缓冲里的物品在删除时返还到基地托盘（先放 12 件源矿）
    state = {
      ...state,
      entities: state.entities.map((entity) =>
        entity.id === gateId ? { ...entity, outputs: { ...entity.outputs, ef_originium_ore: 12 } } : entity),
    };
    expect(removeEntity(state, gateId)).toBe(state);

    const unbound = removeRegionLink(state, "link_1");
    expect(unbound.entities.find((entity) => entity.id === gateId)!.inLinkId).toBeUndefined();
    expect(getGateRemovalBlockReason(unbound, gateId)).toBeNull();

    const removed = removeEntity(unbound, gateId);
    expect(removed).not.toBe(unbound);
    expect(removed.entities.some((entity) => entity.id === gateId)).toBe(false);
    expect(removed.construction.ef_gate).toBe(2);
    expect(stockOf(removed.tray, "ef_originium_ore")).toBe(120 + 12);
  });

  it("M8 口径统一：传送带往接入港输入口送货 → 只进出港缓冲（entity.inputs，1 槽 ≤50，accepts any）；满 50 或槽被其它物品占用即停收", () => {
    let state = withTray(place(createEforgeInitialState(), "ef_core", 0, 0), {
      ef_iron_part: 200,
      ef_amethyst_part: 200,
      ef_crystal_shell: 100,
    });
    state = place(state, "ef_gate", 300, 0);
    state = place(state, "ef_smelter", 420, 0);
    const gate = state.entities.find((entity) => String(entity.buildingId) === "ef_gate")!;
    const smelter = state.entities.find((entity) => String(entity.buildingId) === "ef_smelter")!;
    // 精炼炉默认配方产出蓝铁块；用带子把它送到接入港输入口（出港缓冲）
    state = connectBelt(state, smelter.id, gate.id, "ef_blueiron_ingot" as ItemId);
    const belt = state.belts.find((entry) => entry.source === smelter.id && entry.target === gate.id)!;
    expect(belt).toBeDefined();

    // 给精炼炉塞蓝铁矿并推进：带子把蓝铁块送进接入港 inputs（出港缓冲），不写 outputs（入港缓冲）
    state = {
      ...state,
      entities: state.entities.map((entity) =>
        entity.id === smelter.id
          ? { ...entity, inputs: { ...entity.inputs, ef_blueiron_ore: 200 } as FactoryEntity["inputs"] }
          : entity),
    };
    for (let i = 0; i < 12; i += 1) state = advanceSimulation(state, 1);
    const loaded = state.entities.find((entity) => entity.id === gate.id)!;
    const inInputs = stockOf(loaded.inputs, "ef_blueiron_ingot");
    const inOutputs = stockOf(loaded.outputs, "ef_blueiron_ingot");
    expect(inInputs).toBeGreaterThan(0);
    expect(inInputs).toBeLessThanOrEqual(50);
    expect(inOutputs).toBe(0);

    // 继续推进到出港缓冲超过 50 件的时间：读数停在 50（不会按实体 inputCapacity=200 继续塞）
    // 精炼炉 2 秒 1 件（30/min），120 秒共产 60 件，足以把 1 槽顶满。
    for (let i = 0; i < 120; i += 1) state = advanceSimulation(state, 1);
    const capped = state.entities.find((entity) => entity.id === gate.id)!;
    expect(stockOf(capped.inputs, "ef_blueiron_ingot")).toBe(50);

    // 槽里已有蓝铁块时，换另一种物品（紫晶零件）送货被拒收：仍只有 1 槽
    state = place(state, "ef_parts", 700, 0);
    const parts = state.entities.find((entity) => String(entity.buildingId) === "ef_parts")!;
    state = {
      ...state,
      entities: state.entities.map((entity) =>
        entity.id === parts.id
          ? { ...entity, inputs: { ...entity.inputs, ef_amethyst_fiber: 20 } as FactoryEntity["inputs"] }
          : entity),
    };
    state = connectBelt(state, parts.id, gate.id, "ef_amethyst_part" as ItemId);
    for (let i = 0; i < 10; i += 1) state = advanceSimulation(state, 1);
    const afterOther = state.entities.find((entity) => entity.id === gate.id)!;
    expect(Object.keys(afterOther.inputs).filter((key) => stockOf(afterOther.inputs, key) > 0)).toEqual(["ef_blueiron_ingot"]);
  });
});
