import type { ContentPackManifest } from "../game/mods";
import type { EforgeRules } from "./types";
import { EFORGE_ITEMS } from "./content/items";
import { EFORGE_BUILDINGS } from "./content/buildings";
import { EFORGE_RECIPES } from "./content/recipes";
import { EFORGE_TECHNOLOGIES } from "./content/technologies";

export const EFORGE_PACK_ID = "eforge.core";
export const EFORGE_PACK_VERSION = "0.1.0";
export const EFORGE_FORMAT_VERSION = 6;

/** 三个基地槽位（D9：复用上游 PlanetId 槽位，不新增 PlanetId）。 */
export const EFORGE_BASES: EforgeRules["bases"] = [
  { slot: "home", planetId: "home", name: "主基地", shortName: "主基地" },
  { slot: "verdant", planetId: "verdant", name: "前哨一号", shortName: "前哨一号", requiredTechId: "ef_t_outpost" },
  { slot: "prairie", planetId: "prairie", name: "前哨二号", shortName: "前哨二号", requiredTechId: "ef_t_outpost" },
];

function buildEforgeRules(): EforgeRules {
  return {
    exclusive: true,
    bases: EFORGE_BASES,
    belts: ["conveyor_belt_mk1", "conveyor_belt_mk2"],
    zone: { tileSize: 64, coreHalfExtentTiles: 35, maxSecondaryCores: 2 },
  };
}

/**
 * 构造内置内容包 eforge.core（formatVersion 6）的清单对象。
 * 纯函数、无副作用：同一版本永远得到逐位一致的清单（内容包指纹稳定）。
 */
export function buildEforgeManifest(): ContentPackManifest {
  const rules = buildEforgeRules();
  const manifest: ContentPackManifest = {
    formatVersion: EFORGE_FORMAT_VERSION,
    id: EFORGE_PACK_ID,
    name: "集成工造·核心内容",
    version: EFORGE_PACK_VERSION,
    author: "panxian-AI",
    description: "《集成工造》内置核心内容包：物品、设备、配方、工业计划与双层地图规则。",
    dependencies: [],
    exclusive: true,
    eforge: rules,
    categories: [
      { id: "test", name: "测试" },
    ],
    items: EFORGE_ITEMS.map((item) => ({
      id: item.id,
      name: item.name,
      kind: item.kind === "gas" ? "fluid" : item.kind,
      ...(item.kind === "gas" ? { eforgeKind: "gas" } : {}),
      ...(item.symbol ? { symbol: item.symbol } : {}),
      ...(item.color ? { color: item.color } : {}),
      ...(item.description ? { description: item.description } : {}),
      categoryId: "test",
      tier: item.tier,
      version: item.version,
      source: item.source,
    })),
    buildings: EFORGE_BUILDINGS.map((building) => ({
      id: building.id,
      name: building.name,
      ...(building.shortName ? { shortName: building.shortName } : {}),
      kind: building.kind,
      ...(building.family ? { family: building.family } : {}),
      ...(building.powerDemandKw !== undefined ? { powerDemandKw: building.powerDemandKw } : {}),
      ...(building.powerGenerationKw !== undefined ? { powerGenerationKw: building.powerGenerationKw } : {}),
      ...(building.speed !== undefined ? { speed: building.speed } : {}),
      ...(building.inputCapacity !== undefined ? { inputCapacity: building.inputCapacity } : {}),
      ...(building.outputCapacity !== undefined ? { outputCapacity: building.outputCapacity } : {}),
      ...(building.accepts ? { accepts: building.accepts } : {}),
      ...(building.layoutWidth !== undefined ? { layoutWidth: building.layoutWidth } : {}),
      ...(building.layoutHeight !== undefined ? { layoutHeight: building.layoutHeight } : {}),
      ...(building.layoutClearance !== undefined ? { layoutClearance: building.layoutClearance } : {}),
      ...(building.costs ? { costs: building.costs.map((cost) => ({ ...cost })) } : {}),
      ...(building.requiredTechId ? { requiredTechId: building.requiredTechId } : {}),
      ...(building.description ? { description: building.description } : {}),
      tier: building.tier,
      version: building.version,
      source: building.source,
    })),
    recipes: EFORGE_RECIPES.map((recipe) => ({
      id: recipe.id,
      name: recipe.name,
      buildingId: recipe.buildingId,
      duration: recipe.duration,
      processGroup: recipe.processGroup,
      inputs: recipe.inputs.map((input) => ({ ...input })),
      outputs: recipe.outputs.map((output) => ({ ...output })),
      ...(recipe.requiredTechId ? { requiredTechId: recipe.requiredTechId } : {}),
      ...(recipe.environment ? { environment: { ...recipe.environment } } : {}),
      tier: recipe.tier,
      version: recipe.version,
      source: recipe.source,
    })),
    technologies: EFORGE_TECHNOLOGIES.map((technology) => ({
      id: technology.id,
      name: technology.name,
      summary: technology.summary,
      tier: technology.tier,
      prerequisites: [...technology.prerequisites],
      costs: technology.costs.map((cost) => ({ ...cost })),
      ...(technology.unlocks ? { unlocks: [...technology.unlocks] } : {}),
      version: technology.version,
      source: technology.source,
      group: technology.group,
    })),
    belts: [],
    beltOverrides: [
      // 上游传送带 mk1 = 6 件/秒（360/min）。Eforge 口径：Mk.I 30/min、Mk.II 60/min（§1.2 / §4.5）。
      { id: "conveyor_belt_mk1", name: "传送带 Mk.I", speed: 0.5, costs: [{ itemId: "ef_test_part", amount: 5 }], requiredTechId: "ef_t_basic" },
      { id: "conveyor_belt_mk2", name: "高速传送带 Mk.II", speed: 1, costs: [{ itemId: "ef_test_part", amount: 10 }], requiredTechId: "ef_t_basic" },
    ],
  };
  return manifest;
}
