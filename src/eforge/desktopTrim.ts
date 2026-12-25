/**
 * M9 · 桌面版裁剪入口（计划书 §6）。
 *
 * 桌面版（Electron）是离线单机游戏，不包含以下入口：
 * 云账号/云存档、排行榜、管理后台、公开站页、自动更新、PWA Service Worker、
 * Android 相关入口、依赖官网的按钮、legacy 内容包管理器/作者工具。
 *
 * 统一门控在 `isEforgeDesktopTrimmed()`：浏览器里恒为 false（web 上游测试/E2E 不受影响），
 * 桌面版恒为 true。模块代码保留，只是不初始化、不渲染。
 * 本文件不依赖 DOM，可在任意阶段（main / 渲染进程 / 测试）读取。
 */

/** 桌面版裁剪门控：云/排行榜/管理/公开站/更新/PWA/Android/官网/内容包工具统一走这里。 */
export function isEforgeDesktopTrimmed(): boolean {
  if (typeof window === "undefined") return false;
  // 仅 Electron 渲染进程具备 dspDesktop 桥（desktop/preload.cjs 经 contextBridge 注入）。
  return Boolean((window as Window & { dspDesktop?: unknown }).dspDesktop);
}

/** 桌面版下应隐藏的入口清单（供文档、测试与自检引用）。 */
export const EFORGE_DESKTOP_TRIMMED_ENTRIES = [
  "cloud-account",
  "cloud-save",
  "leaderboard",
  "admin-dashboard",
  "public-station",
  "auto-update",
  "pwa-service-worker",
  "android",
  "official-website-button",
  "legacy-content-pack-manager",
  "content-pack-author",
] as const;
