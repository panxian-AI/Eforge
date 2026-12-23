import { getContentRulesRef } from "../contentRules";
import type { EforgeRules } from "../../eforge/types";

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
