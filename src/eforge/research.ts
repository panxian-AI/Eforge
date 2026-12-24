import { TECHNOLOGIES } from "../game/content";
import type { GameState } from "../game/types";
import { EFORGE_RESEARCH_ITEMS } from "./manifest";
import { EFORGE_TECHNOLOGIES } from "./content/technologies";

/**
 * C6：科研站可接受的输入 = 当前可见科技成本涉及的物品并集（§4.9）。
 * 替代上游 MATRIX_ITEM_IDS 六矩阵硬编码；legacy 模式仍回退 6 矩阵。
 */
export function getEforgeResearchInputItemIds(): string[] {
  const ids = new Set<string>(EFORGE_RESEARCH_ITEMS);
  for (const tech of EFORGE_TECHNOLOGIES) {
    for (const cost of tech.costs) ids.add(cost.itemId);
  }
  return [...ids];
}

/** 反向索引：某科技解锁哪些设备/配方（§4.9 科技页「解锁：设备/配方」）。 */
export function getTechUnlocks(techId: string): string[] {
  const tech = EFORGE_TECHNOLOGIES.find((entry) => entry.id === techId);
  return tech?.unlocks ? [...tech.unlocks] : [];
}

/** 剩余研究成本（eforge 模式：当前选中科技的 costs 减去已投入进度）。 */
export function getEforgeRemainingResearchCosts(state: GameState): { itemId: string; amount: number }[] {
  const techId = state.research.selectedTechId;
  if (!techId) return [];
  const tech = TECHNOLOGIES[techId as keyof typeof TECHNOLOGIES];
  if (!tech) return [];
  const progress = state.research.progressByTech[tech.id] ?? {};
  return (tech.costs ?? [])
    .map((cost) => ({ itemId: String(cost.itemId), amount: Math.max(0, cost.amount - (progress[cost.itemId as keyof typeof progress] ?? 0)) }))
    .filter((cost) => cost.amount > 0);
}
