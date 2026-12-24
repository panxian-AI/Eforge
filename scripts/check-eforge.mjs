#!/usr/bin/env node
// 《集成工造 Eforge》静态质量门（配合 `npm run check:eforge` 使用）。
// 只做静态检查；数据审计在 src/eforge/audit.test.ts，引擎/区域/环境等单测在 src/eforge 与 src/game/eforge。
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const issues = [];
const fail = (message) => issues.push(message);

const requiredFiles = [
  "NOTICE-FORK.md",
  "docs/IMPLEMENTATION-PLAN.md",
  "docs/eforge/PROGRESS.md",
  "src/eforge/index.ts",
  "src/eforge/manifest.ts",
  "src/eforge/catalog.ts",
  "src/eforge/createInitialState.ts",
  "src/eforge/content/items.ts",
  "src/eforge/content/buildings.ts",
  "src/eforge/content/recipes.ts",
  "src/eforge/content/technologies.ts",
  "src/eforge/content/start.ts",
  "src/eforge/content/region.ts",
  "src/eforge/content/huntian.ts",
  "src/eforge/research.ts",
  "src/eforge/audit.test.ts",
  "src/game/eforge/huntian.test.ts",
  "src/game/eforge/huntianUi.test.tsx",
  "src/game/eforge/m4-demo.test.ts",
  "scripts/gen-huntian.mts",
  "scripts/gen-items.mts",
  "tests/eforge/m4-huntian-flow.spec.ts",
  "tests/eforge/fixtures/m4-huntian-save.json",
  "tests/eforge/fixtures/m8-module-unlocked-save.json",
  "docs/eforge/sources.md",
  "docs/eforge/placeholder-list.md",
  "src/game/eforge/flags.ts",
  "src/game/eforge/gates.ts",
  "src/game/eforge/region.ts",
  "src/game/eforge/regionReadModel.ts",
  "src/components/eforge/ForagePanel.tsx",
  "src/eforge/blueprintShare.ts",
  "src/eforge/content/systemBlueprints.ts",
  "src/game/eforge/pipes.test.ts",
  "src/game/eforge/blueprintShare.test.ts",
  "src/game/eforge/batch.ts",
  "src/game/eforge/batch.test.ts",
  "src/game/eforge/environment.ts",
  "src/game/eforge/environment.test.ts",
  "src/game/eforge/m6-demo.test.ts",
  "src/components/eforge/EforgeEnvironmentLayer.tsx",
  "src/eforge/content/outpost.ts",
  "src/game/eforge/outpost.ts",
  "src/game/eforge/outpost.test.ts",
  "src/game/eforge/briefing.ts",
  "src/game/eforge/briefing.test.ts",
  "src/game/eforge/onboarding.ts",
  "src/game/eforge/onboarding.test.ts",
  "src/components/eforge/BriefingPanel.tsx",
  "src/components/eforge/OutpostPanel.tsx",
  "src/components/eforge/EforgeOnboarding.tsx",
  "src/game/eforge/gates.test.ts",
  "src/game/eforge/module.test.ts",
  "src/game/eforge/m8-demo.test.ts",
  "src/eforge/unreachablePending.ts",
  "src/game/eforge/perfFixture.ts",
  "src/game/eforge/perfBenchmark.test.ts",
  "scripts/bench-eforge.mjs",
  "perf/eforge-baseline.json",
  "docs/eforge/perf.md",
];
for (const file of requiredFiles) if (!existsSync(join(root, file))) fail(`缺少必需文件：${file}`);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|mjs|css)$/.test(name)) out.push(full);
  }
  return out;
}

// 1) 玩家可见的 Eforge 源码里不得出现竞品 / 上游品牌词（注释除外）。
const forbidden = /(戴森球|DSPONLINE|明日方舟|终末地)/;
const stripComment = (line) => line.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
for (const file of [...walk(join(root, "src/eforge")), ...walk(join(root, "src/game/eforge")), ...walk(join(root, "src/components/eforge"))]) {
  if (file.endsWith(".test.ts") || file.endsWith(".test.tsx")) continue;
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, index) => {
    if (forbidden.test(stripComment(line))) fail(`${relative(root, file)}:${index + 1} 玩家可见代码含品牌禁词：${line.trim().slice(0, 80)}`);
  });
}

// 2) eforge.core 内容 ID 规范：ef_ 前缀（传送带沿用上游 conveyor_belt_mk1/2 除外）。
for (const [file, pattern] of [
  ["src/eforge/content/items.ts", /id:\s*"([a-z0-9_]+)"/g],
  ["src/eforge/content/buildings.ts", /id:\s*"([a-z0-9_]+)"/g],
  ["src/eforge/content/recipes.ts", /id:\s*"([a-z0-9_]+)"/g],
  ["src/eforge/content/technologies.ts", /id:\s*"([a-z0-9_]+)"/g],
  ["src/eforge/content/huntian.ts", /"id":"([a-z0-9_]+)"/g],
]) {
  if (!existsSync(join(root, file))) continue;
  const source = readFileSync(join(root, file), "utf8");
  for (const match of source.matchAll(pattern)) {
    if (!match[1].startsWith("ef_")) fail(`${file}: 内容 ID 未使用 ef_ 前缀：${match[1]}`);
  }
}

// 3) 新开局不得引用 legacy 星球 / 内容（createInitialState 只允许 3 个基地槽位）。
const initialState = existsSync(join(root, "src/eforge/createInitialState.ts")) ? readFileSync(join(root, "src/eforge/createInitialState.ts"), "utf8") : "";
if (initialState && /(iron_ore|copper_ore|"ashen"|"frost"|matrix_lab)/.test(initialState)) fail("src/eforge/createInitialState.ts 引用了 legacy 内容");

// 4) 计划书版本必须与 PROGRESS 记录一致（防误改）。
if (existsSync(join(root, "docs/IMPLEMENTATION-PLAN.md"))) {
  const plan = readFileSync(join(root, "docs/IMPLEMENTATION-PLAN.md"), "utf8");
  if (!plan.includes("实施计划 v0.4")) fail("docs/IMPLEMENTATION-PLAN.md 不是 v0.4 版本");
}

if (issues.length > 0) {
  console.error(`check:eforge 失败（${issues.length} 项）：`);
  for (const issue of issues) console.error(`  - ${issue}`);
  process.exit(1);
}
console.log("check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。");
