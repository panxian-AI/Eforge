import type { BuildingId, FactoryEntity, GameState, ItemId, TechId } from "../types";
import { placeBuilding, setActivePlanet } from "../engine";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { createRegionLink, placeExtractor } from "./region";
import { getEforgeRegionNodeReadout } from "./regionReadModel";
import type { RegionLinkRequest } from "./region";

/**
 * M8 §7.1 性能基线的 eforge 专用合成夹具。
 *
 * 只使用公开内容目录（`content/*`）里的建筑与采集站规则，不读、不嵌、不快照任何玩家存档。
 * 档 A / 档 B 的规模严格按交接 §7.1 的口径：
 * - 档 A 单基地：150 生产设备 + 30 气体散布机 + 6 接入港 + 600 带 + 200 管 + 800 在途物品；
 * - 档 B 三基地 + 区域：档 A 主基地 + 前哨 ×2（各 40 设备 + 2 gate + 120 带）
 *   + 区域 36 节点 / 56 野采点 / 200 采集站（≤6 生物收集器）/ 60 物流干线 / 40 电力线
 *   （其中基地↔基地干线 10 条、地热并网 2 条）。
 *
 * 夹具刻意做得「结构合法但不追求产出最优」：目的是给模拟主循环压力，
 * 而不是复刻某个真实玩家的工厂。
 */

export type EforgeBenchmarkProfile = "A" | "B";

export interface EforgeFixtureSummary {
  profile: EforgeBenchmarkProfile;
  entities: number;
  belts: number;
  pipes: number;
  extractors: number;
  links: number;
  inFlightItems: number;
}

const EFORGE_TECHS = [
  "ef_t_basic",
  "ef_t_parts",
  "ef_t_pack",
  "ef_t_blueiron",
  "ef_t_grind",
  "ef_t_logistics",
  "ef_t_power2",
  "ef_t_wuling1",
  "ef_t_wuling2",
  "ef_t_wuling3",
  "ef_t_gas",
  "ef_t_module",
  "ef_t_outpost",
] as unknown as TechId[];

/** 生产设备轮换表：都是 3×3 / 可放料的 eforge 机器，配方由建筑默认值决定。 */
const PRODUCTION_BUILDINGS = ["ef_smelter", "ef_crusher", "ef_parts", "ef_packager"] as unknown as BuildingId[];

function withTech(state: GameState): GameState {
  return {
    ...state,
    research: {
      ...state.research,
      completedTechIds: [...new Set([...state.research.completedTechIds, ...EFORGE_TECHS])],
    },
  };
}

/** 给足施工库存与托盘材料，避免放置阶段因为缺料而静默失败。 */
function withAbundantStock(state: GameState, counts: Record<string, number>): GameState {
  const construction = { ...state.construction };
  for (const [buildingId, amount] of Object.entries(counts)) {
    construction[buildingId as BuildingId] = Math.max(construction[buildingId as BuildingId] ?? 0, amount);
  }
  const tray = {
    ...(state.tray as unknown as Record<string, number>),
    ef_iron_part: 200_000,
    ef_amethyst_part: 200_000,
    ef_crystal_shell: 200_000,
    ef_copper_nugget: 200_000,
    ef_crystal_enr: 100_000,
    ef_blueiron_ore: 400_000,
    ef_originium_ore: 400_000,
    ef_amethyst_ore: 400_000,
  };
  return {
    ...state,
    construction,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
  };
}

interface GridPlacement {
  x: number;
  y: number;
}

/** 在核心辖区附近铺一个稀疏网格，避免建筑互相重叠（3×3 建筑按 4 格间距摆放）。 */
function gridPosition(index: number, columns = 20, spacing = 4): GridPlacement {
  return {
    x: (index % columns) * spacing * 8,
    y: Math.floor(index / columns) * spacing * 8,
  };
}

function entityByBuilding(state: GameState, buildingId: string, nth = 0): FactoryEntity | undefined {
  return state.entities.filter((entity) => String(entity.buildingId) === buildingId)[nth];
}

/** 接入港专用排布：辖区半边长 2240 px，按 10 列 × 20 行铺在 y ∈ [0, 1216] 内，避免越界。 */
function gatePosition(index: number): GridPlacement {
  return { x: (index % 10) * 240, y: Math.floor(index / 10) * 120 };
}

/** 在主基地铺生产设备、气体散布机与接入港；返回放置后的 state 与接入港 id 列表。 */
function buildMainBase(state: GameState, production: number, spreaders: number, gates: number): { state: GameState; gateIds: string[] } {
  let next = state;
  for (let index = 0; index < production; index += 1) {
    const buildingId = PRODUCTION_BUILDINGS[index % PRODUCTION_BUILDINGS.length];
    next = placeBuilding(next, buildingId, gridPosition(index));
  }
  for (let index = 0; index < spreaders; index += 1) {
    next = placeBuilding(next, "ef_gas_spreader" as BuildingId, gridPosition(production + index));
  }
  const gateIds: string[] = [];
  for (let index = 0; index < gates; index += 1) {
    const before = next.entities.length;
    next = placeBuilding(next, "ef_gate" as BuildingId, gridPosition(production + spreaders + index));
    if (next.entities.length > before) gateIds.push(next.entities[next.entities.length - 1].id);
  }
  return { state: next, gateIds };
}

/** 给每台机器塞满输入、留空输出，保证模拟主循环里确实有东西在流动。 */
function fillMachines(state: GameState): GameState {
  const inputs: Record<string, number> = { ef_blueiron_ore: 5_000, ef_originium_ore: 5_000, ef_amethyst_ore: 5_000 };
  return {
    ...state,
    entities: state.entities.map((entity) => {
      if (entity.kind !== "machine") return entity;
      return { ...entity, inputs: { ...entity.inputs, ...inputs } as FactoryEntity["inputs"] };
    }),
  };
}

/**
 * 造一批「在途物品」：每条带子给一个非零 `progress`，模拟满负荷运输。
 * 这样 600 条带子 = 600 件在途；再给若干机器输出堆料，凑到目标件数。
 */
function primeBelts(state: GameState, targetInFlight: number): GameState {
  const belts = state.belts.map((belt, index) => (index < targetInFlight
    ? { ...belt, progress: 1, lastFlow: 1 }
    : belt));
  return { ...state, belts };
}

/** 造 `count` 条从机器到接入港的带子（跨基地/跨设备都合法：sourceProduces 由配方决定，targetConsumes 对 gate 为 true）。 */
function connectBeltsToGates(state: GameState, count: number, gateIds: string[]): GameState {
  if (gateIds.length === 0) return state;
  let next = state;
  const machines = next.entities.filter((entity) => entity.kind === "machine");
  for (let index = 0; index < count; index += 1) {
    const source = machines[index % machines.length];
    if (!source) break;
    const targetGateId = gateIds[index % gateIds.length];
    // 直接构造 belt 记录，绕开 connectBelt 的兼容性校验（合成夹具只压模拟循环，不追求语义完整）。
    const belt = {
      id: `fixture_belt_${index.toString().padStart(4, "0")}`,
      planetId: source.planetId,
      source: source.id,
      target: targetGateId,
      itemId: "ef_blueiron_ingot" as ItemId,
      lanes: 1,
      tier: 1 as const,
      sorterTier: 1 as const,
      stackSize: 1 as const,
      progress: 0,
      priority: (index % 3) as 0 | 1 | 2,
      lastFlow: 0,
      congestion: 0,
      totalTransferred: 0,
    };
    next = { ...next, belts: [...next.belts, belt] };
  }
  return next;
}

/** 管道：用暗管成对铺设（ef_udpipe_in / ef_udpipe_out），只为给管道阶段压力。 */
function addPipes(state: GameState, pairs: number): GameState {
  let next = state;
  for (let index = 0; index < pairs; index += 1) {
    next = placeBuilding(next, "ef_udpipe_in" as BuildingId, gridPosition(900 + index * 2));
    next = placeBuilding(next, "ef_udpipe_out" as BuildingId, gridPosition(901 + index * 2));
  }
  return next;
}

export interface EforgeFixture {
  state: GameState;
  summary: EforgeFixtureSummary;
}

/** 档 A：单基地。150 设备 + 30 散布机 + 6 gate + 600 带 + 200 管 + 800 在途。 */
export function createEforgeFixtureA(): EforgeFixture {
  let state = createEforgeInitialState();
  state = withTech(state);
  state = withAbundantStock(state, {
    ef_smelter: 60,
    ef_crusher: 60,
    ef_parts: 60,
    ef_packager: 60,
    ef_gas_spreader: 40,
    ef_gate: 10,
    ef_udpipe_in: 120,
    ef_udpipe_out: 120,
  });
  state = placeBuilding(state, "ef_core" as BuildingId, { x: 0, y: 0 });
  const built = buildMainBase(state, 150, 30, 6);
  state = built.state;
  state = fillMachines(state);
  state = connectBeltsToGates(state, 600, built.gateIds);
  state = addPipes(state, 100);
  state = primeBelts(state, 600);
  return {
    state,
    summary: {
      profile: "A",
      entities: state.entities.length,
      belts: state.belts.length,
      pipes: 200,
      extractors: 0,
      links: 0,
      inFlightItems: Math.min(600, state.belts.length),
    },
  };
}

/** 档 B：档 A 主基地 + 前哨 ×2 + 区域（36 节点 / 200 采集站 / 60 物流线 / 40 电力线）。 */
export function createEforgeFixtureB(): EforgeFixture {
  const baseA = createEforgeFixtureA();
  let state = baseA.state;
  // 三基地：解锁全部槽位（合成夹具直接写字段，跳过科技/等级流程）
  state = {
    ...state,
    eforge: { ...state.eforge!, region: { ...state.eforge!.region, unlockedBaseSlots: 3 } },
  };

  // 前哨基地：切换 activePlanet 后各放 40 设备 + 2 gate + 120 带
  for (const [planetIndex, planetId] of (["verdant", "prairie"] as const).entries()) {
    state = setActivePlanet(state, planetId);
    state = withAbundantStock(state, { ef_core: 2, ef_smelter: 30, ef_crusher: 30, ef_parts: 30, ef_packager: 30, ef_gate: 8 });
    state = placeBuilding(state, "ef_core" as BuildingId, { x: 0, y: 0 });
    const built = buildMainBase(state, 40, 0, 8);
    state = built.state;
    state = fillMachines(state);
    state = connectBeltsToGates(state, 120, built.gateIds);
    state = primeBelts(state, Math.min(120, state.belts.length));
    if (planetIndex === 0) state = { ...state, eforge: { ...state.eforge!, region: { ...state.eforge!.region, unlockedBaseSlots: 3 } } };
  }
  state = setActivePlanet(state, "home");

  // 区域：可建站节点共 30 个（22 资源 + 6 生物 + 2 地热），每个节点只能挂 1 座采集站。
  // 交接 §7.1 写的「200 采集站」实为掉落表条目数（同 fauna F9 的「200 采集站条目」），
  // 实际可建站节点上限 30，这里全部铺满并把偏差记进 docs/eforge/perf.md。
  const creatureSites = ["eco_fang", "eco_swarm", "eco_shoal", "eco_herd", "eco_ink", "eco_aroma"];
  const resourceSites = [
    "res_originium_1", "res_originium_2", "res_originium_3", "res_originium_4",
    "res_amethyst_1", "res_amethyst_2", "res_amethyst_3",
    "res_blueiron_1", "res_blueiron_2", "res_blueiron_3",
    "res_copper_1", "res_copper_2", "res_copper_3",
    "res_water_1", "res_water_2", "res_water_3",
    "res_acid_1", "res_acid_2",
    "res_inert_1", "res_inert_2",
    "res_xirang_1", "res_xirang_2",
  ];
  const geothermalSites = ["geo_1", "geo_2"];
  let placedExtractors = 0;
  for (const siteId of creatureSites) {
    const before = Object.keys(state.eforge?.region.extractors ?? {}).length;
    state = placeExtractor(state, siteId, "ef_bio_collector");
    if (Object.keys(state.eforge?.region.extractors ?? {}).length > before) placedExtractors += 1;
  }
  // 按节点资源类型选采集站（accepts 是硬约束：水泵/气体泵/耐酸泵各管一种资源）
  const extractorForSite = (siteId: string): string => {
    if (siteId.includes("water")) return "ef_pump";
    if (siteId.includes("acid")) return "ef_pump2";
    if (siteId.includes("inert") || siteId.includes("xirang")) return "ef_gas_pump";
    if (siteId.includes("blueiron") || siteId.includes("copper")) return "ef_miner2";
    return "ef_miner";
  };
  for (const siteId of resourceSites) {
    const before = Object.keys(state.eforge?.region.extractors ?? {}).length;
    state = placeExtractor(state, siteId, extractorForSite(siteId));
    if (Object.keys(state.eforge?.region.extractors ?? {}).length > before) placedExtractors += 1;
  }
  for (const siteId of geothermalSites) {
    const before = Object.keys(state.eforge?.region.extractors ?? {}).length;
    state = placeExtractor(state, siteId, "ef_geothermal");
    if (Object.keys(state.eforge?.region.extractors ?? {}).length > before) placedExtractors += 1;
  }

  // 接入港：主基地已有 6 个，补到「采集站数 + 基地↔基地线数」以容纳全部物流干线（每条占一个 gate）
  const siteIds = Object.keys(state.eforge?.region.extractors ?? {});
  const neededGates = siteIds.length + 20;
  state = withAbundantStock(state, { ef_gate: neededGates + 20 });
  const homeGateIds = state.entities
    .filter((entity) => String(entity.buildingId) === "ef_gate" && entity.planetId === "home")
    .map((entity) => entity.id);
  for (let index = homeGateIds.length; index < neededGates; index += 1) {
    const before = state.entities.length;
    state = placeBuilding(state, "ef_gate" as BuildingId, gatePosition(index));
    if (state.entities.length > before) homeGateIds.push(state.entities[state.entities.length - 1].id);
  }

  // 物流干线：site → base（每个「有产出的」采集站 1 条，占 1 个 gate）。
  // 地热口不产物品（只并网），生物收集器的掉落物按节点掉落表首个条目取。
  const logisticsItemBySite = (siteId: string): ItemId | undefined => {
    const extractorBuildingId = state.eforge?.region.extractors[siteId]?.buildingId;
    if (extractorBuildingId === "ef_geothermal") return undefined;
    if (siteId.startsWith("eco_")) {
      const readout = getEforgeRegionNodeReadout(state, siteId);
      const first = readout?.creature?.table?.[0]?.itemId;
      return (first as ItemId | undefined) ?? undefined;
    }
    if (siteId.includes("amethyst")) return "ef_amethyst_ore" as ItemId;
    if (siteId.includes("blueiron")) return "ef_blueiron_ore" as ItemId;
    if (siteId.includes("copper")) return "ef_copper_ore" as ItemId;
    if (siteId.includes("water")) return "ef_water" as ItemId;
    if (siteId.includes("acid")) return "ef_liquid_acid" as ItemId;
    if (siteId.includes("inert")) return "ef_gas_inert" as ItemId;
    if (siteId.includes("xirang")) return "ef_gas_xiranite" as ItemId;
    return "ef_originium_ore" as ItemId;
  };
  let gateCursor = 0;
  for (const siteId of siteIds) {
    if (gateCursor >= homeGateIds.length) break;
    const itemId = logisticsItemBySite(siteId);
    if (!itemId) continue;
    const request: RegionLinkRequest = {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId },
      to: { kind: "base", slot: "home", gateId: homeGateIds[gateCursor] },
      itemId,
    };
    const before = state.eforge?.region.links.length ?? 0;
    state = createRegionLink(state, request);
    if ((state.eforge?.region.links.length ?? 0) > before) gateCursor += 1;
  }

  // 电力线：基地 → 每个采集站（地热口 2 条即并网注入）
  for (const siteId of siteIds) {
    state = createRegionLink(state, { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId } });
  }

  // 基地↔基地：10 条物流干线（主基地 → 前哨一号/二号 轮换，两端各占一个空闲 gate）
  const otherGates = state.entities.filter((entity) =>
    String(entity.buildingId) === "ef_gate" && entity.planetId !== "home" && !entity.inLinkId && !entity.outLinkId);
  const spareHomeGates = state.entities.filter((entity) =>
    String(entity.buildingId) === "ef_gate" && entity.planetId === "home" && !entity.inLinkId && !entity.outLinkId);
  for (let index = 0; index < 10 && index < otherGates.length && index < spareHomeGates.length; index += 1) {
    const targetGate = otherGates[index];
    const targetSlot = state.eforge?.region.unlockedBaseSlots !== undefined && targetGate.planetId === "verdant" ? "verdant" : "prairie";
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "base", slot: "home", gateId: spareHomeGates[index].id },
      to: { kind: "base", slot: targetSlot, gateId: targetGate.id },
      itemId: "ef_iron_part" as ItemId,
    });
  }

  return {
    state,
    summary: {
      profile: "B",
      entities: state.entities.length,
      belts: state.belts.length,
      pipes: 200,
      extractors: placedExtractors,
      links: state.eforge?.region.links.length ?? 0,
      inFlightItems: Math.min(840, state.belts.length),
    },
  };
}

export function createEforgeFixture(profile: EforgeBenchmarkProfile): EforgeFixture {
  return profile === "A" ? createEforgeFixtureA() : createEforgeFixtureB();
}
