# 基线记录（M0）

- 日期：2026-12-23
- 机器：Windows（win32），工作区 `E:\2026-12-23-17-48-12`（E 盘剩余 ~245 GB，C 盘不动）
- 上游：`snowsnow0926/DSPONLINE` v1.3.19，commit `a07346d3f3714707f25150d52dfa84014a3b9092`，本机快照 `E:\tools\ref\DSPONLINE`（codeload tar.gz 解压，无 `.git`）
- 首提交：`e6d879f vendor: DSPONLINE 1.3.19 (a07346d) 非官方分支基线`（2266 个文件）

## 环境

| 项 | 值 |
| --- | --- |
| Node | v22.23.4（上游 README 写 Node 24；实测 22 可完成 `npm ci`、typecheck、全量 vitest，未装 Node 24） |
| npm | 10.9.9，缓存 `E:/tools/npm-cache`，`node_modules` 落在工作区（E 盘），`npm ci` 用时约 10 分钟（本机文件系统慢，git add 2266 文件约 1.5 分钟） |
| 依赖 | 457 packages（含 Electron 43 二进制） |
| git 身份 | 仓库局部 `panxian-AI <346913944+panxian-AI@users.noreply.github.com>`，`core.autocrlf=false`，`http.sslBackend=schannel` |

## 基线检查（Fork 原样，未改一行源码）

| 命令 | 结果 | 耗时 |
| --- | --- | --- |
| `npx tsc -b --pretty false` | 通过（exit 0） | 27.5 s |
| `npx vitest run src/game/content.test.ts` | 5 passed | 2.0 s（含启动） |
| `npx vitest run src/game/engine.test.ts` | 219 passed | 4.5 s |
| `npx vitest run --maxWorkers=4`（全量） | **441 passed / 19 skipped（460 files），3925 passed / 113 skipped（4038 tests），0 failed** | 80.1 s |

## 首测性能（本机，Node 22，`src/tmp-bench.test.ts` 临时用例，测完已删）

| 指标 | 结果 |
| --- | --- |
| `createInitialState()` 默认种子实体数（矿脉） | 106 |
| `advanceSimulation(state, 1)` × 600 步（每步重新建 session） | 424.9 ms，**0.708 ms/步** |
| `advanceSimulation(state, 600)` 单次调用 | 55.4 ms |

> 以上是**空载基线**（无建筑/传送带），仅用于后续里程碑对比「新增子系统带来的固定开销」。
> 满负载档 A/档 B 的基准在 M8 用 `scripts/bench-eforge.mjs` 实现（§7）。

## 上游关键事实核对（实施时以代码为准，与计划书不一致处记录在此）

1. **传送带速率**：上游 `getBeltSpeed(1)=6` 件/**秒**（360/min），tier2=12/s，tier3=30/s；与计划书写的「传送带 30/min 基准」不一致。按计划书「Mk.I 30/min、Mk.II 60/min」的数值口径，eforge.core 用 `beltOverrides` 把 `conveyor_belt_mk1` 覆写为 0.5 件/秒（30/min）、`conveyor_belt_mk2` 覆写为 1 件/秒（60/min），并隐藏 mk3。上游规则（legacy）不受影响。
2. **每步模拟已遍历全部星球**：`simulateStep` 内 `for (const planet of PLANET_LIST)` 调用 `runPlanetSimulationPhase`，不是只模拟当前星球（§10 风险表里「上游每步只模拟当前星球」在 1.3.19 已不成立）。多基地 = 三个 `PlanetId` 槽位天然每步同跑；性能优化（只遍历已解锁槽位）在 M8 做。
3. **内容包单包上限**：`mods.ts` 校验 items ≤ 256、buildings ≤ 128、recipes ≤ 512、technologies ≤ 256、belts ≤ 29 —— 213 物品 / 51 设备 / 120+ 配方 / 19 科技均在单包上限内。
4. **运行时内容表**：`contentPacks.applyContentPackRegistry()` 每次都会 `resetRuntimeContent()` 恢复上游 CORE 内容再叠加已启用内容包；eforge 模式需要在注册后把上游 CORE 从运行时目录裁剪掉（`exclusive` 规则）。
5. **存档字段**：`storage.migrateGame` 接受 v1–v47 并做大量归一化；v48 只需放行并归一化 `eforge` 段（`...saved` 会带过未知字段）。`saveProjection.ts` 的 `CURRENT_PROJECTED_SAVE_VERSION = 47` 只影响 worker 持久化投影。
