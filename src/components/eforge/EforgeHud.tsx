import type { GameState, PlanetId } from "../../game/types";
import { getBuilding } from "../../game/content";
import { getEforgeBaseSlotByPlanetId } from "../../game/eforge/flags";
import { getEforgePowerReadModel, isEforgePowerNode } from "../../game/eforge/power";
import { buildStaticEnvironmentRuntime, formatEnvironmentMissing, getEntityEnvironmentPoint, getEnvironmentRules, recipeEnvironmentStatus } from "../../game/eforge/environment";
import { getRecipe } from "../../game/content";
import { collectEforgeHints } from "../../game/eforge/briefing";
import { isEforgeGate } from "../../game/eforge/gates";
import { isEforgeDesktopTrimmed } from "../../eforge/desktopTrim";
import { BaseSwitcher } from "./BaseSwitcher";
import { EforgeOnboarding } from "./EforgeOnboarding";
import { GateInspector } from "./GateInspector";

export interface EforgeHudProps {
  state: GameState;
  onSwitchBase: (planetId: PlanetId) => void;
  onLockedBaseClick?: (planetId: PlanetId, reason: string) => void;
  selectedEntityId?: string | null;
  onToggleEntity?: (entityId: string, enabled: boolean) => void;
  onOpenRegion?: () => void;
  environmentLayerOpen?: boolean;
  onToggleEnvironmentLayer?: () => void;
  onOpenBriefing?: () => void;
  onOpenOutpost?: () => void;
  onOpenTechnology?: () => void;
  /** 在线排行榜入口（web 站；桌面版按 M9 裁剪清单始终隐藏）。 */
  onOpenLeaderboard?: () => void;
}

/**
 * Eforge 顶部 HUD（M2/M3）：基地切换 + 当前基地电网读数（overlay 读数）+ 选中设备开关 + 接入港检视 + 区域图入口。
 * 仅展示派生读数（不落盘）。
 */
export function EforgeHud({ state, onSwitchBase, onLockedBaseClick, selectedEntityId, onToggleEntity, onOpenRegion, environmentLayerOpen, onToggleEnvironmentLayer, onOpenBriefing, onOpenOutpost, onOpenTechnology, onOpenLeaderboard }: EforgeHudProps) {
  const base = getEforgeBaseSlotByPlanetId(state.activePlanetId);
  const hintCount = collectEforgeHints(state, { planetId: state.activePlanetId }).length;
  const readModel = getEforgePowerReadModel(state, state.activePlanetId);
  const envRules = getEnvironmentRules();
  let insufficientCount = 0;
  let insufficientMessage = "";
  if (envRules && envRules.emitters.length > 0) {
    const envRuntime = buildStaticEnvironmentRuntime(state, state.activePlanetId);
    const factorNameByFactor: Record<string, string> = {};
    for (const factor of envRules.factors) factorNameByFactor[factor.id] = factor.name;
    for (const entity of state.entities) {
      if (entity.planetId !== state.activePlanetId || !entity.recipeId || entity.eforgeEnabled === false) continue;
      const recipe = getRecipe(entity.recipeId);
      if (!recipe?.environment) continue;
      const point = getEntityEnvironmentPoint(entity);
      const status = recipeEnvironmentStatus(envRuntime, envRules, state.activePlanetId, recipe, point.x, point.y);
      if (!status.ok) {
        insufficientCount += 1;
        if (!insufficientMessage) insufficientMessage = formatEnvironmentMissing(status.missing, factorNameByFactor);
      }
    }
  }
  const { plan } = readModel;
  const percent = Math.round(Math.max(0, Math.min(1, plan.factor)) * 100);
  const selected = selectedEntityId ? state.entities.find((entity) => entity.id === selectedEntityId) : undefined;
  const selectedBuilding = selected?.buildingId ? getBuilding(selected.buildingId) : undefined;
  const canToggle = Boolean(selected && selected.kind === "machine" && onToggleEntity);
  const enabled = selected?.eforgeEnabled !== false;
  return (
    <div className="eforge-hud nodrag nopan" data-eforge-hud="true">
      <div className="eforge-hud__bar" style={{ background: "rgba(12, 20, 19, 0.86)", border: "1px solid rgba(120, 200, 190, 0.35)", borderRadius: 8, color: "#d8efea", fontSize: 12 }}>
        <span style={{ fontWeight: 700, color: "#8fd6c8" }}>{base?.name ?? "主基地"}</span>
        <BaseSwitcher state={state} onSwitch={onSwitchBase} onLockedClick={onLockedBaseClick} />
        {onOpenRegion ? (
          <button
            type="button"
            className="eforge-open-region"
            data-eforge-open-region="true"
            title="打开区域图 (M)"
            style={{ padding: "2px 8px", borderRadius: 6, border: "1px solid rgba(120, 200, 190, 0.5)", background: "rgba(60, 130, 120, 0.35)", color: "#eaf7f4", cursor: "pointer", fontSize: 12 }}
            onClick={onOpenRegion}
          >
            区域图 (M)
          </button>
        ) : null}
        {onToggleEnvironmentLayer ? (
          <button
            type="button"
            className="eforge-toggle-environment-layer"
            data-eforge-toggle-environment-layer="true"
            title="显示/隐藏酸气氛围层"
            style={{ padding: "2px 8px", borderRadius: 6, border: "1px solid rgba(182, 217, 87, 0.5)", background: environmentLayerOpen ? "rgba(120, 150, 50, 0.35)" : "rgba(60, 130, 120, 0.2)", color: "#eaf7f4", cursor: "pointer", fontSize: 12 }}
            onClick={onToggleEnvironmentLayer}
          >
            环境层
          </button>
        ) : null}
        {onOpenBriefing ? (
          <button
            type="button"
            className="eforge-open-briefing"
            data-eforge-open-briefing={hintCount}
            title="打开工业简报（总览 / 区域页 / 智能提示）"
            style={{ padding: "2px 8px", borderRadius: 6, border: "1px solid rgba(120, 200, 190, 0.5)", background: hintCount > 0 ? "rgba(150, 110, 40, 0.4)" : "rgba(60, 130, 120, 0.25)", color: "#eaf7f4", cursor: "pointer", fontSize: 12 }}
            onClick={onOpenBriefing}
          >
            简报{hintCount > 0 ? ` · ${hintCount}` : ""}
          </button>
        ) : null}
        {onOpenOutpost ? (
          <button
            type="button"
            className="eforge-open-outpost"
            data-eforge-open-outpost="true"
            title="打开据点：订单 / 调度券 / 地区建设 / 商店"
            style={{ padding: "2px 8px", borderRadius: 6, border: "1px solid rgba(222, 190, 110, 0.5)", background: "rgba(110, 88, 36, 0.35)", color: "#f4e6bf", cursor: "pointer", fontSize: 12 }}
            onClick={onOpenOutpost}
          >
            据点
          </button>
        ) : null}
        {onOpenLeaderboard && !isEforgeDesktopTrimmed() ? (
          <button
            type="button"
            className="eforge-open-leaderboard"
            data-eforge-open-leaderboard="true"
            title="打开综合分排行榜（本机计分，云端只存昵称与分数）"
            style={{ padding: "2px 8px", borderRadius: 6, border: "1px solid rgba(120, 200, 190, 0.5)", background: "rgba(34, 78, 74, 0.35)", color: "#eaf7f4", cursor: "pointer", fontSize: 12 }}
            onClick={onOpenLeaderboard}
          >
            排行
          </button>
        ) : null}
      </div>
      {insufficientCount > 0 ? (
        <div
          className="eforge-environment-alert"
          data-eforge-environment-alert={insufficientCount}
          style={{ background: "rgba(70, 26, 20, 0.88)", border: "1px solid rgba(224, 80, 64, 0.6)", borderRadius: 8, padding: "6px 10px", color: "#ffd9d2", fontSize: 12 }}
        >
          环境不足 · {insufficientCount} 台：{insufficientMessage || "需要酸气氛围 ≥1，当前 0"}，把设备移入气体散布机覆盖范围，或检查散布机供电与酸气供应。
        </div>
      ) : null}
      <div
        className="eforge-power-readout"
        data-eforge-power-readout="true"
        data-power-factor={percent}
        style={{ background: "rgba(12, 20, 19, 0.86)", border: "1px solid rgba(120, 200, 190, 0.35)", borderRadius: 8, padding: "6px 10px", color: "#d8efea", fontSize: 12 }}
      >
        <span>电网 <strong>{plan.networks.length}</strong> 张</span>
        <span>发电 <strong>{plan.generationKw.toFixed(1)}</strong> kW</span>
        <span>需求 <strong>{plan.demandKw.toFixed(1)}</strong> kW</span>
        <span style={{ color: percent >= 100 ? "#8fd6c8" : "#f0b35a" }}>供电 <strong>{percent}%</strong></span>
        {plan.disconnectedEntities > 0 ? <span style={{ color: "#f07a6a" }}>未接入 <strong>{plan.disconnectedEntities}</strong> 台</span> : null}
        {plan.networks.length === 0 && state.entities.some((entity) => entity.planetId === state.activePlanetId) ? <span style={{ color: "#f07a6a" }}>未放置协议核心：全部设备未接入电网</span> : null}
      </div>
      {selected && selectedBuilding ? (
        isEforgeGate(selected) ? (
          <GateInspector state={state} entity={selected} />
        ) : (
        <div
          className="eforge-selected-readout"
          data-eforge-selected-readout="true"
          style={{ background: "rgba(12, 20, 19, 0.86)", border: "1px solid rgba(120, 200, 190, 0.35)", borderRadius: 8, padding: "6px 10px", color: "#d8efea", fontSize: 12 }}
        >
          <span>{selectedBuilding.name}</span>
          {isEforgePowerNode(selected) ? (
            <span>电力节点 · 出力 {Math.round(readModel.plan.powerOutputByEntity.get(selected.id) ?? selected.powerOutputKw ?? 0)} kW</span>
          ) : (
            <span>供电 {Math.round((readModel.plan.factorByEntity.get(selected.id) ?? selected.powerFactor ?? 0) * 100)}% · 优先级 {selected.powerPriority ?? 2}</span>
          )}
          {canToggle ? (
            <button
              type="button"
              className="eforge-entity-toggle"
              data-eforge-entity-toggle="true"
              style={{ marginLeft: "auto", padding: "2px 8px", borderRadius: 6, border: "1px solid rgba(120, 200, 190, 0.5)", background: enabled ? "rgba(60, 130, 120, 0.35)" : "rgba(150, 70, 60, 0.4)", color: "#eaf7f4", cursor: "pointer", fontSize: 12 }}
              onClick={() => onToggleEntity?.(selected.id, !enabled)}
            >
              {enabled ? "关闭设备" : "开启设备"}
            </button>
          ) : null}
        </div>
        )
      ) : null}
      <EforgeOnboarding state={state} onOpenRegion={onOpenRegion} onSwitchBase={onSwitchBase} onOpenTechnology={onOpenTechnology} />
    </div>
  );
}
