import { getBuilding, getRecipe } from "../content";
import type { FactoryEntity, GameState, ItemId, PlanetId, PowerPriority, RecipeDefinition, BuildingDefinition } from "../types";
import type { EforgePowerFuelRule, EforgePowerNodeRule } from "../../eforge/types";
import { getEforgeRules } from "./flags";
import type { EforgeRegionPowerDemand } from "./region";

/**
 * C2 · Eforge 电力子系统（基地内部分，M2）。
 *
 * 模型（§4.4）：
 * - 电力节点：协议核心 / 次级核心 / 热能池 / 中继器 / 供电桩（规则来自 eforge.core 的 power.nodes）。
 * - 自动连线：两节点距离 ≤ min(linkRadiusA, linkRadiusB) 即连边（平方距离比较，单位=格×tileSize）；
 *   连通分量 = 电网。仅节点集合/位置/开关变化时拓扑才变化（这里每步重算，规模小、纯函数、确定性）。
 * - 覆盖：建筑坐标距任一覆盖节点（coverRadius>0）圆心 ≤ coverRadius → 接入该节点所在电网；
 *   多个覆盖时取最近节点，距离相同取实体 id 小者。
 * - 发电：核心恒定（200 / 100 kW）；热能池按燃料表（§4.7 表 11）烧料，每步按本电网剩余需求决定出力
 *   min(rated, 剩余需求)，燃料以 energyMj 折算，燃料来自建筑输入缓冲（inputs）。
 * - 耗电：只有“试图运行”的设备计需求（机器有配方、科技可用、有原料或正在加工且输出未堵；其它建筑恒计）；
 *   开关关闭（eforgeEnabled === false）需求为 0。
 * - 缺电按比例：按优先级 1→2→3 依次满足；同一级内 factor = min(1, 剩余发电 / 该级需求)。
 * - 区域耦合：外送链接作为优先级 3 负载（M2 为空）；并网注入加到主电网（M2 为 0）。
 */

const EPSILON = 1e-6;

function round(value: number, digits = 4): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

export interface EforgePowerNetworkSummary {
  id: string;
  nodeIds: string[];
  generationKw: number;
  demandKw: number;
  factorByPriority: Record<1 | 2 | 3, number>;
  heatpoolOutputKw: number;
}

/** 与上游 SimulationPowerPlan 结构兼容（engine 直接把它当 PowerPlan 用）。 */
export interface EforgePowerPlan {
  gridId: "grid-a";
  generationKw: number;
  demandKw: number;
  factor: number;
  windGenerationKw: number;
  solarGenerationKw: number;
  geothermalGenerationKw: number;
  thermalGenerationKw: number;
  fusionGenerationKw: number;
  artificialStarGenerationKw: number;
  rayGenerationKw: number;
  storageDischargeKw: number;
  storageChargeKw: number;
  powerOutputByEntity: Map<string, number>;
  powerInputByEntity: Map<string, number>;
  factorByEntity: Map<string, number>;
  connectedEntities: number;
  disconnectedEntities: number;
  generatorCount: number;
  /** Eforge 附加读数（不落盘）。 */
  networks: EforgePowerNetworkSummary[];
  nodeNetworkByEntity: Map<string, string>;
  coveredByEntity: Map<string, string>;
  /** 区域外送链接的供电比例（linkId → 0..1；仅主电网分配，不落盘）。 */
  exportLinkFactorByLinkId: Map<string, number>;
}

interface NodeInfo {
  entity: FactoryEntity;
  rule: EforgePowerNodeRule;
  linkRadiusPx: number;
  coverRadiusPx: number;
}

interface ConsumerInfo {
  entity: FactoryEntity;
  demandKw: number;
  priority: PowerPriority;
  networkIndex: number;
}

interface ResolvedFuel {
  fuel: EforgePowerFuelRule;
  availableMj: number;
}

function fuelTable(): EforgePowerFuelRule[] {
  return getEforgeRules()?.power?.fuels ?? [];
}

function fuelLookup(): Map<string, EforgePowerFuelRule> {
  return new Map(fuelTable().map((fuel) => [String(fuel.itemId), fuel]));
}

function isRecipeTechAvailable(state: GameState, recipe: RecipeDefinition): boolean {
  if (!recipe.requiredTechId) return true;
  return state.research.completedTechIds.includes(recipe.requiredTechId);
}

/** 设备是否“试图运行”（决定是否计电）：有配方、科技可用、有原料/在加工、输出未堵。 */
function machineWantsPower(entity: FactoryEntity, recipe: RecipeDefinition, building: BuildingDefinition): boolean {
  if ((entity.progress ?? 0) > EPSILON) return true;
  for (const input of recipe.inputs) {
    if ((entity.inputs[input.itemId] ?? 0) + 1e-4 < input.amount) return false;
  }
  if (recipe.outputs.length === 0) return true;
  const capacity = (building.outputCapacity ?? 0) * Math.max(1, entity.machineCount);
  return recipe.outputs.some((output) => (entity.outputs[output.itemId] ?? 0) + output.amount <= capacity + 1e-4);
}

function resolveFuel(entity: FactoryEntity, fuelRules: EforgePowerFuelRule[], byItem: Map<string, EforgePowerFuelRule>): ResolvedFuel | null {
  const current = entity.fuelItemId ? byItem.get(String(entity.fuelItemId)) : undefined;
  if (current) {
    const currentId = current.itemId as ItemId;
    const queued = Math.floor((entity.inputs[currentId] ?? 0) + 1e-4);
    const stored = Math.max(0, entity.fuelRemainingMj ?? 0);
    if (stored > EPSILON || queued >= 1) {
      return { fuel: current, availableMj: stored + queued * current.energyMj };
    }
  }
  for (const fuel of fuelRules) {
    const queued = Math.floor((entity.inputs[fuel.itemId as ItemId] ?? 0) + 1e-4);
    if (queued >= 1) return { fuel, availableMj: queued * fuel.energyMj };
  }
  return null;
}

function burnHeatpoolFuel(entity: FactoryEntity, fuel: EforgePowerFuelRule, outputKw: number, seconds: number): void {
  if (outputKw <= EPSILON || seconds <= EPSILON) return;
  const fuelItemId = fuel.itemId as ItemId;
  const requiredMj = outputKw * seconds / 1000;
  const sameFuel = entity.fuelItemId === fuelItemId;
  let stored = sameFuel ? Math.max(0, entity.fuelRemainingMj ?? 0) : 0;
  const queued = Math.floor((entity.inputs[fuelItemId] ?? 0) + 1e-4);
  let loaded = 0;
  if (stored + 1e-9 < requiredMj) {
    const need = requiredMj - stored;
    loaded = Math.min(queued, Math.ceil(Math.max(0, need - 1e-9) / fuel.energyMj));
    stored += loaded * fuel.energyMj;
  }
  if (loaded > 0) entity.inputs[fuelItemId] = queued - loaded;
  entity.fuelItemId = fuelItemId;
  entity.fuelRemainingMj = round(Math.max(0, stored - requiredMj), 6);
}

/**
 * 计算某基地的 Eforge 电网（纯函数）。
 * burnFuel=true（模拟步）时按需烧燃料并把读数写回实体；false（UI 读模型）时完全不改状态。
 */
export function computeEforgePower(
  state: GameState,
  planetId: PlanetId,
  seconds: number,
  entities: readonly FactoryEntity[],
  external: EforgeRegionPowerDemand | undefined,
  burnFuel: boolean,
): EforgePowerPlan {
  const rules = getEforgeRules();
  const tileSize = rules?.zone?.tileSize ?? 64;
  const nodeRules = rules?.power?.nodes ?? [];
  const defaultPriority = (rules?.power?.defaultPriority ?? 2) as PowerPriority;
  const nodeRuleByBuilding = new Map<string, EforgePowerNodeRule>(nodeRules.map((rule) => [String(rule.buildingId), rule]));
  const fuelRules = fuelTable();
  const fuelByItem = fuelLookup();

  // ── 1. 节点与自动连线（按实体 id 排序，保证并查集根稳定） ──
  const nodes: NodeInfo[] = [];
  for (const entity of entities) {
    if (entity.planetId !== planetId || !entity.buildingId) continue;
    const rule = nodeRuleByBuilding.get(entity.buildingId);
    if (!rule) continue;
    nodes.push({
      entity,
      rule,
      linkRadiusPx: Math.max(0, rule.linkRadius) * tileSize,
      coverRadiusPx: Math.max(0, rule.coverRadius) * tileSize,
    });
  }
  nodes.sort((a, b) => (a.entity.id < b.entity.id ? -1 : a.entity.id > b.entity.id ? 1 : 0));
  const parent = nodes.map((_, index) => index);
  const find = (index: number): number => {
    let cursor = index;
    while (parent[cursor] !== cursor) {
      parent[cursor] = parent[parent[cursor]];
      cursor = parent[cursor];
    }
    return cursor;
  };
  const union = (a: number, b: number): void => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    if (ra < rb) parent[rb] = ra;
    else parent[ra] = rb;
  };
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const dx = nodes[i].entity.position.x - nodes[j].entity.position.x;
      const dy = nodes[i].entity.position.y - nodes[j].entity.position.y;
      const limit = Math.min(nodes[i].linkRadiusPx, nodes[j].linkRadiusPx);
      if (dx * dx + dy * dy <= limit * limit) union(i, j);
    }
  }
  const rootToNetwork = new Map<number, number>();
  const networkNodeIndexes: number[][] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const root = find(i);
    let networkIndex = rootToNetwork.get(root);
    if (networkIndex === undefined) {
      networkIndex = networkNodeIndexes.length;
      rootToNetwork.set(root, networkIndex);
      networkNodeIndexes.push([]);
    }
    networkNodeIndexes[networkIndex].push(i);
  }
  const nodeNetworkByEntity = new Map<string, string>();
  for (let ni = 0; ni < networkNodeIndexes.length; ni += 1) {
    for (const nodeIndex of networkNodeIndexes[ni]) nodeNetworkByEntity.set(nodes[nodeIndex].entity.id, `net-${ni + 1}`);
  }

  // 主电网：含协议核心的电网；否则第一张电网（区域外送/并网耦合到主电网）。
  let primaryNetwork = 0;
  for (let ni = 0; ni < networkNodeIndexes.length; ni += 1) {
    if (networkNodeIndexes[ni].some((nodeIndex) => String(nodes[nodeIndex].entity.buildingId) === "ef_core")) {
      primaryNetwork = ni;
      break;
    }
  }

  // ── 2. 覆盖与需求 ──
  const coveredByEntity = new Map<string, string>();
  const consumers: ConsumerInfo[] = [];
  for (const entity of entities) {
    if (entity.planetId !== planetId) continue;
    if (entity.buildingId && nodeRuleByBuilding.has(entity.buildingId)) continue;
    let bestNode = -1;
    let bestDistanceSq = Number.POSITIVE_INFINITY;
    for (let i = 0; i < nodes.length; i += 1) {
      const radius = nodes[i].coverRadiusPx;
      if (radius <= 0) continue;
      const dx = entity.position.x - nodes[i].entity.position.x;
      const dy = entity.position.y - nodes[i].entity.position.y;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq > radius * radius) continue;
      if (distanceSq < bestDistanceSq || (distanceSq === bestDistanceSq && nodes[i].entity.id < nodes[bestNode].entity.id)) {
        bestNode = i;
        bestDistanceSq = distanceSq;
      }
    }
    let networkIndex = -1;
    if (bestNode >= 0) {
      coveredByEntity.set(entity.id, nodes[bestNode].entity.id);
      networkIndex = rootToNetwork.get(find(bestNode)) ?? -1;
    }
    const building = entity.buildingId ? getBuilding(entity.buildingId) : undefined;
    const ratedKw = building?.powerDemandKw ?? 0;
    let demandKw = 0;
    if (ratedKw > 0 && entity.eforgeEnabled !== false) {
      const count = Math.max(1, entity.machineCount);
      if (entity.kind === "machine") {
        const recipe = getRecipe(entity.recipeId);
        if (recipe && isRecipeTechAvailable(state, recipe) && building && machineWantsPower(entity, recipe, building)) {
          demandKw = ratedKw * count;
        }
      } else {
        demandKw = ratedKw * count;
      }
    }
    const rawPriority = entity.powerPriority ?? defaultPriority;
    const priority: PowerPriority = rawPriority === 1 || rawPriority === 3 ? rawPriority : 2;
    consumers.push({ entity, demandKw, priority, networkIndex });
  }

  // ── 3. 分电网发电与分配 ──
  const factorByEntity = new Map<string, number>();
  const powerOutputByEntity = new Map<string, number>();
  const powerInputByEntity = new Map<string, number>();
  const summaries: EforgePowerNetworkSummary[] = [];
  let totalGeneration = 0;
  let totalDemand = 0;
  let totalSupplied = 0;
  let totalThermal = 0;
  let connectedEntities = 0;
  let disconnectedEntities = 0;
  let generatorCount = 0;
  let primaryImportSupplyKw = 0;
  const exportLinkFactorByLinkId = new Map<string, number>();
  for (const link of external?.exportLinks ?? []) exportLinkFactorByLinkId.set(link.id, 0);

  const uncovered = consumers.filter((consumer) => consumer.networkIndex < 0);
  for (const consumer of uncovered) {
    factorByEntity.set(consumer.entity.id, 0);
    if (consumer.demandKw > 0) disconnectedEntities += 1;
  }

  for (let ni = 0; ni < networkNodeIndexes.length; ni += 1) {
    const networkNodes = networkNodeIndexes[ni].map((nodeIndex) => nodes[nodeIndex]);
    const networkConsumers = consumers.filter((consumer) => consumer.networkIndex === ni);
    const priorityDemand: [number, number, number, number] = [0, 0, 0, 0];
    let networkDemand = 0;
    for (const consumer of networkConsumers) {
      if (consumer.demandKw <= 0) continue;
      priorityDemand[consumer.priority] += consumer.demandKw;
      networkDemand += consumer.demandKw;
      connectedEntities += 1;
    }
    const exportDemand = ni === primaryNetwork && external
      ? external.exportLinks.reduce((sum, link) => sum + Math.min(link.capacityKw, link.demandKw), 0)
      : 0;
    const importSupply = ni === primaryNetwork && external ? Math.max(0, external.importSupplyKw) : 0;
    if (ni === primaryNetwork) primaryImportSupplyKw = importSupply;

    // 恒定发电节点
    let constantGeneration = importSupply;
    const constantGenerators: Array<{ entity: FactoryEntity; kw: number }> = [];
    const heatpools: NodeInfo[] = [];
    for (const node of networkNodes) {
      const count = Math.max(1, node.entity.machineCount);
      if (node.rule.fuelGenerator) {
        heatpools.push(node);
        generatorCount += count;
      } else if ((node.rule.generateKw ?? 0) > 0) {
        const kw = node.rule.generateKw! * count;
        constantGeneration += kw;
        constantGenerators.push({ entity: node.entity, kw });
        generatorCount += count;
      }
    }

    // 热能池：按“本电网剩余需求”决定出力
    const totalDemandForNetwork = networkDemand + exportDemand;
    let remainingDemand = Math.max(0, totalDemandForNetwork - constantGeneration);
    let heatpoolOutput = 0;
    const burns: Array<{ entity: FactoryEntity; fuel: EforgePowerFuelRule; outputKw: number }> = [];
    for (const heatpool of heatpools) {
      const resolved = resolveFuel(heatpool.entity, fuelRules, fuelByItem);
      let outputKw = 0;
      if (resolved && seconds > EPSILON) {
        const count = Math.max(1, heatpool.entity.machineCount);
        const rated = resolved.fuel.maxOutputKw * count;
        const capacity = Math.min(rated, resolved.availableMj * 1000 / seconds);
        outputKw = Math.max(0, Math.min(capacity, remainingDemand));
        if (outputKw > EPSILON) {
          remainingDemand -= outputKw;
          heatpoolOutput += outputKw;
          burns.push({ entity: heatpool.entity, fuel: resolved.fuel, outputKw });
        }
      }
      powerOutputByEntity.set(heatpool.entity.id, outputKw);
    }
    if (burnFuel) {
      for (const burn of burns) burnHeatpoolFuel(burn.entity, burn.fuel, burn.outputKw, seconds);
    }
    const generation = constantGeneration + heatpoolOutput;
    const usedConstant = Math.min(constantGeneration, totalDemandForNetwork);
    for (const generator of constantGenerators) {
      powerOutputByEntity.set(generator.entity.id, constantGeneration > EPSILON ? usedConstant * generator.kw / constantGeneration : 0);
    }

    // 按优先级分配（1 最高 → 3 最低）
    const factorByPriority: Record<1 | 2 | 3, number> = { 1: 1, 2: 1, 3: 1 };
    let supplyLeft = generation;
    for (const priority of [1, 2, 3] as PowerPriority[]) {
      const demandAtPriority = priority === 3 ? priorityDemand[3] + exportDemand : priorityDemand[priority];
      const factor = demandAtPriority <= EPSILON ? 1 : Math.min(1, Math.max(0, supplyLeft) / demandAtPriority);
      factorByPriority[priority] = factor;
      if (demandAtPriority > EPSILON) supplyLeft = Math.max(0, supplyLeft - demandAtPriority * factor);
      for (const consumer of networkConsumers) {
        if (consumer.priority !== priority) continue;
        if (consumer.demandKw <= EPSILON) {
          factorByEntity.set(consumer.entity.id, consumer.entity.eforgeEnabled === false ? 0 : 1);
        } else {
          factorByEntity.set(consumer.entity.id, factor);
        }
      }
    }
    if (ni === primaryNetwork && external) {
      // 外送负载固定优先级 3，与 3 级设备共享同一比例；每个链接写回 supplyFactor（§4.2.4）。
      for (const link of external.exportLinks) exportLinkFactorByLinkId.set(link.id, factorByPriority[3]);
    }
    const totalDemandForMetrics = networkDemand + exportDemand;
    const supplied = Math.min(totalDemandForMetrics, generation);
    totalGeneration += generation;
    totalDemand += totalDemandForMetrics;
    totalSupplied += supplied;
    totalThermal += heatpoolOutput;
    summaries.push({
      id: `net-${ni + 1}`,
      nodeIds: networkNodes.map((node) => node.entity.id),
      generationKw: round(generation, 4),
      demandKw: round(totalDemandForMetrics, 4),
      factorByPriority,
      heatpoolOutputKw: round(heatpoolOutput, 4),
    });
  }

  // ── 4. 写回实体读数（仅模拟步；读模型保持纯函数，不改状态） ──
  if (burnFuel) {
    for (const consumer of consumers) {
      const factor = factorByEntity.get(consumer.entity.id) ?? 0;
      consumer.entity.powerFactor = round(factor, 4);
    }
    for (const node of nodes) {
      const outputKw = powerOutputByEntity.get(node.entity.id) ?? 0;
      const count = Math.max(1, node.entity.machineCount);
      node.entity.powerOutputKw = round(outputKw, 2);
      node.entity.powerInputKw = 0;
      node.entity.productionRate = 0;
      let rated = 0;
      if (node.rule.fuelGenerator) {
        const current = node.entity.fuelItemId ? fuelByItem.get(String(node.entity.fuelItemId)) : undefined;
        rated = (current?.maxOutputKw ?? 0) * count;
      } else {
        rated = (node.rule.generateKw ?? 0) * count;
      }
      node.entity.utilization = rated > EPSILON ? round(Math.min(1, outputKw / rated), 4) : 0;
    }
  }

  return {
    gridId: "grid-a",
    generationKw: totalGeneration,
    demandKw: totalDemand,
    factor: totalDemand <= EPSILON ? 1 : totalSupplied / totalDemand,
    windGenerationKw: 0,
    solarGenerationKw: 0,
    // M8：地热并网注入经 EforgeRegionPowerDemand.importSupplyKw 折入 constantGeneration，在此回显
    geothermalGenerationKw: round(primaryImportSupplyKw, 2),
    thermalGenerationKw: totalThermal,
    fusionGenerationKw: 0,
    artificialStarGenerationKw: 0,
    rayGenerationKw: 0,
    storageDischargeKw: 0,
    storageChargeKw: 0,
    powerOutputByEntity,
    powerInputByEntity,
    factorByEntity,
    connectedEntities,
    disconnectedEntities,
    generatorCount,
    networks: summaries,
    nodeNetworkByEntity,
    coveredByEntity,
    exportLinkFactorByLinkId,
  };
}

/** 模拟步内调用：结算燃料并返回本基地电网计划。 */
export function runEforgePowerStep(
  state: GameState,
  planetId: PlanetId,
  seconds: number,
  entities: readonly FactoryEntity[],
  external?: EforgeRegionPowerDemand,
): EforgePowerPlan {
  return computeEforgePower(state, planetId, seconds, entities, external, true);
}

export function isEforgePowerNode(entity: Pick<FactoryEntity, "buildingId">): boolean {
  const nodes = getEforgeRules()?.power?.nodes;
  if (!nodes || !entity.buildingId) return false;
  return nodes.some((rule) => String(rule.buildingId) === entity.buildingId);
}

/** 覆盖判定（纯函数）：节点自身恒视为在网；其它实体取最近覆盖节点（距离相同取 id 小者）。 */
export function isEforgeEntityCovered(
  state: Pick<GameState, "entities">,
  entity: Pick<FactoryEntity, "planetId" | "position" | "buildingId">,
): boolean {
  const rules = getEforgeRules();
  const nodes = rules?.power?.nodes ?? [];
  if (!nodes || nodes.length === 0) return false;
  const tileSize = rules?.zone?.tileSize ?? 64;
  if (entity.buildingId && nodes.some((rule) => String(rule.buildingId) === entity.buildingId)) return true;
  for (const candidate of state.entities) {
    if (candidate.planetId !== entity.planetId || !candidate.buildingId) continue;
    const rule = nodes.find((entry) => String(entry.buildingId) === candidate.buildingId);
    if (!rule || rule.coverRadius <= 0) continue;
    const radius = rule.coverRadius * tileSize;
    const dx = entity.position.x - candidate.position.x;
    const dy = entity.position.y - candidate.position.y;
    if (dx * dx + dy * dy <= radius * radius) return true;
  }
  return false;
}

export interface EforgePowerReadModel {
  planetId: PlanetId;
  plan: EforgePowerPlan;
  networks: EforgePowerNetworkSummary[];
  coveredByEntity: Map<string, string>;
  nodeNetworkByEntity: Map<string, string>;
}

/**
 * 供 UI overlay / 检视器读取的派生读数（不烧燃料、不改状态；不落盘）。
 */
export function getEforgePowerReadModel(state: GameState, planetId: PlanetId, external?: EforgeRegionPowerDemand): EforgePowerReadModel {
  const entities = state.entities.filter((entity) => entity.planetId === planetId);
  const plan = computeEforgePower(state, planetId, 1, entities, external, false);
  return {
    planetId,
    plan,
    networks: plan.networks,
    coveredByEntity: plan.coveredByEntity,
    nodeNetworkByEntity: plan.nodeNetworkByEntity,
  };
}

/** 燃料表查询（UI / 审计用）。 */
export function getEforgeFuelRule(itemId: ItemId | string): EforgePowerFuelRule | undefined {
  return fuelTable().find((fuel) => String(fuel.itemId) === String(itemId));
}
