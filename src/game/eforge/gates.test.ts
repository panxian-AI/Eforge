import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { placeBuilding, removeEntities, removeEntity } from "../engine";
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
});
