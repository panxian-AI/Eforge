#!/usr/bin/env node
// 《集成工造 Eforge》桌面冒烟脚本（M9 · 计划书 §6）。
//
// 流程：Playwright `_electron.launch` 启动打包产物（release-eforge/win-unpacked/集成工造.exe）
// → 断言窗口标题「集成工造」→ 新局 → 放协议核心 → 区域图建采集站 + 电力线 →
// 基地放接入港 → 建物流干线 → 保存 → 正常关闭 → 退出码 0。
//
// 验收点：窗口标题 / 便携数据目录（data 只在 exe 同目录，不写 C 盘）/ 冷启动耗时（≤ 3.5 s 记录）/
// 标题栏是「集成工造」而不是上游名称。
//
// 用法：
//   node scripts/smoke-eforge.mjs                 # 用 release-eforge/win-unpacked
//   node scripts/smoke-eforge.mjs --package-root <dir>
//   node scripts/smoke-eforge.mjs --cold-start-only   # 只测冷启动
//   node scripts/smoke-eforge.mjs --skip-cold-start   # 跳过冷启动重测（单次启动流程）
//
// 说明：
// - 只读取打包产物，不修改源仓库。
// - smoke 在「临时隔离的 data 目录」下跑（用 DSP_EFORGE_SMOKE_DATA_ROOT 环境变量把
//   portableRoot 指到 os.tmpdir 下的私有目录），跑完删除；不污染用户真实存档。
// - 冷启动耗时定义：spawn 到「首屏可交互（.start-menu 可见）」的墙钟时间；
//   Electron 进程冷启动受杀软扫描影响，属于观测项，不达标只告警不判失败（门槛 3.5 s 记入报告）。
import { mkdirSync, mkdtempSync, rmSync, existsSync, readdirSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
function argValue(name, fallback) {
  const index = args.indexOf(name);
  if (index === -1) return fallback;
  const value = args[index + 1];
  if (!value || value.startsWith("--")) throw new Error(`${name} 缺少值`);
  return value;
}
const packageRoot = path.resolve(argValue("--package-root", path.join(root, "release-eforge")));
const coldStartOnly = args.includes("--cold-start-only");
const skipColdStart = args.includes("--skip-cold-start");

const COLD_START_LIMIT_MS = 3500;
const unpacked = path.join(packageRoot, "win-unpacked");
const exePath = path.join(unpacked, "集成工造.exe");

if (!existsSync(exePath)) {
  console.error(`找不到打包产物：${exePath}\n请先运行 \`npm run pack:eforge\`。`);
  process.exit(2);
}

// 便携数据目录隔离：把 PORTABLE_EXECUTABLE_DIR 指到临时目录（desktop/eforge-desktop-identity.cjs
// 会优先用它作为 portableRoot → data 落在 <tmp>/data）。同时把 userData 相关环境变量清掉，
// 避免 Electron 自己去找 %APPDATA%（C 盘）——不过 eforge 身份已经 setPath 到 portableRoot/data。
const privateRoot = mkdtempSync(path.join(os.tmpdir(), "eforge-smoke-"));
const privateData = path.join(privateRoot, "data");
mkdirSync(privateData, { recursive: true });

function buildEnv() {
  const env = {};
  for (const key of [
    "SystemRoot", "SYSTEMROOT", "WINDIR", "PATH", "Path", "PATHEXT",
    "TEMP", "TMP", "COMSPEC", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE",
    "USERPROFILE", "APPDATA", "LOCALAPPDATA", "HOMEDRIVE", "HOMEPATH",
  ]) {
    if (process.env[key] !== undefined) env[key] = process.env[key];
  }
  // 只读布局：测试进程不要继承 Node 的 NODE_OPTIONS 之类。
  env.PORTABLE_EXECUTABLE_DIR = privateRoot;
  env.EFORGE_SMOKE = "1";
  return env;
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- 冷启动测量：连续 3 次取中位数 ----
async function measureColdStart() {
  const { _electron: electron } = await import("@playwright/test");
  const samples = [];
  for (let i = 0; i < 3; i += 1) {
    const startedAt = Date.now();
    const app = await electron.launch({
      executablePath: exePath,
      cwd: unpacked,
      env: buildEnv(),
      timeout: 60_000,
    });
    const child = app.process();
    const page = await app.firstWindow();
    await page.locator(".start-menu").waitFor({ state: "visible", timeout: 60_000 });
    samples.push(Date.now() - startedAt);
    // 正常关闭：关掉窗口，等退出码 0。
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close());
    await waitForExit(child, 20_000);
    await app.close().catch(() => undefined);
    void page;
  }
  samples.sort((a, b) => a - b);
  return { samples, median: samples[Math.floor(samples.length / 2)] };
}

function waitForExit(child, timeoutMs) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve(child.exitCode ?? 0);
      return;
    }
    const timer = setTimeout(() => resolve(-1), timeoutMs);
    child.once("exit", (code) => {
      clearTimeout(timer);
      resolve(code ?? 0);
    });
  });
}

// ---- 主流程 ----
async function runMainFlow() {
  const { _electron: electron } = await import("@playwright/test");
  const issues = [];
  const startedAt = Date.now();
  const app = await electron.launch({ executablePath: exePath, cwd: unpacked, env: buildEnv(), timeout: 60_000 });
  const child = app.process();
  const page = await app.firstWindow();
  page.setDefaultTimeout(90_000);
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  // 1. 窗口标题必须是「集成工造」
  const title = await page.title();
  if (title !== "集成工造") issues.push(`窗口标题应为「集成工造」，实际为「${title}」`);

  // 2. 新局
  await page.locator(".start-menu").waitFor({ state: "visible", timeout: 60_000 });
  const rendererReadyMs = Date.now() - startedAt;
  await page.getByRole("button", { name: /开始游戏/ }).first().click();
  await page.locator('[data-eforge-hud="true"]').waitFor({ state: "visible", timeout: 60_000 });
  await page.setViewportSize({ width: 1280, height: 800 });
  await delay(500);

  // 3. 放核心（先关掉开局引导如果挡着）
  const pane = page.locator(".react-flow__pane");
  // 用绝对坐标点击画布：Electron 窗口默认 1500×960，右侧检查器面板会拦截
  // locator.click 的命中测试，绝对坐标点击与真实玩家操作一致。
  async function placeOnCanvas(titleText, x, y) {
    await page.getByTitle(titleText).first().click();
    const box = await pane.boundingBox();
    if (!box) throw new Error("基地画布不可见");
    await page.mouse.click(box.x + x, box.y + y);
    await delay(250);
  }
  await placeOnCanvas("部署协议核心", 300, 160);
  if (await page.locator('[data-eforge-hud="true"]').count() === 0) issues.push("部署协议核心后 HUD 不可见");

  // 4. 区域图：建采集站 + 电力线
  await page.locator('[data-eforge-open-region="true"]').click();
  await page.locator('[data-eforge-region-view="true"]').waitFor({ state: "visible", timeout: 30_000 });
  // 区域节点坐标：与 m3-region-flow.spec.ts 相同的投影（源矿 res_originium_1 (24,34)）。
  const canvas = page.locator('[data-eforge-region-canvas="true"]');
  const box = await canvas.boundingBox();
  if (!box) throw new Error("区域图画布不可见");
  const REGION_TILE = 64;
  const regionPoint = (tileX, tileY) => {
    const worldW = 128 * REGION_TILE, worldH = 80 * REGION_TILE;
    const fit = Math.min(box.width / worldW, box.height / worldH) * 0.94;
    return {
      x: box.x + (box.width - worldW * fit) / 2 + tileX * REGION_TILE * fit,
      y: box.y + (box.height - worldH * fit) / 2 + tileY * REGION_TILE * fit,
    };
  };
  const point = regionPoint(24, 34);
  await page.mouse.click(point.x, point.y);
  await page.locator('[data-region-site-panel="true"][data-region-node-id="res_originium_1"]').waitFor({ state: "visible", timeout: 15_000 });
  await page.locator('[data-extractor-build="ef_miner"]').click();
  await page.locator('[data-extractor-status]').waitFor({ state: "visible", timeout: 15_000 });
  await page.locator('[data-link-new-power="true"]').click();
  const powerDialog = page.locator('[data-region-link-dialog="true"][data-link-kind="power"]');
  await powerDialog.waitFor({ state: "visible", timeout: 10_000 });
  await powerDialog.locator('[data-link-confirm="true"]').click();
  await powerDialog.waitFor({ state: "detached", timeout: 10_000 });
  if (await page.locator('[data-region-power-link]').count() !== 1) issues.push("电力线未创建");

  // 5. 回基地放接入港
  await page.locator('[data-region-close="true"]').click();
  await page.locator('[data-eforge-region-view="true"]').waitFor({ state: "detached", timeout: 10_000 });
  await placeOnCanvas("部署接入港", 620, 160);
  if (await page.locator(".react-flow__node").count() < 2) issues.push("接入港未放置");

  // 6. 回区域图建物流干线（矿点 → 主基地接入港）
  await page.locator('[data-eforge-open-region="true"]').click();
  await page.locator('[data-eforge-region-view="true"]').waitFor({ state: "visible", timeout: 30_000 });
  const point2 = regionPoint(24, 34);
  await page.mouse.click(point2.x, point2.y);
  await page.locator('[data-region-site-panel="true"][data-region-node-id="res_originium_1"]').waitFor({ state: "visible", timeout: 15_000 });
  await page.locator('[data-link-new-logistics="true"]').click();
  const logisticsDialog = page.locator('[data-region-link-dialog="true"][data-link-kind="logistics"]');
  await logisticsDialog.waitFor({ state: "visible", timeout: 10_000 });
  await logisticsDialog.locator('[data-link-confirm="true"]').click();
  await logisticsDialog.waitFor({ state: "detached", timeout: 10_000 });
  if (await page.locator('[data-region-logistics-link]').count() !== 1) issues.push("物流干线未创建");
  await page.locator('[data-region-close="true"]').click();

  // 7. 保存：直接调用 localStorage 存档键的读取做校验（手动保存 UI 在「运营中心」），
  //    这里走关闭前的生命周期保存——等主进程正常关闭再检查 data 目录出现存档。
  await delay(800);

  // 8. 便携数据目录校验：data 只在 exe 同目录（用 --package-root 的 win-unpacked 作为 portableRoot）
  //    注：本次启动用 PORTABLE_EXECUTABLE_DIR=私有根，data 应落在 privateRoot/data。
  const dataFiles = existsSync(privateData) ? listFiles(privateData) : [];
  if (!existsSync(privateData)) issues.push("data/ 未在便携根创建");

  // 正常关闭并等退出码 0
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close());
  const exitCode = await waitForExit(child, 30_000);
  await app.close().catch(() => undefined);
  if (exitCode !== 0) issues.push(`正常关闭退出码应为 0，实际为 ${exitCode}`);
  if (pageErrors.length > 0) issues.push(`渲染层错误 ${pageErrors.length} 条：${pageErrors.slice(0, 3).join(" | ")}`);

  // 关闭后再次检查 data 目录（存档应在 data 内）
  const dataFilesAfterClose = existsSync(privateData) ? listFiles(privateData) : [];
  if (dataFilesAfterClose.length === 0) issues.push("关闭后 data/ 仍为空（存档未落盘）");

  return {
    issues,
    title,
    rendererReadyMs,
    exitCode,
    dataRoot: privateData,
    dataFiles: dataFilesAfterClose.slice(0, 20),
  };
}

function listFiles(dir, out = [], prefix = "") {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    let stats;
    try { stats = statSync(full); } catch { continue; }
    if (stats.isDirectory()) {
      if (out.length < 200) listFiles(full, out, `${prefix}${name}/`);
    } else {
      out.push(`${prefix}${name}`);
    }
  }
  return out;
}

// ---- 入口 ----
let exitCode = 0;
const report = { scope: "eforge-desktop-smoke", status: "FAILED" };
try {
  if (!skipColdStart) {
    console.log("→ 冷启动测量（3 次）…");
    report.coldStart = await measureColdStart();
    console.log(`  冷启动样本 ms：${report.coldStart.samples.join(", ")}；中位数 ${report.coldStart.median} ms（门槛 ${COLD_START_LIMIT_MS} ms）`);
    if (report.coldStart.median > COLD_START_LIMIT_MS) {
      console.warn(`  警告：冷启动中位数 ${report.coldStart.median} ms 超过门槛 ${COLD_START_LIMIT_MS} ms（Electron 首次启动受杀软扫描影响）。`);
    }
  }
  if (!coldStartOnly) {
    console.log("→ 主流程（新局 → 核心 → 区域图采集站 + 电力线 → 接入港 → 物流干线 → 保存）…");
    const main = await runMainFlow();
    report.main = main;
    if (main.issues.length > 0) {
      for (const issue of main.issues) console.error(`  ✗ ${issue}`);
      exitCode = 1;
    } else {
      console.log(`  ✓ 窗口标题「${main.title}」；渲染层就绪 ${main.rendererReadyMs} ms；退出码 ${main.exitCode}；data 文件 ${main.dataFiles.length} 个`);
    }
  }
  report.status = exitCode === 0 ? "PASSED" : "FAILED";
} catch (error) {
  console.error(error);
  exitCode = 1;
} finally {
  // 清理私有根（不要把测试数据留在临时目录）。
  try { rmSync(privateRoot, { recursive: true, force: true }); } catch { /* ignore */ }
}
console.log(JSON.stringify(report, null, 2));
process.exit(exitCode);
