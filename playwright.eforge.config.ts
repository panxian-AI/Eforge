import { defineConfig, devices } from "@playwright/test";

// Eforge 专属 E2E 配置：与上游 tests/e2e 隔离（testDir 指向 tests/eforge），
// 默认使用系统自带 Edge（Chromium 内核），避免额外下载浏览器到 C 盘。
const requestedPort = Number(process.env.DSP_EFORGE_E2E_PORT ?? 4321);
if (!Number.isSafeInteger(requestedPort) || requestedPort < 1024 || requestedPort > 65_535) {
  throw new Error("DSP_EFORGE_E2E_PORT must be an available user port");
}
const baseURL = `http://127.0.0.1:${requestedPort}`;
const channel = process.env.DSP_EFORGE_E2E_CHANNEL?.trim() || "msedge";
const apiProxyTarget = process.env.DSP_EFORGE_E2E_API_PROXY_TARGET?.trim() || "http://127.0.0.1:65534";

export default defineConfig({
  testDir: "./tests/eforge",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    headless: true,
    screenshot: "only-on-failure",
    // 放置类游戏持续渲染，retain-on-failure 的 trace 会在长用例里堆积数十万张截图
    // （单次可达 1GB+，清理极慢）；Eforge E2E 仅保留失败截图以便排查。
    trace: "off",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        channel,
        launchOptions: { args: ["--mute-audio"] },
      },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${requestedPort}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      ...process.env,
      DSP_API_PROXY_TARGET: apiProxyTarget,
    },
  },
});
