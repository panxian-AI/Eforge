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
  type: "base" | "outpost" | "geothermal" | "resource";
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
}

export interface EforgeExtractorRule {
  buildingId: string;
  name: string;
  shortName?: string;
  accepts: { nodeType: "resource" | "geothermal"; resource?: string }[];
  powerDemandKw: number;
  baseRatePerMin: number;
  moduleAllowed?: boolean;
  /** 自供能（不需要电力线）：水驱矿机 / 便携源石矿机。 */
  selfPowered?: boolean;
  requiredTechId?: string;
  requiredTechName?: string;
  /** 建站成本（从出资基地核心仓库扣料；拆除全额返还）。 */
  cost: Record<string, number>;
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
  buffer: number;
  moduleOn?: boolean;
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

export interface EforgeRegionState {
  unlockedBaseSlots: 1 | 2 | 3;
  extractors: Record<string, RegionExtractorState>;
  links: RegionLinkState[];
  gateBindings?: Record<string, { inLinkId?: string; outLinkId?: string }>;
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
