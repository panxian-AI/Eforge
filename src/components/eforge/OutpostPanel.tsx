import { useMemo, useState, type CSSProperties } from "react";
import type { GameState } from "../../game/types";
import type { RegionBaseSlot } from "../../eforge/types";
import {
  deliverEforgeOrder,
  getEforgeOutpostReadModel,
  getUnlockedBaseSlotChoices,
  purchaseEforgeShopOffer,
} from "../../game/eforge/outpost";

export interface OutpostPanelProps {
  state: GameState;
  onClose: () => void;
  onCommit: (updater: (current: GameState) => GameState) => boolean | void;
  onNotice?: (message: string) => void;
}

const panelStyle: CSSProperties = {
  position: "fixed",
  top: 0,
  right: 0,
  bottom: 0,
  width: "min(560px, 100vw)",
  zIndex: 72,
  background: "rgba(12, 16, 14, 0.97)",
  borderLeft: "1px solid rgba(222, 190, 110, 0.4)",
  color: "#f0ead8",
  display: "flex",
  flexDirection: "column",
  fontSize: 12,
};

const cardStyle: CSSProperties = {
  background: "rgba(44, 38, 24, 0.72)",
  border: "1px solid rgba(222, 190, 110, 0.28)",
  borderRadius: 8,
  padding: "8px 10px",
  display: "flex",
  flexDirection: "column",
  gap: 5,
};

const buttonStyle: CSSProperties = {
  padding: "3px 10px",
  borderRadius: 6,
  border: "1px solid rgba(222, 190, 110, 0.55)",
  background: "rgba(120, 96, 40, 0.4)",
  color: "#f8efd6",
  cursor: "pointer",
  fontSize: 12,
};

/**
 * M7 · C9 据点面板：订单（3 槽，选出资基地交付）、地区等级进度、调度券、商店。
 * 交付 / 购买通过 onCommit 原子提交（失败不改状态，只提示原因）。
 */
export function OutpostPanel({ state, onClose, onCommit, onNotice }: OutpostPanelProps) {
  const readModel = useMemo(() => getEforgeOutpostReadModel(state), [state]);
  const baseChoices = useMemo(() => getUnlockedBaseSlotChoices(state), [state]);
  const [fundingBase, setFundingBase] = useState<RegionBaseSlot>("home");
  const effectiveBase: RegionBaseSlot = baseChoices.some((entry) => entry.slot === fundingBase) ? fundingBase : (baseChoices[0]?.slot ?? "home");
  const fundingName = baseChoices.find((entry) => entry.slot === effectiveBase)?.name ?? effectiveBase;

  const handleDeliver = (slot: number) => {
    const result = deliverEforgeOrder(state, slot, effectiveBase);
    if (!result.ok) {
      if (result.reason === "insufficient_items") {
        const missing = result.missing[0];
        onNotice?.(missing ? `仓库不足：需要 ${missing.itemId} ${missing.need}，现有 ${missing.have}（还差 ${missing.need - missing.have}）` : "仓库不足");
      } else if (result.reason === "base_locked") {
        onNotice?.("出资基地尚未解锁");
      } else {
        onNotice?.("订单不存在");
      }
      return;
    }
    onCommit(() => result.state);
    const parts = [`订单完成：+${result.tokensGained} 调度券`, `+${result.buildGained} 建设值`];
    if (result.upgraded) parts.push(`地区等级升至 Lv.${result.levelAfter}（${result.unlockedBaseSlots} 个基地槽位）`);
    onNotice?.(parts.join("，"));
  };

  const handlePurchase = (offerId: string) => {
    const result = purchaseEforgeShopOffer(state, offerId, effectiveBase);
    if (!result.ok) {
      const reasonText: Record<string, string> = {
        level_locked: "地区等级不足",
        limit_reached: "已达购买上限",
        insufficient_tokens: `调度券不足（还差 ${result.missingTokens ?? 0}）`,
        base_locked: "出资基地尚未解锁",
        already_owned: "已拥有该物品",
        base_slot_max: "基地槽位已达上限（3）",
        unknown_offer: "未知商品",
        no_eforge: "非 eforge 存档",
      };
      onNotice?.(reasonText[result.reason ?? ""] ?? "无法购买");
      return;
    }
    onCommit(() => result.state);
    onNotice?.(result.grantText ?? "已购买");
  };

  return (
    <div className="eforge-outpost-panel" data-eforge-outpost="true" style={panelStyle}>
      <header style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "10px 12px", borderBottom: "1px solid rgba(222, 190, 110, 0.3)" }}>
        <strong style={{ fontSize: 14, color: "#e8cf8a" }}>据点 · 地区建设</strong>
        <span data-outpost-level={readModel.level} style={{ opacity: 0.9 }}>Lv.{readModel.level} {readModel.levelName}</span>
        <span data-outpost-tokens={readModel.tokens}>调度券 {readModel.tokens}</span>
        <span data-outpost-build-value={readModel.buildValue}>建设值 {readModel.buildValue}{readModel.nextLevel ? ` / ${readModel.nextLevel.requiredBuildValue}` : "（满级）"}</span>
        <span data-outpost-base-slots={readModel.unlockedBaseSlots}>基地槽位 {readModel.unlockedBaseSlots}/3</span>
        <button type="button" data-outpost-close="true" onClick={onClose} style={{ ...buttonStyle, marginLeft: "auto" }}>关闭</button>
      </header>

      <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span>出资基地</span>
            <select
              data-outpost-funding-base="true"
              value={effectiveBase}
              onChange={(event) => setFundingBase(event.target.value as RegionBaseSlot)}
              style={{ padding: "2px 6px", borderRadius: 6, border: "1px solid rgba(222,190,110,0.45)", background: "rgba(40, 34, 22, 0.9)", color: "#f8efd6", fontSize: 12 }}
            >
              {baseChoices.map((base) => <option key={base.slot} value={base.slot}>{base.name}</option>)}
            </select>
          </label>
          <span style={{ opacity: 0.8 }}>交付从所选基地的核心仓库扣料；订单每 20 分钟或完成后刷新。</span>
        </div>

        <div data-outpost-level-progress={Math.round(readModel.levelProgress * 100)} style={cardStyle}>
          <strong>地区等级：Lv.{readModel.level} {readModel.levelName}（Lv.{readModel.level} {readModel.levelDescription}）</strong>
          <div style={{ height: 6, borderRadius: 3, background: "rgba(222, 190, 110, 0.16)", overflow: "hidden" }}>
            <div style={{ width: `${Math.round(readModel.levelProgress * 100)}%`, height: "100%", background: "#e0b95f" }} />
          </div>
          <span>
            {readModel.nextLevel
              ? `距 Lv.${readModel.nextLevel.level} ${readModel.nextLevel.name} 还需 ${readModel.buildValueToNext} 建设值`
              : "已达最高地区等级"}
            {` · 下次订单刷新 ${readModel.orderRefreshInSeconds}s`}
          </span>
        </div>

        <div style={{ fontSize: 12, fontWeight: 700, color: "#e8cf8a" }}>据点订单</div>
        {readModel.orders.length === 0 ? <span style={{ opacity: 0.75 }}>暂无订单。</span> : null}
        {readModel.orders.map((row) => {
          const have = row.stockByBase[effectiveBase] ?? 0;
          const enough = have >= row.order.amount;
          const short = Math.max(0, row.order.amount - have);
          return (
            <div key={row.order.slot} data-outpost-order={row.order.slot} data-order-item={row.order.itemId} data-order-deliverable={enough ? "true" : "false"} style={cardStyle}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <strong>订单 #{row.order.slot + 1}</strong>
                <span>{row.outpostName}</span>
                <span style={{ opacity: 0.85 }}>{row.itemName} ×{row.order.amount}</span>
                <span style={{ marginLeft: "auto" }}>奖励 {row.order.rewardTokens} 调度券 · {row.order.rewardBuild} 建设值</span>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <span>{fundingName}仓库：{have}/{row.order.amount}{enough ? "" : `（缺 ${short}）`}</span>
                <button
                  type="button"
                  data-outpost-deliver={row.order.slot}
                  disabled={!enough}
                  onClick={() => handleDeliver(row.order.slot)}
                  style={{ ...buttonStyle, marginLeft: "auto", opacity: enough ? 1 : 0.45, cursor: enough ? "pointer" : "not-allowed" }}
                >
                  交付
                </button>
              </div>
            </div>
          );
        })}

        <div style={{ fontSize: 12, fontWeight: 700, color: "#e8cf8a" }}>调度商店</div>
        {readModel.shop.map((row) => (
          <div key={row.offer.id} data-outpost-shop-offer={row.offer.id} data-shop-unlocked={row.unlocked ? "true" : "false"} style={cardStyle}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <strong>{row.offer.name}</strong>
              <span>{row.offer.priceTokens} 调度券</span>
              {row.remaining !== null ? <span style={{ opacity: 0.8 }}>可购 {row.remaining}</span> : null}
              <button
                type="button"
                data-outpost-buy={row.offer.id}
                disabled={Boolean(row.lockReason)}
                onClick={() => handlePurchase(row.offer.id)}
                style={{ ...buttonStyle, marginLeft: "auto", opacity: row.lockReason ? 0.45 : 1, cursor: row.lockReason ? "not-allowed" : "pointer" }}
              >
                兑换
              </button>
            </div>
            <span style={{ opacity: 0.85, lineHeight: 1.5 }}>{row.offer.description}</span>
            {row.lockReason ? <span data-outpost-shop-lock={row.lockReason} style={{ color: "#e8b06a" }}>{row.lockReason}</span> : null}
          </div>
        ))}
        {readModel.modules.drive_module ? (
          <div data-outpost-module-owned="drive_module" style={cardStyle}>已拥有：电驱模块（可在采集站与设备上开启电驱）。</div>
        ) : null}
      </div>
    </div>
  );
}
