# ADR-0001 · 以 DSPONLINE 1.3.19 快照 Fork 为独立分支

- 日期：2026-12-23
- 状态：已接受
- 相关：`docs/IMPLEMENTATION-PLAN.md` §0（D1–D14）、§1.2、§2、§9 M0

## 背景

《集成工造 Eforge》是一款独立的 Windows 桌面工厂游戏：以终末地「集成工业」为玩法蓝本，
需要一套已经验证的确定性模拟引擎、传送带物流、存档/离线结算、无限画布与 Electron 封装。
上游 `snowsnow0926/DSPONLINE` v1.3.19 拥有约 924 个 TS/TSX 源文件、`engine.ts` 1.7 万行、
460 个单测文件，正好覆盖这些通用骨架。

## 决策

1. **Fork + 增量改造，不重写**：把上游快照整仓落到工作区，首个提交为原样基线
   `vendor: DSPONLINE 1.3.19 (a07346d) 非官方分支基线`，之后所有改动都是增量提交。
2. **产品无关**：不做「DSPONLINE 的 DLC」。玩家可见目录/存档/提示只出现 `eforge.core` 内容；
   上游 DSP 内容全部对玩家隐藏，仅作引擎回归夹具。
3. **双模引擎**：`legacy`（未 bootstrap，走上游原逻辑，供上游 460 个测试继续跑）与
   `eforge`（`bootstrapEforgeContent()` 后 `getContentRules().exclusive === true`，玩家实际运行）。
4. **内容走内置内容包** `eforge.core`（格式 v6），不改 `content.ts` 的 80+ 上游物品枚举，
   避免连带改动 `types.ts` 的联合类型与全部上游测试。
5. **基地 = 上游 `PlanetId` 槽位**（`home`/`verdant`/`prairie` 三个已有槽位），不新增 `PlanetId`。
6. **桌面端 JS-only 构建**：本机无 Rust/MSVC，不打包原生宿主；`eforge` 规则下原生权威协商返回
   `unsupported`，统一走 JS Worker。
7. **许可与身份**：保留 `LICENSE` / `NOTICE` / `THIRD_PARTY_NOTICES.md` / `TRADEMARKS.md`；
   新增 `NOTICE-FORK.md`；提交身份只用 `panxian-AI <346913944+panxian-AI@users.noreply.github.com>`。

## 后果

- 正向：直接获得确定性步进、离线结算、存档/快照、蓝图、React Flow 无限画布、Worker 模拟与测试基建；
  上游测试是「没把引擎弄坏」的安全网。
- 负向：`engine.ts` / `App.tsx` 是巨型文件，所有接线必须最小化并集中在 `isEforgeRules()` 门控后；
  内容包单包上限（物品 256 / 建筑 128 / 配方 512 / 科技 256）足够 213 物品 / 51 设备 / 120+ 配方 / 19 科技。
- 仓库根从计划书初稿中的 `E:\2026-12-23-17-02-06` 迁到当前工作区 `E:\2026-12-23-17-48-12`
  （计划书原样复制到 `docs/IMPLEMENTATION-PLAN.md`，内容未改）。
