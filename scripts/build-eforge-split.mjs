#!/usr/bin/env node
// M9-CDN 拆分构建：外壳（Cloudflare Pages）+ hashed 资源（GitHub Pages）。
//
// 产物：
//   dist-shell/   → 部署到 Cloudflare Pages（wrangler pages deploy dist-shell）
//                   index.html（带首次加载进度可视化）、sw.js、manifest.webmanifest、
//                   icon.svg、version.json、_headers
//   dist-assets/  → 推到 GitHub 资源仓库（默认 panxian-AI/Eforge-assets）并开启 Pages
//                   assets/*、assets-manifest.json（buildId + 文件大小）、.nojekyll
//
// 约定：
// - 游戏内所有请求仍是同源 /assets/*，由 Service Worker 把从 GitHub 下载的字节喂给页面，
//   所以 Worker / 动态 import / modulepreload 不需要改任何路径；
// - 首次打开时 index.html 是进度可视化引导页，SW 激活后开始下载资源并广播进度，完成后才
//   import 入口 JS；
// - 不往 C 盘写：临时构建目录固定在仓库内 .tmp-eforge/。
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const assetSourceArg = process.argv.find((arg) => arg.startsWith("--asset-source="));
const assetSource = (assetSourceArg ? assetSourceArg.slice("--asset-source=".length) : "https://panxian-ai.github.io/Eforge-assets").replace(/\/+$/, "");

const tmpRoot = path.join(root, ".tmp-eforge");
const buildDir = path.join(tmpRoot, `split-build-${Date.now()}`);
const shellDir = path.join(root, "dist-shell");
const assetsDir = path.join(root, "dist-assets");
const templatePath = path.join(root, "scripts", "eforge-shell-template.html");

function run(command, commandArgs, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, commandArgs, {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, ...options.env },
      windowsHide: true,
      shell: options.shell ?? false,
    });
    child.on("error", (error) => { console.error(error); resolve(1); });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

function removeDir(dir) {
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
}

async function main() {
  mkdirSync(tmpRoot, { recursive: true });
  // 1) vite build（web 平台，base=/，资源仍放 /assets/*）
  const packageVersion = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version ?? "0.1.0";
  const buildCode = await run(process.execPath, [
    path.join(root, "node_modules", "vite", "bin", "vite.js"),
    "build",
    "--outDir", buildDir,
    "--emptyOutDir", "false",
  ], {
    env: {
      VITE_APP_PLATFORM: "web",
      VITE_RELEASE_CHANNEL: "stable",
      VITE_ASSET_SOURCE_URL: assetSource,
      npm_package_version: packageVersion,
    },
  });
  if (buildCode !== 0) throw new Error(`vite build 失败（退出码 ${buildCode}）`);

  const builtIndexHtml = readFileSync(path.join(buildDir, "index.html"), "utf8");
  const version = JSON.parse(readFileSync(path.join(buildDir, "version.json"), "utf8"));
  const buildId = String(version.buildId ?? "");
  if (!buildId) throw new Error("version.json 缺少 buildId");

  // 从构建产物 index.html 解析入口 JS、样式与 modulepreload
  const entryMatch = /<script type="module"[^>]*src="(\/assets\/[^"]+\.js)"/.exec(builtIndexHtml);
  if (!entryMatch) throw new Error("未能从 index.html 解析入口 JS");
  const entry = entryMatch[1];
  const styles = [...builtIndexHtml.matchAll(/<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"/g)].map((m) => m[1]);
  const preloads = [...builtIndexHtml.matchAll(/<link rel="modulepreload"[^>]*href="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]);

  // 2) 组装 dist-assets（GitHub）：全部 assets/* + 清单
  const builtAssetsDir = path.join(buildDir, "assets");
  const assetFiles = readdirSync(builtAssetsDir).sort();
  if (assetFiles.length === 0) throw new Error("构建产物没有 assets/*");
  removeDir(assetsDir);
  mkdirSync(path.join(assetsDir, "assets"), { recursive: true });
  const manifestFiles = {};
  let totalBytes = 0;
  for (const fileName of assetFiles) {
    const source = path.join(builtAssetsDir, fileName);
    const size = statSync(source).size;
    cpSync(source, path.join(assetsDir, "assets", fileName));
    manifestFiles[`assets/${fileName}`] = size;
    totalBytes += size;
  }
  const manifest = {
    buildId,
    version: version.version ?? "",
    generatedAt: version.generatedAt ?? new Date().toISOString(),
    totalBytes,
    files: manifestFiles,
  };
  writeFileSync(path.join(assetsDir, "assets-manifest.json"), `${JSON.stringify(manifest)}\n`);
  writeFileSync(path.join(assetsDir, ".nojekyll"), "");
  writeFileSync(
    path.join(assetsDir, "index.html"),
    `<!doctype html><meta charset="utf-8"><title>Eforge assets</title><p>Eforge 资源仓库：资源由游戏外壳按 assets-manifest.json 读取，请从 https://eforge.pages.dev 进入游戏。</p>\n`,
  );

  // 3) 组装 dist-shell（Cloudflare）：进度可视化 index.html + sw.js + 壳文件
  removeDir(shellDir);
  mkdirSync(shellDir, { recursive: true });
  const template = readFileSync(templatePath, "utf8");
  const shellHtml = template
    .replaceAll("__BUILD_ID__", buildId)
    .replaceAll("__ENTRY__", entry)
    .replaceAll("__STYLES__", JSON.stringify(styles))
    .replaceAll("__PRELOADS__", JSON.stringify(preloads))
    .replaceAll("__ASSET_SOURCE__", assetSource)
    .replaceAll("__ASSET_COUNT__", String(assetFiles.length))
    .replaceAll("__ASSET_BYTES__", String(totalBytes))
    .replaceAll("__ASSET_BYTES_LABEL__", formatBytes(totalBytes));
  writeFileSync(path.join(shellDir, "index.html"), shellHtml);
  cpSync(path.join(buildDir, "sw.js"), path.join(shellDir, "sw.js"));
  cpSync(path.join(buildDir, "manifest.webmanifest"), path.join(shellDir, "manifest.webmanifest"));
  cpSync(path.join(buildDir, "icon.svg"), path.join(shellDir, "icon.svg"));
  cpSync(path.join(buildDir, "version.json"), path.join(shellDir, "version.json"));
  // 外壳文件都不长缓存，保证发版立即生效；sw.js 显式 no-cache。
  // 注意：Cloudflare Pages 对不存在的 /assets/* 会回退到 SPA 的 index.html，
  // 所以这里显式让 /assets/* 返回 404，避免浏览器/脚本把 HTML 当成 JS/CSS。
  writeFileSync(
    path.join(shellDir, "_headers"),
    [
      "/sw.js",
      "  Cache-Control: no-cache, no-store, must-revalidate",
      "/index.html",
      "  Cache-Control: no-cache",
      "/version.json",
      "  Cache-Control: no-cache",
      "/manifest.webmanifest",
      "  Cache-Control: no-cache",
      "",
    ].join("\n"),
  );
  writeFileSync(
    path.join(shellDir, "asset-source.json"),
    `${JSON.stringify({ assetSource, buildId, files: assetFiles.length, totalBytes })}\n`,
  );

  // 清理临时构建目录（仓库内 .tmp-eforge）
  removeDir(buildDir);

  console.log(`\n[split] 外壳：${path.relative(root, shellDir)}（index.html / sw.js / manifest / icon / version.json / _headers）`);
  console.log(`[split] 资源：${path.relative(root, assetsDir)}（assets/* ${assetFiles.length} 个，共 ${formatBytes(totalBytes)}）`);
  console.log(`[split] buildId=${buildId} entry=${entry} 资源源=${assetSource}`);
}

main().catch((error) => {
  console.error(`[split] 失败：${error.message}`);
  process.exit(1);
});
