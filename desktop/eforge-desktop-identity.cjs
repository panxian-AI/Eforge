"use strict";

/**
 * M9 · eforge 桌面版身份与便携数据目录。
 *
 * 设计目标（计划书 §6）：
 * - 便携数据目录：`userData`/`sessionData`/`logs` 全部落在 exe 同目录的 `data/` 下，
 *   绝不写 C 盘用户目录（这是 eforge 桌面版的硬要求）。
 * - 品牌：窗口名、系统名统一「集成工造」；appId `com.panxian.eforge`。
 * - 不破坏上游 stable / performance 两个既有身份：本模块只在 `desktopEditionId === "eforge-v1"`
 *   时被 `desktop/main.cjs` 调用，上游 `performance-edition-identity.cjs` 保持原样。
 *
 * 便携根目录解析：`PORTABLE_EXECUTABLE_DIR`（electron-builder portable 目标注入）优先，
 * 否则取 exe 所在目录（解压后直接双击的运行方式）。
 */

const fs = require("node:fs");
const path = require("node:path");

const EFORGE_DESKTOP_IDENTITY = Object.freeze({
  schemaVersion: 1,
  editionId: "eforge-v1",
  appId: "com.panxian.eforge",
  appUserModelId: "com.panxian.eforge",
  productName: "集成工造",
  executableName: "集成工造",
  /** 便携数据目录名（exe 同目录下）。 */
  userDataDirectoryName: "data",
  /** 数据目录内公开的存档/日志子目录名。 */
  savesDirectoryName: "saves",
  snapshotsDirectoryName: "snapshots",
  logsDirectoryName: "logs",
});

/** 解析便携根目录：环境变量优先，否则 exe 所在目录。 */
function resolveEforgePortableRoot({ exePath, env = process.env, pathModule = path }) {
  const fromEnv = env.PORTABLE_EXECUTABLE_DIR?.trim();
  if (fromEnv && pathModule.isAbsolute(fromEnv)) return pathModule.resolve(fromEnv);
  if (typeof exePath !== "string" || !pathModule.isAbsolute(exePath)) {
    throw new Error("集成工造桌面版无法解析 exe 路径");
  }
  return pathModule.dirname(pathModule.resolve(exePath));
}

/**
 * 初始化 eforge 桌面版身份：把 userData / sessionData / logs 全指到 portableRoot/data。
 * 必须在 Electron 读取任何 userData 之前调用（main.cjs 顶部）。
 */
function initializeEforgeDesktopIdentity({
  app,
  env = process.env,
  fileSystem = fs,
  pathModule = path,
} = {}) {
  if (!app || typeof app.getPath !== "function" || typeof app.setPath !== "function" || typeof app.setName !== "function") {
    throw new TypeError("集成工造桌面版需要完整 Electron app identity API");
  }
  const exePath = app.getPath("exe");
  const portableRoot = resolveEforgePortableRoot({ exePath, env, pathModule });
  const dataRoot = pathModule.join(portableRoot, EFORGE_DESKTOP_IDENTITY.userDataDirectoryName);
  const sessionDataPath = pathModule.join(dataRoot, "session");
  const logsPath = pathModule.join(dataRoot, EFORGE_DESKTOP_IDENTITY.logsDirectoryName);

  // 目录必须先存在，Electron setPath 要求目录已建；失败是致命的——
  // 退回 Electron 默认路径会把数据写进 C 盘用户目录。
  for (const dir of [dataRoot, sessionDataPath, logsPath]) {
    try {
      fileSystem.mkdirSync(dir, { recursive: true });
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
    }
    let stat;
    try {
      stat = fileSystem.lstatSync(dir);
    } catch (error) {
      if (error?.code === "ENOENT") throw new Error(`集成工造桌面版数据目录创建失败：${dir}`);
      throw error;
    }
    if (stat.isSymbolicLink()) throw new Error(`集成工造桌面版数据目录不能是符号链接：${dir}`);
    if (!stat.isDirectory()) throw new Error(`集成工造桌面版数据目录必须是目录：${dir}`);
  }

  app.setName(EFORGE_DESKTOP_IDENTITY.productName);
  app.setPath("userData", dataRoot);
  app.setPath("sessionData", sessionDataPath);
  app.setPath("logs", logsPath);

  return Object.freeze({
    ...EFORGE_DESKTOP_IDENTITY,
    portableRoot,
    userDataPath: dataRoot,
    sessionDataPath,
    logsPath,
    userDataDirectoryName: EFORGE_DESKTOP_IDENTITY.userDataDirectoryName,
  });
}

/** 判断当前打包产物是不是 eforge 桌面版（由 eforge-builder.yml 的 extraMetadata 注入）。 */
function isEforgeDesktopPackage(metadata) {
  return metadata?.desktopEditionId === EFORGE_DESKTOP_IDENTITY.editionId;
}

module.exports = {
  EFORGE_DESKTOP_IDENTITY,
  initializeEforgeDesktopIdentity,
  isEforgeDesktopPackage,
  resolveEforgePortableRoot,
};
