# 《集成工造 Eforge》实施进度

> 计划书：`docs/IMPLEMENTATION-PLAN.md`（v0.3）。每完成一个里程碑在此追加「做了什么 / 证据 / 下一步」。

## M0 · Fork 与基线（2026-12-23，完成）

**做了什么**
- 上游快照（`E:\tools\ref\DSPONLINE`，47 MB / 2266 文件）整仓复制到工作区 `E:\2026-12-23-17-48-12`，计划书复制到 `docs/IMPLEMENTATION-PLAN.md`。
- `git init`，仓库局部身份 `panxian-AI`，首提交 `e6d879f vendor: DSPONLINE 1.3.19 (a07346d) 非官方分支基线`。
- 新增 `NOTICE-FORK.md`、`docs/eforge/ADR-0001-fork.md`、`docs/eforge/baseline.md`、本文件。
- `npm ci`（457 packages，约 10 分钟，Node 22.23.4 直接可用，不需要 Node 24）。

**证据**
- `npx tsc -b --pretty false` → exit 0（27.5 s）。
- `npx vitest run src/game/content.test.ts` → 5 passed。
- `npx vitest run src/game/engine.test.ts` → 219 passed。
- 全量 `npx vitest run --maxWorkers=4` → 441 passed / 19 skipped（460 files），3925 passed / 113 skipped（4038 tests），0 failed，80.1 s。
- 空载步进：`advanceSimulation(state,1)` × 600 = 424.9 ms（0.708 ms/步）；`advanceSimulation(state,600)` = 55.4 ms。

**与计划书的偏差（已记录于 baseline.md）**
- 传送带上游实际是 6 件/秒（360/min），eforge.core 用 `beltOverrides` 覆写为 30/min、60/min 以符合计划数值口径。
- 上游 1.3.19 每步已遍历全部星球（多基地天然同跑）。

**下一步**：M1 内容替换层（`bootstrapEforgeContent` / `catalog.ts` / v48 / 新开局壳）。

## M1 · 内容替换层 + 新开局壳（2026-12-23，完成）

**做了什么**
- 内容包 v6（`src/game/mods.ts`：`EFORGE_CONTENT_FORMAT_VERSION = 6`，外部作者模板仍 v5；v6 允许 `exclusive`、`eforge` 规则段、物品/设备/配方/科技的 `tier/version/source` 元数据、科研成本可用包内物品、包 ID 允许点号如 `eforge.core`）。
- 运行时目录独占裁剪（`contentPacks.ts`：`exclusive` 包激活后把 ITEMS/BUILDINGS/RECIPES/TECHNOLOGIES/TECHNOLOGY_LIST/CONSTRUCTION/传送带档位/FUEL 裁剪为只含该包声明的内容；`resetRuntimeContent` 补齐 deprecated 科技恢复，保证 legacy 测试不受影响）。
- 内置包 `eforge.core`（`src/eforge/manifest.ts` + `content/{items,buildings,recipes,technologies,start}.ts`）：M1 为 3 个测试物品 + 1 台测试熔炉 + 1 条测试配方 + 1 个初始科技 `ef_t_basic`；`beltOverrides` 把 Mk.I/Mk.II 覆写为 0.5/1 件每秒（30/60 每分钟）并隐藏 Mk.III；`eforge.bases` 声明 home/verdant/prairie 三个基地槽位。
- `src/eforge/index.ts`：`bootstrapEforgeContent()`（幂等、失败即抛错）；`main.tsx` 与 9 个 worker 入口（simulation / multicoreSimulation / offlineSimulation / pureIdleMacro / canonicalTerminalOwner / chunkedSaveJournal / saveInspection / saveSummary / statistics）最先调用。
- `src/eforge/catalog.ts`（C1 可见目录视图，legacy 模式下为空）、`src/game/eforge/flags.ts`（`isEforgeRules()` 门控）。
- v48 存档：`GameState.version` 加 48、新增 `eforge?: EforgeState`；`src/eforge/createInitialState.ts` 的 `createEforgeInitialState()`（无矿点实体、开局物资、`eforge.region` 空态、`contentPacks: [eforge.core]`）；`storage.migrateGame` 在 eforge 模式下拒绝 v43–v47、接受 v48 并归一化 `eforge` 段（`src/eforge/state.ts`）。
- `StartMenu` 改为 Eforge：标题/副标题/项目说明、去掉云存档与下载入口、新局走 `createEforgeInitialState()`、新局页去掉速通模式；`index.html` 标题改「集成工造 Eforge」。
- 脚本：`npm run check:eforge`（tsc + vitest src/eforge src/game/eforge + `scripts/check-eforge.mjs` 静态门）、`npm run test:upstream:core`（8 个上游核心测试文件）。

**证据**
- `npm run check:eforge` → tsc 通过；2 files / 7 tests passed；`check:eforge 通过`。
- `npm run test:upstream:core` → 8 files / 371 tests passed。
- 全量 `vitest run --maxWorkers=4` → 442 passed / 19 skipped（462 files），3931 passed（+6 新测），1 failed 为上游 `mods.test.ts` 断言模板 `formatVersion === 5`，已通过保留 `MOD_FORMAT_VERSION = 5`、另设 v6 常量修正；修正后 `mods.test.ts` + `m1.test.ts` 11 passed。
- 新测 `src/eforge/m1.test.ts`：bootstrap/可见目录/幂等/新局 v48/旧档拒绝/存档往返保留 `eforge.region`（含 `acc`）。

**下一步**：M2 核心、辖区、电力与基地画布骨架（`zone.ts`、`power.ts`、`region.ts` 骨架、`BaseSwitcher`）。
