import type { FactoryEntity, GameState } from "../types";
import type { EforgeGateRule, EforgeRegionRules, RegionEndpoint } from "../../eforge/types";
import { getEforgeBaseSlots, getEforgeRules } from "./flags";

/**
 * C10 · 接入港（`ef_gate`）缓冲与绑定（§4.2.5）。
 *
 * 设计（M3）：
 * - 接入港是基地画布内的 `storage` 实体（3×3，落在集成核心辖区内）。
 * - 入港缓冲 = 实体的 `outputs`：最多 `inputBufferSlots`（4）种物品，每种 ≤ `inputBufferPerSlot`（50）。
 * - 基地传送带以接入港为 source 拉货（每口上限由传送带档位决定：Mk.I 30/min、Mk.II 60/min）。
 * - 绑定权威在实体字段 `inLinkId` / `outLinkId`（不复制进蓝图模板）。
 * - 删除接入港前若仍绑定链接 → 拦截并提示先在区域图解绑。
 *
 * 设计（M8 · 出港缓冲，§4.2.5 表「缓冲」行）：
 * - 出港缓冲 = 实体的 `inputs`：1 槽，每种 ≤ `outputBufferPerSlot`（50）。
 * - 玩家用传送带把要调拨的货物送进接入港输入口 → 落进 `inputs` → 基地↔基地干线从这里取走。
 * - 与入港缓冲分开存放，互不串货；基地↔基地干线的两端各占一个空闲接入港（`outLinkId` / `inLinkId`）。
 */

const DEFAULT_INPUT_SLOTS = 4;
const DEFAULT_INPUT_PER_SLOT = 50;
const DEFAULT_OUTPUT_SLOTS = 1;
const DEFAULT_OUTPUT_PER_SLOT = 50;

export function getGateRule(): EforgeGateRule | undefined {
  return getEforgeRules()?.region?.gate;
}

export function isEforgeGate(entity: Pick<FactoryEntity, "buildingId"> | undefined | null): boolean {
  if (!entity?.buildingId) return false;
  const buildingId = getGateRule()?.buildingId ?? "ef_gate";
  return entity.buildingId === buildingId;
}

export interface GateBufferSlot {
  itemId: string;
  count: number;
}

export function getGateBufferLimits(): { slots: number; perSlot: number } {
  const rule = getGateRule();
  return {
    slots: Math.max(1, rule?.inputBufferSlots ?? DEFAULT_INPUT_SLOTS),
    perSlot: Math.max(1, rule?.inputBufferPerSlot ?? DEFAULT_INPUT_PER_SLOT),
  };
}

/** 入港缓冲（按物品 ID 升序，确定性；只返回 count > 0 的槽）。 */
export function getGateBuffer(entity: Pick<FactoryEntity, "outputs">): GateBufferSlot[] {
  const outputs = entity.outputs as Record<string, number | undefined>;
  const slots: GateBufferSlot[] = [];
  for (const [itemId, raw] of Object.entries(outputs)) {
    const count = Math.floor(Math.max(0, raw ?? 0));
    if (count > 0) slots.push({ itemId, count });
  }
  slots.sort((a, b) => (a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0));
  return slots;
}

/** 某物品在接入港还能接收多少件（0 = 槽满或 4 槽已占）。 */
export function getGateFreeCapacityForItem(entity: Pick<FactoryEntity, "outputs">, itemId: string): number {
  const { slots, perSlot } = getGateBufferLimits();
  const outputs = entity.outputs as Record<string, number | undefined>;
  const current = Math.floor(Math.max(0, outputs[itemId] ?? 0));
  if (current > 0) return Math.max(0, perSlot - current);
  const usedSlots = Object.keys(outputs).filter((key) => Math.floor(Math.max(0, outputs[key] ?? 0)) > 0).length;
  return usedSlots < slots ? perSlot : 0;
}

/** 写入入港缓冲（调用方先查 free 容量或看返回值）；返回实际接收件数。 */
export function addItemsToGate(entity: Pick<FactoryEntity, "outputs">, itemId: string, amount: number): number {
  const accepted = Math.min(Math.max(0, Math.floor(amount)), getGateFreeCapacityForItem(entity, itemId));
  if (accepted <= 0) return 0;
  const outputs = entity.outputs as Record<string, number | undefined>;
  outputs[itemId] = Math.floor(Math.max(0, outputs[itemId] ?? 0)) + accepted;
  return accepted;
}

/** 缓冲是否已满（4 槽全部占满且每槽 ≥ 50）。 */
export function isGateBufferFull(entity: Pick<FactoryEntity, "outputs">): boolean {
  const { slots, perSlot } = getGateBufferLimits();
  const buffer = getGateBuffer(entity);
  return buffer.length >= slots && buffer.every((slot) => slot.count >= perSlot);
}

/* ────────────────────────── 出港缓冲（M8 · 基地↔基地调拨） ────────────────────────── */

export function getGateOutBufferLimits(): { slots: number; perSlot: number } {
  const rule = getGateRule();
  return {
    slots: DEFAULT_OUTPUT_SLOTS,
    perSlot: Math.max(1, rule?.outputBufferPerSlot ?? DEFAULT_OUTPUT_PER_SLOT),
  };
}

/** 出港缓冲（`entity.inputs`，按物品 ID 升序；只返回 count > 0 的槽）。 */
export function getGateOutBuffer(entity: Pick<FactoryEntity, "inputs">): GateBufferSlot[] {
  const inputs = entity.inputs as Record<string, number | undefined>;
  const slots: GateBufferSlot[] = [];
  for (const [itemId, raw] of Object.entries(inputs)) {
    const count = Math.floor(Math.max(0, raw ?? 0));
    if (count > 0) slots.push({ itemId, count });
  }
  slots.sort((a, b) => (a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0));
  return slots;
}

/** 出港缓冲当前物品 id（1 槽：已有物品则只能继续收该物品）。 */
export function getGateOutBufferItemId(entity: Pick<FactoryEntity, "inputs">): string | undefined {
  return getGateOutBuffer(entity)[0]?.itemId;
}

/** 某物品在出港缓冲还能接收多少件（0 = 槽满或 1 槽已被其它物品占用）。 */
export function getGateOutFreeCapacityForItem(entity: Pick<FactoryEntity, "inputs">, itemId: string): number {
  const { perSlot } = getGateOutBufferLimits();
  const inputs = entity.inputs as Record<string, number | undefined>;
  const current = Math.floor(Math.max(0, inputs[itemId] ?? 0));
  if (current > 0) return Math.max(0, perSlot - current);
  const otherItemId = getGateOutBufferItemId(entity);
  if (otherItemId && otherItemId !== itemId) return 0;
  return perSlot;
}

/** 写入出港缓冲（调用方先查 free 容量或看返回值）；返回实际接收件数。 */
export function addItemsToGateOutBuffer(entity: Pick<FactoryEntity, "inputs">, itemId: string, amount: number): number {
  const accepted = Math.min(Math.max(0, Math.floor(amount)), getGateOutFreeCapacityForItem(entity, itemId));
  if (accepted <= 0) return 0;
  const inputs = entity.inputs as Record<string, number | undefined>;
  inputs[itemId] = Math.floor(Math.max(0, inputs[itemId] ?? 0)) + accepted;
  return accepted;
}

/** 从出港缓冲取货（基地↔基地干线搬运）；返回实际取走件数。 */
export function takeItemsFromGateOutBuffer(entity: Pick<FactoryEntity, "inputs">, itemId: string, amount: number): number {
  const inputs = entity.inputs as Record<string, number | undefined>;
  const current = Math.floor(Math.max(0, inputs[itemId] ?? 0));
  const taken = Math.min(current, Math.max(0, Math.floor(amount)));
  if (taken <= 0) return 0;
  const remaining = current - taken;
  if (remaining <= 0) delete inputs[itemId];
  else inputs[itemId] = remaining;
  return taken;
}

/** 出港缓冲是否已满（1 槽已到 50）。 */
export function isGateOutBufferFull(entity: Pick<FactoryEntity, "inputs">): boolean {
  const { perSlot } = getGateOutBufferLimits();
  const buffer = getGateOutBuffer(entity);
  return buffer.length > 0 && buffer[0].count >= perSlot;
}


export function getGateInLinkId(entity: Pick<FactoryEntity, "inLinkId">): string | undefined {
  return typeof entity.inLinkId === "string" && entity.inLinkId.length > 0 ? entity.inLinkId : undefined;
}

export function getGateOutLinkId(entity: Pick<FactoryEntity, "outLinkId">): string | undefined {
  return typeof entity.outLinkId === "string" && entity.outLinkId.length > 0 ? entity.outLinkId : undefined;
}

function regionNodeName(rules: EforgeRegionRules | undefined, nodeId: string): string {
  return rules?.nodes.find((node) => node.id === nodeId)?.name ?? nodeId;
}

function endpointName(rules: EforgeRegionRules | undefined, endpoint: RegionEndpoint): string {
  if (endpoint.kind === "site") return regionNodeName(rules, endpoint.siteId);
  return getEforgeBaseSlots().find((base) => base.slot === endpoint.slot)?.name ?? endpoint.slot;
}

function describeLink(state: Pick<GameState, "eforge">, linkId: string): string | null {
  const link = state.eforge?.region.links.find((candidate) => candidate.id === linkId);
  if (!link) return null;
  const rules = getEforgeRules()?.region;
  return `${endpointName(rules, link.from)} → ${endpointName(rules, link.to)}`;
}

/** 删除接入港的前置检查：返回拦截文案；可删返回 null。 */
export function getGateRemovalBlockReason(
  state: Pick<GameState, "entities" | "eforge">,
  entityId: string,
): string | null {
  const entity = state.entities.find((candidate) => candidate.id === entityId);
  if (!entity || !isEforgeGate(entity)) return null;
  const boundIds: string[] = [];
  const inLinkId = getGateInLinkId(entity);
  const outLinkId = getGateOutLinkId(entity);
  if (inLinkId) boundIds.push(inLinkId);
  if (outLinkId) boundIds.push(outLinkId);
  for (const link of state.eforge?.region.links ?? []) {
    const referencesGate = (link.to.kind === "base" && link.to.gateId === entityId) ||
      (link.from.kind === "base" && link.from.gateId === entityId);
    if (referencesGate && !boundIds.includes(link.id)) boundIds.push(link.id);
  }
  if (boundIds.length === 0) return null;
  const descriptions = boundIds.map((id) => describeLink(state, id)).filter((text): text is string => Boolean(text));
  const suffix = descriptions.length > 0 ? `（${descriptions.join("、")}）` : "";
  return `该接入港仍绑定 ${boundIds.length} 条物流干线${suffix}。请先在区域图删除或改绑这条链接。`;
}
