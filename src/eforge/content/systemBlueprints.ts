import type { BlueprintDefinition, GameState } from "../../game/types";

/**
 * M5 · C8 系统蓝图（§4.10 / §9 M5 卡片）：
 * 随科技赠送，不可改名/删除；认领记录见 `state.eforge.claimedBlueprintIds`。
 * M5 落 2 张：`系统·基础电池模块`、`系统·接入港卸货模块`；
 * M6 补「系统·采种循环」（ef_t_plant）与「系统·酸气供料模块」（ef_t_wuling1）；
 * 「系统·武陵赤铜模块」依赖 1.2 赤铜溶液/提纯线，顺延 M8。
 */
export const SYSTEM_BLUEPRINT_TECH_ID = "ef_t_logistics";

export const SYSTEM_BLUEPRINTS: BlueprintDefinition[] = [
  {
    id: "sys_ef_basic_battery",
    name: "系统·基础电池模块",
    revision: 1,
    system: true,
    entities: [
      { key: "node_gate", buildingId: "ef_gate" as never, offset: { x: 0, y: 0 }, machineCount: 1 },
      { key: "node_crusher", buildingId: "ef_crusher" as never, offset: { x: 256, y: 0 }, machineCount: 1, recipeId: "ef_crush_originium_powder" as never },
      { key: "node_packager", buildingId: "ef_packager" as never, offset: { x: 512, y: 0 }, machineCount: 1, recipeId: "ef_pack_low_battery" as never },
    ],
    belts: [
      { key: "belt_1", sourceKey: "node_gate", targetKey: "node_crusher", itemId: "ef_originium_ore" as never, lanes: 1, tier: 1, sorterTier: 1, priority: 1 },
      { key: "belt_2", sourceKey: "node_crusher", targetKey: "node_packager", itemId: "ef_originium_powder" as never, lanes: 1, tier: 1, sorterTier: 1, priority: 1 },
    ],
  },
  {
    id: "sys_ef_gate_unload",
    name: "系统·接入港卸货模块",
    revision: 1,
    system: true,
    entities: [
      { key: "node_gate", buildingId: "ef_gate" as never, offset: { x: 0, y: 0 }, machineCount: 1 },
      { key: "node_splitter", buildingId: "ef_splitter" as never, offset: { x: 256, y: 0 }, machineCount: 1 },
      { key: "node_loader", buildingId: "ef_loader" as never, offset: { x: 512, y: 0 }, machineCount: 1, storedItemId: "ef_originium_ore" as never },
    ],
    belts: [
      { key: "belt_1", sourceKey: "node_gate", targetKey: "node_splitter", itemId: "ef_originium_ore" as never, lanes: 1, tier: 1, sorterTier: 1, priority: 1 },
      { key: "belt_2", sourceKey: "node_splitter", targetKey: "node_loader", itemId: "ef_originium_ore" as never, lanes: 1, tier: 1, sorterTier: 1, priority: 1 },
    ],
  },
];

/** M6 · 补齐 §4.10 的「采种循环」「酸气供料模块」（数据齐备）。 */
const M6_SYSTEM_BLUEPRINTS: BlueprintDefinition[] = [
  {
    id: "sys_ef_seed_loop",
    name: "系统·采种循环",
    revision: 1,
    system: true,
    entities: [
      { key: "node_seeder", buildingId: "ef_seeder" as never, offset: { x: 0, y: 0 }, machineCount: 1, recipeId: "ef_seed_moss_1" as never },
      { key: "node_planter_1", buildingId: "ef_planter" as never, offset: { x: 256, y: 0 }, machineCount: 1, recipeId: "ef_plant_moss_1" as never },
      { key: "node_planter_2", buildingId: "ef_planter" as never, offset: { x: 256, y: 256 }, machineCount: 1, recipeId: "ef_plant_moss_1" as never },
    ],
    belts: [
      { key: "belt_1", sourceKey: "node_seeder", targetKey: "node_planter_1", itemId: "ef_plant_moss_seed_1" as never, lanes: 1, tier: 1, sorterTier: 1, priority: 1 },
      { key: "belt_2", sourceKey: "node_seeder", targetKey: "node_planter_2", itemId: "ef_plant_moss_seed_1" as never, lanes: 1, tier: 1, sorterTier: 1, priority: 1 },
    ],
  },
  {
    id: "sys_ef_acid_supply",
    name: "系统·酸气供料模块",
    revision: 1,
    system: true,
    entities: [
      { key: "node_oven", buildingId: "ef_xiran_oven" as never, offset: { x: 0, y: 0 }, machineCount: 1, recipeId: "ef_oven_xiranite" as never },
      { key: "node_reactor", buildingId: "ef_reactor" as never, offset: { x: 256, y: 0 }, machineCount: 1, recipeId: "ef_react_r1" as never },
      { key: "node_conv", buildingId: "ef_conv_lg" as never, offset: { x: 512, y: 0 }, machineCount: 1, recipeId: "ef_conv_liquid_xiranite" as never },
      { key: "node_spreader", buildingId: "ef_gas_spreader" as never, offset: { x: 768, y: 0 }, machineCount: 1, recipeId: "ef_spread_acid" as never },
    ],
    belts: [
      { key: "belt_1", sourceKey: "node_oven", targetKey: "node_reactor", itemId: "ef_xiranite_powder" as never, lanes: 1, tier: 1, sorterTier: 1, priority: 1 },
    ],
    pipes: [
      { key: "pipe_1", sourceKey: "node_reactor", targetKey: "node_conv", itemId: "ef_liquid_xiranite" as never, tier: 1, priority: 1 },
      { key: "pipe_2", sourceKey: "node_conv", targetKey: "node_spreader", itemId: "ef_gas_acid" as never, tier: 1, priority: 1 },
    ],
  },
];

export const ALL_SYSTEM_BLUEPRINTS: BlueprintDefinition[] = [...SYSTEM_BLUEPRINTS, ...M6_SYSTEM_BLUEPRINTS];

const SYSTEM_BLUEPRINT_GRANTS: Record<string, BlueprintDefinition[]> = {
  [SYSTEM_BLUEPRINT_TECH_ID]: SYSTEM_BLUEPRINTS,
  ef_t_plant: M6_SYSTEM_BLUEPRINTS.slice(0, 1),
  ef_t_wuling1: M6_SYSTEM_BLUEPRINTS.slice(1),
};

export function getSystemBlueprintsForTechnology(techId: string): BlueprintDefinition[] {
  return SYSTEM_BLUEPRINT_GRANTS[techId] ?? [];
}

/** 科技完成时赠送系统蓝图（幂等；就地修改 state，由 completeTechnology 在 copyState 副本上调用）。 */
export function grantSystemBlueprintsForTechnology(state: GameState, techId: string): void {
  const grants = getSystemBlueprintsForTechnology(techId);
  if (grants.length === 0) return;
  const claimed = state.eforge?.claimedBlueprintIds ?? [];
  for (const blueprint of grants) {
    if (claimed.includes(blueprint.id) || state.blueprints.some((entry) => entry.id === blueprint.id)) continue;
    state.blueprints.push({ ...blueprint });
    if (state.eforge) state.eforge.claimedBlueprintIds.push(blueprint.id);
  }
}
