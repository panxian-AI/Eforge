import type { GameState } from "../types";
import { isEforgeBaseSlotUnlocked, isEforgeRules } from "./flags";
import { isEforgeGate } from "./gates";
import { getBaseSlotPlanetId } from "./region";

/**
 * M7 · Eforge 6 步开局引导（§9 M7 卡片：含「区域图 → 基地 → 接入港」三步）。
 *
 * 纯派生：每步完成条件直接读 state（不落盘、不新增字段）；「已关闭引导」只是 UI 偏好（localStorage）。
 * 顺序按实际玩法：
 * 1 基地：放置协议核心 → 2 工业计划：选择研究 → 3 基地：建造接入港 →
 * 4 区域图：资源点建采集站 → 5 区域图：拉电力线 → 6 区域图 → 基地 → 接入港：物流干线接到接入港。
 */

export type EforgeOnboardingStepId =
  | "core"
  | "research"
  | "gate"
  | "extractor"
  | "power_link"
  | "logistics_link";

export type EforgeOnboardingAction = "open_base" | "open_tech" | "open_region";

export interface EforgeOnboardingStep {
  id: EforgeOnboardingStepId;
  index: number;
  phase: string;
  title: string;
  detail: string;
  action?: EforgeOnboardingAction;
  actionLabel?: string;
  complete: (state: GameState) => boolean;
  /** 不改 state 的短名（测试 / 进度条用）。 */
  shortLabel: string;
}

export const EFORGE_ONBOARDING_STORAGE_KEY = "eforge.onboarding.v1";

function hasCore(state: GameState): boolean {
  return state.entities.some((entity) => String(entity.buildingId) === "ef_core");
}

function hasResearchStarted(state: GameState): boolean {
  return state.research.completedTechIds.length > 1 ||
    Boolean(state.research.selectedTechId) ||
    Object.keys(state.research.progressByTech ?? {}).length > 0;
}

function hasGate(state: GameState): boolean {
  return state.entities.some((entity) => isEforgeGate(entity));
}

function hasExtractor(state: GameState): boolean {
  const region = state.eforge?.region;
  if (!region) return false;
  return Object.keys(region.extractors).length > 0;
}

function hasPowerLink(state: GameState): boolean {
  const region = state.eforge?.region;
  if (!region) return false;
  return region.links.some((link) => link.kind === "power" && link.enabled);
}

function hasLogisticsLinkToGate(state: GameState): boolean {
  const region = state.eforge?.region;
  if (!region) return false;
  return region.links.some((link) => {
    if (link.kind !== "logistics" || !link.enabled || link.to.kind !== "base") return false;
    const gateId = link.to.gateId;
    return !gateId || state.entities.some((entity) => entity.id === gateId && isEforgeGate(entity));
  });
}

export const EFORGE_ONBOARDING_STEPS: readonly EforgeOnboardingStep[] = [
  {
    id: "core",
    index: 1,
    phase: "基地",
    shortLabel: "协议核心",
    title: "放置协议核心",
    detail: "在基地画布放置 1 座协议核心：提供 200 kW 发电与 70×70 格可建造辖区。",
    action: "open_base",
    actionLabel: "回到基地",
    complete: hasCore,
  },
  {
    id: "research",
    index: 2,
    phase: "工业计划",
    shortLabel: "选择研究",
    title: "选择第一项工业计划",
    detail: "打开工业计划，选择一项可研科技（如「物流分拣」或「零件加工」）。",
    action: "open_tech",
    actionLabel: "打开工业计划",
    complete: hasResearchStarted,
  },
  {
    id: "gate",
    index: 3,
    phase: "基地",
    shortLabel: "接入港",
    title: "建造接入港",
    detail: "在基地画布建造 1 座接入港：区域图的物流干线经它把资源送进基地仓库与传送带。",
    action: "open_base",
    actionLabel: "回到基地",
    complete: hasGate,
  },
  {
    id: "extractor",
    index: 4,
    phase: "区域图",
    shortLabel: "采集站",
    title: "进入区域图，在资源点建造采集站",
    detail: "按 M 打开区域图，点击资源点（如源矿点 A）建造采集站。",
    action: "open_region",
    actionLabel: "打开区域图",
    complete: hasExtractor,
  },
  {
    id: "power_link",
    index: 5,
    phase: "区域图",
    shortLabel: "电力线",
    title: "从主基地拉一条电力线",
    detail: "在区域图点击资源点：建一条主基地 → 资源点的电力线，采集站才有电运转。",
    action: "open_region",
    actionLabel: "打开区域图",
    complete: hasPowerLink,
  },
  {
    id: "logistics_link",
    index: 6,
    phase: "区域图 → 基地 → 接入港",
    shortLabel: "物流干线",
    title: "把物流干线接到接入港",
    detail: "在区域图从资源点建一条物流干线到主基地接入港；回到基地后用传送带从接入港取货。",
    action: "open_region",
    actionLabel: "打开区域图",
    complete: hasLogisticsLinkToGate,
  },
];

export function isEforgeOnboardingStepComplete(state: GameState, step: EforgeOnboardingStep): boolean {
  return step.complete(state);
}

export interface EforgeOnboardingProgress {
  current: EforgeOnboardingStep | null;
  completedCount: number;
  total: number;
  steps: { id: EforgeOnboardingStepId; shortLabel: string; complete: boolean }[];
}

/** 派生引导进度（不写状态）。 */
export function getEforgeOnboardingProgress(state: GameState): EforgeOnboardingProgress {
  const steps = EFORGE_ONBOARDING_STEPS.map((step) => ({
    id: step.id,
    shortLabel: step.shortLabel,
    complete: step.complete(state),
  }));
  const current = EFORGE_ONBOARDING_STEPS.find((step) => !step.complete(state)) ?? null;
  return {
    current,
    completedCount: steps.filter((step) => step.complete).length,
    total: EFORGE_ONBOARDING_STEPS.length,
    steps,
  };
}

/** 当前待完成步骤（全部完成返回 null；非 eforge 模式或未开局返回 null）。 */
export function getCurrentEforgeOnboardingStep(state: GameState): EforgeOnboardingStep | null {
  if (!isEforgeRules() || !state.eforge) return null;
  return getEforgeOnboardingProgress(state).current;
}

/** 已解锁的基地槽位（引导「回到基地」目标用）。 */
export function getEforgeOnboardingBaseTarget(state: GameState): { planetId: string; unlocked: boolean } {
  const home = getBaseSlotPlanetId("home");
  return { planetId: home, unlocked: isEforgeBaseSlotUnlocked(state, home) };
}

/** UI 偏好：引导是否被玩家关闭（localStorage；node 环境或隐私模式下安全降级为 false）。 */
export function isEforgeOnboardingDismissed(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(EFORGE_ONBOARDING_STORAGE_KEY) === "dismissed";
  } catch {
    return false;
  }
}

export function dismissEforgeOnboarding(): void {
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(EFORGE_ONBOARDING_STORAGE_KEY, "dismissed");
  } catch {
    /* optional UI state */
  }
}

export function resetEforgeOnboarding(): void {
  try {
    if (typeof window !== "undefined") window.localStorage.removeItem(EFORGE_ONBOARDING_STORAGE_KEY);
  } catch {
    /* optional UI state */
  }
}

/** 引导呼出/隐藏事件名（J 键 / 外部触发；EforgeOnboarding 监听并切换 dismissed）。 */
export const EFORGE_ONBOARDING_TOGGLE_EVENT = "eforge:onboarding-toggle";

/**
 * 请求切换引导可见性（J 键）。
 * 只派发事件，不直接改 localStorage —— 由已挂载的 EforgeOnboarding 统一读写，避免两处状态不同步。
 */
export function requestToggleEforgeOnboarding(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EFORGE_ONBOARDING_TOGGLE_EVENT));
}
