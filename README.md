# 集成工造 · Eforge

> 《集成工造》是 **DSPONLINE** 的一个分支版本，聚焦「eforge 独占内容包」的单机玩法：
> 290 项物品、22 种设备、160 条配方、20 个科技节点，全部计算在本机完成，不依赖任何服务器。

**本项目基于 [snowsnow0926/DSPONLINE](https://github.com/snowsnow0926/DSPONLINE)（1.3.19）二次开发。**
上游项目是《戴森球计划》生产流程的 2D 无限画布挂机工厂游戏，本仓库的所有底层引擎、
存档格式、渲染与交互逻辑均来自上游，特此致谢。

---

## 致谢上游

没有上游作者的持续投入，就不会有本项目。

| | |
| --- | --- |
| **上游项目** | [DSPONLINE](https://github.com/snowsnow0926/DSPONLINE) |
| **上游作者** | [@snowsnow0926](https://github.com/snowsnow0926) |
| **上游站点** | https://dsponline.cn/ |
| **基线版本** | 1.3.19 |
| **上游许可证** | [PolyForm Noncommercial License 1.0.0](./LICENSE) |

本仓库**完整保留上游许可证与全部版权声明**。上游 README 已归档为
[README.upstream.md](./README.upstream.md) / [README.upstream.en.md](./README.upstream.en.md)，方便对照。

### 本仓库相对上游改了什么

只做加法，不动上游玩法内核：

- **新增 `eforge.core` 独占内容包**：`src/eforge/content/` 下的物品 / 设备 / 配方 / 科技数据，
  通过 `isEforgeRules()` 在运行时切换规则集，原版玩法仍可在「运营中心 → 内容包」转回。
- **新增 Eforge 专属 UI**：顶部 HUD（基地切换 + 电网读数 + 设备开关）、区域图、工业简报、据点、
  6 步开局引导。样式集中在 `src/styles/eforge-hud.css`。
- **新增桌面发行版**：Electron 封装，便携数据目录（存档只在 exe 同目录 `data/`），
  裁掉云账号 / 云存档 / 排行榜 / 自动更新 / 公开站页 / 管理后台 / PWA / Android 入口。
- **上游契约保持不变**：`npm run test:upstream:core`（8 文件 / 371 tests）是硬门，
  存档字段契约、引擎行为、内容包协议均未改动。

---

## 玩法简介

从一台采矿机、一个协议核心、一条传送带开始，把荒野铺成跨行星的工业网络。

- **无限画布工厂**：React 19 + React Flow，缩放、蓝图、跨行星产线定位，桌面与手机横竖屏均可操作。
- **完整工业生产链**：采矿 → 冶炼 → 制造 → 电力 → 传送带 → 物流 → 科研，实时与离线结算同一套物料规则。
- **eforge 独占内容**：290 项物品、22 种设备、160 条配方、20 个科技节点，含武陵工业、
  气体工业、混天食品与农场线。
- **电网系统**：协议核心组网、发电/需求/供电率实时读数、电力节点覆盖与优先级。
- **区域图**：世界 128×80 格，采集站 / 接入港 / 物流干线 / 电力线分层管理。
- **单机优先**：存档在本地，断网可玩，无账号、无云同步、无遥测。

---

## 运行

### 在线版（浏览器直接玩）

打开 **<https://eforge.pages.dev>** 即玩（PWA，断网可玩）：全部模拟、渲染、存档都在浏览器本机完成，
网页只多做一件事——**综合分排行榜**：分数在本地实时算出，只上传「昵称 + 综合分」，
不传存档、不传设备信息。计分口径与接口见 [docs/eforge/site.md](./docs/eforge/site.md)。

桌面版（Electron）按离线单机定位不带排行榜入口。

### 桌面版（推荐）

从 [Releases](https://github.com/panxian-AI/Eforge/releases) 下载 zip，解压后直接运行 `集成工造.exe`。

- 免安装，存档在 **exe 同目录的 `data/`**，卸载/升级不丢档。
- 不写系统盘：`userData` / `sessionData` / `logs` 全部重定向到便携目录。
- 断网可玩，全部计算在本机。

### 浏览器版（本地构建）

```bash
npm install
npm run dev          # 开发服务器
npm run build:site   # 产出可部署的 dist/（tsc + vite build，不含桌面发布门）
npm run preview      # 预览构建产物
```

浏览器版与桌面版共用同一套渲染层，区别只在桌面版额外裁掉了联网入口（含排行榜入口）。
在线站的排行榜接口在 `functions/` + `worker/leaderboard/`，部署步骤见 [docs/eforge/site.md](./docs/eforge/site.md)。

### 自己打包桌面版

```bash
npm install
npm run pack:eforge        # 产出 release-eforge/eforge-<version>-x64.zip
npm run pack:eforge:nsis   # 追加 NSIS 安装包
npm run smoke:eforge       # 冒烟测试（冷启动、标题、主流程、data 目录）
```

打包缓存全部重定向到仓库内 `.cache/`，不写系统盘。详见 [docs/eforge/desktop.md](./docs/eforge/desktop.md)。

---

## 开发

```bash
npm run check:eforge       # 质量门：tsc + vitest(src/eforge, src/game/eforge) + 静态检查 + Worker 单测
npm run test:upstream:core # 上游契约硬门（8 文件 / 371 tests）
npm run typecheck          # 仅类型检查
```

实现进度与设计取舍见：

- [docs/eforge/PROGRESS.md](./docs/eforge/PROGRESS.md) —— 各里程碑做了什么、证据、下一步
- [docs/eforge/sources.md](./docs/eforge/sources.md) —— 数据来源与版本分布
- [docs/eforge/placeholder-list.md](./docs/eforge/placeholder-list.md) —— 占位项与已知限制
- [docs/eforge/desktop.md](./docs/eforge/desktop.md) —— 桌面版构建与验收口径
- [docs/eforge/site.md](./docs/eforge/site.md) —— 在线站、排行榜接口与部署
- [docs/IMPLEMENTATION-PLAN.md](./docs/IMPLEMENTATION-PLAN.md) —— 总体实施计划

---

## 许可

本仓库沿用上游的 [PolyForm Noncommercial License 1.0.0](./LICENSE)。

源码可以查看、修改并用于**非商业用途**；不允许未经书面授权收费销售、付费托管、
商业集成或用于其他预期商业场景。这是 **source-available（源码公开）**，不是 OSI 意义上的开源软件。

如需商业授权，请同时联系上游作者与本仓库维护者。

## 免责声明

本项目是非官方分支，与《戴森球计划》开发商 **Youthcat Studio** 无关，
也与上游 DSPONLINE 作者无隶属关系。所有游戏内数值、配方与名称的最终解释权归原作品所有。
