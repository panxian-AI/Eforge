import { useMemo, useState, type CSSProperties } from "react";
import type { GameState } from "../../game/types";
import type { ProductionStatisticsWindow } from "../../game/productionStatistics";
import { buildEforgeBriefing, getBriefingWindowLabel } from "../../game/eforge/briefing";
import { getEforgeBaseSlotByPlanetId } from "../../game/eforge/flags";

export interface BriefingPanelProps {
  state: GameState;
  onClose: () => void;
  onOpenRegion?: () => void;
  onOpenOutpost?: () => void;
  onNotice?: (message: string) => void;
}

type BriefingTab = "overview" | "region" | "hints";

const panelStyle: CSSProperties = {
  position: "fixed",
  top: 0,
  right: 0,
  bottom: 0,
  width: "min(560px, 100vw)",
  zIndex: 70,
  background: "rgba(10, 18, 17, 0.97)",
  borderLeft: "1px solid rgba(120, 200, 190, 0.35)",
  color: "#d8efea",
  display: "flex",
  flexDirection: "column",
  fontSize: 12,
};

const headerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  flexWrap: "wrap",
  padding: "10px 12px",
  borderBottom: "1px solid rgba(120, 200, 190, 0.3)",
};

const cardStyle: CSSProperties = {
  background: "rgba(22, 40, 37, 0.75)",
  border: "1px solid rgba(120, 200, 190, 0.22)",
  borderRadius: 8,
  padding: "8px 10px",
  display: "flex",
  flexDirection: "column",
  gap: 4,
};

const sectionTitleStyle: CSSProperties = { fontSize: 12, fontWeight: 700, color: "#8fd6c8", margin: "4px 0 2px" };

function pct(value: number): string {
  return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
}

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}

const TREND_TEXT: Record<string, string> = { up: "↑ 上升", down: "↓ 下降", flat: "→ 平稳" };

/**
 * M7 · C7 工业简报面板（总览 / 区域页 / 提示）。
 * 只读派生读数（buildEforgeBriefing），不修改 GameState。
 */
export function BriefingPanel({ state, onClose, onOpenRegion, onOpenOutpost }: BriefingPanelProps) {
  const [tab, setTab] = useState<BriefingTab>("overview");
  const [windowId, setWindowId] = useState<ProductionStatisticsWindow>("minute");
  const briefing = useMemo(
    () => buildEforgeBriefing(state, { planetId: state.activePlanetId, windowId }),
    [state, windowId],
  );
  const baseName = getEforgeBaseSlotByPlanetId(state.activePlanetId)?.name ?? state.activePlanetId;
  const { overview, region, hints } = briefing;

  return (
    <div className="eforge-briefing-panel" data-eforge-briefing="true" style={panelStyle}>
      <header style={headerStyle}>
        <strong style={{ fontSize: 14, color: "#8fd6c8" }}>工业简报</strong>
        <small data-briefing-base={state.activePlanetId} style={{ opacity: 0.75 }}>{baseName} · {getBriefingWindowLabel(windowId)}</small>
        <div style={{ display: "flex", gap: 6 }}>
          {([
            ["overview", "总览"],
            ["region", "区域页"],
            ["hints", `提示 ${hints.length}`],
          ] as [BriefingTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-briefing-tab={id}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              style={{
                padding: "3px 10px",
                borderRadius: 6,
                border: "1px solid rgba(120, 200, 190, 0.5)",
                background: tab === id ? "rgba(90, 180, 165, 0.5)" : "rgba(60, 130, 120, 0.25)",
                color: "#eaf7f4",
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          {onOpenRegion ? <button type="button" data-briefing-open-region="true" onClick={onOpenRegion} style={{ padding: "3px 8px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.5)", background: "rgba(60,130,120,0.3)", color: "#eaf7f4", cursor: "pointer", fontSize: 12 }}>区域图</button> : null}
          {onOpenOutpost ? <button type="button" data-briefing-open-outpost="true" onClick={onOpenOutpost} style={{ padding: "3px 8px", borderRadius: 6, border: "1px solid rgba(222, 190, 110, 0.5)", background: "rgba(120, 96, 40, 0.35)", color: "#f4e6bf", cursor: "pointer", fontSize: 12 }}>据点</button> : null}
          <button type="button" data-briefing-close="true" onClick={onClose} style={{ padding: "3px 10px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.5)", background: "rgba(60,130,120,0.35)", color: "#eaf7f4", cursor: "pointer", fontSize: 12 }}>关闭</button>
        </div>
      </header>

      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        {tab === "overview" ? (
          <>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span>窗口</span>
                <select
                  data-briefing-window="true"
                  value={windowId}
                  onChange={(event) => setWindowId(event.target.value as ProductionStatisticsWindow)}
                  style={{ padding: "2px 6px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.45)", background: "rgba(30,52,48,0.9)", color: "#eaf7f4", fontSize: 12 }}
                >
                  <option value="minute">过去 1 分钟</option>
                  <option value="ten-minutes">过去 10 分钟</option>
                </select>
              </label>
              <span data-briefing-counts="true" style={{ opacity: 0.85 }}>
                设备 {overview.counts.total} 台：运转 {overview.counts.running} · 警告 {overview.counts.warning} · 堵塞/停机 {overview.counts.blocked} · 待机 {overview.counts.idle}
              </span>
            </div>

            <div style={sectionTitleStyle}>电网卡片</div>
            {overview.power.length === 0 ? <span style={{ opacity: 0.7 }}>尚未解锁基地。</span> : null}
            {overview.power.map((card) => (
              <div key={card.planetId} data-briefing-power={card.planetId} data-power-factor={Math.round(card.factor * 100)} style={cardStyle}>
                <strong>{card.name}电网</strong>
                <span>发电 {card.generationKw.toFixed(1)} kW · 需求 {card.demandKw.toFixed(1)} kW · 实供 {card.deliveredKw.toFixed(1)} kW · 供电 {pct(card.factor)}</span>
                <span>电网 {card.networks} 张 · 未接入 {card.disconnectedEntities} 台 · 区域外送 需求 {card.exportDemandKw.toFixed(1)} / 实际 {card.exportSuppliedKw.toFixed(1)} kW</span>
              </div>
            ))}

            <div style={sectionTitleStyle}>物品收支（每分钟）</div>
            {overview.items.length === 0 ? <span style={{ opacity: 0.7 }}>当前基地没有运转中的产线。</span> : (
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {overview.items.map((row) => (
                  <div key={row.itemId} data-briefing-item={row.itemId} data-item-trend={row.trend} style={{ ...cardStyle, padding: "6px 8px", flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ minWidth: 96 }}>{row.name}</strong>
                    <span data-briefing-item-theoretical={row.theoreticalPerMin.toFixed(1)}>理论 {row.theoreticalPerMin.toFixed(1)}/min</span>
                    <span data-briefing-item-actual={row.actualPerMin.toFixed(1)}>实际 {row.actualPerMin.toFixed(1)}/min</span>
                    <span>消耗 {row.consumptionPerMin.toFixed(1)}/min</span>
                    <span style={{ color: row.netPerMin >= 0 ? "#8fd6c8" : "#f0b35a" }}>净 {signed(row.netPerMin)}</span>
                    <span style={{ opacity: 0.8 }}>{TREND_TEXT[row.trend]}</span>
                  </div>
                ))}
              </div>
            )}

            <div style={sectionTitleStyle}>设备状态</div>
            {overview.devices.length === 0 ? <span style={{ opacity: 0.7 }}>当前基地没有设备。</span> : (
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {overview.devices.map((row) => (
                  <div key={row.entityId} data-briefing-device={row.entityId} data-device-tone={row.statusTone} style={{ ...cardStyle, padding: "6px 8px" }}>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <strong>{row.buildingName} ×{row.machineCount}</strong>
                      {row.recipeName ? <span style={{ opacity: 0.85 }}>{row.recipeName}</span> : null}
                      <span>利用率 {pct(row.utilization)}</span>
                      <span>供电 {pct(row.powerFactor)}</span>
                      <span style={{ marginLeft: "auto", color: row.statusTone === "blocked" ? "#ff9a8a" : row.statusTone === "warning" ? "#f0c987" : row.statusTone === "running" ? "#8fd6c8" : "#a9bcb8" }}>{row.statusLabel}</span>
                    </div>
                    {row.gap ? <span data-briefing-device-gap={row.gap.kind} style={{ color: "#f0c987" }}>缺口：{row.gap.text}</span> : null}
                  </div>
                ))}
              </div>
            )}
          </>
        ) : null}

        {tab === "region" ? (
          <>
            <div data-briefing-forage="true" style={cardStyle}>{region.forageLine}</div>
            <div style={sectionTitleStyle}>采集站（产出 / 供电 / 缓冲 / 状态）</div>
            {region.extractors.length === 0 ? <span style={{ opacity: 0.7 }}>尚未在区域图建造采集站。</span> : null}
            {region.extractors.map((row) => (
              <div key={row.siteId} data-briefing-extractor={row.siteId} data-extractor-status={row.status} style={cardStyle}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <strong>{row.siteName}</strong>
                  <span style={{ opacity: 0.85 }}>{row.buildingName} · {row.itemName}</span>
                  <span style={{ marginLeft: "auto" }}>{row.statusLabel}</span>
                </div>
                <span>产出 {row.actualRatePerMin.toFixed(1)} / {row.theoreticalRatePerMin.toFixed(1)} 件/分 · 供电 {pct(row.supplyFactor)}</span>
                <span>缓冲 {row.buffer}/{row.bufferCapacity}（{pct(row.bufferRatio)}）</span>
                <div style={{ height: 5, borderRadius: 3, background: "rgba(120, 200, 190, 0.16)", overflow: "hidden" }}>
                  <div style={{ width: `${Math.round(row.supplyFactor * 100)}%`, height: "100%", background: "#5fb6a8" }} />
                </div>
              </div>
            ))}

            <div style={sectionTitleStyle}>物流干线 / 电力线（容量 vs 实际）</div>
            {region.links.length === 0 ? <span style={{ opacity: 0.7 }}>尚未在区域图建立链接。</span> : null}
            {region.links.map((row) => (
              <div key={row.linkId} data-briefing-link={row.linkId} data-link-kind={row.kind} data-link-blocked={row.blocked ? "true" : "false"} style={cardStyle}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <strong>{row.fromName} → {row.toName}</strong>
                  <span style={{ opacity: 0.85 }}>{row.tierName}{row.itemName ? ` · ${row.itemName}` : ""}</span>
                  <span style={{ marginLeft: "auto" }}>利用率 {pct(row.utilization)}{row.blocked ? " · 受阻" : ""}</span>
                </div>
                <span>
                  {row.kind === "power"
                    ? `外送需求 ${(row.demandKw ?? 0).toFixed(1)} kW · 实际供应 ${row.actual.toFixed(1)} kW · 容量 ${row.capacity} kW`
                    : `实际 ${row.actual.toFixed(1)} / 容量 ${row.capacity} ${row.unit}`}
                </span>
                <div style={{ height: 5, borderRadius: 3, background: "rgba(120, 200, 190, 0.16)", overflow: "hidden" }}>
                  <div style={{ width: `${Math.round(row.utilization * 100)}%`, height: "100%", background: row.blocked ? "#e07a4f" : row.kind === "power" ? "#d8b86a" : "#5fb6a8" }} />
                </div>
              </div>
            ))}

            <div style={sectionTitleStyle}>瓶颈排序（利用率降序）</div>
            {region.bottlenecks.length === 0 ? <span style={{ opacity: 0.7 }}>暂无链接。</span> : (
              <ol data-briefing-bottlenecks="true" style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 2 }}>
                {region.bottlenecks.map((row) => (
                  <li key={row.linkId} data-briefing-bottleneck={row.linkId}>{row.fromName} → {row.toName} · {pct(row.utilization)}</li>
                ))}
              </ol>
            )}
          </>
        ) : null}

        {tab === "hints" ? (
          <>
            {hints.length === 0 ? <span data-briefing-hints-empty="true" style={{ opacity: 0.75 }}>暂无提示：电网、环境、物流与产线均正常。</span> : null}
            {hints.map((hint, index) => (
              <div
                key={`${hint.code}:${hint.entityId ?? hint.siteId ?? hint.linkId ?? hint.gateId ?? hint.baseSlot ?? index}`}
                data-briefing-hint={hint.code}
                data-hint-code={hint.code}
                style={{ ...cardStyle, borderColor: "rgba(240, 179, 90, 0.35)", background: "rgba(70, 52, 22, 0.35)" }}
              >
                <strong style={{ color: "#f0c987" }}>{hint.title}</strong>
                <span style={{ lineHeight: 1.5 }}>{hint.message}</span>
              </div>
            ))}
          </>
        ) : null}
      </div>
    </div>
  );
}
