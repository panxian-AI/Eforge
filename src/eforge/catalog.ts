import { BUILDINGS, CONSTRUCTION, ITEMS, RECIPES, TECHNOLOGIES, TECHNOLOGY_LIST } from "../game/content";
import { isEforgeRules } from "../game/eforge/flags";

/**
 * C1 · 集中目录视图：玩家可见目录永远只含 eforge.core 的内容。
 * eforge 模式下运行时目录已被裁剪为 eforge.core（见 contentPacks.pruneRuntimeCatalogToPacks），
 * 这里再以 isEforgeRules() 兜底：legacy 模式下可见目录为空，绝不泄漏 DSP 内容。
 */
export function getVisibleItemIds(): string[] {
  return isEforgeRules() ? Object.keys(ITEMS) : [];
}

export function getVisibleBuildingIds(): string[] {
  return isEforgeRules() ? Object.keys(BUILDINGS) : [];
}

export function getVisibleRecipeIds(): string[] {
  return isEforgeRules() ? Object.keys(RECIPES) : [];
}

export function getVisibleTechnologyIds(): string[] {
  return isEforgeRules() ? TECHNOLOGY_LIST.map((technology) => technology.id) : [];
}

export function getVisibleConstructionIds(): string[] {
  return isEforgeRules() ? CONSTRUCTION.map((entry) => String(entry.buildingId)) : [];
}

export function isVisibleItemId(id: string): boolean {
  return isEforgeRules() && Object.hasOwn(ITEMS, id);
}

export function isVisibleBuildingId(id: string): boolean {
  return isEforgeRules() && Object.hasOwn(BUILDINGS, id);
}

export function isVisibleRecipeId(id: string): boolean {
  return isEforgeRules() && Object.hasOwn(RECIPES, id);
}

export function isVisibleTechnologyId(id: string): boolean {
  return isEforgeRules() && Object.hasOwn(TECHNOLOGIES, id);
}

/** 可见目录快照（审计 / 测试 / 调试用）。 */
export function getVisibleCatalogSnapshot(): { items: string[]; buildings: string[]; recipes: string[]; technologies: string[]; construction: string[] } {
  return {
    items: getVisibleItemIds(),
    buildings: getVisibleBuildingIds(),
    recipes: getVisibleRecipeIds(),
    technologies: getVisibleTechnologyIds(),
    construction: getVisibleConstructionIds(),
  };
}
