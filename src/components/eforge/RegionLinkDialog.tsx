import { useMemo, useState, type CSSProperties } from "react";
import type { GameState, PlanetId } from "../../game/types";
import { ITEMS, getTechnology } from "../../game/content";
import type { TechId } from "../../game/types";
import { getEforgeBaseSlots } from "../../game/eforge/flags";
import {
  createRegionLink,
  getCreatureZone,
  getRegionLinkTierRule,
  getRegionNode,
  previewRegionLink,
  type RegionLinkRequest,
} from "../../game/eforge/region";
import { getEforgeRegionReadModel } from "../../game/eforge/regionReadModel";
import type { RegionBaseSlot } from "../../eforge/types";

export interface RegionLinkDialogProps {
  state: GameState;
  kind: "logistics" | "power";
  /** site↔base 模式的资源点 id；基地↔基地模式不传（undefined）。 */
  siteId?: string;
  /** 基地↔基地模式的源基地（缺省主基地）。 */
  fromBaseSlot?: RegionBaseSlot;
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
  fromBaseSlot,
  onClose,
  onCommit,
  onNotice,
  onEnterBase,
}: RegionLinkDialogProps) {
  const siteNode = siteId ? getRegionNode(siteId) : undefined;
  const readModel = useMemo(() => getEforgeRegionReadModel(state), [state]);
  const unlockedBases = readModel.bases.filter((base) => base.unlocked);
  const isBaseToBase = !siteId;
  const [baseSlot, setBaseSlot] = useState<RegionBaseSlot>("home");
  const effectiveBaseSlot = unlockedBases.some((base) => base.slot === baseSlot)
    ? baseSlot
    : (unlockedBases[0]?.slot ?? "home");
  const selectedBase = readModel.bases.find((base) => base.slot === effectiveBaseSlot);
  const selectedBaseName = selectedBase?.name ?? "主基地";
  const selectedBasePlanetId = selectedBase?.planetId ?? "home";
  const gates = selectedBase?.gates ?? [];
  const freeGates = gates.filter((gate) => !gate.bound);
  const [tier, setTier] = useState<1 | 2 | 3>(1);
  const [gateId, setGateId] = useState<string>(() => freeGates[0]?.entityId ?? "");
  const selectedGateId = freeGates.some((gate) => gate.entityId === gateId) ? gateId : (freeGates[0]?.entityId ?? "");
  const isGeothermal = siteNode?.type === "geothermal";
  const isCreature = siteNode?.type === "creature";
  const creatureTable = isCreature && siteId
    ? (readModel.nodes.find((entry) => entry.node.id === siteId)?.creature?.table ?? [])
    : [];
  const [itemId, setItemId] = useState<string>(() => {
    if (siteNode?.type !== "creature") return "";
    const table = getCreatureZone(siteId ?? "")?.table ?? [];
    return table[0]?.itemId ?? "";
  });
  const selectedCreatureItemId = isCreature && creatureTable.some((entry) => entry.itemId === itemId)
    ? itemId
    : (creatureTable[0]?.itemId ?? "");

  // ── 基地↔基地模式的状态 ──
  const [sourceSlot, setSourceSlot] = useState<RegionBaseSlot>(() => {
    if (fromBaseSlot && unlockedBases.some((base) => base.slot === fromBaseSlot)) return fromBaseSlot;
    return unlockedBases[0]?.slot ?? "home";
  });
  const effectiveSourceSlot = unlockedBases.some((base) => base.slot === sourceSlot)
    ? sourceSlot
    : (unlockedBases[0]?.slot ?? "home");
  const sourceBase = readModel.bases.find((base) => base.slot === effectiveSourceSlot);
  const sourceBaseName = sourceBase?.name ?? "主基地";
  const sourceBasePlanetId = sourceBase?.planetId ?? "home";
  const sourceFreeGates = (sourceBase?.gates ?? []).filter((gate) => !gate.bound);
  const targetCandidates = unlockedBases.filter((base) => base.slot !== effectiveSourceSlot);
  const [targetSlot, setTargetSlot] = useState<RegionBaseSlot>(() => {
    const first = unlockedBases.find((base) => base.slot !== (fromBaseSlot ?? "home"));
    return first?.slot ?? "verdant";
  });
  const effectiveTargetSlot: RegionBaseSlot = targetCandidates.some((base) => base.slot === targetSlot)
    ? targetSlot
    : (targetCandidates[0]?.slot ?? "verdant");
  const targetBase = readModel.bases.find((base) => base.slot === effectiveTargetSlot);
  const targetBaseName = targetBase?.name ?? "前哨一号";
  const targetBasePlanetId = targetBase?.planetId ?? "verdant";
  const targetFreeGates = (targetBase?.gates ?? []).filter((gate) => !gate.bound);

  const [sourceGateId, setSourceGateId] = useState<string>("");
  const selectedSourceGateId = sourceFreeGates.some((gate) => gate.entityId === sourceGateId)
    ? sourceGateId
    : (sourceFreeGates[0]?.entityId ?? "");
  const [targetGateId, setTargetGateId] = useState<string>("");
  const selectedTargetGateId = targetFreeGates.some((gate) => gate.entityId === targetGateId)
    ? targetGateId
    : (targetFreeGates[0]?.entityId ?? "");
  // 基地↔基地调拨物品：玩家手选（默认第一个可搬运物品）。
  const transferableItems = useMemo(
    () => Object.values(ITEMS).filter((item) => item && item.id).map((item) => ({ id: String(item.id), name: item.name ?? String(item.id) })),
    [],
  );
  const [transferItemId, setTransferItemId] = useState<string>(() => transferableItems[0]?.id ?? "");
  const selectedTransferItemId = transferableItems.some((item) => item.id === transferItemId)
    ? transferItemId
    : (transferableItems[0]?.id ?? "");

  const tierLockReason = (candidate: 1 | 2 | 3): string | null => {
    const rule = getRegionLinkTierRule(kind, candidate);
    if (!rule) return "档位不存在";
    if (rule.requiredTechId && !state.research.completedTechIds.includes(rule.requiredTechId as TechId)) {
      return `未解锁：需工业计划「${rule.requiredTechName ?? getTechnology(rule.requiredTechId as TechId)?.name ?? rule.requiredTechId}」`;
    }
    return null;
  };

  const request: RegionLinkRequest = isBaseToBase
    ? kind === "logistics"
      ? {
        kind,
        tier,
        from: { kind: "base", slot: effectiveSourceSlot, ...(selectedSourceGateId ? { gateId: selectedSourceGateId } : {}) },
        to: { kind: "base", slot: effectiveTargetSlot, ...(selectedTargetGateId ? { gateId: selectedTargetGateId } : {}) },
        ...(selectedTransferItemId ? { itemId: selectedTransferItemId } : {}),
      }
      : {
        kind,
        tier,
        from: { kind: "base", slot: effectiveSourceSlot },
        to: { kind: "base", slot: effectiveTargetSlot },
      }
    : kind === "logistics"
      ? {
        kind,
        tier,
        from: { kind: "site", siteId: siteId ?? "" },
        to: { kind: "base", slot: effectiveBaseSlot, ...(selectedGateId ? { gateId: selectedGateId } : {}) },
        ...(isCreature
          ? (selectedCreatureItemId ? { itemId: selectedCreatureItemId } : {})
          : siteNode?.resource ? { itemId: siteNode.resource } : {}),
      }
      : {
        kind,
        tier,
        from: { kind: "base", slot: effectiveBaseSlot },
        to: { kind: "site", siteId: siteId ?? "" },
      };
  // 扣料槽位：基地↔基地取源基地；site↔base 电力线取所选基地，物流干线固定主基地。
  const fundingSlot: RegionBaseSlot = isBaseToBase
    ? effectiveSourceSlot
    : kind === "power" ? effectiveBaseSlot : "home";
  const preview = previewRegionLink(state, request, fundingSlot);

  const confirm = () => {
    const accepted = onCommit((current) => createRegionLink(current, request, fundingSlot));
    if (accepted === false) {
      onNotice?.(preview.reason ?? "建立链接失败");
      return;
    }
    onNotice?.(`已建立${kind === "logistics" ? "物流干线" : "电力线"}`);
    onClose();
  };
  const dialogTitle = isBaseToBase
    ? `${sourceBaseName} → ${targetBaseName}`
    : (siteNode?.name ?? siteId ?? "");
  const fundingBaseName = readModel.bases.find((base) => base.slot === fundingSlot)?.name ?? "主基地";

  return (
    <div style={overlayStyle} role="presentation" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-label={kind === "logistics" ? "新建物流干线" : "新建电力线"}
        data-region-link-dialog="true"
        data-link-kind={kind}
        data-link-mode={isBaseToBase ? "base-base" : "site-base"}
        style={dialogStyle}
      >
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <strong style={{ fontSize: 14, color: "#8fd6c8" }}>
            {kind === "logistics" ? "新建物流干线" : "新建电力线"} · {dialogTitle}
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

        {isBaseToBase ? (
          <>
            <div data-link-source-base="true" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span>{kind === "logistics" ? "源基地（出港端）" : "供电基地（电力线起点）"}</span>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {unlockedBases.map((base) => (
                  <button
                    key={base.slot}
                    type="button"
                    data-link-source-slot={base.slot}
                    style={base.slot === effectiveSourceSlot ? { ...buttonStyle, background: "rgba(90, 180, 165, 0.55)" } : buttonStyle}
                    onClick={() => setSourceSlot(base.slot)}
                  >
                    {base.name}
                  </button>
                ))}
              </div>
            </div>
            <div data-link-target-base="true" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span>{kind === "logistics" ? "目标基地（入港端）" : "受电基地（电力线终点）"}</span>
              {targetCandidates.length === 0 ? (
                <span style={{ color: "#f0b35a" }}>至少需要两个已解锁的基地才能建立基地↔基地链接；先完成工业计划解锁前哨基地。</span>
              ) : (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {targetCandidates.map((base) => (
                    <button
                      key={base.slot}
                      type="button"
                      data-link-target-slot={base.slot}
                      style={base.slot === effectiveTargetSlot ? { ...buttonStyle, background: "rgba(90, 180, 165, 0.55)" } : buttonStyle}
                      onClick={() => setTargetSlot(base.slot)}
                    >
                      {base.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : unlockedBases.length > 1 ? (
          <div data-link-base-picker="true" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span>{kind === "logistics" ? "基地端接入港所在基地" : "供电基地（电力线起点）"}</span>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {unlockedBases.map((base) => (
                <button
                  key={base.slot}
                  type="button"
                  data-link-base-slot={base.slot}
                  style={base.slot === effectiveBaseSlot ? { ...buttonStyle, background: "rgba(90, 180, 165, 0.55)" } : buttonStyle}
                  onClick={() => setBaseSlot(base.slot)}
                >
                  {base.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {isBaseToBase && kind === "logistics" ? (
          <>
            <div data-link-item-picker="true" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span>调拨物品（单物品干线，建链后不可改）</span>
              <select
                data-link-item-select="true"
                value={selectedTransferItemId}
                onChange={(event) => setTransferItemId(event.target.value)}
                style={{ padding: "4px 6px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.45)", background: "rgba(30,52,48,0.9)", color: "#eaf7f4", fontSize: 12 }}
              >
                {transferableItems.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }} data-link-source-gate-section="true">
              <span>源基地出港接入港（{sourceBaseName}）</span>
              {sourceFreeGates.length === 0 ? (
                <div data-link-no-free-gate="true" data-link-no-free-gate-side="source" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ color: "#f0b35a" }}>{sourceBaseName}没有空闲的接入港。请进入{sourceBaseName}，在辖区内建造接入港后再回来绑定。</span>
                  <button type="button" style={buttonStyle} data-link-go-base="true" onClick={() => onEnterBase?.(sourceBasePlanetId)}>前往{sourceBaseName}</button>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {sourceFreeGates.map((gate, index) => (
                    <button
                      key={gate.entityId}
                      type="button"
                      data-link-source-gate={gate.entityId}
                      style={gate.entityId === selectedSourceGateId ? { ...buttonStyle, background: "rgba(90, 180, 165, 0.55)" } : buttonStyle}
                      onClick={() => setSourceGateId(gate.entityId)}
                    >
                      接入港 #{index + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }} data-link-target-gate-section="true">
              <span>目标基地入港接入港（{targetBaseName}）</span>
              {targetFreeGates.length === 0 ? (
                <div data-link-no-free-gate="true" data-link-no-free-gate-side="target" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ color: "#f0b35a" }}>{targetBaseName}没有空闲的接入港。请进入{targetBaseName}，在辖区内建造接入港后再回来绑定。</span>
                  <button type="button" style={buttonStyle} data-link-go-base="true" onClick={() => onEnterBase?.(targetBasePlanetId)}>前往{targetBaseName}</button>
                </div>
              ) : (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {targetFreeGates.map((gate, index) => (
                    <button
                      key={gate.entityId}
                      type="button"
                      data-link-target-gate={gate.entityId}
                      style={gate.entityId === selectedTargetGateId ? { ...buttonStyle, background: "rgba(90, 180, 165, 0.55)" } : buttonStyle}
                      onClick={() => setTargetGateId(gate.entityId)}
                    >
                      接入港 #{index + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <small style={{ color: "#8fd6c8", lineHeight: 1.5 }}>
              两端各占一座空闲接入港：源基地出港缓冲（1 槽 ≤ 50）由干线取走，送入目标基地入港缓冲（4 槽 × 50）。
            </small>
          </>
        ) : null}

        {isBaseToBase && kind === "power" ? (
          <div data-link-base-power-note="true" style={{ color: "#8fd6c8", lineHeight: 1.5 }}>
            基地↔基地电力线不占接入港：{sourceBaseName} 电网把富余电力注入 {targetBaseName} 电网（按缺口供电，源基地供电不足时自动降低注入）。
          </div>
        ) : null}

        {kind === "power" && isGeothermal ? (
          <div data-link-geothermal-note="true" style={{ color: "#8fd6c8" }}>
            地热口并网：地热发电站启用后经电力线向所选基地电网注入，单条封顶 min(300 kW, 档位容量)。
          </div>
        ) : null}

        {kind === "logistics" && !isBaseToBase ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span>基地端接入港（{selectedBaseName}）</span>
            {freeGates.length === 0 ? (
              <div data-link-no-free-gate="true" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span style={{ color: "#f0b35a" }}>{selectedBaseName}没有空闲的接入港。请进入{selectedBaseName}，在辖区内建造接入港后再回来绑定。</span>
                <button type="button" style={buttonStyle} data-link-go-base="true" onClick={() => onEnterBase?.(selectedBasePlanetId)}>前往{selectedBaseName}</button>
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
            <span>成本（从{fundingBaseName}核心仓库扣料）：</span>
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
