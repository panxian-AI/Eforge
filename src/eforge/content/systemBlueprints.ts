import type { BlueprintDefinition, GameState } from "../../game/types";

/**
 * M5 · C8 系统蓝图（§4.10 / §9 M5 卡片）：
 * 随科技赠送，不可改名/删除；认领记录见 `state.eforge.claimedBlueprintIds`。
 * M5 落 2 张：`系统·基础电池模块`、`系统·接入港卸货模块`；
 * §4.10 的「采种循环」「酸气供料模块」「武陵赤铜模块」顺延至 M6/M8 内容齐备时补入。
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

export function getSystemBlueprintsForTechnology(techId: string): BlueprintDefinition[] {
  return techId === SYSTEM_BLUEPRINT_TECH_ID ? SYSTEM_BLUEPRINTS : [];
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
