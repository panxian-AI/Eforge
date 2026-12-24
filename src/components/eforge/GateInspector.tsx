import type { CSSProperties } from "react";
import type { FactoryEntity, GameState } from "../../game/types";
import { ITEMS } from "../../game/content";
import { getEforgeBaseSlots } from "../../game/eforge/flags";
import { getGateBuffer, getGateInLinkId, getGateOutBuffer, getGateOutBufferLimits, getGateOutLinkId, getGateRule, isGateOutBufferFull } from "../../game/eforge/gates";
import { getEforgeRegionRules } from "../../game/eforge/region";

export interface GateInspectorProps {
  state: Pick<GameState, "eforge">;
  entity: FactoryEntity;
}

function itemName(itemId: string): string {
  return (ITEMS as unknown as Record<string, { name?: string } | undefined>)[itemId]?.name ?? itemId;
}

function baseSlotName(slot: string): string {
  return getEforgeBaseSlots().find((base) => base.slot === slot || base.planetId === slot)?.name ?? slot;
}

function linkDescription(state: Pick<GameState, "eforge">, linkId: string): string {
  const link = state.eforge?.region.links.find((candidate) => candidate.id === linkId);
  if (!link) return `${linkId}（链接不存在）`;
  const rules = getEforgeRegionRules();
  const nodeName = (id: string) => rules?.nodes.find((node) => node.id === id)?.name ?? id;
  const fromEndpoint = link.from;
  const fromNode = fromEndpoint.kind === "site" ? rules?.nodes.find((node) => node.id === fromEndpoint.siteId) : undefined;
  const from = link.from.kind === "site" ? nodeName(link.from.siteId) : baseSlotName(link.from.slot);
  const to = link.to.kind === "site" ? nodeName(link.to.siteId) : baseSlotName(link.to.slot);
  const item = link.itemId ? ` · ${itemName(link.itemId)}` : "";
  const kindLabel = link.kind === "logistics"
    ? (fromNode?.type === "creature" ? "物流 · 生物聚集区" : "物流")
    : "电力";
  return `${from} → ${to}（${kindLabel}${item}）`;
}

/** 基地画布内的接入港检视器：绑定链接、入港缓冲、端口数量（§4.2.8）。 */
export function GateInspector({ state, entity }: GateInspectorProps) {
  const rule = getGateRule();
  const buffer = getGateBuffer(entity);
  const inLinkId = getGateInLinkId(entity);
  const outLinkId = getGateOutLinkId(entity);
  const perSlot = rule?.inputBufferPerSlot ?? 50;
  const outBuffer = getGateOutBuffer(entity);
  const outLimits = getGateOutBufferLimits();
  const outPerSlot = outLimits.perSlot;
  const outFull = isGateOutBufferFull(entity);
  return (
    <div
      className="eforge-gate-inspector"
      data-eforge-gate-inspector="true"
      style={{ background: "rgba(12, 20, 19, 0.86)", border: "1px solid rgba(120, 200, 190, 0.35)", borderRadius: 8, padding: "6px 10px", color: "#d8efea", fontSize: 12, display: "flex", flexDirection: "column", gap: 4 } as CSSProperties}
    >
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <span>接入港</span>
        <span>输出口 <strong>{rule?.outputPorts ?? 4}</strong> · 输入口 <strong>{rule?.inputPorts ?? 2}</strong></span>
        <span data-gate-buffer-summary="true">入港缓冲 <strong>{buffer.length}</strong>/{rule?.inputBufferSlots ?? 4} 槽</span>
      </div>
      <div data-gate-buffer="true" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {buffer.length === 0 ? <span style={{ opacity: 0.7 }}>（空）</span> : buffer.map((slot) => (
          <span key={slot.itemId} data-gate-buffer-item={slot.itemId} style={{ padding: "1px 6px", borderRadius: 5, background: "rgba(90, 170, 160, 0.18)" }}>
            {itemName(slot.itemId)} ×{slot.count}/{perSlot}
          </span>
        ))}
      </div>
      <div data-gate-binding="true">
        {inLinkId ? <span>入港干线：{linkDescription(state, inLinkId)}</span> : <span style={{ opacity: 0.75 }}>未绑定入港干线（在区域图建物流干线并选择本接入港）</span>}
      </div>
      {outLinkId ? <div data-gate-out-binding="true">出港干线：{linkDescription(state, outLinkId)}</div> : null}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <span data-gate-out-buffer-summary="true">
          出港缓冲 <strong>{outBuffer.reduce((sum, slot) => sum + slot.count, 0)}</strong>/{outPerSlot}（{outLimits.slots} 槽）
        </span>
      </div>
      <div data-gate-out-buffer="true" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {outBuffer.length === 0 ? <span style={{ opacity: 0.7 }}>（空）</span> : outBuffer.map((slot) => (
          <span key={slot.itemId} data-gate-out-buffer-item={slot.itemId} style={{ padding: "1px 6px", borderRadius: 5, background: outFull ? "rgba(240, 179, 90, 0.22)" : "rgba(90, 170, 160, 0.18)" }}>
            {itemName(slot.itemId)} ×{slot.count}/{outPerSlot}
          </span>
        ))}
      </div>
      <small style={{ opacity: 0.7 }}>出港缓冲由基地↔基地物流干线取走：基地内用传送带把货物送进接入港输入口即可，单物品 1 槽、满则停运。</small>
      <small style={{ opacity: 0.7 }}>删除接入港前需先在区域图删除或改绑其绑定的链接；传送带可直接从接入港拉货。</small>
    </div>
  );
}
