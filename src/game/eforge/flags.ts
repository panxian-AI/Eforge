import { getContentRulesRef } from "../contentRules";
import type { EforgeRules } from "../../eforge/types";
import type { GameState } from "../types";

/**
 * 双模引擎门控：只有 bootstrapEforgeContent() 之后（eforge.core 内容包声明 exclusive）
 * 才返回 true。legacy 模式（上游全部单测）恒为 false，一切走上游原逻辑。
 */
export function isEforgeRules(): boolean {
  return getContentRulesRef().exclusive === true;
}

/** 只读访问 eforge 规则段；未 bootstrap 时返回 undefined。 */
export function getEforgeRules(): EforgeRules | undefined {
  const rules = getContentRulesRef();
  return rules.exclusive === true ? rules.eforge : undefined;
}

/** 基地槽位（PlanetId 槽位）→ 基地定义。 */
export function getEforgeBaseSlots(): EforgeRules["bases"] {
  return getEforgeRules()?.bases ?? [];
}

export function getEforgeBaseSlotByPlanetId(planetId: string): EforgeRules["bases"][number] | undefined {
  return getEforgeBaseSlots().find((base) => base.planetId === planetId);
}

export function isEforgeBaseSlot(planetId: string): boolean {
  return getEforgeBaseSlots().some((base) => base.planetId === planetId);
}

/** 基地槽位序号（1 起；非基地槽位返回 0）。 */
export function getEforgeBaseSlotOrdinal(planetId: string): number {
  return getEforgeBaseSlots().findIndex((base) => base.planetId === planetId) + 1;
}

/** 槽位是否已解锁：主基地恒解锁；前哨按 `eforge.region.unlockedBaseSlots`（1–3）。 */
export function isEforgeBaseSlotUnlocked(state: Pick<GameState, "eforge">, planetId: string): boolean {
  const ordinal = getEforgeBaseSlotOrdinal(planetId);
  if (ordinal <= 0) return false;
  const unlocked = state.eforge?.region.unlockedBaseSlots ?? 1;
  return ordinal <= unlocked;
}

/**
 * M8：基地槽位理论上限（展示/审计用）。
 * 完成 `ef_t_outpost` 后至少可解锁到 2（前哨一号）；第三槽位（前哨二号）仍由
 * 据点地区等级 / 商店 `shop_outpost_base` 推进 `unlockedBaseSlots` 到 3。
 * 注意：不改变 `isEforgeBaseSlotUnlocked` 的权威口径（只看 `unlockedBaseSlots`）。
 */
export function getEforgeBaseSlotMax(state: Pick<GameState, "eforge" | "research">): number {
  const unlocked = state.eforge?.region.unlockedBaseSlots ?? 1;
  const techFloor = state.research.completedTechIds.includes("ef_t_outpost" as never) ? 2 : 1;
  return Math.max(1, Math.min(getEforgeBaseSlots().length || 3, Math.max(unlocked, techFloor)));
}

/** 锁定原因文案（M2：前哨槽位提示“未解锁：需前哨基地”）。 */
export function getEforgeBaseLockReason(state: Pick<GameState, "eforge">, planetId: string): string | null {
  if (!isEforgeBaseSlot(planetId)) return "不是可用基地槽位";
  if (isEforgeBaseSlotUnlocked(state, planetId)) return null;
  return "未解锁：需前哨基地";
}

/**
 * M8：电驱模块是否可用。两条并行解锁路径（任一满足即可）：
 * 1. 完成科技 `ef_t_module`（常规路线）；
 * 2. 据点商店购买 `drive_module`（`eforge.modules.drive_module`，跳过科技提前拿到）。
 * 只放开开关，不改变 ×2 耗电 / ×1.5 产出的既有口径（`getSiteExtractorDemandKw` / 产出计算）。
 */
export function isEforgeDriveModuleUnlocked(state: Pick<GameState, "eforge" | "research">): boolean {
  if (state.eforge?.modules.drive_module === true) return true;
  return state.research.completedTechIds.includes("ef_t_module" as never);
}

/** 电驱模块未解锁时的提示文案；已解锁返回 null。 */
export function getEforgeDriveModuleLockReason(state: Pick<GameState, "eforge" | "research">): string | null {
  if (isEforgeDriveModuleUnlocked(state)) return null;
  return "未解锁：需工业计划「电驱模块」或据点商店购买电驱模块";
}
