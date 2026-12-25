import { useEffect, useState, type CSSProperties } from "react";
import type { GameState, PlanetId } from "../../game/types";
import {
  EFORGE_ONBOARDING_TOGGLE_EVENT,
  dismissEforgeOnboarding,
  getEforgeOnboardingProgress,
  isEforgeOnboardingDismissed,
  resetEforgeOnboarding,
} from "../../game/eforge/onboarding";

export interface EforgeOnboardingProps {
  state: GameState;
  onOpenRegion?: () => void;
  onSwitchBase?: (planetId: PlanetId) => void;
  onOpenTechnology?: () => void;
}

/* 布局交给 .eforge-hud 的列流（本卡片是 HUD 的最后一个子元素）。
 * 早期版本用 position: fixed + left/bottom: 12，会固定在视口左下角，
 * 正好压在 108px 高的施工托盘（.construction-dock）上，形成重叠。
 * 现在保持在 HUD 列内自然排布，只约束宽度。 */
const cardStyle: CSSProperties = {
  width: "min(340px, 100%)",
  background: "rgba(12, 20, 19, 0.94)",
  border: "1px solid rgba(120, 200, 190, 0.4)",
  borderRadius: 10,
  padding: "10px 12px",
  color: "#d8efea",
  fontSize: 12,
  display: "flex",
  flexDirection: "column",
  gap: 6,
  boxShadow: "0 6px 24px rgba(0, 0, 0, 0.35)",
};

/**
 * M7 · Eforge 6 步开局引导卡片（纯派生进度；关闭仅记 UI 偏好）。
 * 全部完成或玩家关闭后不渲染。
 */
export function EforgeOnboarding({ state, onOpenRegion, onSwitchBase, onOpenTechnology }: EforgeOnboardingProps) {
  const [dismissed, setDismissed] = useState(() => isEforgeOnboardingDismissed());
  // J 键（App 全局键位）派发切换事件：关闭后随时可再呼出，再按一次隐藏。
  useEffect(() => {
    const onToggle = () => setDismissed((current) => {
      const next = !current;
      if (next) dismissEforgeOnboarding();
      else resetEforgeOnboarding();
      return next;
    });
    window.addEventListener(EFORGE_ONBOARDING_TOGGLE_EVENT, onToggle);
    return () => window.removeEventListener(EFORGE_ONBOARDING_TOGGLE_EVENT, onToggle);
  }, []);
  const progress = getEforgeOnboardingProgress(state);
  const step = progress.current;
  if (dismissed || !step) return null;
  const handleAction = () => {
    if (step.action === "open_region") onOpenRegion?.();
    else if (step.action === "open_base") onSwitchBase?.(state.activePlanetId);
    else if (step.action === "open_tech") onOpenTechnology?.();
  };
  return (
    <div className="eforge-onboarding" data-eforge-onboarding="true" data-eforge-onboarding-step={step.id} data-eforge-onboarding-index={step.index} style={cardStyle}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <strong style={{ color: "#8fd6c8" }}>开局引导 {progress.completedCount}/{progress.total}</strong>
        <span data-eforge-onboarding-phase={step.phase} style={{ opacity: 0.75 }}>{step.phase}</span>
        <button
          type="button"
          data-eforge-onboarding-dismiss="true"
          onClick={() => { dismissEforgeOnboarding(); setDismissed(true); }}
          style={{ marginLeft: "auto", padding: "1px 8px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.4)", background: "transparent", color: "#a9bcb8", cursor: "pointer", fontSize: 11 }}
        >
          关闭引导
        </button>
      </div>
      <strong data-eforge-onboarding-title={step.title} style={{ fontSize: 13 }}>{step.index}. {step.title}</strong>
      <span style={{ lineHeight: 1.5, opacity: 0.9 }}>{step.detail}</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {progress.steps.map((entry) => (
          <span
            key={entry.id}
            data-eforge-onboarding-dot={entry.id}
            data-done={entry.complete ? "true" : "false"}
            title={entry.shortLabel}
            style={{
              width: 18,
              height: 18,
              borderRadius: 9,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 10,
              border: `1px solid ${entry.complete ? "#5fb6a8" : "rgba(120,200,190,0.35)"}`,
              background: entry.complete ? "rgba(95, 182, 168, 0.45)" : "transparent",
              color: entry.complete ? "#eaf7f4" : "#7f9a96",
            }}
          >
            {entry.complete ? "✓" : progress.steps.findIndex((candidate) => candidate.id === entry.id) + 1}
          </span>
        ))}
        {step.action && step.actionLabel ? (
          <button
            type="button"
            data-eforge-onboarding-action={step.action}
            onClick={handleAction}
            style={{ marginLeft: "auto", padding: "3px 10px", borderRadius: 6, border: "1px solid rgba(120, 200, 190, 0.55)", background: "rgba(60, 130, 120, 0.4)", color: "#eaf7f4", cursor: "pointer", fontSize: 12 }}
          >
            {step.actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
