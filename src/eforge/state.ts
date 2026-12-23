import type { EforgeOrder, EforgeRegionState, EforgeState, RegionEndpoint, RegionExtractorState, RegionLinkState } from "./types";
import { createEmptyEforgeState } from "./content/start";
import { EFORGE_FORAGE_SPOTS } from "./content/region";

const FORAGE_SPOT_IDS = new Set(EFORGE_FORAGE_SPOTS.map((spot) => spot.id));

const isRecord = (value: unknown): value is Record<string, any> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const finiteNonNegative = (value: unknown, fallback = 0): number => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;

function normalizeEndpoint(raw: unknown): RegionEndpoint | null {
  if (!isRecord(raw)) return null;
  if (raw.kind === "site" && typeof raw.siteId === "string" && raw.siteId.length > 0) return { kind: "site", siteId: raw.siteId };
  if (raw.kind === "base" && (raw.slot === "home" || raw.slot === "verdant" || raw.slot === "prairie")) {
    return {
      kind: "base",
      slot: raw.slot,
      ...(typeof raw.gateId === "string" && raw.gateId.length > 0 ? { gateId: raw.gateId } : {}),
    };
  }
  return null;
}

export function normalizeRegionState(raw: unknown): EforgeRegionState {
  const empty = createEmptyEforgeState().region;
  if (!isRecord(raw)) return empty;
  const unlockedBaseSlots: 1 | 2 | 3 = raw.unlockedBaseSlots === 3 ? 3 : raw.unlockedBaseSlots === 2 ? 2 : 1;
  const extractors: Record<string, RegionExtractorState> = {};
  if (isRecord(raw.extractors)) {
    for (const [siteId, value] of Object.entries(raw.extractors)) {
      if (!isRecord(value) || typeof value.buildingId !== "string" || value.buildingId.length === 0) continue;
      const entry: RegionExtractorState = {
        siteId,
        buildingId: value.buildingId,
        enabled: value.enabled !== false,
        progress: finiteNonNegative(value.progress),
        buffer: finiteNonNegative(value.buffer),
        ...(value.moduleOn === true ? { moduleOn: true } : {}),
      };
      // 生物收集器（P1-A）：buffers 每物品 0..50（只保留 > 0 的键），slotIndex 0..19。
      if (isRecord(value.buffers)) {
        const buffers: Record<string, number> = {};
        for (const [itemId, count] of Object.entries(value.buffers)) {
          const amount = Math.floor(Math.max(0, finiteNonNegative(count)));
          if (itemId.length > 0 && amount > 0) buffers[itemId] = Math.min(50, amount);
        }
        if (Object.keys(buffers).length > 0) entry.buffers = buffers;
      }
      if (typeof value.slotIndex === "number" && Number.isFinite(value.slotIndex)) {
        entry.slotIndex = Math.max(0, Math.min(19, Math.floor(value.slotIndex)));
      }
      extractors[siteId] = entry;
    }
  }
  const links: RegionLinkState[] = [];
  if (Array.isArray(raw.links)) {
    for (const value of raw.links) {
      if (!isRecord(value) || typeof value.id !== "string" || value.id.length === 0) continue;
      if (value.kind !== "logistics" && value.kind !== "power") continue;
      const from = normalizeEndpoint(value.from);
      const to = normalizeEndpoint(value.to);
      if (!from || !to) continue;
      const tier: 1 | 2 | 3 = value.tier === 3 ? 3 : value.tier === 2 ? 2 : 1;
      const link: RegionLinkState = {
        id: value.id,
        kind: value.kind,
        tier,
        enabled: value.enabled !== false,
        from,
        to,
      };
      if (value.kind === "logistics") {
        if (typeof value.itemId !== "string" || value.itemId.length === 0) continue;
        link.itemId = value.itemId;
        link.acc = Math.max(0, Math.floor(finiteNonNegative(value.acc)));
      }
      links.push(link);
    }
  }
  const gateBindings: NonNullable<EforgeRegionState["gateBindings"]> = {};
  if (isRecord(raw.gateBindings)) {
    for (const [gateId, value] of Object.entries(raw.gateBindings)) {
      if (!isRecord(value)) continue;
      gateBindings[gateId] = {
        ...(typeof value.inLinkId === "string" ? { inLinkId: value.inLinkId } : {}),
        ...(typeof value.outLinkId === "string" ? { outLinkId: value.outLinkId } : {}),
      };
    }
  }
  // 野采点（P1-C）：key = forage_##，regrow 为正整数；只保留 > 0 的条目。
  const forage: NonNullable<EforgeRegionState["forage"]> = {};
  if (isRecord(raw.forage)) {
    for (const [spotId, value] of Object.entries(raw.forage)) {
      if (!isRecord(value)) continue;
      const regrow = Math.floor(finiteNonNegative(value.regrow));
      if (FORAGE_SPOT_IDS.has(spotId) && regrow > 0) forage[spotId] = { regrow };
    }
  }
  return {
    unlockedBaseSlots,
    extractors,
    links,
    ...(Object.keys(gateBindings).length > 0 ? { gateBindings } : {}),
    ...(Object.keys(forage).length > 0 ? { forage } : {}),
  };
}

function normalizeOrders(raw: unknown): EforgeOrder[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((value, index) => {
    if (!isRecord(value) || typeof value.itemId !== "string" || typeof value.outpostId !== "string") return [];
    const amount = Math.floor(finiteNonNegative(value.amount));
    if (amount <= 0) return [];
    return [{
      slot: Number.isInteger(value.slot) ? Math.max(0, Math.min(2, value.slot)) : index,
      outpostId: value.outpostId,
      itemId: value.itemId,
      amount,
      rewardTokens: Math.floor(finiteNonNegative(value.rewardTokens)),
      rewardBuild: Math.floor(finiteNonNegative(value.rewardBuild)),
    }];
  });
}

/** 归一化 v48 存档里的 `eforge` 段（只保留玩家决策字段，派生量不落盘）。 */
export function normalizeEforgeState(raw: unknown): EforgeState {
  const empty = createEmptyEforgeState();
  if (!isRecord(raw)) return empty;
  const shopPurchases: Record<string, number> = {};
  if (isRecord(raw.shopPurchases)) {
    for (const [key, value] of Object.entries(raw.shopPurchases)) if (Number.isFinite(value) && Number(value) > 0) shopPurchases[key] = Math.floor(Number(value));
  }
  const modules: Record<string, boolean> = {};
  if (isRecord(raw.modules)) {
    for (const [key, value] of Object.entries(raw.modules)) if (typeof value === "boolean") modules[key] = value;
  }
  return {
    region: normalizeRegionState(raw.region),
    regionLevel: Math.max(1, Math.floor(finiteNonNegative(raw.regionLevel, 1))),
    buildValue: Math.floor(finiteNonNegative(raw.buildValue)),
    tokens: Math.floor(finiteNonNegative(raw.tokens)),
    orders: normalizeOrders(raw.orders),
    orderRefreshAtTick: Math.floor(finiteNonNegative(raw.orderRefreshAtTick)),
    shopPurchases,
    claimedBlueprintIds: Array.isArray(raw.claimedBlueprintIds) ? raw.claimedBlueprintIds.filter((id: unknown): id is string => typeof id === "string") : [],
    modules,
    ...(isRecord(raw.rebuildProgress) ? {
      rebuildProgress: {
        delivered: Math.floor(finiteNonNegative(raw.rebuildProgress.delivered)),
        stage: Math.floor(finiteNonNegative(raw.rebuildProgress.stage)),
      },
    } : {}),
  };
}
