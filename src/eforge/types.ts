import type { PlanetId } from "../game/types";

/** 内容分级：P0 首个可玩版本必须；P1 完整体验应有；P2 延后/占位。 */
export type EforgeTier = "P0" | "P1" | "P2";
/** 数据版本：base 公测；1.1 新潮起故渊离；1.2 春晓时；1.3 向渊行；1.5 穿越甚大蘑境；agri 农场/食品线。 */
export type EforgeVersion = "base" | "1.1" | "1.2" | "1.3" | "1.5" | "agri";
/** 数据可信度：verified 公开资料直接给出；derived 由资料推算；placeholder 占位待校对。 */
export type EforgeSource = "verified" | "derived" | "placeholder";

export type EforgeItemKind = "solid" | "fluid" | "gas";

export interface EforgeItemMeta {
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
  /** 逻辑物态：gas 在运行时以 fluid 参与管道/储罐，eforgeKind 保留气体语义。 */
  eforgeKind?: EforgeItemKind;
}

export interface EforgeBuildingMeta {
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
}

export interface EforgeRecipeMeta {
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
  processGroup?: string;
  environment?: Record<string, number>;
}

/** 基地槽位规则：复用上游 PlanetId 的 3 个槽位（D9）。 */
export interface EforgeBaseSlotRule {
  slot: "home" | "verdant" | "prairie";
  planetId: PlanetId;
  name: string;
  shortName: string;
  /** 解锁所需科技（home 为空 = 初始解锁）。 */
  requiredTechId?: string;
}

export interface EforgeRegionNodeRule {
  id: string;
  type: "base" | "outpost" | "geothermal" | "resource" | "creature";
  x: number;
  y: number;
  slot?: "home" | "verdant" | "prairie";
  outpostId?: string;
  resource?: string;
  purity?: 1 | 2;
  requiredTechId?: string;
  /** 未解锁提示用的工业计划中文名（科技尚未声明时也能显示）。 */
  requiredTechName?: string;
  name: string;
  /** 文案 key（生物聚集区等；缺省用 name）。 */
  nameKey?: string;
}

export interface EforgeExtractorRule {
  buildingId: string;
  name: string;
  shortName?: string;
  accepts: { nodeType: "resource" | "geothermal" | "creature"; resource?: string }[];
  powerDemandKw: number;
  baseRatePerMin: number;
  /** 多物品循环采集（生物收集器）：每槽秒数；产出由 CREATURE_ZONES 掉落表决定。 */
  baseCycleSeconds?: number;
  /** 多物品缓冲（buffers[itemId]）标记。 */
  multiItem?: boolean;
  moduleAllowed?: boolean;
  /** 自供能（不需要电力线）：水驱矿机 / 便携源石矿机。 */
  selfPowered?: boolean;
  /** 并网注入功率 kW（地热发电站：启用后经电力线向基地电网注入，M8）。 */
  powerInjectionKw?: number;
  requiredTechId?: string;
  requiredTechName?: string;
  /** 建站成本（从出资基地核心仓库扣料；拆除全额返还）。 */
  cost: Record<string, number>;
}

export type EforgeEcoId = "fang" | "swarm" | "shoal" | "herd" | "ink" | "aroma";
export type EforgeForageGroup = "valley" | "wuling" | "wild" | "variant";

/** 生物聚集区掉落表（§4.2.2 / PATCH-01 §1.4）：slots 合计 20，按书写顺序展开为 20 格循环。 */
export interface EforgeCreatureZoneRule {
  nodeId: string;
  eco: EforgeEcoId;
  baseCycleSeconds: number;
  table: { itemId: string; slots: number }[];
  source: EforgeSource;
  version: EforgeVersion;
  tier: EforgeTier;
}

export interface EforgeFaunaDropRule {
  id: string;
  wikiSlug: string;
  name: string;
  group: EforgeEcoId;
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
}

/** 零散植物野采点物种（§4.2.10.2）：20 种；野采点不是节点。 */
export interface EforgeForageSpeciesRule {
  id: string;
  name: string;
  itemId: string;
  wikiSlug: string;
  group: EforgeForageGroup;
  requiredTechId?: string;
  requiredTechName?: string;
  yield: number;
  respawnSteps: number;
  tier: EforgeTier;
  version: EforgeVersion;
  source: EforgeSource;
}

export interface EforgeForageSpotRule {
  id: string;
  species: string;
  x: number;
  y: number;
}

export interface EforgeLinkTierRule {
  kind: "logistics" | "power";
  tier: 1 | 2 | 3;
  capacity: number;
  cost: Record<string, number>;
  requiredTechId?: string;
  requiredTechName?: string;
  name: string;
}

export interface EforgeGateRule {
  buildingId: string;
  outputPorts: number;
  inputPorts: number;
  inputBufferSlots: number;
  inputBufferPerSlot: number;
  outputBufferPerSlot: number;
  maxInLinks: number;
  maxOutLinks: number;
  cost: Record<string, number>;
}

export interface EforgeRegionRules {
  widthTiles: number;
  heightTiles: number;
  nodes: EforgeRegionNodeRule[];
  extractors: EforgeExtractorRule[];
  linkTiers: EforgeLinkTierRule[];
  gate: EforgeGateRule;
  outposts?: { id: string; nodeId: string; name: string }[];
  /** 生物聚集区（P1-A）：key = 节点 id（eco_*）。 */
  creatureZones?: Record<string, EforgeCreatureZoneRule>;
  faunaDrops?: EforgeFaunaDropRule[];
  /** 不纳入生物聚集区白名单的 13 项 drop（审计用）。 */
  nonFaunaDrops?: string[];
  forageSpecies?: EforgeForageSpeciesRule[];
  forageSpots?: EforgeForageSpotRule[];
}

export interface EforgeEnvironmentFactorRule {
  id: string;
  name: string;
  max: number;
  color: string;
  description?: string;
}

export interface EforgeEnvironmentEmitterRule {
  buildingId: string;
  factor: string;
  radius: number;
  strength: number;
}

export interface EforgeEnvironmentRules {
  factors: EforgeEnvironmentFactorRule[];
  planetBaseline?: Partial<Record<PlanetId, Record<string, number>>>;
  emitters: EforgeEnvironmentEmitterRule[];
}

export interface EforgePowerNodeRule {
  buildingId: string;
  /** 与其它节点自动连线的半径（格）。 */
  linkRadius: number;
  /** 无线覆盖半径（格）；0 = 不覆盖。 */
  coverRadius: number;
  /** 恒定发电 kW（协议核心 200 / 次级核心 100）。 */
  generateKw?: number;
  /** 燃料发电建筑（热能池）：出力由燃料表与电网需求决定。 */
  fuelGenerator?: boolean;
}

export interface EforgePowerFuelRule {
  itemId: string;
  energyMj: number;
  maxOutputKw: number;
}

export interface EforgePowerRules {
  nodes: EforgePowerNodeRule[];
  fuels: EforgePowerFuelRule[];
  /** 缺电优先级默认值：1 最高，3 最低。 */
  defaultPriority?: number;
}

export interface EforgeZoneRules {
  tileSize: number;
  coreHalfExtentTiles: number;
  maxSecondaryCores: number;
}

/** M5 · 管道（PipeConnection）规则。 */
export interface EforgePipeRules {
  /** 单条管道基础速率（件/分钟，§4.5：120）。 */
  baseRatePerMin: number;
  /** 限流阀档位：最小值、最大值、步长（6 / 60 / 6）。 */
  rateLimitMin: number;
  rateLimitMax: number;
  rateLimitStep: number;
  /** 暗管成对直线上限（格；§4.5 ⚠️ 300）。 */
  tunnelMaxDistanceTiles: number;
  /** 暗管入口/出口建筑 ID（成对校验用）。 */
  tunnelInBuildingIds: string[];
  tunnelOutBuildingIds: string[];
  /** 多口暗管入口/出口建筑 ID（一进多出 / 多进一出）。 */
  tunnelInMultiBuildingIds: string[];
  tunnelOutMultiBuildingIds: string[];
}

/** M5 · 仓储设备（读写基地核心仓库）。 */
export interface EforgeStoragePortRules {
  /** 仓库存货口（带 → 核心仓库）。 */
  loaderBuildingIds: string[];
  /** 仓库取货口（核心仓库 → 带）。 */
  unloaderBuildingIds: string[];
  /** 协议储存箱（双向、可跨距离）。 */
  protocolBoxBuildingIds: string[];
  loaderRatePerMin: number;
  unloaderRatePerMin: number;
  protocolBoxRatePerMin: number;
}

/** M5 · 仓库存取线（源桩 + 基段；只做贴靠校验，不建独立网络）。 */
export interface EforgeBusRules {
  sourceBuildingId: string;
  segmentBuildingId: string;
  /** 每个基地允许的源桩数量（§4.5：1 座/基地）。 */
  maxSourcesPerBase: number;
  /** 存货口/取货口必须贴靠源桩或基段的最大格距（含自身占格）。 */
  attachRangeTiles: number;
}

/** M5 · 分流器（物品 / 管道）。 */
export interface EforgeSplitterRules {
  itemBuildingId: string;
  pipeBuildingId: string;
}

/** M5 · 基地内物流与仓储规则段。 */
export interface EforgeLogisticsRules {
  pipe: EforgePipeRules;
  storage: EforgeStoragePortRules;
  bus: EforgeBusRules;
  splitter: EforgeSplitterRules;
}

/** eforge.core 内容包的规则段（rules.eforge）。 */
export interface EforgeRules {
  exclusive: true;
  bases: EforgeBaseSlotRule[];
  /** 保留的传送带施工 ID（其余上游传送带档位对玩家隐藏）。 */
  belts?: string[];
  region?: EforgeRegionRules;
  environments?: EforgeEnvironmentRules;
  power?: EforgePowerRules;
  zone?: EforgeZoneRules;
  researchItems?: string[];
  /** M5：管道 / 仓储口 / 存取线 / 分流器。 */
  logistics?: EforgeLogisticsRules;
}

/* ────────────────────────── 存档段（v48 eforge） ────────────────────────── */

export type RegionBaseSlot = "home" | "verdant" | "prairie";

export type RegionEndpoint =
  | { kind: "site"; siteId: string }
  | { kind: "base"; slot: RegionBaseSlot; gateId?: string };

export interface RegionExtractorState {
  siteId: string;
  buildingId: string;
  enabled: boolean;
  progress: number;
  /** 单物品采集站（矿/泉/气/地热）的缓冲；生物收集器恒为 0。 */
  buffer: number;
  moduleOn?: boolean;
  /** 生物收集器（P1-A）：每物品独立缓冲 0..50。 */
  buffers?: Record<string, number>;
  /** 生物收集器：当前循环槽位 0..19（缺省 0）。 */
  slotIndex?: number;
}

export interface RegionLinkState {
  id: string;
  kind: "logistics" | "power";
  tier: 1 | 2 | 3;
  enabled: boolean;
  from: RegionEndpoint;
  to: RegionEndpoint;
  /** 仅 logistics：该干线运输的唯一物品。 */
  itemId?: string;
  /** 仅 logistics：整数定点余数（单位 1/1000 件每分钟）。 */
  acc?: number;
}

export interface RegionForageSpotState {
  /** 剩余再生步数（> 0 才落盘；归零删除 = 就绪）。 */
  regrow: number;
}

export interface EforgeRegionState {
  unlockedBaseSlots: 1 | 2 | 3;
  extractors: Record<string, RegionExtractorState>;
  links: RegionLinkState[];
  gateBindings?: Record<string, { inLinkId?: string; outLinkId?: string }>;
  /** 零散植物野采点（P1-C）：key = forage_##，只存再生中的点。 */
  forage?: Record<string, RegionForageSpotState>;
}

export interface EforgeOrder {
  slot: number;
  outpostId: string;
  itemId: string;
  amount: number;
  rewardTokens: number;
  rewardBuild: number;
}

export interface EforgeState {
  region: EforgeRegionState;
  regionLevel: number;
  buildValue: number;
  tokens: number;
  orders: EforgeOrder[];
  orderRefreshAtTick: number;
  shopPurchases: Record<string, number>;
  claimedBlueprintIds: string[];
  modules: Record<string, boolean>;
  rebuildProgress?: { delivered: number; stage: number };
}
