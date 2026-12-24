import { CONSTRUCTION } from "../game/content";
import { createInitialState } from "../game/engine";
import { migrateGame } from "../game/storage";
import { getEforgeBaseSlots } from "../game/eforge/flags";
import type { GameState, PlanetId, TechId } from "../game/types";
import { createEmptyEforgeState, EFORGE_STARTER_CONSTRUCTION, EFORGE_STARTER_ITEMS, EFORGE_STARTER_TECH_IDS } from "./content/start";
import { seedEforgeOrders } from "../game/eforge/outpost";
import { EFORGE_PACK_ID, EFORGE_PACK_VERSION } from "./manifest";

/**
 * Eforge 新开局（v48）：基地画布内不再有矿点/矿机（采集在区域图，M3 起供给），
 * 初始物资只有开局常量；`eforge.region` 为空态（仅主基地槽位解锁）。
 * 必须在 bootstrapEforgeContent() 之后调用。
 */
export function createEforgeInitialState(seed?: number): GameState {
  const base = createInitialState(seed);
  const baseSlots = getEforgeBaseSlots();
  const starter = { ...EFORGE_STARTER_ITEMS };
  const planetTrays = Object.fromEntries(
    Object.keys(base.planetTrays).map((planetId) => [planetId, planetId === "home" ? { ...starter } : {}]),
  ) as GameState["planetTrays"];
  const construction: Record<string, number> = {};
  for (const entry of CONSTRUCTION) construction[String(entry.buildingId)] = 0;
  Object.assign(construction, EFORGE_STARTER_CONSTRUCTION);
  const home = baseSlots.find((slot) => slot.slot === "home")?.planetId ?? "home";
  const initial: GameState = {
    ...base,
    version: 48,
    activePlanetId: home as PlanetId,
    entities: [],
    belts: [],
    tray: { ...starter },
    planetTrays,
    construction: construction as GameState["construction"],
    research: {
      selectedTechId: null,
      pausedTechId: null,
      queuedTechIds: [],
      progressByTech: {},
      completedTechIds: [...EFORGE_STARTER_TECH_IDS] as TechId[],
    },
    exploration: {
      ...base.exploration,
      colonizedPlanetIds: [home as PlanetId],
    },
    contentPacks: [{ id: EFORGE_PACK_ID, version: EFORGE_PACK_VERSION }],
    blueprints: [],
    blueprintVersions: [],
    constructionQueue: [],
    handcraftQueue: [],
    productionPlans: [],
    productionHistory: [],
    historyRecordedAt: 0,
    eforge: createEmptyEforgeState(),
  };
  // M7 · C9：新开局即生成 3 个据点订单（确定性，tick 0）。
  seedEforgeOrders(initial);
  // 与读档共用同一套归一化：保证“新开局状态 == 存档写出/读回后的状态”（§4.2.9 确定性 / roundtrip 哈希一致）。
  return migrateGame(JSON.parse(JSON.stringify(initial))) ?? initial;
}
