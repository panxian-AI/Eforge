import { getBatchRemovalBlockReasons, getPlanetTrayItemFreeCapacity, moveEntities, removeEntities } from "../engine";
import type { BuildingId, FactoryEntity, GameState, ItemId } from "../types";
import { isEforgeRules } from "./flags";
import { canMoveEntitiesWithinZones } from "./zone";

/**
 * M5 · C8 批量模式事务（§4.10）：移动 / 旋转 90° / 复制 / 删除 / 存为蓝图 / 收纳。
 * 每个操作要么整体提交一次（纯函数返回新 state），要么因辖区、施工库存、
 * 已绑定接入港或托盘容量不足而整批拒绝（返回原 state）。
 */
export interface EforgeBatchResult {
  state: GameState;
  ok: boolean;
  reasons: string[];
}

const EPSILON = 1e-6;

function resolveSelected(state: GameState, entityIds: readonly string[]): FactoryEntity[] {
  const ids = new Set(entityIds);
  return state.entities.filter((entity) => ids.has(entity.id) && !entity.interactionLocked && entity.planetId === state.activePlanetId);
}

function ok(state: GameState): EforgeBatchResult {
  return { state, ok: true, reasons: [] };
}

function reject(state: GameState, reason: string): EforgeBatchResult {
  return { state, ok: false, reasons: [reason] };
}

/** 批量移动：以 delta 整体平移，所有目标须落在核心辖区并集内，否则整批拒绝。 */
export function batchMoveEntities(state: GameState, entityIds: readonly string[], delta: { x: number; y: number }): EforgeBatchResult {
  if (!isEforgeRules()) return reject(state, "仅集成工造模式支持批量移动");
  const selected = resolveSelected(state, entityIds);
  if (selected.length === 0 || !Number.isFinite(delta.x) || !Number.isFinite(delta.y)) return reject(state, "没有可移动的选中设备");
  const positions = selected.map((entity) => ({ id: entity.id, position: { x: entity.position.x + delta.x, y: entity.position.y + delta.y } }));
  if (!canMoveEntitiesWithinZones(state, state.activePlanetId, positions)) return reject(state, "移动后超出核心辖区，已取消整批移动");
  return ok(moveEntities(state, positions));
}

/** 批量旋转 90°（degrees = 90 | 180 | 270）：绕选区中心旋转，旋转后须全部落在辖区内。 */
export function batchRotateEntities(state: GameState, entityIds: readonly string[], degrees: 90 | 180 | 270): EforgeBatchResult {
  if (!isEforgeRules()) return reject(state, "仅集成工造模式支持批量旋转");
  const selected = resolveSelected(state, entityIds);
  if (selected.length === 0) return reject(state, "没有可旋转的选中设备");
  const cx = selected.reduce((sum, entity) => sum + entity.position.x, 0) / selected.length;
  const cy = selected.reduce((sum, entity) => sum + entity.position.y, 0) / selected.length;
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const positions = selected.map((entity) => {
    const dx = entity.position.x - cx;
    const dy = entity.position.y - cy;
    return {
      id: entity.id,
      position: { x: Math.round(cx + dx * cos - dy * sin), y: Math.round(cy + dx * sin + dy * cos) },
    };
  });
  if (!canMoveEntitiesWithinZones(state, state.activePlanetId, positions)) return reject(state, "旋转后超出核心辖区，已取消整批旋转");
  return ok(moveEntities(state, positions));
}

/** 批量复制：按 delta 偏移复制选中设备与它们之间的传送带，扣施工库存，一次提交。 */
export function batchDuplicateEntities(state: GameState, entityIds: readonly string[], delta: { x: number; y: number }): EforgeBatchResult {
  if (!isEforgeRules()) return reject(state, "仅集成工造模式支持批量复制");
  const selected = resolveSelected(state, entityIds);
  if (selected.length === 0 || !Number.isFinite(delta.x) || !Number.isFinite(delta.y)) return reject(state, "没有可复制的选中设备");
  const selectedIds = new Set(selected.map((entity) => entity.id));
  const needed = new Map<BuildingId, number>();
  for (const entity of selected) {
    if (!entity.buildingId) return reject(state, "所选内容含不可复制节点");
    needed.set(entity.buildingId, (needed.get(entity.buildingId) ?? 0) + entity.machineCount);
  }
  const construction = { ...state.construction };
  for (const [buildingId, amount] of needed) {
    if (Math.floor(construction[buildingId] ?? 0) < amount) return reject(state, `施工库存不足：${buildingId} 需要 ${amount}`);
    construction[buildingId] = (construction[buildingId] ?? 0) - amount;
  }
  const clones = selected.map((entity) => ({
    ...entity,
    id: `entity_${state.nextId + selected.indexOf(entity)}`,
    position: { x: entity.position.x + delta.x, y: entity.position.y + delta.y },
    inputs: { ...entity.inputs },
    outputs: { ...entity.outputs },
  }));
  const nextId = state.nextId + selected.length;
  const idMap = new Map(selected.map((entity, index) => [entity.id, clones[index].id]));
  const clonedBelts = state.belts
    .filter((belt) => selectedIds.has(belt.source) && selectedIds.has(belt.target))
    .map((belt, index) => ({
      ...belt,
      id: `belt_${nextId + index}`,
      source: idMap.get(belt.source)!,
      target: idMap.get(belt.target)!,
    }));
  const next: GameState = {
    ...state,
    nextId: nextId + clonedBelts.length,
    construction,
    entities: [...state.entities, ...clones],
    belts: [...state.belts, ...clonedBelts],
  };
  const newPositions = clones.map((entity) => ({ id: entity.id, position: entity.position }));
  if (!canMoveEntitiesWithinZones(next, state.activePlanetId, newPositions)) return reject(state, "复制目标超出核心辖区，已取消整批复制");
  return ok(next);
}

/** 批量删除：含已绑定接入港则整批拦截并列出需解绑的链接；否则一次原子提交。 */
export function batchDeleteEntities(state: GameState, entityIds: readonly string[]): EforgeBatchResult {
  if (!isEforgeRules()) return reject(state, "仅集成工造模式支持批量删除");
  const selected = resolveSelected(state, entityIds);
  if (selected.length === 0) return reject(state, "没有可删除的选中设备");
  const reasons = getBatchRemovalBlockReasons(state, selected.map((entity) => entity.id));
  if (reasons.length > 0) return { state, ok: false, reasons };
  const next = removeEntities(state, selected.map((entity) => entity.id));
  if (next === state) return reject(state, "批量删除未能完成（设备锁定或库存溢出）");
  return ok(next);
}

/**
 * 批量收纳：把所选设备 inputs/outputs 中的物品一次性收回核心基地托盘；
 * 托盘容量不足则整批拒绝（不产生部分搬运）。设备本身保留。
 */
export function batchStoreEntities(state: GameState, entityIds: readonly string[]): EforgeBatchResult {
  if (!isEforgeRules()) return reject(state, "仅集成工造模式支持批量收纳");
  const selected = resolveSelected(state, entityIds);
  if (selected.length === 0) return reject(state, "没有可收纳的选中设备");
  const planetId = state.activePlanetId;
  const totals = new Map<ItemId, number>();
  for (const entity of selected) {
    for (const [itemId, amount] of Object.entries(entity.inputs)) {
      if (amount && amount > 0) totals.set(itemId as ItemId, (totals.get(itemId as ItemId) ?? 0) + Math.floor(amount + EPSILON));
    }
    for (const [itemId, amount] of Object.entries(entity.outputs)) {
      if (amount && amount > 0) totals.set(itemId as ItemId, (totals.get(itemId as ItemId) ?? 0) + Math.floor(amount + EPSILON));
    }
  }
  for (const [itemId, amount] of totals) {
    if (getPlanetTrayItemFreeCapacity(state, planetId, itemId) < amount) {
      return reject(state, `核心托盘容量不足，无法收纳 ${amount} 件 ${itemId}`);
    }
  }
  if (totals.size === 0) return ok(state);
  const selectedIds = new Set(selected.map((entity) => entity.id));
  const tray = { ...(state.tray as unknown as Record<string, number>) };
  for (const [itemId, amount] of totals) tray[itemId] = (tray[itemId] ?? 0) + amount;
  const entities = state.entities.map((entity) => selectedIds.has(entity.id)
    ? { ...entity, inputs: {}, outputs: {} }
    : entity);
  return ok({
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, [planetId]: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
    entities,
  });
}
