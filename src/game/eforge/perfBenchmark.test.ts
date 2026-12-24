import { describe, it } from "vitest";
import { advanceSimulation } from "../engine";
import { preparePowerDemands, runRegionPhase } from "./region";
import { createEforgeFixture, type EforgeBenchmarkProfile } from "./perfFixture";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";

/**
 * M8 §7.1 eforge 性能基线（由 `scripts/bench-eforge.mjs` 用环境变量门控触发）。
 *
 * 直接跑 `vitest run` 时整组跳过（`DSP_RUN_EFORGE_BENCHMARK !== "1"`），
 * 因此不会污染常规 `check:eforge` 的耗时与阈值。
 *
 * 阈值来自交接 §7.1：
 * - 档 A：均值 ≤ 25 ms/步、P95 ≤ 40 ms；
 * - 档 B：均值 ≤ 35 ms/步、P95 ≤ 55 ms；
 * - 区域 phase（preparePowerDemands + runRegionPhase）：合计 ≤ 0.5 ms/步。
 */
const runBenchmark = (globalThis as typeof globalThis & { process?: { env?: Record<string, string | undefined> } })
  .process?.env?.DSP_RUN_EFORGE_BENCHMARK === "1";

const STEPS = 600;
const WARMUP_STEPS = 60;

const THRESHOLDS: Record<EforgeBenchmarkProfile, { meanMs: number; p95Ms: number }> = {
  A: { meanMs: 25, p95Ms: 40 },
  B: { meanMs: 35, p95Ms: 55 },
};

function percentile(values: number[], ratio: number): number {
  const ordered = [...values].sort((left, right) => left - right);
  const index = Math.min(ordered.length - 1, Math.max(0, Math.ceil(ordered.length * ratio) - 1));
  return ordered[index] ?? 0;
}

function round(value: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

interface StepTiming {
  profile: EforgeBenchmarkProfile;
  steps: number;
  meanMs: number;
  p50Ms: number;
  p95Ms: number;
  maxMs: number;
  totalMs: number;
  regionMeanMs: number;
  regionP95Ms: number;
  powerDemandMeanMs: number;
  regionPhaseMeanMs: number;
  entityCount: number;
  beltCount: number;
  extractorCount: number;
  linkCount: number;
}

function measure(profile: EforgeBenchmarkProfile): StepTiming {
  resetEforgeBootstrapForTests();
  bootstrapEforgeContent();
  const fixture = createEforgeFixture(profile);
  let state = fixture.state;

  // 预热：让 JIT 与内部缓存（路由索引、区域静态索引）就绪，不计入统计。
  for (let step = 0; step < WARMUP_STEPS; step += 1) state = advanceSimulation(state, 1);

  const stepTimes: number[] = [];
  const regionTimes: number[] = [];
  const powerDemandTimes: number[] = [];
  const regionPhaseTimes: number[] = [];
  const totalStartedAt = performance.now();
  for (let step = 0; step < STEPS; step += 1) {
    const stepStartedAt = performance.now();
    state = advanceSimulation(state, 1);
    stepTimes.push(performance.now() - stepStartedAt);

    // 区域 phase 单独计时：preparePowerDemands + runRegionPhase 各跑一次（模拟真实步进顺序）
    const powerStartedAt = performance.now();
    preparePowerDemands(state);
    const powerElapsed = performance.now() - powerStartedAt;
    const regionStartedAt = performance.now();
    runRegionPhase(state, 1);
    const regionElapsed = performance.now() - regionStartedAt;
    powerDemandTimes.push(powerElapsed);
    regionPhaseTimes.push(regionElapsed);
    regionTimes.push(powerElapsed + regionElapsed);
  }
  const totalMs = performance.now() - totalStartedAt;

  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
  return {
    profile,
    steps: STEPS,
    meanMs: round(mean(stepTimes)),
    p50Ms: round(percentile(stepTimes, 0.5)),
    p95Ms: round(percentile(stepTimes, 0.95)),
    maxMs: round(Math.max(...stepTimes)),
    totalMs: round(totalMs, 1),
    regionMeanMs: round(mean(regionTimes), 4),
    regionP95Ms: round(percentile(regionTimes, 0.95), 4),
    powerDemandMeanMs: round(mean(powerDemandTimes), 4),
    regionPhaseMeanMs: round(mean(regionPhaseTimes), 4),
    entityCount: state.entities.length,
    beltCount: state.belts.length,
    extractorCount: Object.keys(state.eforge?.region.extractors ?? {}).length,
    linkCount: state.eforge?.region.links.length ?? 0,
  };
}

describe.runIf(runBenchmark)("M8 eforge performance baseline (§7.1)", () => {
  it("档 A（单基地）：600 步 advanceSimulation 均值 ≤ 25 ms、P95 ≤ 40 ms；区域 phase ≤ 0.5 ms/步", () => {
    const timing = measure("A");
    // 结果交给 scripts/bench-eforge.mjs 解析（stdout JSON 行），同时按 §7.1 阈值断言。
    console.info(JSON.stringify({ kind: "eforge-bench", ...timing }));
    const threshold = THRESHOLDS.A;
    if (timing.meanMs > threshold.meanMs) throw new Error(`档 A 均值 ${timing.meanMs} ms/步 超过阈值 ${threshold.meanMs}`);
    if (timing.p95Ms > threshold.p95Ms) throw new Error(`档 A P95 ${timing.p95Ms} ms 超过阈值 ${threshold.p95Ms}`);
    if (timing.regionMeanMs > 0.5) throw new Error(`档 A 区域 phase 均值 ${timing.regionMeanMs} ms/步 超过阈值 0.5`);
  }, 300_000);

  it("档 B（三基地 + 区域）：600 步 advanceSimulation 均值 ≤ 35 ms、P95 ≤ 55 ms；区域 phase ≤ 0.5 ms/步", () => {
    const timing = measure("B");
    console.info(JSON.stringify({ kind: "eforge-bench", ...timing }));
    const threshold = THRESHOLDS.B;
    if (timing.meanMs > threshold.meanMs) throw new Error(`档 B 均值 ${timing.meanMs} ms/步 超过阈值 ${threshold.meanMs}`);
    if (timing.p95Ms > threshold.p95Ms) throw new Error(`档 B P95 ${timing.p95Ms} ms 超过阈值 ${threshold.p95Ms}`);
    if (timing.regionMeanMs > 0.5) throw new Error(`档 B 区域 phase 均值 ${timing.regionMeanMs} ms/步 超过阈值 0.5`);
  }, 300_000);
});
