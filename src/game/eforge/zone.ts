import type { FactoryEntity, GameState, PlanetId } from "../types";
import { getEforgeRules } from "./flags";

/** 产生可建造辖区的核心建筑（§4.3）。 */
export const EFORGE_CORE_BUILDING_IDS = ["ef_core", "ef_secondary_core"] as const;

export function isEforgeCoreBuilding(buildingId: string | undefined | null): boolean {
  return buildingId === "ef_core" || buildingId === "ef_secondary_core";
}

export interface EforgeZoneGeometry {
  tileSize: number;
  coreHalfExtentTiles: number;
  /** 辖区半径（画布坐标 = 格 × tileSize）。 */
  halfExtentPx: number;
  maxSecondaryCores: number;
}

export function getEforgeZoneGeometry(): EforgeZoneGeometry {
  const zone = getEforgeRules()?.zone;
  const tileSize = zone?.tileSize ?? 64;
  const coreHalfExtentTiles = zone?.coreHalfExtentTiles ?? 35;
  return {
    tileSize,
    coreHalfExtentTiles,
    halfExtentPx: tileSize * coreHalfExtentTiles,
    maxSecondaryCores: zone?.maxSecondaryCores ?? 2,
  };
}

export interface EforgeZone {
  coreId: string;
  buildingId: string;
  /** 核心中心（画布坐标，取实体 position 作为锚点）。 */
  cx: number;
  cy: number;
  halfExtentPx: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function zoneFor(coreId: string, buildingId: string, cx: number, cy: number, halfExtentPx: number): EforgeZone {
  return {
    coreId,
    buildingId,
    cx,
    cy,
    halfExtentPx,
    minX: cx - halfExtentPx,
    maxX: cx + halfExtentPx,
    minY: cy - halfExtentPx,
    maxY: cy + halfExtentPx,
  };
}

/**
 * 某基地全部核心辖区（并集由调用方逐区判断）。
 * 画布本身无边界：这里只给出局部可建区，不对坐标范围设任何上限。
 */
export function getZones(
  state: Pick<GameState, "entities">,
  planetId: PlanetId,
): EforgeZone[] {
  const { halfExtentPx } = getEforgeZoneGeometry();
  const zones: EforgeZone[] = [];
  for (const entity of state.entities) {
    if (entity.planetId !== planetId || !isEforgeCoreBuilding(entity.buildingId)) continue;
    zones.push(zoneFor(entity.id, entity.buildingId!, entity.position.x, entity.position.y, halfExtentPx));
  }
  return zones;
}

export function isPointInZone(zone: Pick<EforgeZone, "minX" | "maxX" | "minY" | "maxY">, x: number, y: number): boolean {
  return x >= zone.minX && x <= zone.maxX && y >= zone.minY && y <= zone.maxY;
}

export function isPointInAnyZone(zones: ReadonlyArray<EforgeZone>, x: number, y: number): boolean {
  for (const zone of zones) if (isPointInZone(zone, x, y)) return true;
  return false;
}

/** 可建造判定：位于该基地任一核心辖区并集内（实体重叠由放置命令另行校验）。 */
export function isBuildable(
  state: Pick<GameState, "entities">,
  planetId: PlanetId,
  x: number,
  y: number,
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  return isPointInAnyZone(getZones(state, planetId), x, y);
}

/** 蓝图/批量粘贴：除既有辖区外，本次新放置的核心也会立即产生辖区。 */
export function isBuildableWithExtraCores(
  state: Pick<GameState, "entities">,
  planetId: PlanetId,
  x: number,
  y: number,
  extraCorePositions: ReadonlyArray<{ x: number; y: number }>,
): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const zones = getZones(state, planetId);
  if (isPointInAnyZone(zones, x, y)) return true;
  const { halfExtentPx } = getEforgeZoneGeometry();
  for (const core of extraCorePositions) {
    if (isPointInZone(zoneFor("", "", core.x, core.y, halfExtentPx), x, y)) return true;
  }
  return false;
}

export function isEntityInsideZone(
  state: Pick<GameState, "entities">,
  entity: Pick<FactoryEntity, "planetId" | "position" | "buildingId">,
): boolean {
  if (isEforgeCoreBuilding(entity.buildingId)) return true;
  return isBuildable(state, entity.planetId, entity.position.x, entity.position.y);
}

export function countSecondaryCores(state: Pick<GameState, "entities">, planetId: PlanetId): number {
  let count = 0;
  for (const entity of state.entities) {
    if (entity.planetId === planetId && String(entity.buildingId) === "ef_secondary_core") count += 1;
  }
  return count;
}

/** 放置核心前校验：次级核心每基地最多 maxSecondaryCores 座。 */
export function getCorePlacementBlockReason(
  state: Pick<GameState, "entities">,
  planetId: PlanetId,
  buildingId: string,
): string | null {
  if (buildingId !== "ef_secondary_core") return null;
  const max = getEforgeZoneGeometry().maxSecondaryCores;
  if (countSecondaryCores(state, planetId) >= max) return `同一基地最多 ${max} 座次级核心`;
  return null;
}

/**
 * 拆核心前置检查：必须清空该核心辖区内其它实体（§4.3）。
 * 返回 null 表示可以拆除；否则返回拦截文案。
 */
export function getCoreRemovalBlockReason(state: Pick<GameState, "entities">, entityId: string): string | null {
  const core = state.entities.find((entity) => entity.id === entityId);
  if (!core || !isEforgeCoreBuilding(core.buildingId)) return null;
  const { halfExtentPx } = getEforgeZoneGeometry();
  const zone = zoneFor(core.id, core.buildingId!, core.position.x, core.position.y, halfExtentPx);
  let blocking = 0;
  for (const entity of state.entities) {
    if (entity.id === core.id || entity.planetId !== core.planetId) continue;
    if (isPointInZone(zone, entity.position.x, entity.position.y)) blocking += 1;
  }
  if (blocking > 0) return `拆除核心前需先清空其辖区内的其它实体（仍有 ${blocking} 个）`;
  return null;
}

export interface EforgePositionOverride {
  id: string;
  position: { x: number; y: number };
}

/**
 * 批量移动/拖拽校验（供 `hasExactEntityPositionOverlap` 共用）：
 * 移动后所有实体仍须落在该基地核心辖区并集内；移动核心会带着自己的辖区一起移动。
 */
export function canMoveEntitiesWithinZones(
  state: Pick<GameState, "entities">,
  planetId: PlanetId,
  positions: ReadonlyArray<EforgePositionOverride>,
): boolean {
  if (positions.length === 0) return true;
  const override = new Map(positions.map((entry) => [entry.id, entry.position]));
  const { halfExtentPx } = getEforgeZoneGeometry();
  const zones: EforgeZone[] = [];
  for (const entity of state.entities) {
    if (entity.planetId !== planetId) continue;
    const position = override.get(entity.id) ?? entity.position;
    if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) return false;
    if (isEforgeCoreBuilding(entity.buildingId)) {
      zones.push(zoneFor(entity.id, entity.buildingId!, position.x, position.y, halfExtentPx));
    }
  }
  for (const entity of state.entities) {
    if (entity.planetId !== planetId || isEforgeCoreBuilding(entity.buildingId)) continue;
    const position = override.get(entity.id) ?? entity.position;
    if (!isPointInAnyZone(zones, position.x, position.y)) return false;
  }
  return true;
}
