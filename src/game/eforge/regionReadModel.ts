import type { GameState, PlanetId } from "../types";
import type { EforgeExtractorRule, EforgeRegionNodeRule, RegionBaseSlot, RegionLinkState } from "../../eforge/types";
import { getEforgeBaseSlots, isEforgeBaseSlotUnlocked } from "./flags";
import { getGateBuffer, getGateFreeCapacityForItem, getGateInLinkId, getGateOutLinkId, isEforgeGate, type GateBufferSlot } from "./gates";
import { getEforgePowerReadModel } from "./power";
import {
  EXTRACTOR_BUFFER_CAPACITY,
  computeRegionSiteSupplyFactors,
  getBaseSlotPlanetId,
  getEforgeRegionRules,
  getRegionExtractorRule,
  getRegionLinkTierRule,
  getRegionNodeLockReason,
  getSiteExtractorDemandKw,
  isRegionNodeUnlocked,
  preparePowerDemands,
  resolveLogisticsLink,
  type EforgeRegionPowerDemand,
} from "./region";

/**
 * C10 · 区域图读数（纯函数、不落盘）：给 RegionMapView / RegionSitePanel / 简报 / 告警用。
 * 所有派生量（供电比例、利用率、瓶颈、缺失原因）都在这里按当前 state 重算。
 */

export type EforgeExtractorStatus = "running" | "disabled" | "no_link" | "no_power" | "buffer_full" | "locked" | "idle";

export interface EforgeRegionExtractorReadout {
  siteId: string;
  buildingId: string;
  enabled: boolean;
  buffer: number;
  bufferCapacity: number;
  progressRatio: number;
  rule?: EforgeExtractorRule;
  supplyFactor: number;
  theoreticalRatePerMin: number;
  actualRatePerMin: number;
  status: EforgeExtractorStatus;
  statusLabel: string;
}

export interface EforgeRegionPowerLinkReadout {
  link: RegionLinkState;
  tierName: string;
  capacityKw: number;
  factor: number;
  enabled: boolean;
}

export interface EforgeRegionLogisticsLinkReadout {
  link: RegionLinkState;
  tierName: string;
  capacityPerMin: number;
  utilization: number;
  movedPerMin: number;
  blocked: boolean;
  valid: boolean;
  gateId?: string;
}

export interface EforgeRegionNodeReadout {
  node: EforgeRegionNodeRule;
  unlocked: boolean;
  lockReason: string | null;
  extractor?: EforgeRegionExtractorReadout;
  powerLinks: EforgeRegionPowerLinkReadout[];
  logisticsLinks: EforgeRegionLogisticsLinkReadout[];
}

export interface EforgeRegionGateReadout {
  entityId: string;
  planetId: PlanetId;
  x: number;
  y: number;
  buffer: GateBufferSlot[];
  inLinkId?: string;
  outLinkId?: string;
  bound: boolean;
  full: boolean;
}

export interface EforgeRegionBaseReadout {
  slot: RegionBaseSlot;
  planetId: PlanetId;
  name: string;
  nodeId?: string;
  unlocked: boolean;
  gates: EforgeRegionGateReadout[];
  freeGateCount: number;
  totalGates: number;
}

export type EforgeRegionAlertCode =
  | "extractor_no_power"
  | "link_full"
  | "gate_buffer_full"
  | "no_free_gate"
  | "missing_gate";

export interface EforgeRegionAlert {
  code: EforgeRegionAlertCode;
  severity: "info" | "warning" | "error";
  message: string;
  siteId?: string;
  linkId?: string;
  gateId?: string;
  baseSlot?: RegionBaseSlot;
}

export interface EforgeRegionReadModel {
  nodes: EforgeRegionNodeReadout[];
  bases: EforgeRegionBaseReadout[];
  alerts: EforgeRegionAlert[];
  supplyFactors: Map<string, number>;
  linkFactors: Map<string, number>;
  demands: Map<PlanetId, EforgeRegionPowerDemand>;
}

function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const STATUS_LABELS: Record<EforgeExtractorStatus, string> = {
  running: "运转中",
  disabled: "已停用",
  no_link: "未接物流干线",
  no_power: "未通电",
  buffer_full: "缓冲已满",
  locked: "未解锁",
  idle: "待机",
};

export function getEforgeRegionReadModel(state: GameState): EforgeRegionReadModel {
  const rules = getEforgeRegionRules();
  const region = state.eforge?.region;
  const empty: EforgeRegionReadModel = {
    nodes: [],
    bases: [],
    alerts: [],
    supplyFactors: new Map(),
    linkFactors: new Map(),
    demands: new Map(),
  };
  if (!rules || !region) return empty;

  const demands = preparePowerDemands(state);
  const linkFactors = new Map<string, number>();
  for (const [planetId, demand] of demands) {
    const plan = getEforgePowerReadModel(state, planetId, demand).plan;
    for (const [linkId, factor] of plan.exportLinkFactorByLinkId) linkFactors.set(linkId, factor);
  }
  const supplyFactors = computeRegionSiteSupplyFactors(state, linkFactors);
  const alerts: EforgeRegionAlert[] = [];

  // ── 基地与接入港 ──
  const bases: EforgeRegionBaseReadout[] = getEforgeBaseSlots().map((base) => {
    const planetId = base.planetId;
    const unlocked = isEforgeBaseSlotUnlocked(state, planetId);
    const gates = state.entities
      .filter((entity) => entity.planetId === planetId && isEforgeGate(entity))
      .slice()
      .sort((a, b) => compareIds(a.id, b.id))
      .map((entity): EforgeRegionGateReadout => {
        const buffer = getGateBuffer(entity);
        const inLinkId = getGateInLinkId(entity);
        const outLinkId = getGateOutLinkId(entity);
        const referenced = region.links.some((link) => (link.to.kind === "base" && link.to.gateId === entity.id) ||
          (link.from.kind === "base" && link.from.gateId === entity.id));
        return {
          entityId: entity.id,
          planetId: entity.planetId,
          x: entity.position.x,
          y: entity.position.y,
          buffer,
          ...(inLinkId ? { inLinkId } : {}),
          ...(outLinkId ? { outLinkId } : {}),
          bound: Boolean(inLinkId || outLinkId || referenced),
          full: buffer.length > 0 && region.links.some((link) => link.kind === "logistics" && link.to.kind === "base" &&
            link.to.gateId === entity.id && getGateFreeCapacityForItem(entity, link.itemId ?? "") <= 0),
        };
      });
    const freeGateCount = gates.filter((gate) => !gate.bound).length;
    if (unlocked && gates.length > 0 && freeGateCount === 0) {
      alerts.push({
        code: "no_free_gate",
        severity: "warning",
        baseSlot: base.slot,
        message: `${base.name}没有空闲的接入港。请进入基地，在辖区内建造接入港后再回来绑定。`,
      });
    }
    return {
      slot: base.slot,
      planetId,
      name: base.name,
      nodeId: rules.nodes.find((node) => node.type === "base" && node.slot === base.slot)?.id,
      unlocked,
      gates,
      freeGateCount,
      totalGates: gates.length,
    };
  });
  const baseBySlot = new Map(bases.map((base) => [base.slot, base]));

  // ── 节点读数 ──
  const nodes: EforgeRegionNodeReadout[] = rules.nodes.map((node) => {
    const unlocked = isRegionNodeUnlocked(state, node);
    const lockReason = getRegionNodeLockReason(state, node);
    const extractorState = region.extractors[node.id];
    let extractor: EforgeRegionExtractorReadout | undefined;
    if (extractorState) {
      const rule = getRegionExtractorRule(extractorState.buildingId);
      const demandKw = getSiteExtractorDemandKw(state, node.id);
      const selfPowered = Boolean(rule && (rule.selfPowered || rule.powerDemandKw <= 0));
      const supplyFactor = !extractorState.enabled ? 0 : selfPowered ? 1 : (supplyFactors.get(node.id) ?? 0);
      const purity = node.purity === 2 ? 2 : 1;
      const moduleMultiplier = rule?.moduleAllowed && extractorState.moduleOn ? 1.5 : 1;
      const theoreticalRatePerMin = (rule?.baseRatePerMin ?? 0) * purity * moduleMultiplier;
      const logisticsLinks = region.links.filter((link) => link.kind === "logistics" && link.from.kind === "site" && link.from.siteId === node.id);
      const hasValidLogistics = logisticsLinks.some((link) => resolveLogisticsLink(state, link) !== null);
      const buffer = Math.floor(Math.max(0, extractorState.buffer));
      let status: EforgeExtractorStatus = "running";
      if (!unlocked) status = "locked";
      else if (!extractorState.enabled) status = "disabled";
      else if (!selfPowered && demandKw > 0 && supplyFactor <= 1e-6) status = "no_power";
      else if (!hasValidLogistics) status = "no_link";
      else if (buffer >= EXTRACTOR_BUFFER_CAPACITY) status = "buffer_full";
      else if (theoreticalRatePerMin <= 1e-6) status = "idle";
      const actualRatePerMin = status === "running" ? theoreticalRatePerMin * supplyFactor : 0;
      const cycleSeconds = theoreticalRatePerMin > 0 ? 60 / theoreticalRatePerMin : 0;
      extractor = {
        siteId: node.id,
        buildingId: extractorState.buildingId,
        enabled: extractorState.enabled,
        buffer,
        bufferCapacity: EXTRACTOR_BUFFER_CAPACITY,
        progressRatio: cycleSeconds > 0 ? Math.max(0, Math.min(1, extractorState.progress / cycleSeconds)) : 0,
        rule,
        supplyFactor,
        theoreticalRatePerMin,
        actualRatePerMin,
        status,
        statusLabel: STATUS_LABELS[status],
      };
      if (unlocked && extractorState.enabled && !selfPowered && demandKw > 0 && supplyFactor <= 1e-6) {
        alerts.push({
          code: "extractor_no_power",
          severity: "warning",
          siteId: node.id,
          message: `未通电：${node.name} 没有可用电力线或基地电网供电不足。在区域图从基地拉一条电力线到该点。`,
        });
      }
    }

    const powerLinks: EforgeRegionPowerLinkReadout[] = region.links
      .filter((link) => link.kind === "power" && (link.from.kind === "site" ? link.from.siteId === node.id : link.to.kind === "site" ? link.to.siteId === node.id : false))
      .slice()
      .sort((a, b) => compareIds(a.id, b.id))
      .map((link) => {
        const tierRule = getRegionLinkTierRule("power", link.tier);
        return {
          link,
          tierName: tierRule?.name ?? `电力线 Mk.${link.tier}`,
          capacityKw: tierRule?.capacity ?? 0,
          factor: linkFactors.get(link.id) ?? 0,
          enabled: link.enabled,
        };
      });

    const logisticsLinks: EforgeRegionLogisticsLinkReadout[] = region.links
      .filter((link) => link.kind === "logistics" && link.from.kind === "site" && link.from.siteId === node.id)
      .slice()
      .sort((a, b) => compareIds(a.id, b.id))
      .map((link) => {
        const tierRule = getRegionLinkTierRule("logistics", link.tier);
        const resolved = resolveLogisticsLink(state, link);
        const capacityPerMin = tierRule?.capacity ?? 0;
        const sourcePotential = extractor && extractor.enabled ? extractor.theoreticalRatePerMin * extractor.supplyFactor : 0;
        const gateFree = resolved ? getGateFreeCapacityForItem(resolved.gate, resolved.itemId) : 0;
        const movedPerMin = resolved && gateFree > 0 ? Math.min(capacityPerMin, sourcePotential) : 0;
        const utilization = capacityPerMin > 0 ? Math.min(1, sourcePotential / capacityPerMin) : 0;
        return {
          link,
          tierName: tierRule?.name ?? `物流干线 Mk.${link.tier}`,
          capacityPerMin,
          utilization,
          movedPerMin,
          blocked: !resolved || gateFree <= 0,
          valid: resolved !== null,
          gateId: link.to.kind === "base" ? link.to.gateId : undefined,
        };
      });

    return { node, unlocked, lockReason, ...(extractor ? { extractor } : {}), powerLinks, logisticsLinks };
  });
  const nodeById = new Map(nodes.map((entry) => [entry.node.id, entry]));

  // ── 链接级告警 ──
  for (const link of region.links) {
    if (link.kind !== "logistics" || !link.enabled) continue;
    const siteId = link.from.kind === "site" ? link.from.siteId : undefined;
    const siteNode = siteId ? nodeById.get(siteId)?.node : undefined;
    const siteName = siteNode?.name ?? siteId ?? "资源点";
    const baseSlot = link.to.kind === "base" ? link.to.slot : undefined;
    const baseName = baseSlot ? baseBySlot.get(baseSlot)?.name ?? baseSlot : "基地";
    const gateId = link.to.kind === "base" ? link.to.gateId : undefined;
    const gate = gateId ? state.entities.find((entity) => entity.id === gateId) : undefined;
    if (!gate || !isEforgeGate(gate)) {
      alerts.push({
        code: "missing_gate",
        severity: "error",
        linkId: link.id,
        ...(gateId ? { gateId } : {}),
        ...(siteId ? { siteId } : {}),
        message: `链接引用了不存在的接入港，已停机：${siteName} → ${baseName}（${link.id}）。请删除该链接并重新绑定。`,
      });
      continue;
    }
    const resolved = resolveLogisticsLink(state, link);
    const tierRule = getRegionLinkTierRule("logistics", link.tier);
    const siteReadout = siteId ? nodeById.get(siteId) : undefined;
    const extractor = siteReadout?.extractor;
    const sourcePotential = extractor && extractor.enabled ? extractor.theoreticalRatePerMin * extractor.supplyFactor : 0;
    if (resolved && tierRule && extractor && extractor.enabled && sourcePotential > tierRule.capacity + 1e-6) {
      alerts.push({
        code: "link_full",
        severity: "warning",
        linkId: link.id,
        ...(siteId ? { siteId } : {}),
        ...(gateId ? { gateId } : {}),
        message: `干线已满：${siteName} → ${baseName} ${tierRule.name} 长期满载（${tierRule.capacity}/${tierRule.capacity} 每分钟）。`,
      });
    }
    if (resolved && getGateFreeCapacityForItem(gate, resolved.itemId) <= 0) {
      alerts.push({
        code: "gate_buffer_full",
        severity: "warning",
        linkId: link.id,
        ...(gateId ? { gateId } : {}),
        ...(baseSlot ? { baseSlot } : {}),
        message: `接入港缓冲已满：${baseName} 的接入港没有空闲输出，物流干线暂停。在基地内接上传送带，或再加一座接入港。`,
      });
    }
  }

  return { nodes, bases, alerts, supplyFactors, linkFactors, demands };
}

/** 便捷查询：某节点读数（UI 面板用）。 */
export function getEforgeRegionNodeReadout(state: GameState, nodeId: string): EforgeRegionNodeReadout | undefined {
  return getEforgeRegionReadModel(state).nodes.find((entry) => entry.node.id === nodeId);
}

export function getEforgeBasePlanetId(slot: RegionBaseSlot): PlanetId {
  return getBaseSlotPlanetId(slot);
}
