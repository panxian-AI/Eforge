import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { placeBuilding, removeEntities } from "../engine";
import { createRegionLink, placeExtractor, removeRegionLink } from "./region";
import { batchDeleteEntities, batchDuplicateEntities, batchMoveEntities, batchRotateEntities, batchStoreEntities } from "./batch";
import type { BuildingId, FactoryEntity, GameState } from "../types";

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function place(state: GameState, buildingId: string, x: number, y: number, count = 1): GameState {
  return placeBuilding(withStock(state, buildingId, count), buildingId as BuildingId, { x, y }, count);
}

function byBuilding(state: GameState, buildingId: string): FactoryEntity[] {
  return state.entities.filter((entity) => String(entity.buildingId) === buildingId);
}

function setBuffers(state: GameState, id: string, itemId: string, amount: number): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === id
      ? { ...entity, inputs: { ...entity.inputs, [itemId]: amount } }
      : entity),
  };
}

describe("M5 C8 批量事务（原子提交）", () => {
  beforeEach(() => { resetEforgeBootstrapForTests(); bootstrapEforgeContent(); });

  it("批量移动/旋转：整体平移与 90° 旋转；越出辖区时整批拒绝", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    state = place(state, "ef_smelter", 500, 0);
    const ids = byBuilding(state, "ef_smelter").map((entity) => entity.id);

    const moved = batchMoveEntities(state, ids, { x: 100, y: 80 });
    expect(moved.ok).toBe(true);
    expect(byBuilding(moved.state, "ef_smelter").map((entity) => entity.position)).toEqual([
      { x: 400, y: 80 }, { x: 600, y: 80 },
    ]);

    const rotated = batchRotateEntities(state, ids, 90);
    expect(rotated.ok).toBe(true);
    const [a, b] = byBuilding(rotated.state, "ef_smelter");
    expect(a.position).toEqual({ x: 400, y: -100 });
    expect(b.position).toEqual({ x: 400, y: 100 });

    // 一次移出辖区（±2240 px）→ 整批拒绝，state 不变
    const far = batchMoveEntities(state, ids, { x: 100000, y: 0 });
    expect(far.ok).toBe(false);
    expect(far.state).toBe(state);
  });

  it("批量复制：一次提交新增设备与内部传送带并扣施工库存；库存不足或越界原子拒绝", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    state = place(state, "ef_smelter", 500, 0);
    const ids = byBuilding(state, "ef_smelter").map((entity) => entity.id);
    // 备齐复制所需施工库存
    state = withStock(state, "ef_smelter", 2);
    const before = state.construction["ef_smelter" as BuildingId] ?? 0;
    const dup = batchDuplicateEntities(state, ids, { x: 0, y: 300 });
    expect(dup.ok).toBe(true);
    expect(byBuilding(dup.state, "ef_smelter").length).toBe(4);
    expect(dup.state.construction["ef_smelter" as BuildingId]).toBe(before - 2);
    expect(byBuilding(dup.state, "ef_smelter").slice(2).map((entity) => entity.position)).toEqual([
      { x: 300, y: 300 }, { x: 500, y: 300 },
    ]);

    const noStock = batchDuplicateEntities(dup.state, ids, { x: 0, y: 600 });
    expect(noStock.ok).toBe(false);
    expect(noStock.state).toBe(dup.state);
    const outOfZone = batchDuplicateEntities(state, ids, { x: 100000, y: 0 });
    expect(outOfZone.ok).toBe(false);
    expect(outOfZone.state).toBe(state);
  });

  it("批量删除与收纳：含绑定 gate 拦截并列出链接；解绑后删除、收纳物品原子提交", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    state = place(state, "ef_smelter", 600, 0);
    const gate = byBuilding(state, "ef_gate")[0];
    const smelter = byBuilding(state, "ef_smelter")[0];
    const ids = [gate.id, smelter.id];

    state = setBuffers(state, smelter.id, "ef_originium_ore", 12);
    const stored = batchStoreEntities(state, [smelter.id]);
    expect(stored.ok).toBe(true);
    expect(stored.state.tray["ef_originium_ore" as keyof typeof stored.state.tray]).toBe((state.tray["ef_originium_ore" as keyof typeof state.tray] ?? 0) + 12);
    expect(stored.state.entities.find((entity) => entity.id === smelter.id)?.inputs).toEqual({});

    state = placeExtractor(state, "res_originium_1", "ef_miner");
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId: "res_originium_1" },
      to: { kind: "base", slot: "home", gateId: gate.id },
      itemId: "ef_originium_ore" as never,
    });
    const blocked = batchDeleteEntities(state, ids);
    expect(blocked.ok).toBe(false);
    expect(blocked.reasons.join(" ")).toContain("该接入港仍绑定 1 条物流干线");
    expect(blocked.reasons.join(" ")).toContain("源矿点 A → 主基地");
    expect(blocked.state).toBe(state);
    expect(removeEntities(state, ids)).toBe(state); // 上游批量入口同样拦截

    // 解绑后批量删除原子提交：gate 与 smelter 一并消失
    const unbound = removeRegionLink(state, "link_1");
    const deleted = batchDeleteEntities(unbound, ids);
    expect(deleted.ok).toBe(true);
    expect(deleted.state.entities.some((entity) => entity.id === gate.id || entity.id === smelter.id)).toBe(false);
  });

  it("演示：框选 8 台精炼炉批量复制到辖区另一侧（一次事务提交）", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    for (let i = 0; i < 8; i++) state = place(state, "ef_smelter", 300 + i * 200, 0);
    const ids = byBuilding(state, "ef_smelter").map((entity) => entity.id);
    expect(ids.length).toBe(8);
    state = withStock(state, "ef_smelter", 8);
    const before = state.construction["ef_smelter" as BuildingId] ?? 0;
    const dup = batchDuplicateEntities(state, ids, { x: 0, y: 600 });
    expect(dup.ok).toBe(true);
    const all = byBuilding(dup.state, "ef_smelter");
    expect(all.length).toBe(16);
    expect(all.slice(8).map((entity) => entity.position)).toEqual(
      ids.map((_, i) => ({ x: 300 + i * 200, y: 600 })),
    );
    expect(dup.state.construction["ef_smelter" as BuildingId]).toBe(before - 8);
  });
});
