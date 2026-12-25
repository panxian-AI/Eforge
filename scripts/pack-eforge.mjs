#!/usr/bin/env node
// 《集成工造 Eforge》桌面打包脚本（M9 · 计划书 §6）。
//
// 流程：build preload → vite build（desktop 平台）→ electron-builder --config eforge-builder.yml。
// 不改上游 desktop/pack.cjs：上游的 package.json.build 被
// desktop/performance-edition-identity.test.cjs 锁定（appId / productName / artifactName 等），
// 因此 eforge 走独立的 eforge-builder.yml + extraMetadata，打包身份只影响产物。
//
// 约定：
// - 不往 C 盘写任何东西：electron-builder 缓存目录固定到 <repo>/.cache/electron-builder，
//   electron 二进制优先用 node_modules/electron/dist（已存在则直接复用，不下载），
//   否则用 E:\tools\electron-cache 里按版本命名的 zip，最后才回退镜像下载到缓存目录。
// - 目标：zip（主推绿色版，win-unpacked 压缩）；可选 --nsis 追加安装版（perMachine、
//   默认 E:\Eforge、卸载保留 data/，见 build/eforge-installer.nsh）。
// - 只构建 x64 Windows；产物输出到 release-eforge/（已被 .gitignore 的 release-*/ 覆盖）。
//
// 用法：
//   node scripts/pack-eforge.mjs            # zip
//   node scripts/pack-eforge.mjs --nsis     # zip + nsis
//   node scripts/pack-eforge.mjs --dir      # 只解包不压缩（调试用）
//   node scripts/pack-eforge.mjs --no-build # 跳过 vite build（已构建过时复用 dist）
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const args = new Set(process.argv.slice(2));
const includeNsis = args.has("--nsis");
const dirOnly = args.has("--dir");
const skipBuild = args.has("--no-build");

// electron-builder 的缓存：默认落在 %LOCALAPPDATA%\electron-builder\Cache（C 盘），
// 统一改到仓库内 .cache（E 盘），已加入 .gitignore。
const cacheDir = path.join(root, ".cache", "electron-builder");
mkdirSync(cacheDir, { recursive: true });
const binariesCacheDir = path.join(root, ".cache", "electron-builder-binaries");
mkdirSync(binariesCacheDir, { recursive: true });

// 仓库根 package.json 是 `"type": "module"`，而 electron-builder 在缓存目录里下载的辅助
// 脚本（icons 工具等）是 CommonJS。在 .cache 落一个 commonjs 边界 package.json，
// 让 Node 对缓存内脚本按其自身预期解析（否则 icon-tool.js 报 require is not defined）。
const cacheBoundary = path.join(root, ".cache", "package.json");
if (!existsSync(cacheBoundary)) {
  writeFileSync(cacheBoundary, `${JSON.stringify({ type: "commonjs", private: true }, null, 2)}\n`);
}

// 构建工具链镜像：GitHub 直连在本机不可用，npmmirror 同时托管 electron-builder-binaries
// （7zip / nsis / nsis-resources / winCodeSign），已实测 200。
const BINARIES_MIRROR = "https://cdn.npmmirror.com/binaries/electron-builder-binaries/";

function run(command, commandArgs, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, commandArgs, {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, ...options.env },
      windowsHide: true,
      shell: options.shell ?? false,
    });
    child.on("error", (error) => {
      console.error(error);
      resolve(1);
    });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

// ---- 1. 预加载脚本（desktop/preload.bundle.cjs，gitignore）----
async function buildPreload() {
  const mod = await import("../scripts/build-desktop-preload.mjs");
  await mod.buildDesktopPreload();
}

// ---- 2. 渲染层（desktop 平台：base ./、__APP_PLATFORM__=desktop）----
async function buildRenderer() {
  if (skipBuild && existsSync(path.join(root, "dist", "index.html"))) return 0;
  return run(process.execPath, [path.join(root, "node_modules", "vite", "bin", "vite.js"), "build"], {
    env: {
      VITE_APP_PLATFORM: "desktop",
      VITE_API_BASE_URL: "",
      VITE_RELEASE_CHANNEL: "stable",
    },
  });
}

// ---- 3. Electron 二进制：复用 node_modules/electron/dist，或本地缓存的 zip ----
function resolveElectronDist() {
  const version = JSON.parse(readFileSync(path.join(root, "node_modules", "electron", "package.json"), "utf8")).version;
  const unpacked = path.join(root, "node_modules", "electron", "dist");
  if (existsSync(path.join(unpacked, "electron.exe"))) {
    return { version, electronDist: unpacked, source: "node_modules/electron/dist" };
  }
  const zipName = `electron-v${version}-win32-x64.zip`;
  const candidates = [
    path.join(root, ".cache", "electron", zipName),
    path.join("E:", "tools", "electron-cache", zipName),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return { version, electronDist: candidate, source: candidate };
    }
  }
  // 最后回退：交给 electron-builder 通过镜像下载（会落到 <cacheDir>，仍在 E 盘）。
  return { version, electronDist: null, source: "download" };
}

// ---- 4. 产物校验（zip 大小 ≤ 140 MB、解包目录结构、data/ 只在 exe 同目录）----
const ZIP_LIMIT_BYTES = 140 * 1024 * 1024;

function verifyOutputs(outputDir) {
  const issues = [];
  const unpacked = path.join(outputDir, "win-unpacked");
  const exe = path.join(unpacked, "集成工造.exe");
  if (!existsSync(exe)) issues.push(`缺少可执行文件：${exe}`);
  if (!existsSync(path.join(unpacked, "resources", "app.asar"))) issues.push("缺少 resources/app.asar");
  // 不打包 extraResources：确认没有 native/ 宿主目录
  if (existsSync(path.join(unpacked, "resources", "native"))) issues.push("不应打包 resources/native（extraResources 应为空）");
  // data/ 不应预置在包内（首次运行时才由主进程创建在 exe 同目录）
  if (existsSync(path.join(unpacked, "data"))) issues.push("包内不应预置 data/（应首次运行时创建在 exe 同目录）");

  let zipBytes = 0;
  if (existsSync(outputDir)) {
    for (const name of readdirSync(outputDir)) {
      if (!name.endsWith(".zip")) continue;
      const bytes = statSync(path.join(outputDir, name)).size;
      zipBytes += bytes;
      if (bytes > ZIP_LIMIT_BYTES) issues.push(`zip 超过 140 MB：${name} = ${(bytes / 1024 / 1024).toFixed(1)} MB`);
    }
  }
  return { issues, zipBytes };
}

async function main() {
  await buildPreload();

  const rendererCode = await buildRenderer();
  if (rendererCode !== 0) {
    console.error("eforge 打包失败：渲染层构建失败");
    process.exit(rendererCode);
  }

  const { version, electronDist, source } = resolveElectronDist();
  console.log(`eforge-pack electron ${version} ← ${source}`);

  const builderEntry = require.resolve("electron-builder/cli");
  const builderArgs = [
    builderEntry,
    "--config", path.join(root, "eforge-builder.yml"),
    "--x64",
    // 目标覆盖：eforge-builder.yml 默认 zip + nsis；--dir 只解包，不传 --nsis 时只要 zip。
    ...(dirOnly ? ["--dir"] : ["--win", includeNsis ? "zip nsis" : "zip"]),
    ...(electronDist ? [`--config.electronDist=${electronDist}`] : []),
  ];

  const builderCode = await run(process.execPath, builderArgs, {
    env: {
      ELECTRON_BUILDER_CACHE: cacheDir,
      ELECTRON_BUILDER_BINARIES_MIRROR: BINARIES_MIRROR,
      CSC_IDENTITY_AUTO_DISCOVERY: "false", // 离线单机版不签名
      ELECTRON_BUILDER_ALLOW_UNRESOLVED_DEPENDENCIES: "false",
    },
  });
  if (builderCode !== 0) {
    console.error(`eforge 打包失败：electron-builder 退出码 ${builderCode}`);
    process.exit(builderCode);
  }

  const outputDir = path.join(root, "release-eforge");
  const { issues, zipBytes } = verifyOutputs(outputDir);
  if (issues.length > 0) {
    console.error("eforge 产物校验失败：");
    for (const issue of issues) console.error(`  - ${issue}`);
    process.exit(1);
  }
  console.log(`eforge-pack-ok\t${outputDir}\tzip=${(zipBytes / 1024 / 1024).toFixed(1)} MB`);
}

await main();
