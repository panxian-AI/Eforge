import { afterEach, describe, expect, it } from "vitest";
import { EFORGE_DESKTOP_TRIMMED_ENTRIES, isEforgeDesktopTrimmed } from "./desktopTrim";

function setWindow(value: unknown): void {
  Reflect.set(globalThis, "window", value);
}

function clearWindow(): void {
  Reflect.deleteProperty(globalThis, "window");
}

afterEach(() => {
  clearWindow();
});

describe("eforge 桌面版裁剪门控", () => {
  it("没有 window 时（node / 主进程）恒为 false", () => {
    clearWindow();
    expect(isEforgeDesktopTrimmed()).toBe(false);
  });

  it("浏览器里没有 dspDesktop 桥时为 false（web 构建与上游测试不受影响）", () => {
    setWindow({ location: { pathname: "/" } });
    expect(isEforgeDesktopTrimmed()).toBe(false);
  });

  it("Electron 渲染进程注入 dspDesktop 桥后为 true", () => {
    setWindow({ dspDesktop: { releaseInfo: async () => null } });
    expect(isEforgeDesktopTrimmed()).toBe(true);
  });

  it("dspDesktop 为 undefined 时仍为 false（桥未就绪不算桌面版）", () => {
    setWindow({ dspDesktop: undefined });
    expect(isEforgeDesktopTrimmed()).toBe(false);
  });

  it("裁剪清单覆盖计划书 §6 的全部入口，且不含重复项", () => {
    const entries: readonly string[] = EFORGE_DESKTOP_TRIMMED_ENTRIES;
    expect(new Set(entries).size).toBe(entries.length);
    for (const entry of [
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
    ]) {
      expect(entries).toContain(entry);
    }
  });
});
