import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { GameState } from "../../game/types";
import type { EforgeForageGroup, RegionBaseSlot } from "../../eforge/types";
import {
  harvestAllReadyForage,
  harvestForageSpot,
  type HarvestFailReason,
} from "../../game/eforge/region";
import { getEforgeRegionReadModel } from "../../game/eforge/regionReadModel";

export interface ForagePanelProps {
  state: GameState;
  storageSlot?: RegionBaseSlot;
  focusSpecies?: string | null;
  onClose: () => void;
  onCommit: (updater: (current: GameState) => GameState) => boolean | void;
  onNotice?: (message: string) => void;
  onSelectStorage?: (slot: RegionBaseSlot) => void;
}

const GROUPS: { id: EforgeForageGroup; label: string; color: string }[] = [
  { id: "valley", label: "谷地", color: "#6fcf8a" },
  { id: "wuling", label: "武陵", color: "#e4c15a" },
  { id: "wild", label: "野外", color: "#57c7c7" },
  { id: "variant", label: "变种", color: "#b07fd6" },
];

const panelStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 10,
  padding: 12,
  fontSize: 12,
  color: "#d8efea",
};

const cardStyle: CSSProperties = {
  background: "rgba(20, 34, 32, 0.9)",
  border: "1px solid rgba(120, 200, 190, 0.28)",
  borderRadius: 8,
  padding: "8px 10px",
  display: "flex",
  flexDirection: "column",
  gap: 5,
};

const buttonStyle: CSSProperties = {
  padding: "3px 8px",
  borderRadius: 6,
  border: "1px solid rgba(120, 200, 190, 0.5)",
  background: "rgba(60, 130, 120, 0.35)",
  color: "#eaf7f4",
  cursor: "pointer",
  fontSize: 12,
};

const disabledButtonStyle: CSSProperties = {
  ...buttonStyle,
  opacity: 0.45,
  cursor: "not-allowed",
};

function formatDuration(steps: number): string {
  const total = Math.max(0, Math.floor(steps));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function harvestFailText(reason: HarvestFailReason, name: string, baseName: string): string {
  switch (reason) {
    case "warehouse_full": return `${baseName}仓库已满，无法入库：${name}`;
    case "base_locked": return `${baseName}尚未解锁，无法入库`;
    case "not_ready": return `${name} 再生中`;
    case "locked": return `${name} 尚未解锁`;
    case "unknown_spot": return "未找到野采点";
    default: return "采集失败";
  }
}

/**
 * 野采点面板（P1-C，§4.2.10.7）：按 group 分组列出 20 个品种，展开列出点位；
 * 单个「采集」或底部「全部采集」都直接入收纳基地核心仓库。所有就绪点都能在此找到。
 */
export function ForagePanel({
  state,
  storageSlot = "home",
  focusSpecies = null,
  onClose,
  onCommit,
  onNotice,
  onSelectStorage,
}: ForagePanelProps) {
  const readModel = useMemo(() => getEforgeRegionReadModel(state), [state]);
  const forage = readModel.forage;
  const unlockedBases = readModel.bases.filter((base) => base.unlocked);
  const effectiveSlot: RegionBaseSlot = unlockedBases.some((base) => base.slot === storageSlot) ? storageSlot : "home";
  const baseName = readModel.bases.find((base) => base.slot === effectiveSlot)?.name ?? "主基地";
  const [expanded, setExpanded] = useState<string | null>(focusSpecies);

  useEffect(() => {
    if (focusSpecies) setExpanded(focusSpecies);
  }, [focusSpecies]);

  const harvestOne = (spotId: string) => {
    const spot = forage.spots.find((entry) => entry.spotId === spotId);
    if (!spot) return;
    const result = harvestForageSpot(state, spotId, effectiveSlot);
    if (!result.ok) {
      onNotice?.(harvestFailText(result.reason, spot.name, baseName));
      return;
    }
    const accepted = onCommit(() => result.state);
    if (accepted === false) {
      onNotice?.("操作未生效：条件或材料不足");
      return;
    }
    onNotice?.(`采集 ${spot.name} ×${result.qty} → ${baseName}仓库`);
  };

  const harvestAll = () => {
    const result = harvestAllReadyForage(state, effectiveSlot);
    if (result.harvested.length === 0) {
      const firstSkipped = result.skipped[0];
      if (firstSkipped) {
        const reason = harvestFailText(firstSkipped.reason, "野采点", baseName);
        onNotice?.(reason);
      } else {
        onNotice?.("没有可采集的野采点");
      }
      return;
    }
    const accepted = onCommit(() => result.state);
    if (accepted === false) {
      onNotice?.("操作未生效：条件或材料不足");
      return;
    }
    const skippedNote = result.skipped.length > 0 ? `（${result.skipped.length} 处未采：${harvestFailText(result.skipped[0].reason, "野采点", baseName)}）` : "";
    onNotice?.(`采集 ${result.harvested.length} 处野采点 → ${baseName}仓库${skippedNote}`);
  };

  return (
    <div className="eforge-forage-panel" data-forage-panel="true" style={panelStyle}>
      <header style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <strong style={{ fontSize: 15, color: "#8fd6c8" }}>野采点（{forage.totals.ready}/{forage.totals.total} 可采）</strong>
          <small style={{ opacity: 0.78 }}>
            收纳基地：{baseName}仓库{forage.nextRegrow > 0 ? ` · 下次成熟 ${formatDuration(forage.nextRegrow)}` : ""}
          </small>
        </div>
        <button type="button" data-forage-close="true" style={buttonStyle} onClick={onClose}>返回</button>
      </header>

      <div data-forage-totals="true" style={{ display: "flex", gap: 10, flexWrap: "wrap", opacity: 0.85 }}>
        <span>可采 {forage.totals.harvestable}</span>
        <span>再生中 {forage.totals.regrowing}</span>
        <span>未解锁 {forage.totals.locked}</span>
      </div>

      {forage.bySpecies.map((species) => ({ species, group: GROUPS.find((group) => group.id === species.group) ?? GROUPS[0] }))
        .filter(({ species }) => species.total > 0)
        .reduce<{ group: (typeof GROUPS)[number]; rows: typeof forage.bySpecies }[]>((acc, { species, group }) => {
          const last = acc[acc.length - 1];
          if (last && last.group.id === group.id) last.rows.push(species);
          else acc.push({ group, rows: [species] });
          return acc;
        }, [])
        .map(({ group, rows }) => (
          <section key={group.id} data-forage-group={group.id} style={cardStyle}>
            <strong style={{ color: group.color }}>{group.label}（{rows.reduce((sum, row) => sum + row.ready, 0)}/{rows.reduce((sum, row) => sum + row.total, 0)}）</strong>
            {rows.map((species) => {
              const isOpen = expanded === species.speciesId;
              const ownSpots = forage.spots.filter((spot) => spot.species === species.speciesId);
              return (
                <div
                  key={species.speciesId}
                  data-forage-species={species.speciesId}
                  data-forage-ready={species.ready}
                  data-forage-total={species.total}
                  data-forage-unlocked={species.unlocked ? "true" : "false"}
                  style={{ display: "flex", flexDirection: "column", gap: 4 }}
                >
                  <button
                    type="button"
                    data-forage-species-toggle={species.speciesId}
                    aria-expanded={isOpen ? "true" : "false"}
                    onClick={() => setExpanded(isOpen ? null : species.speciesId)}
                    style={{ ...buttonStyle, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", textAlign: "left", background: isOpen ? "rgba(90,180,165,0.32)" : "rgba(30, 54, 50, 0.7)" }}
                  >
                    <i style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 16, height: 16, borderRadius: 9, background: species.unlocked ? group.color : "rgba(120,132,132,0.65)", color: "#0b1716", fontStyle: "normal", fontWeight: 700, fontSize: 9 }}>
                      {species.name.slice(0, 1)}
                    </i>
                    <span>{species.name}</span>
                    <small data-forage-species-count="true">{species.ready}/{species.total}</small>
                    <small>每次 ×{species.yieldQty}</small>
                    <small>再生 {formatDuration(species.respawnSteps)}</small>
                    {!species.unlocked ? (
                      <small style={{ color: "#f0b35a" }}>{species.lockReason ?? "未解锁"}</small>
                    ) : species.nextRegrow > 0 ? (
                      <small style={{ opacity: 0.8 }}>下次 {formatDuration(species.nextRegrow)}</small>
                    ) : null}
                  </button>
                  {isOpen ? (
                    <div data-forage-spots={species.speciesId} style={{ display: "flex", flexDirection: "column", gap: 3, paddingLeft: 8 }}>
                      {ownSpots.map((spot) => (
                        <div
                          key={spot.spotId}
                          data-forage-spot={spot.spotId}
                          data-forage-spot-ready={spot.ready ? "true" : "false"}
                          data-forage-spot-regrow={spot.regrow}
                          style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}
                        >
                          <span>{spot.spotId}</span>
                          <small style={{ opacity: 0.65 }}>({spot.x}, {spot.y})</small>
                          {!spot.unlocked ? (
                            <small style={{ color: "#f0b35a" }}>{spot.lockReason ?? "未解锁"}</small>
                          ) : spot.ready ? (
                            <button
                              type="button"
                              data-forage-harvest={spot.spotId}
                              style={buttonStyle}
                              onClick={() => harvestOne(spot.spotId)}
                            >
                              采集 ×{spot.yieldQty}
                            </button>
                          ) : (
                            <small style={{ opacity: 0.8 }}>再生中 {formatDuration(spot.regrow)}</small>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </section>
        ))}

      <footer style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        <button
          type="button"
          data-forage-harvest-all="true"
          disabled={forage.totals.harvestable === 0}
          style={forage.totals.harvestable === 0 ? disabledButtonStyle : { ...buttonStyle, padding: "5px 10px" }}
          onClick={harvestAll}
        >
          全部采集（→ {baseName}）
        </button>
        <small style={{ opacity: 0.7 }}>
          手动采集直接进入收纳基地核心仓库；每个点采后进入再生倒计时（不欠账）。
          {onSelectStorage && unlockedBases.length > 1 ? " 收纳基地可在区域图顶栏切换。" : ""}
        </small>
      </footer>
    </div>
  );
}
