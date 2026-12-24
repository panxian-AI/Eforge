import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    // The large deterministic suites can crash Windows V8 forks under parallel memory pressure.
    maxWorkers: 1,
    // With Vite 8's moduleRunnerTransform, non-vm pools re-evaluate @vitest/runner inside the
    // test module graph as a second instance whose collector runner is undefined, so describe()
    // throws "Cannot read properties of undefined (reading 'config')" at load time. vm pools use
    // native imports and share the single runner instance created by the worker.
    pool: "vmThreads",
    // vmThreads 会复用同一 VM 上下文；显式按文件隔离，避免 bootstrapEforgeContent 等模块级状态跨文件串扰。
    isolate: true,
    // vm context adds a little overhead; the long construction-center test takes ~5.1s.
    testTimeout: 15000,
  },
});
