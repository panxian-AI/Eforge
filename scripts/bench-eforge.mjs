#!/usr/bin/env node
/**
 * M8 §7.1 eforge 性能基线采集器。
 *
 * 用法：
 *   node scripts/bench-eforge.mjs            # 采集并写 perf/eforge-baseline.json
 *   node scripts/bench-eforge.mjs --check    # 只对比已有基线（CI 门禁，超标退出码 1）
 *
 * 实现：spawn `vitest run src/game/eforge/perfBenchmark.test.ts` 并打开
 * `DSP_RUN_EFORGE_BENCHMARK=1`，从 stdout 抓 `{"kind":"eforge-bench",...}` JSON 行。
 * 之所以不直接 import TS 引擎：项目没有 tsx/ts-node，vitest 是唯一现成的 TS 执行通道。
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(here, "..");
const baselinePath = resolve(projectRoot, "perf/eforge-baseline.json");
const checkOnly = process.argv.includes("--check");

/** 交接 §7.1 阈值（与 perfBenchmark.test.ts 保持一致；此处用于 --check 的回归判定）。 */
const THRESHOLDS = {
  A: { meanMs: 25, p95Ms: 40, regionMeanMs: 0.5 },
  B: { meanMs: 35, p95Ms: 55, regionMeanMs: 0.5 },
};

/** --check 允许的抖动系数：基线 +20% 以内视为未退化。 */
const REGRESSION_FACTOR = 1.2;

function runBenchmark() {
  // Windows 下直接 spawn `npx.cmd` 会 EINVAL，且开 shell 会吞掉 vitest 的 stdout。
  // 直接用当前 node 执行 vitest 的 ESM 入口，跨平台且输出完整。
  const vitestEntry = resolve(projectRoot, "node_modules/vitest/vitest.mjs");
  const result = spawnSync(
    process.execPath,
    [vitestEntry, "run", "src/game/eforge/perfBenchmark.test.ts"],
    {
      cwd: projectRoot,
      env: { ...process.env, DSP_RUN_EFORGE_BENCHMARK: "1" },
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
    },
  );
  if (result.error) throw result.error;
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  // vitest 会给 console 输出套 ANSI 颜色前缀（如 \u001b[22m\u001b[39m），先剥掉再匹配。
  const plain = output.replace(/\u001b\[[0-9;]*m/g, "");
  const samples = [];
  for (const line of plain.split(/\r?\n/)) {
    const trimmed = line.trim();
    const start = trimmed.indexOf('{"kind":"eforge-bench"');
    if (start < 0) continue;
    try {
      samples.push(JSON.parse(trimmed.slice(start)));
    } catch {
      // 忽略被日志前缀污染的残行
    }
  }
  if (samples.length === 0) {
    console.error(output);
    throw new Error("未从 vitest 输出中解析到 eforge-bench 采样；请确认 perfBenchmark.test.ts 未被跳过。");
  }
  return { samples, exitCode: result.status ?? 1 };
}

function formatSample(sample) {
  return `档 ${sample.profile}：均值 ${sample.meanMs} ms/步、P50 ${sample.p50Ms}、P95 ${sample.p95Ms}、max ${sample.maxMs}` +
    `｜区域 phase 均值 ${sample.regionMeanMs} ms（电力 ${sample.powerDemandMeanMs} + 区域 ${sample.regionPhaseMeanMs}）` +
    `｜${sample.entityCount} 实体 / ${sample.beltCount} 带 / ${sample.extractorCount} 采集站 / ${sample.linkCount} 链接`;
}

function assertThresholds(samples) {
  const problems = [];
  for (const sample of samples) {
    const threshold = THRESHOLDS[sample.profile];
    if (!threshold) continue;
    if (sample.meanMs > threshold.meanMs) problems.push(`档 ${sample.profile} 均值 ${sample.meanMs} > ${threshold.meanMs} ms/步`);
    if (sample.p95Ms > threshold.p95Ms) problems.push(`档 ${sample.profile} P95 ${sample.p95Ms} > ${threshold.p95Ms} ms`);
    if (sample.regionMeanMs > threshold.regionMeanMs) problems.push(`档 ${sample.profile} 区域 phase ${sample.regionMeanMs} > ${threshold.regionMeanMs} ms/步`);
  }
  return problems;
}

function compareWithBaseline(samples) {
  if (!existsSync(baselinePath)) {
    console.warn(`未找到基线 ${baselinePath}，跳过回归对比（先跑一次不带 --check 的采集）。`);
    return [];
  }
  const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
  const problems = [];
  for (const sample of samples) {
    const previous = (baseline.samples ?? []).find((entry) => entry.profile === sample.profile);
    if (!previous) continue;
    const meanLimit = Math.max(previous.meanMs * REGRESSION_FACTOR, THRESHOLDS[sample.profile]?.meanMs ?? Infinity);
    if (sample.meanMs > meanLimit) {
      problems.push(`档 ${sample.profile} 均值 ${sample.meanMs} ms 较基线 ${previous.meanMs} ms 退化超过 ${Math.round((REGRESSION_FACTOR - 1) * 100)}%（上限 ${meanLimit.toFixed(2)} ms）`);
    }
    const p95Limit = Math.max(previous.p95Ms * REGRESSION_FACTOR, THRESHOLDS[sample.profile]?.p95Ms ?? Infinity);
    if (sample.p95Ms > p95Limit) {
      problems.push(`档 ${sample.profile} P95 ${sample.p95Ms} ms 较基线 ${previous.p95Ms} ms 退化超过 ${Math.round((REGRESSION_FACTOR - 1) * 100)}%（上限 ${p95Limit.toFixed(2)} ms）`);
    }
  }
  return problems;
}

function main() {
  const { samples } = runBenchmark();
  for (const sample of samples) console.log(formatSample(sample));

  const thresholdProblems = assertThresholds(samples);
  const regressionProblems = checkOnly ? compareWithBaseline(samples) : [];
  const problems = [...thresholdProblems, ...regressionProblems];

  if (!checkOnly) {
    const payload = {
      generatedAt: new Date().toISOString(),
      platform: `${process.platform}-${process.arch}`,
      node: process.version,
      thresholds: THRESHOLDS,
      samples,
    };
    mkdirSync(dirname(baselinePath), { recursive: true });
    writeFileSync(baselinePath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    console.log(`已写入基线：${baselinePath}`);
  }

  if (problems.length > 0) {
    console.error(`\n性能门禁未通过（${problems.length} 项）：`);
    for (const problem of problems) console.error(` - ${problem}`);
    process.exitCode = 1;
    return;
  }
  console.log(checkOnly ? "性能门禁通过：阈值与基线对比均未退化。" : "性能门禁通过：全部阈值达标。");
}

main();
