import { useMemo, useState, type CSSProperties } from "react";
import type { GameState, PlanetId } from "../../game/types";
import { ITEMS, getTechnology } from "../../game/content";
import type { TechId } from "../../game/types";
import {
  createRegionLink,
  getCreatureZone,
  getRegionLinkTierRule,
  getRegionNode,
  previewRegionLink,
  type RegionLinkRequest,
} from "../../game/eforge/region";
import { getEforgeRegionReadModel } from "../../game/eforge/regionReadModel";

export interface RegionLinkDialogProps {
  state: GameState;
  kind: "logistics" | "power";
  siteId: string;
  onClose: () => void;
  onCommit: (updater: (current: GameState) => GameState) => boolean | void;
  onNotice?: (message: string) => void;
  onEnterBase?: (planetId: PlanetId) => void;
}

const overlayStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 70,
  background: "rgba(4, 10, 9, 0.62)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

const dialogStyle: CSSProperties = {
  width: 460,
  maxWidth: "92vw",
  maxHeight: "86vh",
  overflowY: "auto",
  background: "#12201e",
  border: "1px solid rgba(120, 200, 190, 0.4)",
  borderRadius: 10,
  padding: 14,
  color: "#d8efea",
  fontSize: 12,
  display: "flex",
  flexDirection: "column",
  gap: 10,
};

const buttonStyle: CSSProperties = {
  padding: "4px 10px",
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

export function RegionLinkDialog({
  state,
  kind,
  siteId,
  onClose,
  onCommit,
  onNotice,
  onEnterBase,
}: RegionLinkDialogProps) {
  const siteNode = getRegionNode(siteId);
  const readModel = useMemo(() => getEforgeRegionReadModel(state), [state]);
  const homeBase = readModel.bases.find((base) => base.slot === "home");
  const gates = homeBase?.gates ?? [];
  const freeGates = gates.filter((gate) => !gate.bound);
  const [tier, setTier] = useState<1 | 2 | 3>(1);
  const [gateId, setGateId] = useState<string>(() => freeGates[0]?.entityId ?? "");
  const selectedGateId = freeGates.some((gate) => gate.entityId === gateId) ? gateId : (freeGates[0]?.entityId ?? "");
  const isCreature = siteNode?.type === "creature";
  const creatureTable = isCreature
    ? (readModel.nodes.find((entry) => entry.node.id === siteId)?.creature?.table ?? [])
    : [];
  const [itemId, setItemId] = useState<string>(() => {
    if (siteNode?.type !== "creature") return "";
    const table = getCreatureZone(siteId)?.table ?? [];
    return table[0]?.itemId ?? "";
  });
  const selectedCreatureItemId = isCreature && creatureTable.some((entry) => entry.itemId === itemId)
    ? itemId
    : (creatureTable[0]?.itemId ?? "");

  const tierLockReason = (candidate: 1 | 2 | 3): string | null => {
    const rule = getRegionLinkTierRule(kind, candidate);
    if (!rule) return "档位不存在";
    if (rule.requiredTechId && !state.research.completedTechIds.includes(rule.requiredTechId as TechId)) {
      return `未解锁：需工业计划「${rule.requiredTechName ?? getTechnology(rule.requiredTechId as TechId)?.name ?? rule.requiredTechId}」`;
    }
    return null;
  };

  const request: RegionLinkRequest = kind === "logistics"
    ? {
      kind,
      tier,
      from: { kind: "site", siteId },
      to: { kind: "base", slot: "home", ...(selectedGateId ? { gateId: selectedGateId } : {}) },
      ...(isCreature
        ? (selectedCreatureItemId ? { itemId: selectedCreatureItemId } : {})
        : siteNode?.resource ? { itemId: siteNode.resource } : {}),
    }
    : {
      kind,
      tier,
      from: { kind: "base", slot: "home" },
      to: { kind: "site", siteId },
    };
  const preview = previewRegionLink(state, request, "home");

  const confirm = () => {
    const accepted = onCommit((current) => createRegionLink(current, request, "home"));
    if (accepted === false) {
      onNotice?.(preview.reason ?? "建立链接失败");
      return;
    }
    onNotice?.(`已建立${kind === "logistics" ? "物流干线" : "电力线"}`);
    onClose();
  };

  return (
    <div style={overlayStyle} role="presentation" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={kind === "logistics" ? "新建物流干线" : "新建电力线"}
        data-region-link-dialog="true"
        data-link-kind={kind}
        style={dialogStyle}
      >
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <strong style={{ fontSize: 14, color: "#8fd6c8" }}>
            {kind === "logistics" ? "新建物流干线" : "新建电力线"} · {siteNode?.name ?? siteId}
          </strong>
          <button type="button" style={buttonStyle} data-link-cancel="true" onClick={onClose}>关闭</button>
        </header>

        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span>档位</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {([1, 2, 3] as const).map((candidate) => {
              const lock = tierLockReason(candidate);
              const rule = getRegionLinkTierRule(kind, candidate);
              return (
                <button
                  key={candidate}
                  type="button"
                  data-link-tier={candidate}
                  disabled={Boolean(lock)}
                  style={lock ? disabledButtonStyle : (candidate === tier ? { ...buttonStyle, background: "rgba(90, 180, 165, 0.55)" } : buttonStyle)}
                  title={lock ?? rule?.name}
                  onClick={() => setTier(candidate)}
                >
                  {rule?.name ?? `Mk.${candidate}`} · {rule?.capacity ?? 0}
                  {kind === "logistics" ? "/min" : " kW"}
                </button>
              );
            })}
          </div>
          {tierLockReason(tier) ? <small style={{ color: "#f0b35a" }}>{tierLockReason(tier)}</small> : null}
        </div>

        {kind === "logistics" && isCreature ? (
          <div data-link-item-picker="true" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span>运输物品（单物品干线，之后不可改；物品来自该聚集区掉落表）</span>
            {creatureTable.length === 0 ? (
              <span style={{ color: "#f0b35a" }}>该生物聚集区缺少掉落表配置。</span>
            ) : (
              <select
                data-link-item-select="true"
                value={selectedCreatureItemId}
                onChange={(event) => setItemId(event.target.value)}
                style={{ padding: "4px 6px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.45)", background: "rgba(30,52,48,0.9)", color: "#eaf7f4", fontSize: 12 }}
              >
                {creatureTable.map((entry) => (
                  <option key={entry.itemId} value={entry.itemId}>
                    {entry.name}（缓冲 {entry.buffer}/{entry.bufferCapacity} · 期望 {entry.expectedRatePerMin.toFixed(1)}/min）
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : null}

        {kind === "logistics" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span>基地端接入港（主基地）</span>
            {freeGates.length === 0 ? (
              <div data-link-no-free-gate="true" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ color: "#f0b35a" }}>主基地没有空闲的接入港。请进入主基地，在辖区内建造接入港后再回来绑定。</span>
                <button type="button" style={buttonStyle} data-link-go-base="true" onClick={() => onEnterBase?.("home")}>前往主基地</button>
              </div>
            ) : (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {gates.map((gate, index) => (
                  <button
                    key={gate.entityId}
                    type="button"
                    data-link-gate={gate.entityId}
                    disabled={gate.bound}
                    style={gate.bound ? disabledButtonStyle : (gate.entityId === selectedGateId ? { ...buttonStyle, background: "rgba(90, 180, 165, 0.55)" } : buttonStyle)}
                    onClick={() => setGateId(gate.entityId)}
                  >
                    接入港 #{index + 1}（{gate.bound ? "已绑定" : "空闲"}）
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : null}

        <div style={{ display: "flex", flexDirection: "column", gap: 3, background: "rgba(20, 34, 32, 0.9)", borderRadius: 8, padding: "8px 10px" }}>
          <span>容量：{preview.capacity} {kind === "logistics" ? "件/分钟" : "kW"}</span>
          <span>距离：{preview.distanceTiles} 格 · 预计在途 ≈ {preview.etaSeconds} 秒（仅参考，模拟中瞬时到达）</span>
          <div data-link-cost="true" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span>成本（从主基地核心仓库扣料）：</span>
            {preview.cost.map((line) => (
              <small key={line.itemId} style={{ color: line.missing > 0 ? "#f07a6a" : "#8fd6c8" }}>
                {itemName(line.itemId)} ×{line.amount}（现有 {line.have}{line.missing > 0 ? `，缺 ${line.missing}` : ""}）
              </small>
            ))}
          </div>
          {!preview.ok && preview.reason ? (
            <small data-link-reason="true" style={{ color: "#f0b35a" }}>{preview.reason}</small>
          ) : null}
        </div>

        <footer style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button type="button" style={buttonStyle} data-link-cancel="true" onClick={onClose}>取消</button>
          <button
            type="button"
            data-link-confirm="true"
            disabled={!preview.ok}
            style={preview.ok ? buttonStyle : disabledButtonStyle}
            onClick={confirm}
          >
            确认建立
          </button>
        </footer>
      </section>
    </div>
  );
}
