import { useState, type CSSProperties } from "react";
import type { GameState, PlanetId } from "../../game/types";
import type { EforgeExtractorRule, RegionBaseSlot } from "../../eforge/types";
import { ITEMS } from "../../game/content";
import {
  getCreatureZone,
  getExtractorCandidates,
  placeExtractor,
  removeExtractor,
  removeRegionLink,
  setExtractorEnabled,
  setExtractorModule,
  setRegionLinkEnabled,
} from "../../game/eforge/region";
import type { EforgeRegionBaseReadout, EforgeRegionNodeReadout } from "../../game/eforge/regionReadModel";
import { collectEforgeHints } from "../../game/eforge/briefing";
import { getEforgeOutpostReadModel } from "../../game/eforge/outpost";
import { getEforgeBaseSlots, getEforgeDriveModuleLockReason } from "../../game/eforge/flags";

export interface RegionSitePanelProps {
  state: GameState;
  readout: EforgeRegionNodeReadout;
  baseReadout?: EforgeRegionBaseReadout;
  onCommit: (updater: (current: GameState) => GameState) => boolean | void;
  onNotice?: (message: string) => void;
  onEnterBase?: (planetId: PlanetId) => void;
  onOpenLink?: (request: { kind: "logistics" | "power"; siteId?: string; fromBaseSlot?: RegionBaseSlot }) => void;
  /** M7：打开据点面板（订单 / 调度券 / 商店）。 */
  onOpenOutpost?: () => void;
}

const NODE_TYPE_LABELS: Record<string, string> = {
  base: "基地",
  outpost: "据点",
  geothermal: "地热口",
  resource: "资源点",
  creature: "生物聚集区",
};

const ECO_LABELS: Record<string, string> = {
  fang: "兽群",
  swarm: "虫群",
  shoal: "水栖",
  herd: "大兽群",
  ink: "墨兽",
  aroma: "异香兽",
};

const ECO_DESCRIPTIONS: Record<string, string> = {
  fang: "牙兽与掠食者游荡的谷地栖地，动物野获以兽肉为主，附带刺鼻干肉与异色油脂。",
  swarm: "湿地虫群聚集处，产出虫肉、灯坠、虫蛹，并随采集一并获得野外小虫（萤壳虫 / 灼壳虫）。",
  shoal: "浅湾水栖群落，收集坚韧的水、天然气泡水、甜腻黑水与速成陈酿等水栖野获。",
  herd: "山麓大兽群活动区，产出肝脏、长绒、辫束、大斧角、尾尖金甲与虬兽的须。",
  ink: "墨兽栖息地，尚未开发（后续版本开放）。",
  aroma: "异香兽栖息地，尚未开发（后续版本开放）。",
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

/** 基地槽位显示名（主基地 / 前哨一号 / 前哨二号）。 */
function baseSlotLabel(slot: RegionBaseSlot): string {
  return getEforgeBaseSlots().find((base) => base.slot === slot)?.name ?? slot;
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
  onOpenOutpost,
}: RegionSitePanelProps) {
  const { node, unlocked, lockReason, extractor, powerLinks, logisticsLinks } = readout;
  const siteHints = collectEforgeHints(state).filter((hint) => hint.siteId === node.id);
  const isCreature = node.type === "creature";
  const isSite = node.type === "resource" || node.type === "geothermal" || node.type === "creature";
  const creature = readout.creature;
  const eco = creature?.eco ?? (isCreature ? getCreatureZone(node.id)?.eco : undefined);
  const creatureTable = creature?.table ?? [];
  const [replacing, setReplacing] = useState(false);
  const candidates = isSite && (!extractor || replacing) ? getExtractorCandidates(state, node.id) : [];
  // M8：电驱模块开关对所有 moduleAllowed 采集站开放，但需 ef_t_module 科技或据点商店模块解锁。
  const moduleLockReason = getEforgeDriveModuleLockReason(state);
  const moduleLocked = Boolean(moduleLockReason) && !extractor?.moduleOn;

  const commit = (updater: (current: GameState) => GameState, successMessage?: string) => {
    const accepted = onCommit(updater);
    if (accepted === false) onNotice?.("操作未生效：条件或材料不足");
    else if (successMessage) onNotice?.(successMessage);
  };

  const replaceWith = (buildingId: string, name: string) => {
    commit((current) => placeExtractor(removeExtractor(current, node.id), node.id, buildingId), `已更换设备：${name}`);
    setReplacing(false);
  };

  return (
    <div className="eforge-region-site-panel" data-region-site-panel="true" data-region-node-id={node.id} style={panelStyle}>
      <header style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <strong style={{ fontSize: 15, color: "#8fd6c8" }}>{node.name}</strong>
        <small style={{ opacity: 0.75 }}>
          {NODE_TYPE_LABELS[node.type] ?? node.type}
          {eco ? ` · 生态：${ECO_LABELS[eco] ?? eco}` : ""}
          {node.purity ? ` · 纯度 ×${node.purity}` : ""}
          {` · (${node.x}, ${node.y})`}
        </small>
        {isCreature ? (
          <span data-creature-description="true" style={{ opacity: 0.82, lineHeight: 1.6 }}>
            {ECO_DESCRIPTIONS[eco ?? ""] ?? "野生动物栖息地。"}
          </span>
        ) : null}
        {!unlocked && lockReason ? (
          <span data-region-lock-reason="true" style={{ color: "#f0b35a" }}>{lockReason}</span>
        ) : null}
      </header>

      {isCreature && unlocked ? (
        <section style={cardStyle} data-creature-table="true">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <strong>掉落表</strong>
            <small style={{ opacity: 0.75 }}>12 件/分 · 按掉落表比例（每 5 秒 1 格、20 格循环）</small>
          </div>
          {creatureTable.map((entry) => (
            <div
              key={entry.itemId}
              data-creature-drop={entry.itemId}
              data-drop-current-slot={entry.isCurrentSlot ? "true" : "false"}
              data-drop-full={entry.full ? "true" : "false"}
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                flexWrap: "wrap",
                padding: "2px 4px",
                borderRadius: 5,
                background: entry.isCurrentSlot ? "rgba(90, 180, 165, 0.22)" : "transparent",
              }}
            >
              <span>{entry.name}</span>
              <small>{Math.round(entry.ratio * 100)}%</small>
              <small>期望 {entry.expectedRatePerMin.toFixed(1)}/min</small>
              <small style={{ color: entry.full ? "#f07a6a" : undefined }}>缓冲 {entry.buffer}/{entry.bufferCapacity}</small>
              {entry.isCurrentSlot ? <small style={{ color: "#8fd6c8" }}>当前槽位</small> : null}
            </div>
          ))}
          {creature ? (
            <small data-creature-slot="true" style={{ opacity: 0.75 }}>
              {creature.collector
                ? `当前槽位 ${creature.collector.slotIndex + 1}/20${creature.currentSlotItemId ? ` · 当前物品 ${itemName(creature.currentSlotItemId)}` : ""}`
                : "尚未建造生物收集器"}
            </small>
          ) : null}
        </section>
      ) : null}

      {isSite && unlocked ? (
        <section style={cardStyle} data-extractor-section="true">
          <strong>{isCreature ? "生物收集器" : "采集站"}</strong>
          {extractor ? (
            <>
              <div data-extractor-status={extractor.status} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <span>{extractor.rule?.name ?? extractor.buildingId}</span>
                <span style={{ color: extractor.status === "running" || extractor.status === "grid_tie" ? "#8fd6c8" : "#f0b35a" }}>{extractor.statusLabel}</span>
              </div>
              {node.type === "geothermal" ? (
                <div data-geothermal-injection={extractor.injectionKw ?? 0} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <span>并网注入 {extractor.injectionKw ?? 0}/{extractor.powerInjectionKw ?? 0} kW</span>
                  <span>{extractor.injectionKw && extractor.injectionKw > 0 ? "已并入基地电网" : "未并网（需从基地拉一条电力线到该点）"}</span>
                </div>
              ) : isCreature ? (
                <>
                  <div data-creature-buffer-total={extractor.buffer} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span>当前物品 {creature?.currentSlotItemId ? itemName(creature.currentSlotItemId) : "—"}</span>
                    <span>供电 {Math.round(extractor.supplyFactor * 100)}%</span>
                    <span>产出 {extractor.actualRatePerMin.toFixed(1)}/{extractor.theoreticalRatePerMin.toFixed(1)} 件/分</span>
                    <span>模块 {extractor.moduleOn ? "开（×1.5）" : "关"}</span>
                  </div>
                  <div data-extractor-progress={Math.round(extractor.progressRatio * 100)} style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
                    <i style={{ display: "block", height: "100%", width: `${Math.round(extractor.progressRatio * 100)}%`, background: "#8fd6c8" }} />
                  </div>
                  <small style={{ opacity: 0.75 }}>进度 {Math.round(extractor.progressRatio * 100)}% · 掉落表缓冲合计 {extractor.buffer}/{extractor.bufferCapacity}</small>
                </>
              ) : (
                <>
                  <div data-extractor-buffer={extractor.buffer} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <span>缓冲 {extractor.buffer}/{extractor.bufferCapacity}</span>
                    <span>供电 {Math.round(extractor.supplyFactor * 100)}%</span>
                    <span>产出 {extractor.actualRatePerMin.toFixed(1)}/{extractor.theoreticalRatePerMin.toFixed(1)} 每分钟</span>
                    {extractor.rule?.moduleAllowed ? (
                      <span data-extractor-module-readout={extractor.moduleOn ? "on" : "off"}>模块 {extractor.moduleOn ? "开（×1.5）" : "关"}</span>
                    ) : null}
                  </div>
                  <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,0.12)", overflow: "hidden" }}>
                    <i style={{ display: "block", height: "100%", width: `${Math.round(extractor.progressRatio * 100)}%`, background: "#8fd6c8" }} />
                  </div>
                </>
              )}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                <button
                  type="button"
                  style={buttonStyle}
                  data-extractor-toggle="true"
                  onClick={() => commit((current) => setExtractorEnabled(current, node.id, !extractor.enabled), extractor.enabled ? "已停用采集站" : "已启用采集站")}
                >
                  {isCreature
                    ? (extractor.enabled ? "停用收集器" : "启用收集器")
                    : (extractor.enabled ? "停用采集站" : "启用采集站")}
                </button>
                {isCreature ? (
                  <button
                    type="button"
                    style={buttonStyle}
                    data-extractor-replace="true"
                    onClick={() => setReplacing((value) => !value)}
                  >
                    更换设备
                  </button>
                ) : null}
                {extractor.rule?.moduleAllowed ? (
                  <button
                    type="button"
                    style={moduleLocked ? { ...buttonStyle, opacity: 0.55, cursor: "not-allowed" } : buttonStyle}
                    data-extractor-module-toggle="true"
                    data-extractor-module-on={extractor.moduleOn ? "true" : "false"}
                    data-extractor-module-locked={moduleLocked ? "true" : undefined}
                    title={moduleLocked ? moduleLockReason ?? undefined : undefined}
                    disabled={Boolean(moduleLocked)}
                    onClick={() => commit((current) => setExtractorModule(current, node.id, !extractor.moduleOn), extractor.moduleOn ? "已关闭电驱模块" : "已开启电驱模块（速度 ×1.5、耗电 ×2）")}
                  >
                    电驱模块：{extractor.moduleOn ? "开" : "关"}
                  </button>
                ) : null}
                <button
                  type="button"
                  style={buttonStyle}
                  data-extractor-remove="true"
                  onClick={() => commit((current) => removeExtractor(current, node.id), isCreature ? "已拆除生物收集器并返还材料与缓冲" : "已拆除采集站并返还材料")}
                >
                  {isCreature ? "拆除收集器" : "拆除采集站"}
                </button>
              </div>
              {moduleLocked ? (
                <small data-extractor-module-lock-reason="true" style={{ opacity: 0.75 }}>
                  {moduleLockReason}
                </small>
              ) : null}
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
                        {isCreature
                          ? `${candidate.rule.baseRatePerMin} 件/分 · 按掉落表比例 · ${candidate.rule.powerDemandKw} kW`
                          : `${candidate.rule.baseRatePerMin > 0 ? `${candidate.rule.baseRatePerMin} 每分钟 × 纯度` : "发电设备"} · ${candidate.rule.powerDemandKw} kW`}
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
          {extractor && replacing ? (
            <div data-extractor-replace-list="true" style={{ display: "flex", flexDirection: "column", gap: 4, borderTop: "1px solid rgba(120,200,190,0.2)", paddingTop: 6 }}>
              <small style={{ opacity: 0.8 }}>选择要更换的设备（先拆除当前设备并返还，再建造新设备）：</small>
              {candidates.map((candidate) => {
                const missing = candidate.missing.filter((line) => line.missing > 0);
                const blocked = Boolean(candidate.lockReason) || missing.length > 0;
                return (
                  <div key={candidate.rule.buildingId} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                    <span>{candidate.rule.name}</span>
                    <small style={{ opacity: 0.75 }}>成本：{costText(candidate.rule)}</small>
                    <button
                      type="button"
                      data-extractor-replace-confirm={candidate.rule.buildingId}
                      disabled={blocked}
                      style={blocked ? disabledButtonStyle : buttonStyle}
                      onClick={() => replaceWith(candidate.rule.buildingId, candidate.rule.name)}
                    >
                      更换为此设备
                    </button>
                  </div>
                );
              })}
            </div>
          ) : null}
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
          {extractor && logisticsLinks.length === 0 ? (
            <span style={{ opacity: 0.75 }}>
              {isCreature ? "尚未建立物流干线（收集器已建好，但没有物流干线：从该聚集区拉一条干线到基地接入港）。" : "尚未建立物流干线（采集站产出需要干线运到接入港）。"}
            </span>
          ) : null}
          {logisticsLinks.map((entry) => (
            <div key={entry.link.id} data-region-logistics-link={entry.link.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span>{entry.tierName}</span>
              {entry.link.itemId ? <span data-link-item={entry.link.itemId}>{itemName(entry.link.itemId)}</span> : null}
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
                <button
                  type="button"
                  data-base-open-link="true"
                  style={buttonStyle}
                  onClick={() => onOpenLink?.({ kind: "logistics", fromBaseSlot: baseReadout.slot })}
                >
                  基地间调拨…
                </button>
                <button
                  type="button"
                  data-base-open-power-link="true"
                  style={buttonStyle}
                  onClick={() => onOpenLink?.({ kind: "power", fromBaseSlot: baseReadout.slot })}
                >
                  向其它基地送电…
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
                  {gate.outBuffer.length > 0 ? (
                    <span data-gate-out-buffer={gate.entityId} data-gate-out-full={gate.outFull ? "true" : "false"} style={{ color: gate.outFull ? "#f0b35a" : undefined }}>
                      出港 {gate.outBuffer.reduce((sum, slot) => sum + slot.count, 0)} 件
                    </span>
                  ) : null}
                  <small style={{ opacity: 0.75 }}>({Math.round(gate.x)}, {Math.round(gate.y)})</small>
                </div>
              ))}
              {baseReadout.baseLinks.length > 0 ? (
                <div data-base-links={baseReadout.baseLinks.length} style={{ display: "flex", flexDirection: "column", gap: 4, borderTop: "1px solid rgba(120,200,190,0.22)", paddingTop: 6 }}>
                  <strong>基地间链接</strong>
                  {baseReadout.baseLinks.map((entry) => (
                    <div key={entry.link.id} data-base-link={entry.link.id} data-base-link-kind={entry.link.kind} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <span>{entry.link.kind === "logistics" ? "物流" : "电力"} · {entry.tierName}</span>
                      <span>
                        {entry.link.from.kind === "base" ? baseSlotLabel(entry.link.from.slot) : ""} →{" "}
                        {entry.link.to.kind === "base" ? baseSlotLabel(entry.link.to.slot) : ""}
                      </span>
                      {entry.itemId ? <span>{itemName(entry.itemId)}</span> : null}
                      <span>
                        {entry.link.kind === "logistics"
                          ? `${entry.actual}/${entry.capacity} 件/分`
                          : `${Math.round(entry.injectionKw ?? 0)}/${Math.round(entry.capacity)} kW（需求 ${Math.round(entry.demandKw ?? 0)}）`}
                      </span>
                      {entry.blocked ? <span style={{ color: "#f0b35a" }}>受阻</span> : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <span style={{ opacity: 0.75 }}>{lockReason ?? "该基地尚未解锁"}</span>
          )}
        </section>
      ) : null}

      {siteHints.length > 0 ? (
        <section style={cardStyle} data-eforge-site-hints={siteHints.length}>
          <strong>智能提示</strong>
          {siteHints.map((hint, index) => (
            <span key={`${hint.code}:${index}`} data-hint-code={hint.code} style={{ color: "#f0c987", lineHeight: 1.5 }}>{hint.message}</span>
          ))}
        </section>
      ) : null}

      {node.type === "outpost" ? (() => {
        const outpost = getEforgeOutpostReadModel(state);
        return (
          <section style={cardStyle} data-outpost-section="true">
            <strong>据点</strong>
            <span style={{ opacity: 0.85 }}>Lv.{outpost.level} {outpost.levelName} · 调度券 {outpost.tokens} · 建设值 {outpost.buildValue} · 订单 {outpost.orders.length} 槽</span>
            <button
              type="button"
              data-outpost-open-panel="true"
              onClick={() => onOpenOutpost?.()}
              style={{ padding: "3px 10px", borderRadius: 6, border: "1px solid rgba(222, 190, 110, 0.55)", background: "rgba(120, 96, 40, 0.4)", color: "#f8efd6", cursor: "pointer", fontSize: 12 }}
            >
              打开据点面板（订单 / 调度券 / 商店）
            </button>
          </section>
        );
      })() : null}

      {node.type === "geothermal" && unlocked ? (
        <section style={cardStyle} data-geothermal-note="true">
          <span style={{ opacity: 0.8 }}>地热口：建造地热发电站（电力·二期）并经电力线并网；启用后按额定 300 kW 注入基地电网，单条电力线注入封顶 min(300, 档位容量)。</span>
        </section>
      ) : null}
    </div>
  );
}
