import type { CSSProperties } from "react";
import type { GameState, PlanetId } from "../../game/types";
import type { EforgeExtractorRule } from "../../eforge/types";
import { ITEMS } from "../../game/content";
import {
  getExtractorCandidates,
  placeExtractor,
  removeExtractor,
  removeRegionLink,
  setExtractorEnabled,
  setRegionLinkEnabled,
} from "../../game/eforge/region";
import type { EforgeRegionBaseReadout, EforgeRegionNodeReadout } from "../../game/eforge/regionReadModel";

export interface RegionSitePanelProps {
  state: GameState;
  readout: EforgeRegionNodeReadout;
  baseReadout?: EforgeRegionBaseReadout;
  onCommit: (updater: (current: GameState) => GameState) => boolean | void;
  onNotice?: (message: string) => void;
  onEnterBase?: (planetId: PlanetId) => void;
  onOpenLink?: (request: { kind: "logistics" | "power"; siteId: string }) => void;
}

const NODE_TYPE_LABELS: Record<string, string> = {
  base: "基地",
  outpost: "据点",
  geothermal: "地热口",
  resource: "资源点",
};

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
  gap: 6,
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

function itemName(itemId: string): string {
  return (ITEMS as unknown as Record<string, { name?: string } | undefined>)[itemId]?.name ?? itemId;
}

function costText(rule: EforgeExtractorRule): string {
  return Object.entries(rule.cost).map(([itemId, amount]) => `${itemName(itemId)}×${amount}`).join(" + ");
}

export function RegionSitePanel({
  state,
  readout,
  baseReadout,
  onCommit,
  onNotice,
  onEnterBase,
  onOpenLink,
}: RegionSitePanelProps) {
  const { node, unlocked, lockReason, extractor, powerLinks, logisticsLinks } = readout;
  const isSite = node.type === "resource" || node.type === "geothermal";
  const candidates = isSite && !extractor ? getExtractorCandidates(state, node.id) : [];

  const commit = (updater: (current: GameState) => GameState, successMessage?: string) => {
    const accepted = onCommit(updater);
    if (accepted === false) onNotice?.("操作未生效：条件或材料不足");
    else if (successMessage) onNotice?.(successMessage);
  };

  return (
    <div className="eforge-region-site-panel" data-region-site-panel="true" data-region-node-id={node.id} style={panelStyle}>
      <header style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <strong style={{ fontSize: 15, color: "#8fd6c8" }}>{node.name}</strong>
        <small style={{ opacity: 0.75 }}>
          {NODE_TYPE_LABELS[node.type] ?? node.type}
          {node.purity ? ` · 纯度 ×${node.purity}` : ""}
          {` · (${node.x}, ${node.y})`}
        </small>
        {!unlocked && lockReason ? (
          <span data-region-lock-reason="true" style={{ color: "#f0b35a" }}>{lockReason}</span>
        ) : null}
      </header>

      {isSite && unlocked ? (
        <section style={cardStyle} data-extractor-section="true">
          <strong>采集站</strong>
          {extractor ? (
            <>
              <div data-extractor-status={extractor.status} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <span>{extractor.rule?.name ?? extractor.buildingId}</span>
                <span style={{ color: extractor.status === "running" ? "#8fd6c8" : "#f0b35a" }}>{extractor.statusLabel}</span>
              </div>
              <div data-extractor-buffer={extractor.buffer} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <span>缓冲 {extractor.buffer}/{extractor.bufferCapacity}</span>
                <span>供电 {Math.round(extractor.supplyFactor * 100)}%</span>
                <span>产出 {extractor.actualRatePerMin.toFixed(1)}/{extractor.theoreticalRatePerMin.toFixed(1)} 每分钟</span>
              </div>
              <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
                <i style={{ display: "block", height: "100%", width: `${Math.round(extractor.progressRatio * 100)}%`, background: "#8fd6c8" }} />
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  style={buttonStyle}
                  data-extractor-toggle="true"
                  onClick={() => commit((current) => setExtractorEnabled(current, node.id, !extractor.enabled), extractor.enabled ? "已停用采集站" : "已启用采集站")}
                >
                  {extractor.enabled ? "停用采集站" : "启用采集站"}
                </button>
                <button
                  type="button"
                  style={buttonStyle}
                  data-extractor-remove="true"
                  onClick={() => commit((current) => removeExtractor(current, node.id), "已拆除采集站并返还材料")}
                >
                  拆除采集站
                </button>
              </div>
            </>
          ) : (
            <>
              {candidates.length === 0 ? <span style={{ opacity: 0.75 }}>该节点没有可建造的采集站。</span> : null}
              {candidates.map((candidate) => {
                const missing = candidate.missing.filter((line) => line.missing > 0);
                const blocked = Boolean(candidate.lockReason) || missing.length > 0;
                return (
                  <div key={candidate.rule.buildingId} data-extractor-candidate={candidate.rule.buildingId} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      <span>{candidate.rule.name}</span>
                      <small style={{ opacity: 0.75 }}>
                        {candidate.rule.baseRatePerMin > 0 ? `${candidate.rule.baseRatePerMin} 每分钟 × 纯度` : "发电设备"} · {candidate.rule.powerDemandKw} kW
                      </small>
                      <button
                        type="button"
                        data-extractor-build={candidate.rule.buildingId}
                        disabled={blocked}
                        style={blocked ? disabledButtonStyle : buttonStyle}
                        onClick={() => commit((current) => placeExtractor(current, node.id, candidate.rule.buildingId), `已建造${candidate.rule.name}`)}
                      >
                        建造
                      </button>
                    </div>
                    <small style={{ opacity: 0.75 }}>成本：{costText(candidate.rule)}</small>
                    {candidate.lockReason ? <small style={{ color: "#f0b35a" }}>{candidate.lockReason}</small> : null}
                    {missing.length > 0 ? (
                      <small style={{ color: "#f07a6a" }}>材料不足：{missing.map((line) => `${itemName(line.itemId)} 缺 ${line.missing}`).join("、")}</small>
                    ) : null}
                  </div>
                );
              })}
            </>
          )}
        </section>
      ) : null}

      {isSite && unlocked ? (
        <section style={cardStyle} data-power-links-section="true">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <strong>电力线</strong>
            <button
              type="button"
              data-link-new-power="true"
              style={buttonStyle}
              onClick={() => onOpenLink?.({ kind: "power", siteId: node.id })}
            >
              新建电力线
            </button>
          </div>
          {powerLinks.length === 0 ? <span style={{ opacity: 0.75 }}>尚未连接电力线（非自供能采集站不会工作）。</span> : null}
          {powerLinks.map((entry) => (
            <div key={entry.link.id} data-region-power-link={entry.link.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span>{entry.tierName}</span>
              <span>{entry.capacityKw} kW</span>
              <span>供电 {Math.round(entry.factor * 100)}%</span>
              <button
                type="button"
                style={buttonStyle}
                data-link-toggle="true"
                onClick={() => commit((current) => setRegionLinkEnabled(current, entry.link.id, !entry.link.enabled))}
              >
                {entry.link.enabled ? "停用" : "启用"}
              </button>
              <button
                type="button"
                style={buttonStyle}
                data-link-remove="true"
                onClick={() => commit((current) => removeRegionLink(current, entry.link.id), "已拆除电力线并返还材料")}
              >
                拆除
              </button>
            </div>
          ))}
        </section>
      ) : null}

      {isSite && unlocked ? (
        <section style={cardStyle} data-logistics-links-section="true">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <strong>物流干线</strong>
            <button
              type="button"
              data-link-new-logistics="true"
              disabled={!extractor}
              style={extractor ? buttonStyle : disabledButtonStyle}
              onClick={() => onOpenLink?.({ kind: "logistics", siteId: node.id })}
            >
              新建物流干线
            </button>
          </div>
          {!extractor ? <span style={{ opacity: 0.75 }}>先建造采集站，再建立到基地接入港的物流干线。</span> : null}
          {extractor && logisticsLinks.length === 0 ? <span style={{ opacity: 0.75 }}>尚未建立物流干线（采集站产出需要干线运到接入港）。</span> : null}
          {logisticsLinks.map((entry) => (
            <div key={entry.link.id} data-region-logistics-link={entry.link.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span>{entry.tierName}</span>
              <span>{entry.capacityPerMin}/min</span>
              <span>利用率 {Math.round(entry.utilization * 100)}%</span>
              <span style={{ color: entry.valid && !entry.blocked ? "#8fd6c8" : "#f0b35a" }}>
                {!entry.valid ? "停机/绑定失效" : entry.blocked ? "接入港缓冲满" : "运行中"}
              </span>
              <button
                type="button"
                style={buttonStyle}
                data-link-toggle="true"
                onClick={() => commit((current) => setRegionLinkEnabled(current, entry.link.id, !entry.link.enabled))}
              >
                {entry.link.enabled ? "停用" : "启用"}
              </button>
              <button
                type="button"
                style={buttonStyle}
                data-link-remove="true"
                onClick={() => commit((current) => removeRegionLink(current, entry.link.id), "已拆除物流干线并返还材料")}
              >
                拆除
              </button>
            </div>
          ))}
        </section>
      ) : null}

      {node.type === "base" ? (
        <section style={cardStyle} data-base-section="true">
          {unlocked && baseReadout ? (
            <>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <strong>基地概览</strong>
                <span data-free-gates={baseReadout.freeGateCount}>空闲接入港 {baseReadout.freeGateCount}/{baseReadout.totalGates}</span>
                <button type="button" data-enter-base="true" style={buttonStyle} onClick={() => onEnterBase?.(baseReadout.planetId)}>
                  进入基地
                </button>
              </div>
              {baseReadout.gates.length === 0 ? (
                <span style={{ opacity: 0.75 }}>尚未建造接入港：进入基地后，在集成核心辖区内放置接入港（3×3），再回区域图绑定物流干线。</span>
              ) : null}
              {baseReadout.gates.map((gate, index) => (
                <div key={gate.entityId} data-base-gate={gate.entityId} data-gate-bound={gate.bound ? "true" : "false"} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <span>接入港 #{index + 1}</span>
                  <span>{gate.bound ? "已绑定" : "空闲"}</span>
                  <span>缓冲 {gate.buffer.reduce((sum, slot) => sum + slot.count, 0)} 件</span>
                  <small style={{ opacity: 0.75 }}>({Math.round(gate.x)}, {Math.round(gate.y)})</small>
                </div>
              ))}
            </>
          ) : (
            <span style={{ opacity: 0.75 }}>{lockReason ?? "该基地尚未解锁"}</span>
          )}
        </section>
      ) : null}

      {node.type === "outpost" ? (
        <section style={cardStyle} data-outpost-section="true">
          <strong>据点</strong>
          <span style={{ opacity: 0.8 }}>订单、调度券与地区建设入口将在后续里程碑开放。</span>
        </section>
      ) : null}

      {node.type === "geothermal" && unlocked ? (
        <section style={cardStyle} data-geothermal-note="true">
          <span style={{ opacity: 0.8 }}>地热口：建造地热发电站并经电力线并网（并网注入在后续里程碑接入）。</span>
        </section>
      ) : null}
    </div>
  );
}
