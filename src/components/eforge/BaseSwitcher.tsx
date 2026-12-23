import type { GameState, PlanetId } from "../../game/types";
import { getEforgeBaseLockReason, getEforgeBaseSlots } from "../../game/eforge/flags";

export interface BaseSwitcherProps {
  state: Pick<GameState, "eforge" | "activePlanetId">;
  onSwitch: (planetId: PlanetId) => void;
  onLockedClick?: (planetId: PlanetId, reason: string) => void;
}

/**
 * 基地切换（C10 骨架）：三个槽位 home / verdant / prairie。
 * 未解锁的前哨槽位显示“未解锁：需前哨基地”，点击只提示、不切换。
 */
export function BaseSwitcher({ state, onSwitch, onLockedClick }: BaseSwitcherProps) {
  const bases = getEforgeBaseSlots();
  return (
    <div className="eforge-base-switcher" role="group" aria-label="基地切换" data-eforge-base-switcher="true">
      {bases.map((base) => {
        const active = state.activePlanetId === base.planetId;
        const lockReason = getEforgeBaseLockReason(state, base.planetId);
        return (
          <button
            key={base.slot}
            type="button"
            className={`eforge-base-switcher__slot${active ? " is-active" : ""}${lockReason ? " is-locked" : ""}`}
            aria-pressed={active}
            aria-disabled={Boolean(lockReason)}
            data-base-slot={base.slot}
            data-base-locked={lockReason ? "true" : "false"}
            title={lockReason ?? `${base.name}（点击切换）`}
            onClick={() => {
              if (lockReason) {
                onLockedClick?.(base.planetId, lockReason);
                return;
              }
              onSwitch(base.planetId);
            }}
          >
            <strong>{base.name}</strong>
            <small>{lockReason ?? (active ? "当前基地" : "点击切换")}</small>
          </button>
        );
      })}
    </div>
  );
}
