import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import {
  canMoveEntitiesWithinZones,
  getCorePlacementBlockReason,
  getCoreRemovalBlockReason,
  getZones,
  isBuildable,
  isEntityInsideZone,
  isEforgeCoreBuilding,
} from "./zone";
import { getBuilding } from "../content";
import { getBlueprintPlacementPreview, getEntityRemovalBlockReason, hasExactEntityPositionOverlap, placeBuilding, removeEntity } from "../engine";
import type { BlueprintDefinition, BuildingId, GameState, TechId } from "../types";

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function place(state: GameState, buildingId: string, x: number, y: number, count = 1): GameState {
  return placeBuilding(withStock(state, buildingId, count), buildingId as BuildingId, { x, y }, count);
}

describe("M2 · C5 核心与辖区（70×70 格并集、画布无边界）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("放置协议核心立即生成 70×70 格辖区（±35 格 × 64）", () => {
    let state = createEforgeInitialState();
    expect(getZones(state, "home")).toEqual([]);
    expect(isBuildable(state, "home", 0, 0)).toBe(false);

    state = place(state, "ef_core", 0, 0);
    const core = state.entities.find((entity) => String(entity.buildingId) === "ef_core")!;
    expect(core).toBeDefined();
    const zones = getZones(state, "home");
    expect(zones).toHaveLength(1);
    expect(zones[0]).toMatchObject({ coreId: core.id, halfExtentPx: 35 * 64, minX: -2240, maxX: 2240, minY: -2240, maxY: 2240 });
    expect(isBuildable(state, "home", 0, 0)).toBe(true);
    expect(isBuildable(state, "home", 2240, 2240)).toBe(true);
    expect(isBuildable(state, "home", 2241, 0)).toBe(false);
    expect(isBuildable(state, "home", 0, -2241)).toBe(false);
    // 其它基地槽位没有辖区
    expect(isBuildable(state, "verdant", 0, 0)).toBe(false);
  });

  it("辖区外拒绝放置（实体与建造库存均不变），辖区内正常放置", () => {
    const state = place(createEforgeInitialState(), "ef_core", 0, 0);
    const stockState = withStock(state, "ef_smelter", 1);
    const blocked = placeBuilding(stockState, "ef_smelter" as BuildingId, { x: 3000, y: 0 });
    expect(blocked).toBe(stockState);
    expect(blocked.entities).toHaveLength(1);
    expect(blocked.construction.ef_smelter).toBe(stockState.construction.ef_smelter);

    const placed = placeBuilding(stockState, "ef_smelter" as BuildingId, { x: 2000, y: 0 });
    expect(placed).not.toBe(stockState);
    expect(placed.entities).toHaveLength(2);
    expect(placed.entities.some((entity) => String(entity.buildingId) === "ef_smelter" && entity.position.x === 2000)).toBe(true);
    expect(state.entities).toHaveLength(1);
  });

  it("画布无边界：x=200,000 仍可放核心并建辖区，坐标不被截断/回卷", () => {
    let state = place(createEforgeInitialState(), "ef_core", 200000, -150000);
    const core = state.entities.find((entity) => String(entity.buildingId) === "ef_core")!;
    expect(core.position).toEqual({ x: 200000, y: -150000 });
    const zones = getZones(state, "home");
    expect(zones[0]).toMatchObject({ minX: 197760, maxX: 202240, minY: -152240, maxY: -147760 });
    expect(isBuildable(state, "home", 200100, -150000)).toBe(true);
    expect(isBuildable(state, "home", 0, 0)).toBe(false);

    state = place(state, "ef_smelter", 200100, -150000);
    const smelter = state.entities.find((entity) => String(entity.buildingId) === "ef_smelter")!;
    expect(smelter.position).toEqual({ x: 200100, y: -150000 });
    expect(isEntityInsideZone(state, smelter)).toBe(true);
    // 任意远处都不存在“画布边界”导致的可建：只有核心辖区可建
    expect(isBuildable(state, "home", -1_000_000, 1_000_000)).toBe(false);
  });

  it("多核心辖区并集；次级核心同一基地最多 2 座", () => {
    let state = createEforgeInitialState();
    state = { ...state, research: { ...state.research, completedTechIds: [...state.research.completedTechIds, "ef_t_power2" as TechId] } };
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_secondary_core", 8000, 0, 3);
    expect(state.entities.filter((entity) => String(entity.buildingId) === "ef_secondary_core")).toHaveLength(1);
    expect(getCorePlacementBlockReason(state, "home", "ef_secondary_core")).toBeNull();

    state = place(state, "ef_secondary_core", 9000, 0, 3);
    expect(state.entities.filter((entity) => String(entity.buildingId) === "ef_secondary_core")).toHaveLength(2);
    expect(getCorePlacementBlockReason(state, "home", "ef_secondary_core")).toBe("同一基地最多 2 座次级核心");
    const blocked = placeBuilding(state, "ef_secondary_core" as BuildingId, { x: 10000, y: 0 });
    expect(blocked).toBe(state);

    const zones = getZones(state, "home");
    expect(zones).toHaveLength(3);
    expect(isBuildable(state, "home", 0, 0)).toBe(true);
    expect(isBuildable(state, "home", 8000, 0)).toBe(true);
    expect(isBuildable(state, "home", 9000, 0)).toBe(true);
    // 第一座核心辖区到 2240，第二座从 5760 开始：中间 5000 不可建
    expect(isBuildable(state, "home", 5000, 0)).toBe(false);
    expect(isBuildable(state, "home", 6000, 0)).toBe(true);
    expect(isBuildable(state, "home", 7000, 0)).toBe(true);
    expect(isBuildable(state, "home", 11000, 0)).toBe(true);
    expect(isBuildable(state, "home", 12000, 0)).toBe(false);
  });

  it("拆核心前置检查：辖区内仍有其它实体时拦截，清空后可拆", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    const core = state.entities.find((entity) => String(entity.buildingId) === "ef_core")!;
    const smelter = state.entities.find((entity) => String(entity.buildingId) === "ef_smelter")!;
    expect(isEforgeCoreBuilding(core.buildingId)).toBe(true);
    expect(getCoreRemovalBlockReason(state, core.id)).toBe("拆除核心前需先清空其辖区内的其它实体（仍有 1 个）");
    expect(removeEntity(state, core.id)).toBe(state);

    // UI 必须拿到与拦截一致的文案，而不是「返还超出安全整数范围」这种误报。
    const blockReason = getEntityRemovalBlockReason(state, core.id);
    expect(blockReason).toContain("拆除核心前需先清空其辖区内的其它实体（仍有 1 个）");
    expect(blockReason).toContain("再回收核心本身");
    // 辖区内的普通设备本身不被拦截。
    expect(getEntityRemovalBlockReason(state, smelter.id)).toBeNull();

    state = removeEntity(state, smelter.id);
    expect(state.entities.some((entity) => entity.id === smelter.id)).toBe(false);
    expect(getCoreRemovalBlockReason(state, core.id)).toBeNull();
    expect(getEntityRemovalBlockReason(state, core.id)).toBeNull();
    const removed = removeEntity(state, core.id);
    expect(removed).not.toBe(state);
    expect(removed.entities.some((entity) => entity.id === core.id)).toBe(false);
    expect(removed.construction.ef_core).toBe(1);
  });

  it("蓝图与批量移动共用 isBuildable：辖区外拒绝，辖区内允许", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    const smelter = state.entities.find((entity) => String(entity.buildingId) === "ef_smelter")!;
    // 批量移动校验
    expect(hasExactEntityPositionOverlap(state, [{ id: smelter.id, position: { x: 3000, y: 0 } }])).toBe(true);
    expect(hasExactEntityPositionOverlap(state, [{ id: smelter.id, position: { x: 900, y: 0 } }])).toBe(false);
    expect(canMoveEntitiesWithinZones(state, "home", [{ id: smelter.id, position: { x: 3000, y: 0 } }])).toBe(false);
    // 移动核心时辖区跟着走：核心移到 100000 后，旧位置的实体落在辖区外 → 拦截
    const core = state.entities.find((entity) => String(entity.buildingId) === "ef_core")!;
    expect(canMoveEntitiesWithinZones(state, "home", [{ id: core.id, position: { x: 100000, y: 0 } }])).toBe(false);
    expect(canMoveEntitiesWithinZones(state, "home", [
      { id: core.id, position: { x: 100000, y: 0 } },
      { id: smelter.id, position: { x: 100300, y: 0 } },
    ])).toBe(true);

    // 蓝图放置校验
    const blueprint: BlueprintDefinition = {
      id: "bp_zone",
      name: "辖区测试蓝图",
      entities: [{ key: "a", buildingId: "ef_smelter" as BuildingId, offset: { x: 0, y: 0 }, machineCount: 1 }],
      belts: [],
    };
    const withBlueprint: GameState = { ...withStock(state, "ef_smelter", 5), blueprints: [blueprint] };
    const outside = getBlueprintPlacementPreview(withBlueprint, blueprint.id, { x: 3000, y: 0 });
    expect(outside.canPlace).toBe(false);
    expect(outside.blockedReason).toBe("需在集成核心区域内建造（可放置次级核心扩展辖区）");
    const inside = getBlueprintPlacementPreview(withBlueprint, blueprint.id, { x: 900, y: 0 });
    expect(inside.canPlace).toBe(true);
    expect(inside.blockedReason).toBeUndefined();
    // 蓝图自带核心时，新核心的辖区对同一蓝图内的其它实体生效
    const coreBlueprint: BlueprintDefinition = {
      id: "bp_core",
      name: "核心蓝图",
      entities: [
        { key: "core", buildingId: "ef_core" as BuildingId, offset: { x: 0, y: 0 }, machineCount: 1 },
        { key: "smelter", buildingId: "ef_smelter" as BuildingId, offset: { x: 300, y: 0 }, machineCount: 1 },
      ],
      belts: [],
    };
    const withCoreBlueprint: GameState = { ...withStock(withStock(state, "ef_smelter", 5), "ef_core", 1), blueprints: [coreBlueprint] };
    expect(getBlueprintPlacementPreview(withCoreBlueprint, coreBlueprint.id, { x: 50000, y: 0 }).canPlace).toBe(true);
    expect(getBuilding("ef_smelter" as BuildingId).name).toBe("精炼炉");
  });
});
