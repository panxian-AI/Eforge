import { describe, expect, it } from "vitest";
import {
  EFORGE_SCORE_FORMULA_VERSION,
  EFORGE_SCORE_WEIGHTS,
  computeEforgeScore,
  formatEforgeScore,
  type EforgeScoreSource,
} from "./score";

function source(overrides: Partial<EforgeScoreSource> = {}): EforgeScoreSource {
  return {
    totalProduced: {},
    research: {
      selectedTechId: null,
      pausedTechId: null,
      queuedTechIds: [],
      progressByTech: {},
      completedTechIds: [],
    },
    eforge: {
      region: { unlockedBaseSlots: 1, extractors: {}, links: [] },
      regionLevel: 0,
      buildValue: 0,
      tokens: 0,
      orders: [],
      orderRefreshAtTick: 0,
      shopPurchases: {},
      claimedBlueprintIds: [],
      modules: {},
    },
    ...overrides,
  };
}

describe("Eforge 综合分（在线排行榜，纯本机计算）", () => {
  it("空存档 / 新开局基底都得到 0 分，且不抛错", () => {
    expect(computeEforgeScore(source()).total).toBe(0);
    const noEforge = { totalProduced: {}, research: source().research } as EforgeScoreSource;
    expect(computeEforgeScore(noEforge).total).toBe(0);
    const dirty = {
      totalProduced: { a: Number.NaN, b: -5, c: "12" as unknown as number, d: 3.9 },
      research: { ...source().research, completedTechIds: ["t1"] },
      eforge: undefined,
    } as unknown as EforgeScoreSource;
    const score = computeEforgeScore(dirty);
    expect(score.breakdown.production).toBe(3);
    expect(score.breakdown.tech).toBe(EFORGE_SCORE_WEIGHTS.tech);
  });

  it("按公式加权：产出件数 + 科技×500 + 建设值 + 等级×2000 + 模块×300", () => {
    const score = computeEforgeScore(source({
      totalProduced: { ef_a: 10, ef_b: 7, ef_c: 3 } as EforgeScoreSource["totalProduced"],
      research: {
        ...source().research,
        completedTechIds: ["t1", "t2", "t3"] as never,
      },
      eforge: {
        ...source().eforge!,
        regionLevel: 2,
        buildValue: 450,
        modules: { m1: true, m2: true, m3: false },
      },
    }));
    expect(score.formula).toBe(EFORGE_SCORE_FORMULA_VERSION);
    expect(score.breakdown).toEqual({
      production: 20,
      tech: 1500,
      build: 450,
      level: 4000,
      modules: 600,
    });
    expect(score.total).toBe(20 + 1500 + 450 + 4000 + 600);
    expect(score.raw).toEqual({
      producedItems: 20,
      completedTechs: 3,
      buildValue: 450,
      regionLevel: 2,
      unlockedModules: 2,
    });
  });

  it("确定性：同一份状态任意次计算、任意键顺序都相同；不修改入参", () => {
    const input = source({
      totalProduced: { ef_b: 5, ef_a: 6 } as EforgeScoreSource["totalProduced"],
      eforge: { ...source().eforge!, buildValue: 120, regionLevel: 1, modules: { x: true } },
    });
    const snapshot = JSON.stringify(input);
    const first = computeEforgeScore(input).total;
    const second = computeEforgeScore(input).total;
    expect(first).toBe(second);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("调度券余额不计入（可花费资源不计分，避免买东西掉分）", () => {
    const base = computeEforgeScore(source({ eforge: { ...source().eforge!, tokens: 0 } })).total;
    const rich = computeEforgeScore(source({ eforge: { ...source().eforge!, tokens: 99999 } })).total;
    expect(rich).toBe(base);
  });

  it("formatEforgeScore 输出千分位并对脏数据兜底", () => {
    expect(formatEforgeScore(1234567)).toBe("1,234,567");
    expect(formatEforgeScore(0)).toBe("0");
    expect(formatEforgeScore(-3)).toBe("0");
    expect(formatEforgeScore(Number.NaN)).toBe("0");
    expect(formatEforgeScore(12.9)).toBe("12");
  });
});
