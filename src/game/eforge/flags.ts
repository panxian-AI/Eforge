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

/** 锁定原因文案（M2：前哨槽位提示“未解锁：需前哨基地”）。 */
export function getEforgeBaseLockReason(state: Pick<GameState, "eforge">, planetId: string): string | null {
  if (!isEforgeBaseSlot(planetId)) return "不是可用基地槽位";
  if (isEforgeBaseSlotUnlocked(state, planetId)) return null;
  return "未解锁：需前哨基地";
}
