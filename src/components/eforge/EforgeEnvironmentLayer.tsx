import type { CSSProperties } from "react";
import type { GameState, PlanetId } from "../../game/types";
import {
  buildEnvironmentReadModel,
  buildStaticEnvironmentRuntime,
  formatEnvironmentMissing,
  getEntityEnvironmentPoint,
  getEnvironmentRules,
  recipeEnvironmentStatus,
} from "../../game/eforge/environment";
import { getRecipe } from "../../game/content";

/**
 * M6 · C4 环境层 overlay（§4.8）：
 * 活跃发射器半透明圆（因子色 8% 填充 + 虚线边 + “酸气 +1” 标签），不活跃灰虚线；
 * 环境不足的机器红色角标。仅派生读数，不写 GameState。
 * 环境运行时不落盘：UI 依据「上一步活跃发射器」静态重建近似集合（酸气输入足 + 通电 + 启用）。
 */
export function EforgeEnvironmentLayer({
  state,
  planetId,
  visible = true,
}: {
  state: Pick<GameState, "entities">;
  planetId: PlanetId;
  visible?: boolean;
}) {
  if (!visible) return null;
  const rules = getEnvironmentRules();
  if (!rules || rules.emitters.length === 0) return null;
  const runtime = buildStaticEnvironmentRuntime(state, planetId);
  const readModel = buildEnvironmentReadModel(state, runtime, planetId);
  const insufficient = new Map<string, string>();
  for (const entity of state.entities) {
    if (entity.planetId !== planetId || !entity.recipeId) continue;
    const recipe = getRecipe(entity.recipeId);
    if (!recipe?.environment) continue;
    const point = getEntityEnvironmentPoint(entity);
    const status = recipeEnvironmentStatus(runtime, rules, planetId, recipe, point.x, point.y);
    if (!status.ok) insufficient.set(entity.id, `环境不足：${formatEnvironmentMissing(status.missing, readModel.factorNameByFactor)}`);
  }
  return (
    <div className="eforge-environment-layer" data-eforge-environment-layer="true" aria-hidden="true">
      {[...readModel.activeEmitters, ...readModel.inactiveEmitters].map((emitter) => {
        const active = readModel.activeEmitterIds.has(emitter.id);
        const entity = state.entities.find((entry) => entry.id === emitter.id);
        if (!entity) return null;
        const center = getEntityEnvironmentPoint(entity);
        const cx = center.x;
        const cy = center.y;
        const diameter = emitter.radiusPx * 2;
        return (
          <div
            key={emitter.id}
            className="eforge-env-emitter"
            data-eforge-env-emitter={emitter.id}
            data-active={active ? "true" : "false"}
            style={{
              position: "absolute",
              left: cx - emitter.radiusPx,
              top: cy - emitter.radiusPx,
              width: diameter,
              height: diameter,
              borderRadius: "50%",
              border: active ? `1.5px dashed ${emitter.color}` : "1.5px dashed rgba(160, 170, 170, 0.45)",
              background: active ? `${emitter.color}14` : "transparent",
              boxSizing: "border-box",
              pointerEvents: "none",
            } as CSSProperties}
          >
            <span style={{ position: "absolute", left: emitter.radiusPx - 34, top: 6, fontSize: 11, color: active ? emitter.color : "rgba(160, 170, 170, 0.65)", whiteSpace: "nowrap" }}>
              {readModel.factorNameByFactor[emitter.factor] ?? emitter.factor} +{emitter.strength}
            </span>
          </div>
        );
      })}
      {[...insufficient.entries()].map(([entityId, message]) => {
        const entity = state.entities.find((entry) => entry.id === entityId);
        if (!entity) return null;
        return (
          <div
            key={entityId}
            className="eforge-env-insufficient"
            data-eforge-env-insufficient={entityId}
            title={message}
            style={{
              position: "absolute",
              left: entity.position.x - 6,
              top: entity.position.y - 6,
              width: 14,
              height: 14,
              borderRadius: "50%",
              background: "#e05040",
              border: "2px solid #fff",
              boxSizing: "border-box",
              pointerEvents: "none",
            } as CSSProperties}
          />
        );
      })}
    </div>
  );
}
