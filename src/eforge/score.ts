import type { GameState } from "../game/types";

/**
 * Eforge 综合分（在线排行榜用，纯本机计算）。
 *
 * 设计原则（M9 在线站约定「网页只负责同步排行」）：
 * - 只读 `state` 里已有的持久字段，不新增存档字段、不落盘、不参与模拟；
 * - 每一项都随进度单调不减（不把可花费的调度券 / 仓库库存计入，避免买东西掉分）；
 * - 确定性：同一份存档在任意设备、任意时刻算出的分完全相同（不依赖时间、随机数或设备性能）。
 *
 * 公式（v1）：
 *   综合分 = 累计产出件数
 *          + 已解锁科技数 × 500
 *          + 地区建设值
 *          + 地区等级 × 2000
 *          + 已解锁模块数 × 300
 */
export const EFORGE_SCORE_FORMULA_VERSION = 1;

export const EFORGE_SCORE_WEIGHTS = {
  tech: 500,
  level: 2000,
  module: 300,
} as const;

export interface EforgeScoreBreakdown {
  /** 累计产出件数（state.totalProduced 各项求和）。 */
  production: number;
  /** 已解锁科技数 × EFORGE_SCORE_WEIGHTS.tech。 */
  tech: number;
  /** 地区建设值（据点交付 / 订单累计，state.eforge.buildValue）。 */
  build: number;
  /** 地区等级 × EFORGE_SCORE_WEIGHTS.level。 */
  level: number;
  /** 已解锁模块数 × EFORGE_SCORE_WEIGHTS.module。 */
  modules: number;
}

export interface EforgeScore {
  formula: number;
  total: number;
  breakdown: EforgeScoreBreakdown;
  raw: {
    producedItems: number;
    completedTechs: number;
    buildValue: number;
    regionLevel: number;
    unlockedModules: number;
  };
}

/** 安全取非负整数（存档字段缺失 / 脏数据 / NaN 一律按 0）。 */
function safeCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

export type EforgeScoreSource = Pick<GameState, "totalProduced" | "research"> & Pick<GameState, "eforge">;

/** 本机计算综合分（纯函数，不读写任何全局状态）。 */
export function computeEforgeScore(state: EforgeScoreSource): EforgeScore {
  let producedItems = 0;
  for (const value of Object.values(state.totalProduced ?? {})) producedItems += safeCount(value);

  const completedTechs = Array.isArray(state.research?.completedTechIds) ? state.research.completedTechIds.length : 0;
  const buildValue = safeCount(state.eforge?.buildValue);
  const regionLevel = safeCount(state.eforge?.regionLevel);
  const unlockedModules = Object.values(state.eforge?.modules ?? {}).filter(Boolean).length;

  const breakdown: EforgeScoreBreakdown = {
    production: producedItems,
    tech: completedTechs * EFORGE_SCORE_WEIGHTS.tech,
    build: buildValue,
    level: regionLevel * EFORGE_SCORE_WEIGHTS.level,
    modules: unlockedModules * EFORGE_SCORE_WEIGHTS.module,
  };
  const total = breakdown.production + breakdown.tech + breakdown.build + breakdown.level + breakdown.modules;
  return {
    formula: EFORGE_SCORE_FORMULA_VERSION,
    total: Number.isSafeInteger(total) ? total : Number.MAX_SAFE_INTEGER,
    breakdown,
    raw: { producedItems, completedTechs, buildValue, regionLevel, unlockedModules },
  };
}

/** 格式化分数（千分位，排行榜与面板共用）。 */
export function formatEforgeScore(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return safe.toLocaleString("en-US");
}
