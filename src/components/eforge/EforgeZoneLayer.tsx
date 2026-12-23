import type { CSSProperties } from "react";
import type { GameState, PlanetId } from "../../game/types";
import { getZones } from "../../game/eforge/zone";

/**
 * 基地画布上的集成核心区域（70×70 格辖区）边界层。
 * 放在 React Flow 的 ViewportPortal 内：坐标直接是画布坐标（无边界，辖区只是局部可建区）。
 */
export function EforgeZoneLayer({ state, planetId }: { state: Pick<GameState, "entities">; planetId: PlanetId }) {
  const zones = getZones(state, planetId);
  if (zones.length === 0) return null;
  return (
    <div className="eforge-zone-layer" data-eforge-zone-layer="true" aria-hidden="true">
      {zones.map((zone) => (
        <div
          key={zone.coreId}
          className="eforge-zone"
          data-eforge-zone-core={zone.coreId}
          style={{
            position: "absolute",
            left: zone.minX,
            top: zone.minY,
            width: zone.maxX - zone.minX,
            height: zone.maxY - zone.minY,
            border: "2px dashed rgba(120, 200, 190, 0.55)",
            background: "rgba(90, 170, 160, 0.06)",
            boxSizing: "border-box",
            pointerEvents: "none",
          } as CSSProperties}
        >
          <span style={{ position: "absolute", left: 8, top: 6, fontSize: 12, color: "rgba(150, 215, 205, 0.9)", whiteSpace: "nowrap" }}>
            集成核心区域 · {zone.halfExtentPx * 2 / 64}×{zone.halfExtentPx * 2 / 64} 格
          </span>
        </div>
      ))}
    </div>
  );
}
