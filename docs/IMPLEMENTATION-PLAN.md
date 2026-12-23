# 《集成工造 Eforge》实施计划 v0.4

> **独立桌面工厂游戏 · 复刻《明日方舟：终末地》集成工业全特性 · 代码起点为 DSPONLINE**
>
> - 文档版本：**0.4**（2026-12-23，取代 v0.3）：在 v0.3（双层地图嵌合 + 2026-11 最新版本扩表 + 不做滑索 + M0–M11）之上，**把 PATCH-01 v1.1 的三项特性全部内联到本计划原位置**：① **P1-A 生物聚集区 + 生物收集器**（§4.2.1–4.2.9、§4.6 第 18 类）；② **P1-B 混天合成器 `ef_huntian` + 杂项配方域 73 条**（§4.6 第 19 类、§4.7 表 B 与混天配方域、§4.9）；③ **P1-C 零散植物野采点 56 处 / 20 物种**（§4.2.10、§4.6 第 20 类）。规模更新为 **290 种物品、53 种设备设施、120+ 条工业配方 + 73 条混天配方、20 个科技节点、区域图 36 节点 + 56 处野采点**。
> - 数据口径：官方版本更新说明覆盖至《穿越甚大蘑境与你相逢》（2026-11-25）；物品/配方名称以官方社区 wiki（森空岛）与华法琳 wiki、bilibili wiki、endfieldtools 交叉校对，**每条带版本与来源标注**；简易制作 73 条来自 warfarin.wiki 90 个物品页原文（§3.21.1 / §3.21.2）。
> - 上游代码基线：`snowsnow0926/DSPONLINE` v1.3.19，commit `a07346d3f3714707f25150d52dfa84014a3b9092`（2026-12-07）；本机快照 `E:\tools\ref\DSPONLINE`
> - 目标读者：实施本项目的编码 AI / 人类开发者
> - 用法：先读下面的「开工索引」与 §0、§1；做里程碑时读 §2（代码地图）+ 对应章节 + §9 里程碑卡片；附录 D 是可粘贴给 AI 的交接提示词
> - **补丁**：`docs/PATCH-01.md`（v1.1）—— P1-A / P1-B / P1-C 三项特性的完整规格与验收用例；**其内容已全部内联进本计划**，两文档冲突时以补丁为准并在 `docs/eforge/PROGRESS.md` 记录

---

## 开工索引（先读这一节）

- **当前里程碑：M3（区域图一期）**；做完 M3 再做 M4。一次只做一个里程碑（§9 工作协议）。
- **必读文件**（均在 `docs/` 下）：

| 文件 | 是什么 | 什么时候读 |
| --- | --- | --- |
| `docs/IMPLEMENTATION-PLAN.md`（本文，v0.4） | **唯一规范源**：三项补丁特性已写入对应章节（§4.2、§4.6、§4.7、§4.9、§8.1、§9） | 全程 |
| `docs/PATCH-01.md`（v1.1） | 三项特性的完整规格 + 验收用例（内联来源） | M3 读 §1 P1-A、§3 P1-C、§7 附录；M4 读 §2 P1-B |
| `docs/RECIPES.md` | 全量配方（§3.21.1 药剂 / 杂项 17 条、§3.21.2 食品 50 条 + 简易粉末 6 条；§5 订正表） | M4 / 校对时 |
| `docs/data/recipes.json` | 机器可读配方：`facilities` / `recipes` / `simpleRecipes`(17) / `simpleFoodRecipes`(50) / `simplePowderRecipes`(6) | M4 生成脚本读取（**仅构建期**） |
| `docs/data/simple_recipes_food.json` | 食品 + 简易粉末抽取版（56 行） | M4 核对用 |

- **M3 要做的两块新内容**（已内联，按 §9 M3 卡片执行）：
  1. **P1-A 生物聚集区 + 生物收集器**：§4.2.1（节点 30 → 36）、§4.2.2（`ef_bio_collector`、23 项野获白名单 + 2 项小虫、4 个区域 20 格循环槽位掉落表、`buffers` 顺序阻塞）、§4.2.3（干线取 `buffers[itemId]`）、§4.2.6 a 步、§4.2.7（`buffers?` / `slotIndex?`）、§4.2.8（聚集区面板 / 图标 / 建链）、§4.2.9（F1–F10）、§4.6 第 18 类 25 项、§4.7 表 A（9 种）、§8.1 第 9 条（A1）。
  2. **P1-C 零散植物野采点**：§4.2.10（`FORAGE_SPECIES` 20 种、`FORAGE_SPOTS` 56 处、`forage?` 存档、d 步倒计时、`harvestForageSpot` / `harvestAllReadyForage`、`ForagePanel`、W1–W8）、§4.6 第 20 类 6 项、§8.1 第 12 条（A4）。
- **M4 才做（先只预留接口与数据，不要提前动手）**：P1-B 混天合成器 `ef_huntian` + 杂项配方域 **73 条** + 第 19 类食品 50 项（§4.7 混天 / 杂项配方域、§4.9 `ef_t_huntian`、§8.1 第 10–11 条 A2 / A3）。
- **给另一个会话可直接粘贴的开工语**（完整版见附录 D）：

```text
仓库 E:\2026-12-23-17-02-06，《集成工造 Eforge》。先读 docs/IMPLEMENTATION-PLAN.md 的「开工索引」、§0、§9 的 M3 卡片，
再把 M3 卡片里点到的 §4.2（含 4.2.10 野采点）、§4.6、§4.7 表 A、§8.1 读完；配方与数据在 docs/RECIPES.md、docs/data/recipes.json、docs/data/simple_recipes_food.json。
P1-A（生物聚集区 + 生物收集器）和 P1-C（零散植物野采点）的规格已经内联在主计划里，同规格的完整验收用例在 docs/PATCH-01.md §1 / §3。
从 M3 开始做；做完一项就跑 npm run check:eforge，进度写 docs/eforge/PROGRESS.md；提交身份 panxian-AI。
```

---

## 0. 一页总览（TL;DR）

**这是什么**：一款**独立的 Windows 桌面工厂游戏**《集成工造》（代号 `eforge`），不是 DSPONLINE 的 DLC、也不与它共享玩法、内容与品牌；只是**以 DSPONLINE 的源码为起点**，复用其成熟骨架（React Flow 无限画布、`BeltConnection` 传送带物流、模拟 Worker/离线结算/存档/蓝图、Electron 封装、测试基建），然后把**内容、规则、界面、美术全部换成终末地「集成工业系统」**：

| 支柱 | 内容 | 章节 |
| --- | --- | --- |
| 双层地图嵌合 | **区域图（有限，资源链接图）**：矿点/液气泉/地热口/**生物聚集区**/据点/基地节点（36 个）+ **56 处零散植物野采点**（非节点），玩家建采集站（含**生物收集器**）+ 物流干线 + 电力线，把资源“接”进基地；**基地画布（无限大小，每个基地一张）**：上游无限画布工厂，做全部合成/环境/仓储/电力。两图靠 ①基地节点↔基地画布 ②物流干线↔基地内的「接入港 `ef_gate`」实体 ③电力线↔基地电网 ④仓库账户 ⑤简报聚合 嵌合 | §3.5、§4.1–4.2、§4.2.10 |
| 合成物品 | **290 种物品（20 类）**：4 矿 + 4 天然液气 + 19 作物/19 种子 + 24 粉末 + 25 精炼中间体 + 19 液气中间体 + 7 空容器 + 24 灌装容器 + 10 零件 + 4 元件 + 7 装备原件 + 6 电池 + 25 药剂成品 + 7 食品中间体 + 3 研究数据 + **25 生物野获**（第 18 类）+ **46 混天制品**（第 19 类食品，另 4 项与第 15 类同物复用）+ **6 野采原生植物**（第 20 类） | §4.6 |
| 合成工序 | **53 种设备/设施、120+ 条工业配方 + 73 条混天配方**：精炼炉5kW、粉碎机5、配件机20、塑形机10、研磨机50、封装机20、灌装机20、装备原件机10、采种机10、种植机20、天有洪炉50、反应池50、扩容反应池、提纯机、气体反应炉、液气/固气转化机、气体散布机、废料处理机、平衡炉、明晦炉/分影明晦炉、**生物收集器 10、混天合成器 15**… | §4.7 |
| 合成环境 | 新子系统「环境场」：酸气氛围等因子，气体散布机耗酸气产生覆盖圆域，配方声明环境需求，不满足即停并给出可读原因；两级需求靠圆域叠加 | §4.8 |
| 其余终末地基建特性 | 协议核心/次级核心/70×70 集成核心区域（画布无限、辖区局部）、热能池/地热/供电桩/中继器/息壤供电/缺电按比例、水驱矿机/二型耐酸水泵/气体收集泵、传送带/分流器/汇流器/物品准入口、管道/管道准入口/暗管/多口暗管、仓储与存取线/储液罐/储气罐、工业计划科技树、蓝图与批量模式、工业简报与智能提示、据点/调度券/地区建设、重建供应端口 | §1.3 特性矩阵、§4 |
| 明确不做 | **滑索（用户点名不要）**、共享设备/留言信标、战斗塔、装饰物、田块（并入种植机）、3D/探索/角色 | §1.3 #34–35、§4.13 |
| 桌面应用 | 重命名/换标/去云去排行榜，便携数据目录（不写 C 盘），绿色 zip + 可选安装包 | §6 |
| 性能 | 双模门控不影响上游测试；新子系统空间索引 + 每步缓存 + 零存档膨胀；区域 phase 独立预算与基准门禁 | §7 |

**用户原话 → 最终解读**：

| 原话 | 最终解读 |
| --- | --- |
| “类似的 DSPONLINE，但更复杂，性能优化” | 用 DSPONLINE 的代码底座；复杂度来自终末地合成体系与环境场；性能靠架构与门禁 |
| “搞一个电脑应用程序” | 独立 Windows 桌面应用（Electron） |
| “传送带，和场地大小还是原来项目” | 传送带模型（`BeltConnection`：单物品带、lanes、priority、堆叠）与场地规模（无限画布/星球尺度）**沿用上游**，不改 |
| “可以使用这个原项目的代码” | 直接 Fork 上游快照作起点，保留 `LICENSE`/`NOTICE`，改名为非官方独立分支 |
| “这个可以和原项目无关” | **不做“DSPONLINE 的 DLC”**：没有本体/DLC 双入口、不兼容本体存档与内容；DSP 遗留内容全部对玩家隐藏，仅作引擎回归夹具 |
| “复刻终末地的基建合成部分 / 所有与终末地相关的特性” | 把**终末地集成工业 + 地区建设相关的全部特性**纳入（§1.3 的 35 项矩阵，P0/P1/P2 分级）；非基建玩法（战斗/探索/角色养成/剧情）不做，见 §1.4 |
| “作为可以独立体验的 DLC”（已被上一条修正） | 独立完整游戏，开箱即玩，不依赖任何前作 |
| “两个图嵌合，一个是资源链接的，一个是内部基地的，基地的图还是无限大小的” | **双层地图**（§3.5、§4.3）：外层「区域图」是有限的资源链接图（资源点/基地/据点 + 采集站 + 物流干线 + 电力线），内层「基地画布」每个基地一张、**无限大小**（沿用上游无限画布）；两图通过「接入港 `ef_gate`」实体、基地电网和仓库**嵌合** |
| “物品没有这么少，你再看看比较新的 / 或者看看有没有官方的” | 旧表只覆盖四号谷地；按官方版本更新说明 + 官方社区 wiki（森空岛）+ 华法琳/bilibili wiki/endfieldtools 扩充到 **2026-11 最新版本**（武陵二期/三期、气体、阵列/明晦、重建禁区），并在 v0.4 扩到**物品 290 种 / 设备 53 种 / 120+ 条工业配方 + 73 条混天配方 / 20 科技节点**（§4.6–4.7），逐条标版本与来源 |
| “滑索不用” | 明确不做滑索（也不做共享设备/留言信标等探索向设施）；滑索只作为“终末地非基建特性”留在矩阵里标 — |
| “主要是动物，因为植物可以通过采种和种植” | 生物聚集区只收**动物**（23 项野获 + 野外小虫 2 项，§4.2.2）；植物 / 菌类走采种 + 种植（§4.7 表 8）与零散植物野采点（§4.2.10）；不纳入 13 项 |
| “有一些不能集成工业的话加一种机器叫混天合成器” | 基地设备 `ef_huntian` 混天合成器（3×3、15 kW、4 通用输入 + 1 输出）+ 杂项配方域 `misc` 73 条（§4.7）；仅混天可用 `misc`，工业机器不受影响 |
| “在资源图可以看到零散的植物供采集” | 区域图散布 **56 处零散植物野采点 / 20 物种**（非节点、不建站不通电、点击采集直接入收纳基地核心仓库、整数倒计时再生、不欠账）（§4.2.10） |

**关键决策（已定）**：

| 编号 | 决策 | 理由 |
| --- | --- | --- |
| D1 | Fork + 增量改造，不重写 | 上游 924 个 TS/TSX、`engine.ts` 1.7 万行、460 个单测文件；重写等于放弃已验证的确定性/存档/离线/画布体系 |
| D2 | **双模引擎**：`legacy` 模式（上游规则，仅测试用）与 `eforge` 模式（玩家实际运行）；新子系统只在 eforge 模式接管 | 上游 460 个测试文件仍全绿；玩家只看到 Eforge |
| D3 | 内容走**内置内容包** `eforge.core`（格式 v6）+ 集中目录视图 `catalogView` 只显 Eforge 内容 | 不改 `content.ts` 的 80+ DSP 物品枚举（会连带炸掉 `types.ts` 联合类型与全部测试） |
| D4 | 合成环境不新增存档字段 | 环境等级是「活跃发射器 + 配方定义 + 星球基线」的纯函数；发射器是普通实体 |
| D5 | 桌面端默认 **JS-only 构建**，不依赖 Rust 原生宿主 | 本机无 Rust/MSVC；上游 `desktop/main.cjs` 原生宿主缺失时自动降级（`nativeHostState.available=false`）；eforge 规则本就阻止原生权威（D6） |
| D6 | DLC/eforge 规则下原生 Rust 核心返回 `unsupported`，走 JS Worker | 上游已有“scripted 内容包阻止原生权威”的先例；避免双端实现 |
| D7 | 传送带/管道坚持**单物品类型**（上游 `BeltConnection.itemId`） | 终末地“多物品共线+准入口筛”在上游是“一带一物 + 分流器”；“准入口”的过滤语义由选带物品承担，**限速语义**做成限流阀（6/min 档） |
| D8 | 数值以公开资料为准并标 `source`；资料缺失处用 `⚠️占位` 并集中列清单 | 复刻可信度；占位可追踪、可替换 |
| D9 | **基地 = 上游行星画布槽位**：复用 `PlanetId` 已有的 3 个槽位当基地画布（`home`=主基地、`verdant`=前哨一号、`prairie`=前哨二号；eforge 模式下以基地名显示，其余 19 个 legacy 星球不生成/不展示）；基地所有实体仍是上游 `entities`/`belts` 数组里带 `planetId` 的普通实体 | 零成本获得“基地图无限大小”；不改 `PlanetId` 联合类型；上游多星球模拟、存档、离线结算、视口记录直接复用 |
| D10 | **采集搬到区域图**：矿点/泉/地热口不再出现在基地画布；采矿机/水泵/集气泵/地热站是区域图资源点上的“野外采集站”；基地画布只做加工、仓储、电力、环境与物流 | 两层各有明确职责；基地画布更聚焦“合成工序”；也符合终末地“设备在野外、产线在核心区”的体验 |
| D11 | **区域链接是“限容、单物品、瞬时”的干线**：物流干线每档固定容量（120/240/480 每分钟），不做在途延迟模拟（延迟只做 UI 估算）；单条链接只运一种物品（与传送带同模型）；电力线按 kW 容量与基地电网耦合 | 确定性、存档小、每步 O(链接数)；避免再做一套带子/在途队列 |
| D12 | **基地画布无限、可建区局部**：画布无边界与坐标上限；「集成核心区域」= 每座核心（协议核心/次级核心）周围 70×70 格的可建造辖区，可在无限画布上放多座核心，辖区可拼接；**区域图是有限的**（128×80 格，节点坐标写死在内容数据里） | 同时满足“场地大小沿用原项目（无限画布）”与终末地“集成核心区域” |
| D13 | **物品范围 = 可生产/可流通的工业物品 + 混天制品 + 野获 / 野采植物**（290 种，§4.6）；动物掉落由区域图**生物聚集区**产出（第 18 类）；植物 / 菌类由**采种 + 种植**与**区域图零散野采点**产出（第 20 类 + 作物表）；食品由**混天合成器**产出（第 19 类）；培养素材、礼物、武器、基质、任务物品、人形 / 构装类掉落、P2 敌怪 / 精英掉落（待补）不做；田块并入种植机配方，战斗塔 / 装饰 / 滑索不做 | 聚焦集成工业及与其直接衔接的混天 / 野采闭环 |
| D14 | **版本基线 = 2026-11-25《穿越甚大蘑境与你相逢》**；官方只公布“新增了什么”，具体数值以社区 wiki（森空岛/华法琳/bilibili/endfieldtools）为准，没把握的标 `⚠️占位`，P2 的明晦/阵列/气体反应配方允许先用占位跑通系统 | 官方信息与社区数据分层标注，可校对可替换 |
| D15 | **「简易制作」类无设施配方统一归混天合成器 `ef_huntian`**：配方域 `domain: "industry" \| "misc"`（`misc` 仅 `ef_huntian` 可用）；73 条 misc = 药剂 / 杂项 17 + 食品 50 + 简易粉末 6，统一 2s/批 `⚠️`；数据由构建脚本从 `docs/data/recipes.json` 生成 `content/huntian.ts` | 这类配方在规范里没有生产设施，单独成域可保持工业机器配方干净，且一条脚本可复现 |

---

## 1. 定位、边界与特性矩阵

### 1.1 产品定位

- 名称：**《集成工造》 / Eforge Works**（工作名；不得含“终末地/明日方舟/DSP/戴森球”字样），`appId: com.panxian.eforge`，仓库 `eforge`。
- 形态：Windows 桌面应用（Electron 43，复用上游 `desktop/`）；单机、离线可玩；无账号、无云、无排行榜、无内购。
- 一句话体验：**在区域图上用“资源链接”把矿点、酸湖、气泉接到基地，再进入每个基地无限大小的画布，用终末地的设备与配方把原料一步步合成成电池、药剂、装备原件，并用酸气氛围等环境约束把产线“养”起来。**
- 与 DSPONLINE 的关系：**代码同源，产品无关**。对玩家而言不存在 DSPONLINE；对开发者而言 `eforge` 是 `DSPONLINE@1.3.19` 的非官方非商业分支（`NOTICE-FORK.md` 写明）。

### 1.2 上游代码资产处置表

| 上游资产 | 处置 | 说明 |
| --- | --- | --- |
| `engine.ts` 模拟主循环、确定性步进、`advanceSimulationSession`、离线结算、纯挂机/时间扭曲 | **保留**，按 §5 打补丁（C2–C6） | 新子系统只在 eforge 模式接入 |
| `BeltConnection` 传送带、分拣器、`splitter_4way`（kind `splitter`，`distributionMode: balanced/priority`）、核心端口/仓储端口 | **保留并重命名/重配为终末地语义** | 传送带 30/min 基准不变；分流器=上游 splitter；汇流器=一个端口接多路来源 |
| `saveFileCodec`、`storage.ts`、快照/恢复/读写租约、chunked journal | **保留**；存档升 **v48**（新增 `eforge` 段） | 旧版本存档（含上游 v47）一律不读，提示“不属于本作” |
| 蓝图捕获/导入导出/批量队列 | **保留** + 增加分享码与批量模式 UI（C8） | 上游蓝图是 JSON/文件；分享码 = 压缩+base58+校验 |
| 内容表（DSP 物品/建筑/配方/科技/星球/戴森/量子/空间站/远征/成就/战役） | **对玩家隐藏**，仅作引擎测试夹具 | `catalogView` 永远只显 `eforge.core`；新开局不引用任何 legacy id |
| 云/账号/排行榜/管理后台/公开页/自动更新/PWA/Android | **裁掉入口**（模块保留不删） | 不初始化、不请求、不打进构建 |
| `App.tsx`（2.5 万行）与 72 个组件 | 保留壳；**新增/重写**关键面板见 §3.3 | 文案全面替换为 Eforge 词条 |
| 测试基建（vitest 460 文件 / Playwright 126 spec / desktop 71 测试 / 性能夹具） | **保留并扩展** | 上游全量测试是“没把引擎弄坏”的安全网 |
| `desktop/` Electron 主进程与 electron-builder 配置 | **保留**，重品牌 + 便携数据目录 + JS-only 打包（§6） | `npm run build:desktop` 依赖 cargo，fork 改用 `scripts/pack-eforge.mjs` |
| 许可 | `LICENSE`、`NOTICE`、`THIRD_PARTY_NOTICES.md` 原样保留 + `NOTICE-FORK.md` | PolyForm Noncommercial 1.0.0：仅非商业；须换名换标；见 §1.5 |

### 1.3 终末地特性矩阵（“所有与终末地相关的特性”——基建/地区建设口径）

优先级：**P0** = 首个可玩版本必须；**P1** = 完整体验应有；**P2** = 延后/可选；**—** = 明确不复刻。

| # | 终末地特性 | 终末地做法（资料，含版本） | 本作实现方式 | 代码落点 | 级别 |
| --- | --- | --- | --- | --- | --- |
| 1 | 协议核心 | 基地中心；初始 200 供电；6 个原料输出口 + 14 个成品输入口；核心仓库；总线端口 | `ef_core` 建筑（5×5 格），发电 200 kW、覆盖 24 格；6 出 14 入端口；核心仓库=该基地托盘 | `eforge/core.ts` + 复用托盘/端口 | P0 |
| 2 | 次级核心 | 2 座/区域，扩展可建区域与端口；1.5 起「旧水坝」开放次级核心部署 | `ef_secondary_core`（可建 2 座）：新增 70×70 辖区 + 4 出 6 入（`⚠️`） | 同上 | P1 |
| 3 | 集成核心区域 | 核心周围 70×70 格内可建造；1.1 起“设备制造不受区域限制”（地图任意位置可造设备） | **基地画布无限大小、无边界**；可建区 = 各核心辖区（70×70 格）并集，可在无限画布上放多座核心拼接/分散；基地内放置/蓝图/批量移动统一走 `isBuildable`；区域图上建采集站/链接不受辖区限制 | `eforge/zone.ts` + 上游无限画布 | P0 |
| 4 | 热能池 | 烧源矿 50 kW / 电池 220、420、1100、1600 kW | 发电机建筑 + `fuels` 表（§4.7 表 11） | C2 + 数据 | P0 |
| 5 | 地热发电站 | 地热口建站，高发电 | **区域图**地热口节点上建 `ef_geothermal`，经电力线并入基地电网（`⚠️` 300 kW 占位） | C2 + C10 | P0 |
| 6 | 供电桩 | 无线供电半径；研究后 30 m 短距电力运输 | `ef_pole`：覆盖半径 12 格、连线半径 50 格（`⚠️` 按格数折算） | C2 | P0 |
| 7 | 中继器 | 链式输电，保持不断开 100 m（1.1 由 90→100 m） | `ef_relay`：连线半径 100 格，范围内自动相连成链 | C2 | P0 |
| 8 | 息壤供电桩/中继器 | 自动连接 80 m 内全部息壤电力设备，小范围供电 | 科技解锁的自动连线变体（连 80 格内节点） | C2 | P1 |
| 9 | 缺电按比例 | 发电 < 耗电 → 设备按比例降速；可手动关设备省电 | 电网 `factor = min(1, supply/demand)`；优先级 1/2/3；**区域外送负载按优先级 3 参与分配** | `eforge/power.ts` | P0 |
| 10 | 电驱矿机 / 二型电驱矿机 | 20/min，5 / 10 kW，矿点等级影响（设备图鉴） | **区域图采集站** `ef_miner` / `ef_miner2`（放在矿点上），20/min × 纯度（1×/2×） | C10 + 数据 | P0 |
| 11 | 便携源石矿机 | 源矿 20/min，源矿自供能（设备图鉴） | 区域图采集站，0 kW，仅源矿 | C10 + 数据 | P1 |
| 12 | 水泵 / 二型耐酸水泵 / 气体收集泵 | 水泵抽清水；二型耐酸水泵抽沉积酸（1.2 春晓时）；气体收集泵采惰气/息壤气（1.3 向渊行） | 区域图液/气泉采集站 `ef_pump` / `ef_pump2` / `ef_gas_pump`，20/min | C10 + 数据 | P0/P1 |
| 13 | 水驱矿机 | 1.1 新增：用清水自供能，开采赤铜矿等多种矿物 | 区域图采集站 `ef_miner_water`：0 kW，采赤铜矿（简化：不消耗清水，标注偏差） | C10 + 数据 | P1 |
| 14 | 电驱模块 | 矿机 +50% 效率、耗电 ×2 | 采集站/建筑 `module` 开关（先矿机，后推广） | `eforge/modules.ts` | P1 |
| 15 | 传送带 | 30/min；1.1 起有高速带 | 上游 `BeltConnection` 原样；Mk.I 30/min，高速带 Mk.II 60/min | 不改 | P0 |
| 16 | 分流器 / 管道分流器 | 1 进 3 出轮转；管道最多 3 分支 | 上游 `splitter_4way` 改名“分流器”（`balanced/priority`）；管道分流器同款流体版 | 复用 + C3 | P0/P1 |
| 17 | 汇流器 / 管道汇流器 | 3 进 1 出 | 一个目标端口允许多条来源带/管（上游 `targetToBelts`）；不新增实体 | 复用 | P0 |
| 18 | 物品准入口 / 管道准入口 | 过滤物品 + 限速（6/min 档）；1.5 起可直接吸附在设备端口 | 过滤=带子选物品（D7）；限速=`rateLimitPerMin`（6 的倍数）；M10 做“端口吸附”交互 | C3 | P1 |
| 19 | 物流桥 / 管道桥 | 两条带/管交叉互不干扰 | **不实现**：画布线路交叉天然不互通（§4.13） | — | — |
| 20 | 仓储存取线 | 取货口/存货口/协议储存箱/储液罐/储气罐/存取线源桩+基段（武陵） | `ef_loader` / `ef_unloader` / `ef_protocol_box` / `ef_tank` / `ef_gas_tank`；存取线源桩+基段 P1 | C3 + 数据 | P0/P1 |
| 21 | 管道 / 暗管 / 多口暗管 | 管道 120/min；1.1 暗管（直线 300 m）；1.2 多口暗管 | `PipeConnection` 流体边；`tunnel` 标记暗管（P1）；多口=一进多出暗管端（P1） | C3 `eforge/pipes.ts` | P0/P1 |
| 22 | **区域图 + 资源链接（原创）** | 原作对应“在开放世界地图上把矿点/泉/地热口用传送带/管道/电线接回核心区”的抽象；用户要求做成“资源链接图” | 有限区域图（128×80 格）：矿点/液气泉/地热口/**生物聚集区**/基地/据点节点（36 个）+ **56 处零散植物野采点**（非节点，§4.2.10）；玩家建 **采集站**（含**生物收集器** `ef_bio_collector`）+ **物流干线**（单物品、限容 120/240/480 每分钟）+ **电力线**（100/300/600 kW） | `eforge/region.ts` + `RegionMapView` + `ForagePanel`（C10） | P0 |
| 23 | **接入港 `ef_gate`（原创嵌合点）** | 区域链接在基地内部的实体端点（用户“两图嵌合”的落点） | 基地画布 3×3 建筑：绑定 1 条入港干线（+P1 1 条出港）；入港缓冲 4 槽×50；4 出 2 入端口接传送带；删港前必须解绑链接 | C10 + 复用仓储口逻辑 | P0 |
| 24 | 多基地 / 前哨基地 | 多地区、次级核心部署、多据点 | 最多 3 个基地（各 = 一张无限画布 = 上游 planet 容器）；前哨基地由科技/地区等级解锁；基地↔基地 物流干线/电力线 P1 | C10 + C11 | P1 |
| 25 | 合成设备与配方 | 53 种设备设施、120+ 条工业配方 + 73 条混天配方（含 1.1 武陵二期 / 1.2 三期 / 1.3 气体 / 1.5 阵列明晦，见 §4.7） | 全部数据化；`recipePolicies` 白名单收紧 + 配方域 `domain`（C12） | 数据 + `recipePolicies` | P0/P1 |
| 26 | 合成环境（酸气氛围） | 气体散布机耗酸气，灼铜等需酸气氛围（TapTap 实测） | 环境场子系统（§4.8） | C4 `eforge/environment.ts` | P0 |
| 27 | 科技 / 工业计划 | 基础工业计划 + 武陵工业一~五期（含气体、阵列模式）；工业点数/采录桩 | 20 节点科技树（§4.9）消耗 3 种研究数据；研发站产数据；系统蓝图随科技赠送 | C6 + 数据 | P0/P1 |
| 28 | 蓝图 / 批量模式 | 系统蓝图、我的蓝图、分享码；批量移动/复制/收纳 | 上游蓝图 + 分享码（`EFB1.`）+ 批量工具栏；**含接入港的蓝图**粘贴出的接入港默认不绑定链接，粘贴后提示去区域图绑定（§4.10） | C8 | P0 |
| 29 | 工业简报 / 智能提示 | 理论/实际产出、消耗、原料收支；异常推荐解决方案 | 工业简报面板（总览 + **区域页**）+ 检视器智能提示（缺电/缺料/堵塞/缺环境/链接满/未通电采集站） | C7 | P0 |
| 30 | 据点 / 地区建设 | 据点订单→地区调度券→建设值/等级→商店 | `eforge.outposts` + 面板：订单槽、交付扣基地仓库、调度券、建设值、等级解锁、商店 | C9 | P1 |
| 31 | 仓储节点 / 物资调度 | 运送委托/低买高卖 | 简化为“每日运送委托”：交付物品换调度券（并入 #30） | C9 | P2 |
| 32 | 重建供应端口 / 重建禁区 | 1.5 新增：输入重建物资（铜封明壤元件/赤铜耐压罐/分离芯等）推动重建阶段 | 基地内 `ef_rebuild_port` 建筑：吞重建物资 → 建设值/阶段奖励 | C9 + 数据 | P2 |
| 33 | 模拟空间（教学关） | 独立小关教学并给系统蓝图 | 3 个引导关卡（复用 `OnboardingCoach`） | 可选 | P2 |
| 34 | 滑索 / 共享设备 / 留言信标 / 战斗塔 / 装饰 / 田块 | 探索、共享、战斗辅助、装饰、户外种植 | **不做**：滑索用户明确不要；共享/战斗/装饰与工厂经营无关；田块种植并入种植机配方（§4.13） | — | — |
| 35 | 战斗 / 探索 / 角色 / 剧情 / 抽卡 | 非基建玩法 | 不做——本作定位为工厂经营桌面游戏 | — | — |
| 36 | **混天合成器（原创，补「简易制作」类配方）** | 原作的药剂 / 食品 / 杂项只有物品页「简易制作」配方，没有生产设施 | 基地设备 `ef_huntian`（3×3、15 kW、4 通用输入 + 1 输出、`assembler` family、科技 `ef_t_huntian`）；配方域 `domain: "misc"` 仅它可用；73 条 misc 配方（药剂 / 杂项 17 + 食品 50 + 简易粉末 6） | `eforge/huntian.ts` + `content/huntian.ts`（脚本生成） | P1（M4） |

> 口径说明：用户要求“所有与终末地相关的特性”，本表按**集成工业 + 地区建设**完整覆盖（1–33 项）；34–35 属于探索/战斗/养成等非工厂玩法，明确不纳入（滑索按用户要求点名不要）。第 22–24、36 项是为“双层地图嵌合”（用户设计）与“简易制作类配方”新增的原创结构：第 22 项承载终末地“野外采集 → 运回基地”的循环（含生物聚集区与零散野采点），第 36 项承载无设施配方（混天合成器）。

### 1.4 非目标

- 3D、网格化摆放/朝向/占地（画布自由坐标 + 节点端口；辖区按 70×70 格矩形校验、区域图按 128×80 格坐标，仅这两处用格）；
- 排队式混物流传送带（坚持单物品带，见 D7）；
- 区域图上的在途延迟模拟（物流干线瞬时、限容；延迟只做 UI 估算，见 D11）；
- 滑索、共享设备、留言信标、战斗塔、装饰物、田块（滑索用户明确不要；田块并入种植机）；
- 人形 / 构装类掉落、P2 敌怪 / 精英掉落（待补）、培养素材、礼物、武器、基质、任务物品等非工业物品（D13）；无「简易制作」表的 10 种餐馆饮品等未入表料理不做；
- 云存档、账号、排行榜、联机、自动更新、移动端；
- 战斗/探索/角色/剧情/抽卡；
- 原生 Rust 核心的 eforge 规则实现（M11 可选）；
- 用户自定义 Mod 作者工具链（上游内容包编辑器保留代码但不暴露入口）。

### 1.5 许可与品牌合规（必读）

- 上游 `LICENSE` = **PolyForm Noncommercial License 1.0.0**（Required Notice: Copyright 2026 snowsnow0926）；允许修改与非商业使用/分发，**禁止**销售、付费托管、商业集成；衍生作品沿用该许可并保留 `LICENSE`、`NOTICE`、`THIRD_PARTY_NOTICES.md`；
- `TRADEMARKS.md`：修改版公开分发必须用**不同名称与 Logo**并标注“非官方分支”；不得使用官方域名/相似域名/签名/更新渠道/账号入口；`COMMUNITY_BUILDS.md`：社区构建默认禁用云 API 与自动更新；
- 本作是对《明日方舟：终末地》集成工业玩法的**非商业同人复刻**，物品/设备/科技名称仅用于描述玩法；产品名不得含“终末地、明日方舟、DSP、戴森球”字样；
- 新增 `NOTICE-FORK.md` 写明上述关系；仓库提交身份：`panxian-AI <346913944+panxian-AI@users.noreply.github.com>`。

---

## 2. 上游代码地图（基线 1.3.19，文件:行号锚点）

| 关注点 | 位置 | 说明 |
| --- | --- | --- |
| 技术栈 | `package.json` | React 19.2、`@xyflow/react` 12.9、Vite 8、TS ~6.0、Vitest 4、Playwright 1.61、Electron 43.8、electron-builder 26；`npm run dev`（Vite :4318） |
| 规模 | `src/` 924 个 TS/TSX；`src/game/` 713 文件（非测试 321）约 20.2 万行；`App.tsx` 25,145；`engine.ts` 16,860；`storage.ts` 5,173；`content.ts` 1,841；`types.ts` 1,754；测试 460 + 126 e2e + 71 desktop | 改动前先跑基线（§9 M0） |
| 内容表 | `src/game/content.ts`：`PLANETS`(24)、`ITEMS`(253)、`BUILDINGS`(369，含 `splitter_4way` 537)、`RECIPES`(569，支持多输出)、`CONSTRUCTION`(776)、`TECHNOLOGIES`(893)、`FUEL_ENERGY_MJ`(1700)、`getConstructionCatalogIds()`(852)、`getRecipesForBuilding()`(731) | legacy 夹具；玩家不可见 |
| 类型 | `src/game/types.ts`：`ItemDefinition`(814)、`RecipeDefinition`(853)、`BuildingDefinition`(867，`family` / `scripted` / `capabilities` / `powerDemandKw` / `inputs` / `outputs`)、`FactoryEntity`(923，`inputs/outputs/progress/utilization/powerFactor/recipeId/distributionMode/routingCursor`)、`BeltConnection`(1015，`itemId/lanes/tier/sorterTier/priority/stackSize`)、`GameState`(1690，v43–47；`entities`/`belts` 是**全星球扁平数组**，实体带 `planetId`；`activePlanetId`、`planetTrays`、`planetViewports`、`planetMetrics` 按星球分组)、`PlanetId`(13，闭合联合 22 个 id) | 新字段加在可选位置；基地复用 `home`/`verdant`/`prairie` 三个 PlanetId 槽位（D9） |
| 引擎 | `src/game/engine.ts`：`createInitialState`(631)、`runPlanetSimulationPhase`(7314，**每步主入口，新子系统接线处**)、`prepareSimulationStep`(7485)、`completeSimulationStep`(7539)、`advanceSimulationSession`(8286)、`advanceSimulation`(8370)、`createPersistentSimulationRuntime`(8453)、`advancePersistentSimulationRuntime`(8479)、`getRecipeSpeedMultiplier`(890)、`getEntityCycleRatePerSimulationSecond`(12251)；分流轮转 `routingCursor`(约 5198–5344)；电力因子 `getEntityPowerFactor`(1439) | 只做“最小接线” |
| 模拟 Worker | `src/game/simulation.worker.ts`、`multicoreSimulation.ts` | 持有 `PersistentSimulationRuntime`；`advancePersistentSimulationRuntimeMulticore` 可选多核 |
| 内容规则 | `src/game/contentRules.ts`（`ContentRules`、`setContentRules` 递增 generation、`EFFECT_KEYS`）、`mods.ts`（`MOD_FORMAT_VERSION = 5`）、`contentPacks.ts`、`contentRulesValidation.ts` | 内置包 v6 扩展点 |
| 科技 | `content.ts:893`、`engine.ts:869 remainingResearchCosts`、`matrix_lab` 的 `matrix_research` 配方 | 研究货币泛化点（C6） |
| 存档/离线 | `storage.ts`、`saveFileCodec.ts`、`save-field-contract.*`、`offlineSimulation.ts`、`pureIdleMacro.ts` | 存档 v48 新增 `eforge` 段 |
| 蓝图 | `blueprintExchange.ts`/`blueprintExchangeFile.ts`/`blueprintExchangeLimits.ts`、`ConstructionCenterWorkspace.tsx` | 分享码与批量模式扩展点 |
| 统计/诊断 | `productionStatistics.ts`、`statistics.ts`、`productionRefresh.ts`、`alerts.ts`、`productionManagement.ts`、`recipeGraph.ts` | 工业简报数据基础 |
| 界面 | `App.tsx` + `src/components/`（72 个非测试）：`StartMenu`、`RecipeWorkspace`、`ProductionManagement`、`CatalogPicker`、`TechnologyWorkspace`、`FactoryNodes/FactoryEdges`、`CanvasBeltLayer`、`StationCanvasRenderer`、`CanvasMiniMap`、`CommandPalette`、`StatisticsWorkspace`、`OnboardingCoach`、`TutorialWorkspace`、`BlueprintWorkspace`、`ConstructionCenterWorkspace` 等 | 保留壳，新增 Eforge 面板 |
| 桌面 | `desktop/main.cjs`（原生宿主失败 catch → `available:false` 约 940–1000 行）、`desktop/pack.cjs`（electron-builder 封装 + 强校验）、`package.json → build`（`appId com.dspidle.network`、`productName DSP极简网络`、`extraResources` 指向 `native/target/release/dsp-native-host.exe`）、`desktop/native-host.cjs` | §6 重品牌 + 自写打包脚本 |
| 文档 | `docs/MODDING.md`、`ARCHITECTURE.md`、`GAMEPLAY_SYSTEMS.md`、`PERFORMANCE_*.md`、`CANVAS_PERFORMANCE_REPORT_2026-08-03.md`、`docs/reviews/`(150 篇) | 实施前读 `MODDING.md` 字段表、性能报告口径 |

**运行环境**：本机 Node 22.23.4 / npm 10.9.9（上游 README 要求 Node 24：先试 22；不行则下载 Node 24 便携版到 `E:\tools\node24` 前置 PATH，不写 C 盘）。上游 `git clone` HTTPS 实测被代理重置，改用 codeload tar.gz（已解压到 `E:\tools\ref\DSPONLINE`）。

---

## 3. 总体架构

### 3.1 分层

```
┌──────────────────────── Electron 窗口（渲染进程） ────────────────────────────┐
│ 视图 A：区域图 RegionMapView（Canvas2D，有限 128×80 格）                        │
│   资源点/基地/据点节点、采集站、物流干线、电力线、建链/建站面板、区域简报         │
│ 视图 B：基地画布（上游 React Flow 无限画布，每基地一张；baseId = PlanetId 槽位）  │
│   节点/线路/物品流、环境/辖区/电网 overlay、接入港 ef_gate、批量层、面板          │
│ 顶部切换：[区域图] [基地：主基地 ▾]（M）；HUD/面板（Recipe/Briefing/Tech/…）     │
└──────────▲──────────────────────▲──────────────────┬──────────────────────────┘
  projection / delta / read-model  │                  │ commands（事务化命令）
┌──────────┴──────────────────────┴──────────────────▼──────────────────────────┐
│ simulation.worker（持有 PersistentSimulationRuntime，确定性步进）               │
│  legacy 模式：上游规则（仅测试）                                                │
│  eforge 模式（每步固定顺序）：                                                  │
│   ① C10 region.preparePowerDemands → 汇总各基地“区域外送负载/并网注入”           │
│   ② 既有：各基地画布（物流带/分拣/配方周期/蓝图/科研/离线…）+ 新子系统：          │
│        C2 eforge/power.ts        终末地电力（覆盖/链式/按比例/优先级/外送）        │
│        C3 eforge/pipes.ts + 限流 管道、暗管、准入口限速                           │
│        C4 eforge/environment.ts  环境场（因子/基线/发射器/需求）                   │
│        C5 eforge/zone.ts         核心与辖区（70×70 可建区，画布无限）              │
│        C6 eforge/research.ts     研究数据/工业计划                                │
│        C7 eforge/briefing.ts     理论/实际、诊断（含区域页）                       │
│        C9 eforge/outpost.ts      据点/调度券/地区建设/重建供应                     │
│   ③ C10 region.runRegionPhase → 采集站产出（按供电比例）→ 物流干线 → 接入港缓冲     │
├──────────────────────────────────────────────────────────────────────────────┤
│ 内容：src/eforge/content/*（eforge.core 内置包 v6，唯一对玩家可见目录）          │
│ 存档：SaveEnvelope → GameState v48（+eforge 段 = 区域图/据点/地区）；base 用 planetId │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 3.2 双模引擎规则

- `isEforgeRules()`：当 `getContentRules().exclusive === true`（应用入口与 worker 入口都调用 `bootstrapEforgeContent()` 后恒为 true）。
- **legacy 模式**（测试默认，未 bootstrap）：一切走上游原逻辑；上游 460 个测试文件不改一行继续绿。
- **eforge 模式**：
  - 上游“星球电网”（`getEntityPowerFactor` 的发电/耗电汇总）跳过，改用 `eforge/power.ts` 的 `powerFactor`（C2）；
  - 上游 6 矩阵科研输入判断改为 `eforgeResearch` 接受集合（C6）；
  - 环境/辖区/管道/据点/简报只在 eforge 模式生效；
  - 原生权威协商返回 `unsupported`（C1）。
- 所有新子系统必须满足：**给定 `(state, rules, step)` 纯函数**；不使用 `Date.now()`/随机数/浮点相等比较/`Map` 迭代顺序依赖；不向 `GameState` 写派生缓存。

### 3.3 新增 / 修改文件清单

```
eforge/                                    # Fork 仓库根 = 当前工作区 E:\2026-12-23-17-02-06
├─ NOTICE-FORK.md
├─ src/eforge/
│  ├─ index.ts                             # bootstrapEforgeContent()（主线程 + worker 各调一次）
│  ├─ manifest.ts                          # eforge.core 内置内容包（formatVersion 6）
│  ├─ catalog.ts                           # C1：只显 eforge.core 的可见性视图（始终独占）
│  ├─ content/items.ts                     # §4.6 物品表（290 种，含第 18/19/20 类，带 tier/version/source）
│  ├─ content/buildings.ts                 # §4.7 设备表（53 种设施 + 物流件）
│  ├─ content/recipes.ts                   # §4.7 配方表（120+ 条工业 + 73 条混天 / 杂项）
│  ├─ content/huntian.ts                   # ★ 生成物：73 条 misc 配方（scripts/gen-huntian.mts 从 docs/data/recipes.json 生成，不得手改）
│  ├─ content/technologies.ts              # 工业计划科技树（20 节点）
│  ├─ content/environment.ts               # 因子 / 基线 / 发射器 / 环境依赖配方
│  ├─ content/region.ts                    # ★ 区域图静态数据：尺寸、资源点坐标/纯度、生物聚集区 CREATURE_ZONES（§4.2.2）、基地槽位、据点、链接档位表、野采点 FORAGE_SPECIES / FORAGE_SPOTS（§4.2.10）
│  ├─ content/blueprints.ts                # 系统蓝图（含 1 张带区域链接说明的蓝图）
│  ├─ content/start.ts                     # 开局常量（初始基地、初始物资、初始科技、订单）
│  ├─ createInitialState.ts                # createEforgeInitialState(seed) → GameState v48（含 eforge.region 空态）
│  ├─ audit.test.ts                        # §8.1 数据审计
│  └─ validation.ts
├─ src/game/eforge/                        # 引擎侧新子系统（只在 eforge 模式接管）
│  ├─ flags.ts                             # isEforgeRules / 规则读取
│  ├─ region.ts                            # ★ C10：区域图状态、采集站与生物收集器周期、物流干线、电力线汇总、gate 绑定、野采采集 harvestForageSpot / harvestAllReadyForage
│  ├─ regionReadModel.ts                   # ★ 区域图读数（节点摘要、聚集区缓冲 / 速率、野采点 ready / regrow、链接利用率、告警）给 UI/简报
│  ├─ huntian.ts                           # 杂项配方域约束（scoped to ef_huntian 的 recipePolicies.domain，可选；逻辑主要复用 assembler family）
│  ├─ gates.ts                             # ★ 接入港（ef_gate）缓冲/端口适配（复用仓储口逻辑）
│  ├─ power.ts                             # C2 终末地电力（含区域外送负载/地热并网）
│  ├─ pipes.ts                             # C3 管道（流体边）+ 限流
│  ├─ environment.ts                       # C4 环境场
│  ├─ environmentReadModel.ts
│  ├─ zone.ts                              # C5 辖区与可建造判定（画布无限、辖区局部）
│  ├─ research.ts                          # C6 研究货币
│  ├─ briefing.ts                          # C7 工业简报/诊断（含区域页）
│  ├─ outpost.ts                           # C9 据点
│  └─ *.test.ts                            # 含 region.test.ts / gates.test.ts / fauna.test.ts（F1–F10）/ huntian.test.ts（H1–H7）/ forage.test.ts（W1–W8）
├─ src/components/eforge/                  # 新面板：RegionMapView（Canvas2D 区域图）、RegionSitePanel、ForagePanel（野采点面板 §4.2.10）、
│                                          # RegionLinkDialog、BaseSwitcher、GateInspector、CorePanel、PowerOverlay、
│                                          # EnvironmentOverlay、EnvironmentInspector、BriefingPanel、OutpostPanel、
│                                          # BatchToolbar、BlueprintShareDialog、RecipeBadges…
├─ scripts/pack-eforge.mjs、smoke-eforge.mjs、bench-eforge.mjs、check-eforge.mjs、gen-huntian.mts（构建期生成 content/huntian.ts）
└─ docs/IMPLEMENTATION-PLAN.md（本文）、docs/PATCH-01.md（v1.1）、docs/RECIPES.md、docs/data/recipes.json、
   docs/data/simple_recipes_food.json、docs/eforge/{PROGRESS,sources,placeholder-list,perf,ACCEPTANCE}.md
```

### 3.4 关键不变量

1. **玩家只看到 Eforge**：任何玩家可见目录/蓝图/存档/提示中不得出现 legacy DSP 物品、建筑、科技、星球名；自动测试强制。
2. **上游测试不改**：`npm run test` 中上游文件的断言不得因本作改动而修改；需绕过的只加 `eforge` 模式分支。
3. **确定性**：同状态同操作序列 → 状态哈希逐位一致（含环境/电力/区域）。
4. **零派生落盘**：电力因子、环境等级、辖区判定、简报聚合、区域链接的**距离/成本/利用率/供电比例**都不进存档；v48 只存玩家决策（建筑、采集站、链接端点与档位、订单状态等）。
5. **经济口径**：速率一律“每分钟”；传送带 30/min；物流干线 120/240/480/min；配方产物/消耗速率整除或成简单倍数（6 / 12 / 30 / 60 / 90 / 120）。
6. **数据可追溯**：每条物品/配方/设备带 `tier(P0/P1/P2)`、`version`（如 `1.1`/`1.2`/`1.3`/`1.5`/`base`）与 `source: "verified" | "derived" | "placeholder"`。
7. **两图嵌合不变量**：每条物流干线的基地端必须引用一个**存在且未被占用**的 `ef_gate` 实体；删除 gate 前必须先解绑链接；区域图建造一律从出资基地仓库扣料；基地画布不得直接生成/删除区域图物品（只经 gate 缓冲与仓库）。
8. **基地画布无限**：基地坐标不设边界、不设范围限制；唯一的建造限制是 `isBuildable`（核心辖区并集）与实体重叠；任何把“基地”当有限矩形的实现都算缺陷。
9. **一步流水线固定延迟**：`base phase → region phase` 固定顺序；采集站本步产出最早下一步被基地带子取走；不得引入依赖帧时序的可变延迟。

### 3.5 双层地图嵌合（区域图 × 基地画布）

**一句话**：外层是一张**有限的资源链接图**（去哪里采、怎么接回来），内层是每个基地一张**无限大小的工厂画布**（怎么合成、怎么布产线）；两图通过**同一批实体/账户**嵌合，不是两个互不相干的界面。

| 嵌合点 | 区域图侧 | 基地画布侧 | 规则 |
| --- | --- | --- | --- |
| ① 基地节点 ↔ 画布 | 基地节点（摘要：港位占用、告警数、电力盈亏、在线链接数） | 该基地的无限画布（`PlanetId` 槽位 `home`/`verdant`/`prairie`） | 点基地节点 = 切换 `activePlanetId` 进入画布；点顶部“区域图”(`M`) 返回；切换不重建模拟 |
| ② 物流干线 ↔ 接入港 | 干线的终点（选择基地 + 该基地的一个空闲接入港） | `ef_gate` 实体（3×3，入港缓冲 4 槽×50，4 出 2 入端口） | 干线送达 = 写入 `gate` 入港缓冲；基地内传送带从 gate 输出口拉货；`link.to.gateId` 与实体的 `inLinkId` 双向绑定 |
| ③ 电力线 ↔ 基地电网 | 基地→资源点（外送，供采集站）；地热口→基地（并网） | C2 电网：外送按 `export` 负载（优先级 3）参与按比例分配；并网按注入电源 | 外送容量 = 链接档位（100/300/600 kW）；基地缺电时外送先被削减；采集站按链接的供电比例降速 |
| ④ 仓库账户 | 建采集站 / **建生物收集器** / 建链接 / 升级：从**出资基地**的核心仓库扣料；拆除按上游规则返还到该基地仓库；**野采点产出直接进收纳基地核心仓库（不经接入港）** | 各基地自己的核心仓库（`planetTrays[planetId]`） | 区域图面板显示“出资基地”下拉；野采点在区域图顶栏选“收纳基地”（默认 `home`）；缺料提示具体差多少 |
| ⑤ 简报与告警 | 区域页：各资源点/采集站/干线的理论 vs 实际、利用率、瓶颈；**生物聚集区（收集器状态、各物品缓冲、堵塞/无干线）与野采点（可采数、下次成熟）**；节点/野采点角标 | 基地简报：机器/电网/环境告警；缺野生植物原料时提示野采点或采种线 | 同一套 `briefing.ts` 读数模型聚合，区域图角标与基地内告警同源 |
| ⑥ 生物聚集区 / 零散野采点（v0.4） | **生物聚集区** = 普通 `creature` 节点（§4.2.1），建生物收集器、20 格循环槽位表产动物野获、干线运回接入港；**野采点** = 非节点的静态点位（§4.2.10），点击采集直接入收纳基地核心仓库 | 基地画布：生物野获经接入港进基地（同矿点流程）；野采植物入核心仓库后直接可用 / 进采种 + 种植线 | 生物聚集区只收动物（23 项 + 小虫 2 项）；野采点不建站、不通电、不连干线、不计入节点数（36） |

**为什么基地画布必须无限**：上游画布本身无限坐标、无边界；终末地的「集成核心区域」在本作是**可建造辖区**（每座核心 70×70 格，见 §4.3），不是地图边界。玩家可以在无限画布上放多座核心、把辖区拼起来或分散布置，其余区域自由平移缩放/查看；区域图只把整个基地当作一个节点，不反映画布几何。

**一局的标准流程**（也是 M3 的演示脚本）：新局 → 区域图（看到矿点、泉、地热口、主基地节点、3 个据点）→ 点主基地进入无限画布 → 放协议核心 + 接入港 + 传送带 + 精炼炉 → 回区域图 → 在源矿点建电驱矿机（采集站）→ 建电力线（主基地→矿点）→ 建物流干线（矿点→主基地·接入港）→ 回基地 → 源矿从接入港流出、上线、进精炼炉 → 产出进核心仓库 → 工业简报“区域页”显示干线利用率与采集站状态。

**为什么上层是图而不是又一张画布**：把“野外”抽象成节点-链接图（资源点/基地/据点 + 采集站/干线/电力线）后，区域层每步只要 O(节点+链接) 的数值计算、渲染用一张 Canvas2D（<64 节点）、存档只多几十 KB；探索/地形/滑索这些非工厂内容全部不需要（滑索用户已明确不要）。这是本作对终末地“开放世界 + 集成工业”的桌面化抽象。

---

## 4. 复刻规格

### 4.1 单位、场地与双层地图总览

- 坐标单位：沿用上游自由坐标（px）；本作约定 **1 格 = 64 画布单位**（`TILE = 64`）。
- **基地画布（内层）**：**无限大小**——无边界、无坐标上限，沿用上游无限画布；每座基地 = 一个上游 `PlanetId` 槽位（`home` 主基地 / `verdant` 前哨一号 / `prairie` 前哨二号，D9），实体是带 `planetId` 的普通上游实体。
- **区域图（外层）**：**有限**——`128 × 80` 格（`8192 × 5120` 单位），节点坐标写死在 `src/eforge/content/region.ts`；区域图上的距离用“格”（欧氏距离），不做米制换算。
- 可建区：基地内 = 各核心辖区（70×70 格）并集（§4.3）；区域图上 = 资源点/基地/链接无辖区限制（有科技/材料/槽位限制）。
- 建筑 `footprint` 取上游 `BuildingDefinition.layoutWidth/layoutHeight`（无则按 3×3 格）；上游节点尺寸不变。

### 4.2 区域图与资源链接（C10，`src/game/eforge/region.ts`）

#### 4.2.1 区域图内容（开局数据，节点坐标全部 `⚠️` 调优）

共 **36 个节点**（v0.3 的 30 个 + v0.4 的 **6 个生物聚集区**）；另有 **56 处零散植物野采点**（§4.2.10）——**野采点不是节点**，不计入这里的 36，也不进 `RegionNode` 数组。布局示例（格坐标，原点左上，x 向右 y 向下）：

| 节点类别 | 数量 | 说明（坐标示例 `⚠️`） | 初始解锁 |
| --- | --- | --- | --- |
| 主基地 `base_home` | 1 | 基地槽位 `home`；(40, 40) | 是 |
| 前哨基座 `base_slot_2/3` | 2 | 槽位 `verdant` (100, 22)、`prairie` (98, 62)；建基地需科技+材料 | 否（P1） |
| 据点 `outpost_*` | 3 | 谷地 (20, 18)、武陵村 (86, 12)、援建点 (112, 70)；订单/调度券/地区建设入口 | 是 |
| 源矿点 | 4 | 纯度 1× ×2、2× ×2，如 (24, 34)、(52, 22) | 是 |
| 紫晶矿点 | 3 | 纯度 1× ×1、2× ×2 | 是 |
| 蓝铁矿点 | 3 | 纯度 1× ×2、2× ×1；需二型电驱矿机 | 是 |
| 赤铜矿点 | 3 | 纯度 1× ×2、2× ×1；需水驱矿机/二型电驱矿机；武陵二期（`ef_t_wuling2`）解锁后可见可用（M6 开放） | 否 |
| 清水泉 | 3 | 需水泵 | 是 |
| 沉积酸泉 | 2 | 需二型耐酸水泵；武陵三期 | 否 |
| 惰气泉 / 息壤气泉 | 2 + 2 | 需气体收集泵；气体工业（1.3 向渊行） | 否 |
| 地热口 | 2 | 建地热发电站，经电力线并网 | 是 |
| **生物聚集区 `eco_*`**（v0.4） | **6** | 4 个 M3 可用：牙兽群栖地 `eco_fang` (16, 58)、虫鸣湿地 `eco_swarm` (52, 72)、浅湾水栖群落 `eco_shoal` (110, 48)、山麓角兽群 `eco_herd` (78, 44)；2 个 P2 灰态：墨影兽群 `eco_ink` (68, 6，`ef_t_array`)、异香兽群 `eco_aroma` (120, 24，`ef_t_wuling3`)；建生物收集器按 20 格循环掉落表产动物野获（§4.2.2） | 4 个是；2 个否（P2 灰态） |

- **生物聚集区**节点字段（并入 `RegionNode` 联合类型）：`{ id: string; type: "creature"; x: number; y: number; requiredTechId?: string; nameKey: string }`；节点本身只负责地图显示与点击，**掉落表 / 生态 / 周期**查 `CREATURE_ZONES[node.id]`（§4.2.2）。
- 节点间距 12–30 格，最远 ~100 格；节点是**静态数据**（id、type、pos、resource、purity、requiredTechId、`nameKey`），不进存档。
- 区域图渲染：`RegionMapView` 用**一张 Canvas2D**（底图渐变/等高线装饰 + 链接曲线 + 流动粒子 + 节点图标/状态环/角标 + 野采点小图标），命中检测**先判野采点（§4.2.10）再遍历节点数组**（36 个，O(n) 足够）；缩放 0.5–2×、拖拽平移；只在区域视图激活时渲染（`requestAnimationFrame` 循环在切到基地画布时暂停）。
- 据点/前哨基座/科技锁/未开发聚集区：未解锁节点以灰色“未开发”显示并标出所需工业计划；点击给出解锁条件。

#### 4.2.2 区域采集站（建在资源点上的野外设备）

每个资源点最多 1 座采集站；建/换/拆都从**出资基地**（默认主基地，可在面板切换）的核心仓库扣料/返还；采集站不占基地画布实体。

| 设备 | 适配资源点 | 耗电 kW | 基础产出 | 纯度倍率 | 解锁（科技） | 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `ef_miner` 电驱矿机 | 源矿 / 紫晶矿 | 5 | 20/min | ×1 / ×2 | 初始 | 设备图鉴 |
| `ef_miner2` 二型电驱矿机 | + 蓝铁矿 | 10 | 20/min | ×1 / ×2 | 基础工业·采掘 II | 设备图鉴 |
| `ef_miner_water` 水驱矿机 | 赤铜矿 | 0（清水自供能；简化：不消耗清水） | 20/min | ×1 / ×2 | 武陵工业·二期 | 官方 1.1 更新说明 |
| `ef_portable_miner` 便携源石矿机 | 源矿 | 0 | 20/min | ×1 / ×2 | 初始 | 设备图鉴 |
| `ef_pump` 水泵 | 清水泉 | 10 | 20/min | — | 初始 | 设备图鉴 |
| `ef_pump2` 二型耐酸水泵 | 沉积酸泉 | 10 `⚠️` | 20/min | — | 武陵工业·三期 | 官方「春晓时」 |
| `ef_gas_pump` 气体收集泵 | 惰气泉 / 息壤气泉 | 10 `⚠️` | 20/min | — | 气体工业 | 官方「向渊行」 |
| `ef_geothermal` 地热发电站 | 地热口 | 发电 300 kW `⚠️` | 经电力线并网 | — | 电力·二期 | 占位 |
| `ef_bio_collector` 生物收集器 | 生物聚集区（`creature`） | 10 `⚠️` | 12 件/分（5s/槽 × 20 格循环槽位表） | — | 初始（`ef_t_basic`） | 本作原创（P1-A，§4.2.2 下半） |

- 生产模型：与上游机器周期同口径（`progress` + `getEntityCycleRatePerSimulationSecond`）；**无输入消耗**（只受供电比例 `supplyFactor∈[0,1]` 影响，`progress += dt × factor`）；普通采集站产出进自身 `buffer`（上限 50 件）；buffer 满或没有可用链接 → `utilization = 0` 并给出原因（`no_link` / `link_blocked` / `buffer_full` / `no_power` / `disabled`）。（生物收集器为**多物品 `buffers[itemId]`** + 顺序阻塞，见下。）
- 电驱模块：采集站可选 `moduleOn`（+50% 产出、耗电 ×2）；水驱 / 便携矿机无电驱模块；**生物收集器允许 `moduleOn`**。
- 采集站必须连到**至少一条电力线**才工作（水驱/便携矿机除外：自供能，`powerDemandKw = 0`，不需要电力线）。

**生物聚集区与生物收集器（v0.4 新增，P1-A；完整规格见 `docs/PATCH-01.md` §1）**

- 6 个 `type: "creature"` 节点（§4.2.1）；每节点最多 1 座生物收集器 `ef_bio_collector`（区域采集站，同 `RegionExtractorState`，不占基地画布实体）；只收**动物**（野外小虫 2 项随虫鸣湿地一并采集），植物 / 菌类不进。

| 项 | 规格 |
| --- | --- |
| ID / 名称 | `ef_bio_collector` 生物收集器（表 A · 9 种） |
| 适配 | 仅 `type: "creature"` 节点；每节点 1 座 |
| 耗电 | 10 kW `⚠️` |
| 周期 | `baseCycleSeconds = 5` 秒 / 槽位 → 满供满电 **12 件/分** |
| 电驱模块 | 允许 `moduleOn`：进度速率 ×1.5、耗电 ×2 |
| 解锁 | `ef_t_basic` |
| 成本 | `ef_iron_part ×8 + ef_amethyst_part ×8` `⚠️`（出资基地核心仓库扣料；拆除返还成本与 `buffers` 内物品） |
| 缓冲 | **每物品独立** `buffers[itemId] ∈ [0, 50]`（`buffer` 恒为 0） |
| 状态 | `enabled`、`progress`（0..5）、`slotIndex`（0..19） |
| 供电 / 链接 | 同采集站：需至少一条电力线连到该点，`factor = 该点 supplyFactor`（无电 → `no_power`）；无出港物流干线 → `no_link` |

**动物类掉落白名单 `FAUNA_DROPS`（23 项）**

itemId 规则：`ef_` + wiki slug 去掉 `item_` 前缀（如 `item_drop_dog_1` → `ef_drop_dog_1`），保留 `wikiSlug` 供追溯。`tier`：M3 四区产出 → `P1`；`eco_ink` / `eco_aroma` 两区 → `P2`。`version` 按 creature 家族估填（谷地 `base` / 武陵 `1.1`，`⚠️` 待核）。

| itemId | 名称 | 归属区 | 来源 |
| --- | --- | --- | --- |
| `ef_drop_dog_1` | 兽肉 | `eco_fang` | ✅ 物品页原文“击败野生牙兽、碾骨撕裂牙兽的掉落物” |
| `ef_drop_erhound_1` | 刺鼻干肉 | `eco_fang` | derived ⚠️ |
| `ef_drop_firebat_1` | 异色油脂 | `eco_fang` | derived ⚠️ |
| `ef_drop_slimeml_1` | 虫肉 | `eco_swarm` | derived ⚠️ |
| `ef_drop_hsfly_1` | 水灯虫的灯坠 | `eco_swarm` | derived ⚠️ |
| `ef_drop_hscrane_1` | 竹林虫蛹 | `eco_swarm` | derived ⚠️ |
| `ef_drop_wgslime_1` | 坚韧的水 | `eco_shoal` | derived ⚠️ |
| `ef_drop_wgthorns_1` | 天然气泡水 | `eco_shoal` | derived ⚠️ |
| `ef_drop_wgshoal_1` | 甜腻黑水 | `eco_shoal` | derived ⚠️ |
| `ef_drop_wgabyss_1` | 速成陈酿 | `eco_shoal` | derived ⚠️ |
| `ef_drop_hshog_1` | 球刺兽的肝脏 | `eco_herd` | derived ⚠️ |
| `ef_drop_hstiger_1` | 彪兽的长绒 | `eco_herd` | derived ⚠️ |
| `ef_drop_hsbear_1` | 咆兽的辫束 | `eco_herd` | derived ⚠️ |
| `ef_drop_jzogre_1` | 尾尖金甲 | `eco_herd` | derived ⚠️ |
| `ef_drop_mimicw_1` | 虬兽的须 | `eco_herd` | derived ⚠️ |
| `ef_drop_sandb_1` | 大斧角 | `eco_herd` | derived ⚠️ |
| `ef_drop_inkbiter_1` | 小墨团 | `eco_ink` | derived ⚠️（P2） |
| `ef_drop_inklion_1` | 敕律玉球 | `eco_ink` | derived ⚠️（P2） |
| `ef_drop_inkkirin_1` | 降劫雨露 | `eco_ink` | derived ⚠️（P2） |
| `ef_drop_klcreatures_1` | 影兽衔石 | `eco_ink` | derived ⚠️（P2） |
| `ef_drop_agmelee_1` | 坚硬异香石 | `eco_aroma` | derived ⚠️（P2） |
| `ef_drop_agrange_1` | 高能异香石 | `eco_aroma` | derived ⚠️（P2） |
| `ef_drop_agfly_1` | 中空异香石 | `eco_aroma` | derived ⚠️（P2） |

**野外小虫（非掉落物，2 项，归入第 18 类一起）**：`ef_bug_glow` 萤壳虫（`item_plant_tundra_insect_1`）、`ef_bug_scorch` 灼壳虫（`item_plant_tundra_insect_2`）——`RECIPES.md` §3.21.1 刻术 / 附术瓶的原料（“野外采集虫子”），由**虫鸣湿地**的收集器一并采集，使 17 条简易制作配方全部可达。

**不纳入（`item_drop_*` 其余 13 项，不得出现在任何掉落表 / 野采表中）**：
- 植物 / 菌类且不属 §4.2.10 野采的 5 项：草籽干粉、苦涩麦粉、百年陈皮、菌王之尘、残影露滴（多为 P2 敌怪 / 精英掉落，待补来源）
- 人形 / 构装 / 残骸类 8 项（不做）：崩碎斧刃、浸雾大弩、破城者拳甲、破阵刀碎片、导能肖像石、天然晶城锭、回响尘埃、软骨碎屑

> v0.4 变化：原 18 项中的 **新笋**（`ef_drop_hsmob_1`）、**虫角嫩枝**（`ef_drop_slwood_1`）、**柔嫩苔藓**（`ef_drop_babyents_1`）、**异彩菌块**（`ef_drop_mushro_1`）、**清波竹铃**（`ef_drop_hsmino_1`）5 项改由 §4.2.10 野采点产出（物品 id 仍按 `ef_drop_*` 规则，不进生物聚集区）；已核实：兽肉 = 野生牙兽；百年陈皮 = 山犼兽（动物，但归 P2 待补）；新笋 = 莫留财 / 穿林箭；虫角嫩枝 = 虫体树傀；苦涩麦粉 = 碾骨先锋；异彩菌块 = 碾菇破城者 / 碾菇先锋。校对规则：M3 期间用 warfarin.wiki 敌人页核对 23 项来源，若某项实为植物 / 人形敌人掉落 → 移出白名单、删槽并重算 `slots`（保持合计 20）；**不得**把植物类加回来。

**四个 M3 聚集区的掉落表 `CREATURE_ZONES[*].table`**

`slots` 合计 **20**；比例 = `slots / 20`；满供满电（`supplyFactor = 1`、5s/槽）= **12 件/分**，单项 /min = `12 × slots / 20`。除兽肉已核实来源外全部 `source: "placeholder"`，按“主掉落 60% / 次 30% / 稀 10%”的占位结构填充，校对后只改 `slots`。

| 聚集区 | 掉落表（`itemId` × slots → 比例 → 期望 /min） |
| --- | --- |
| `eco_fang` 牙兽群栖地 | 兽肉 `ef_drop_dog_1`×12（60% → 7.2）；刺鼻干肉 `ef_drop_erhound_1`×6（30% → 3.6）；异色油脂 `ef_drop_firebat_1`×2（10% → 1.2） |
| `eco_swarm` 虫鸣湿地 | 虫肉 `ef_drop_slimeml_1`×11（55% → 6.6）；水灯虫的灯坠 `ef_drop_hsfly_1`×4（20% → 2.4）；竹林虫蛹 `ef_drop_hscrane_1`×3（15% → 1.8）；萤壳虫 `ef_bug_glow`×1（5% → 0.6）；灼壳虫 `ef_bug_scorch`×1（5% → 0.6） |
| `eco_shoal` 浅湾水栖群落 | 坚韧的水 `ef_drop_wgslime_1`×10（50% → 6.0）；天然气泡水 `ef_drop_wgthorns_1`×5（25% → 3.0）；甜腻黑水 `ef_drop_wgshoal_1`×3（15% → 1.8）；速成陈酿 `ef_drop_wgabyss_1`×2（10% → 1.2） |
| `eco_herd` 山麓角兽群 | 球刺兽的肝脏 `ef_drop_hshog_1`×6（30% → 3.6）；彪兽的长绒 `ef_drop_hstiger_1`×5（25% → 3.0）；咆兽的辫束 `ef_drop_hsbear_1`×4（20% → 2.4）；大斧角 `ef_drop_sandb_1`×3（15% → 1.8）；尾尖金甲 `ef_drop_jzogre_1`×1（5% → 0.6）；虬兽的须 `ef_drop_mimicw_1`×1（5% → 0.6） |

- 注：`eco_ink`（小墨团 / 敕律玉球 / 降劫雨露 / 影兽衔石）与 `eco_aroma`（坚硬 / 高能 / 中空异香石）两区为 P2 预留，`table` 先按等分占位写好，M3 只显示灰态、不可建站。
- **槽位顺序**：表按书写顺序展开成 20 格循环，`slotIndex` 从 0 开始，走完 19 回到 0；**禁止随机**（不得实现成“按概率抽物品”）。

**每步产出（`runRegionPhase` 的 a 步内，按采集站 / 收集器 id 升序）**：

```
for ext of extractorsSortedById:
  if !ext.enabled:                 reason = "disabled"; continue
  factor = supplyFactor(ext.site)  // 由外送电力线按比例分配，无电力线则 0
  if factor <= 0:                  reason = "no_power"; continue
  if noOutboundLogisticsLink(site): reason = "no_link"; continue   // 同采集站口径
  if ext.buildingId === "ef_bio_collector":
      speed = factor * (ext.moduleOn ? 1.5 : 1)
      ext.progress += dt * speed
      while ext.progress >= 5:
          ext.progress -= 5
          item = expandTable(zone.table)[ext.slotIndex]      // 展开后的 20 格
          if (ext.buffers[item] ?? 0) >= 50:
              ext.progress = 5                               // 停在本槽，不欠账、不跳槽
              reason = "buffer_full"; break
          ext.buffers[item] = (ext.buffers[item] ?? 0) + 1
          ext.slotIndex = (ext.slotIndex + 1) % 20
  else:  // 普通单物品采集站（矿 / 泉 / 气 / 地热）：既有逻辑
      ext.progress += dt * factor; 产出进 ext.buffer（上限 50）
```

- **顺序阻塞**：槽位指到的物品缓冲满 → 整台停机（`buffer_full`），不跳过该槽；玩家运走该物品后立即恢复，比例不被破坏。
- 与普通采集站共用的部分（出资基地、拆除返还、启用开关、换设备、成本校验）全部沿用本节规则；拆除时 `buffers` 内物品按件返还出资基地核心仓库。

#### 4.2.3 物流干线（`kind: "logistics"`）

- 方向：`资源点 / 生物聚集区 → 基地`（P0）；`基地 ↔ 基地`（P1 调拨，需要两端各有空闲接入港，物品由玩家在弹窗选择）。
- **单物品**：建链时确定 `itemId`（资源点→基地时自动取该点资源；**生物聚集区→基地时手选该区掉落表里的物品**；基地→基地时手选），之后不可改（拆了重建）。同一对节点可建多条不同物品的干线（生物聚集区可每物品各建一条，Mk.I 120/min 足够）。
- **限容**：档位容量 120 / 240 / 480 每分钟；每步按 `acc` 定点累加（`acc` 存档，见 §4.2.7），搬运量 = `min(floor(acc), 源可取量, gate 入港剩余容量)`；普通采集站源可取量 = `buffer`，生物收集器源可取量 = `buffers[itemId] ?? 0`；搬不走的留在源缓冲。
- **生物聚集区起点**：`RegionLinkDialog` 的“物品”下拉 = 该区 `table` 的物品列表（带名称、当前 buffer `n/50`、期望 /min）；某物品 `buffers[itemId] = 50` 且无该物品干线 → 槽位停在该处（`buffer_full`），读模型给出提示（§4.2.8 / §4.11）。
- 基地端必须是某个**未被占用的接入港**：建链弹窗列出该基地所有“无入港链接”的 gate（带画布坐标提示与“去定位”按钮）；若一个都没有 → 提示“先进入该基地建造接入港”并提供跳转。
- 不模拟在途延迟（D11）：`RegionLinkDialog` 显示“预计在途 ≈ 距离 ÷ 600 单位/秒”仅供参考；模拟中货物瞬时到达（写入 gate 缓冲）。

#### 4.2.4 电力线（`kind: "power"`）

| 方向 | 语义 | 结算 |
| --- | --- | --- |
| 基地 → 资源点（外送） | 基地电网给该点的采集站供电，容量 = 档位 `capacityKw` | 基地电网把该链接视为一条 `export` 负载：需求 = `min(capacityKw, Σ 该点启用采集站的 powerDemandKw)`，优先级固定 3；C2 按比例分配后得到该链接的 `supplyFactor`；该点所有采集站共享此 `supplyFactor` |
| 地热口 → 基地（并网） | 地热发电站把电送入基地电网 | 注入 = `min(300, capacityKw)`（地热站启用时）；基地电网供给 = 内部发电 + 各并网注入，再统一按比例分配 |

- 一个资源点可接多条电力线（容量相加，最多 3 条）；一个基地可连多条外送线（合计负载累加）。
- 基地缺电时外送先被削减（优先级 3），然后才是 3 级设备、2 级、1 级（§4.4）。基地↔基地电力线（P1）按“并网/外送”合并处理。
- 无电压/线损建模（§4.13 偏差）。

#### 4.2.5 接入港 `ef_gate`（嵌合实体，基地画布内）

| 项 | 规格 |
| --- | --- |
| 占地/成本 | 3×3 格；成本 `⚠️`（铁制零件×10 + 晶体外壳×10 占位）；需在辖区内部署 |
| 端口 | **4 个输出口**（向传送带供货，每口上限 30/min，可接高速带 60/min）+ **2 个输入口**（接收带子，用于出港/P1 基地调拨） |
| 缓冲 | 入港缓冲：最多 4 槽 `{itemId, count≤50}`；出港缓冲：1 槽 `≤50`。都是实体状态（存档） |
| 绑定 | `inLinkId?`（入港物流干线，最多 1 条）、`outLinkId?`（出港干线，最多 1 条，P1） |
| 行为 | 区域 phase 把干线货物写进入港缓冲；基地物流按带子连接从 4 个输出口取货（复用“仓库存货口/取货口”的拉货逻辑，抽出 `gatePull(port)`）；输入口来的货物进出港缓冲，由出港干线取走（P1） |
| 约束 | 删除 gate 前若 `inLinkId/outLinkId` 非空 → 拦截并提示“先删除/改绑链接”；蓝图包含 gate 时，粘贴生成的 gate 默认不绑定链接；区域图链接引用了不存在的 gate（存档损坏）→ 该链接停机并在简报报错 |
| 视觉 | 港体 + 朝向箭头的端口标识；有绑定链接时显示对应物品图标与每分钟流量；缓冲条（入/出）显示占用 |

#### 4.2.6 每步结算顺序（确定性，`runRegionPhase` + `prepareRegionPowerDemands`）

```
step(dt):
 1) region.preparePowerDemands(state, rt)       // 纯读 state → 写运行时 rt：
      每基地 exportDemandKw = Σ (该基地外送链接的有效需求，封顶各自 capacityKw)
      每基地 injectionKw    = Σ (并网地热链接注入)
 2) 各基地：power 求解（C2，含 export 负载/注入）→ 每链接 supplyFactor 写入 rt
            → 基地机器/带子/管道/环境/科研照常（gate 输出口从入港缓冲拉货）
 3) region.runRegionPhase(state, dt)             // 全部基地之后，每步仅一次：
      a. 采集站与生物收集器（按 id 升序）：按 rt.supplyFactor 推进 progress；
         普通采集站产出入 buffer；生物收集器按 20 格循环槽位产出到 buffers[itemId]（顺序阻塞，§4.2.2）
      b. 物流干线（按 id 升序）：acc 累加 → 搬运 源缓冲（buffer 或 buffers[itemId]）→ gate 入港缓冲
      c. 汇总 rt 供读模型/简报（利用率、瓶颈、缺失原因、聚集区缓冲）
      d. 野采点再生倒计时（§4.2.10）：按 FORAGE_SPOTS 顺序遍历 56 点，forage[id].regrow -= 1，归零则 delete
```

- 固定 1 步流水线延迟：采集站本步产出 → 下一步被基地带子取走；不依赖帧时序。
- 离线结算 / 时间扭曲 / 多核 worker 复用同一顺序（离线只跑数值，不跑读模型；**手动采集（§4.2.10）不进离线结算**）。
- 若上游每步只模拟“当前星球”：M3 在 eforge 模式下把 `runPlanetSimulationPhase` 对**全部已解锁基地**循环（核对 `engine.ts` 的 `advanceSimulation` 调用点后接线，不改 legacy 路径）。

#### 4.2.7 存档（v48 `eforge.region` 段，唯一新增区域数据）

```ts
type RegionEndpoint =
  | { kind: "site"; siteId: string }
  | { kind: "base"; slot: "home" | "verdant" | "prairie"; gateId?: string };

interface RegionExtractorState {
  siteId: string; buildingId: BuildingId; enabled: boolean; progress: number; buffer: number; moduleOn?: boolean;
  buffers?: Record<string, number>;     // 生物收集器：key = itemId，0..50（生物收集器恒令 buffer = 0）
  slotIndex?: number;                   // 生物收集器：当前槽位 0..19（缺省 0）
}
interface ForageSpotState { regrow: number }   // 野采点（§4.2.10）：剩余再生步数；只存 > 0 的点
interface RegionLinkState {
  id: string; kind: "logistics" | "power"; tier: 1 | 2 | 3; enabled: boolean;
  from: RegionEndpoint; to: RegionEndpoint;
  itemId?: ItemId;      // 仅 logistics
  acc?: number;         // 仅 logistics：定点余数（0..1 个“每分钟件数”单位，存档保证确定性）
}
interface EforgeRegionState {
  unlockedBaseSlots: 1 | 2 | 3;                    // 前哨基地槽位解锁数
  extractors: Record<string, RegionExtractorState>; // key = siteId（每点 1 座）
  links: RegionLinkState[];                         // 物流 + 电力（顺序 = 创建顺序，结算按 id 排序）
  gateBindings: Record<string, { inLinkId?: string; outLinkId?: string }>; // 可选镜像；权威在 gate 实体上
  forage?: Record<string, ForageSpotState>;        // 野采点（§4.2.10）：key = forage_##；旧档缺省视为 {}
}
```

- 不进存档（可重算）：节点坐标/距离、链接成本、采集站产出速率、利用率、供电比例、链接预估延迟、聚集区掉落比例 / 每分钟速率 / `buffers` 读数、野采点 `ready` / 再生进度比例 / 计数。
- **不升版本号**：`buffers?` / `slotIndex?` / `forage?` 均为可选字段；读旧档时 `slotIndex ?? 0`、`buffers ?? {}`、`forage ?? {}`。
- 拆除规则：拆采集站返还按上游拆除规则；拆物流干线/电力线全额返还基础成本（`⚠️` 调平）；拆 gate 前校验绑定；拆前哨基地（P1）要求该基地无实体且无链接。

#### 4.2.8 界面（`src/components/eforge/`）

- `RegionMapView`：顶部 `[区域图] [基地：主基地 ▾] [收纳：主基地 ▾] [野采 12/56] [M]`（切基地 / 选野采收纳基地，只列已解锁基地槽位 / 打开 `ForagePanel`）；节点状态环（正常/缺电/缓冲满/无链接/停用）；链接曲线（物流=绿，利用率越高流动越快；电力=黄，带电弧点；停用=灰）；角标（瓶颈/未通电；野采就绪）。
  - **生物聚集区节点**：爪印图标 + 生态色（`fang` 褐、`swarm` 黄绿、`shoal` 蓝、`herd` 灰绿）；锁定 / 未开发节点灰色 + 锁标；状态环同采集站；悬停浮出掉落表摘要（各物品比例 + 期望 /min + 当前缓冲 `n/50` + 高亮当前槽位）。
  - **野采点（§4.2.10）**：约 10px 圆底 + 品种 glyph，按 `group` 配色（valley 绿 / wuling 金 / wild 青 / variant 紫）；就绪 = 亮色 + 轻微呼吸高亮；再生中 = 灰 + 环形进度（`1 - regrow / regrowTotal`）；未解锁 = 灰 + 小锁；悬停 tooltip `荞花 · 点击采集 ×2` / `荞花 · 再生中 07:30` / `灰芦麦 · 需工业计划「武陵工业·一期」`；**单击就绪点** = 立即采集（收纳基地 = 顶栏所选）→ toast `采集 荞花 ×2 → 主基地仓库`；单击未就绪 / 未解锁点 = 打开 `ForagePanel` 定位到该品种。只在区域视图 rAF 内绘制（不新开 Canvas、不新增每帧 React 渲染）。
- 右侧 `RegionSitePanel`：资源点（资源/纯度/采集站/产出 /min /供电 /链接列表 /启用开关/更换/拆除）；**生物聚集区（creature 模式）**：标题 + 生态 + 描述；掉落表（图标、名称、比例 %、期望 /min、缓冲 `n/50` 条、当前槽位高亮）；收集器状态区（状态 / 供电% / 当前物品 / 进度条）；按钮 建站 / 更换设备 / 拆除 / 启用开关；下方“以此区为起点的干线”列表 + 「建物流干线」（预设物品下拉）；基地（摘要 + “进入基地” + 空闲接入港数）；据点（订单/商店入口）。野采点不是节点，**不进入节点面板**。
- `RegionLinkDialog`：选起点→终点→档位（显示容量、距离、成本、预计延迟）→（基地端）选空闲 gate → 确认扣料；**起点为生物聚集区时物品下拉来自该区掉落表**（§4.2.3）；缺料时列出缺口；无空闲 gate 时给“前往基地建造接入港”。
- 建采集站：资源点 / 生物聚集区面板选设备（按适配 + 科技过滤；聚集区只列 `ef_bio_collector`，显示“12 件/分 · 按掉落表比例”、耗电 10 kW、成本）→ 显示产速/耗电/成本 → 确认。
- **`ForagePanel`**（新组件 `src/components/eforge/ForagePanel.tsx`，右侧面板）：按 `group` 分组列出 20 种；每品种行：图标、名称、`ready/total`、`每次 ×yield`、`再生 mm:ss`；展开列出该品种点位（就绪 / 倒计时，可逐个点「采集」）；底部「全部采集（→ 收纳基地）」按钮；所有就绪点都能在此找到（解决小点难点的问题）。
- 基地画布：`GateInspector`（绑定链接、缓冲、端口流量、快速跳到区域图对应链接；干线详情标注来源类型「生物聚集区」）；顶部 `BaseSwitcher` 在 1–3 个基地间切换。
- 区域图与基地画布共用 HUD 与告警列表；区域页简报见 §4.11。

#### 4.2.9 验收与测试（`region.test.ts` / `gates.test.ts`）

1. 物流容量：Mk.I 干线接 2 台电驱矿机（40/min）→ gate 入港 20/min（一台）或 40/min（两台），实测 60 步均值误差 ≤1 件/分；Mk.III 480/min 同理；
2. 单物品：同一资源点两条干线分别运不同物品（基地↔基地）不串货；资源点默认只能运该点资源；
3. 回压：gate 缓冲满（4 槽满）→ 干线停 → 源 buffer 满 → 采集站 `buffer_full` 停机并在读模型给出原因；清空后自动恢复；
4. 供电：无电力线 → 非自供能采集站不产出；基地缺电时 `supplyFactor` 正确写入并按比例降速；地热并网注入 300 kW 正确；外送负载优先级 3 在缺电时先被削减；
5. 嵌合：gate 绑定/解绑/删除校验；链接引用不存在 gate 时停机报错；建/拆采集站与链接从出资基地仓库扣料/返还（原子，缺料失败不改状态）；
6. 多基地隔离：基地 A 停电不影响基地 B；基地↔基地物流（P1）经两端 gate 正确搬运；
7. 确定性：固定种子 + 脚本化操作（建站/建线/建链/拆 gate 被拒）跑 600 步哈希写死；存档 roundtrip 60 步哈希一致；离线结算 = 连续运行；
8. 守恒：区域 buffer + gate 缓冲 + 基地库存总量 = 初始 + 产出 − 消耗（含拆除返还）；
9. 性能：§7.1 区域行；10. UI E2E：§3.5 标准流程可点通（Playwright）。

**生物聚集区（P1-A，`region.test.ts` 扩展 + 新增 `fauna.test.ts`；完整版见 `docs/PATCH-01.md` §1.10）**

| # | 用例 | 断言 |
| --- | --- | --- |
| F1 | 比例（确定性） | 满供满电跑 20×N 槽（如 600 步 = 120 槽 → 6 圈）：各物品计数 == `slots × 6`，**误差 0**；前 20 槽顺序与 `table` 展开完全一致 |
| F2 | 供电 | `supplyFactor = 0.5` → 120 步产出 6 槽且比例不变；无电力线 → 不产出，`reason = no_power` |
| F3 | 回压 | 不建干线：一直产到某槽位对应物品达 50 → 停在该槽（`slotIndex` 不变、`progress` 顶在 5、`reason = buffer_full`）；建该物品干线拉走 1 件 → 下一步恢复并产出 1 件，无跳槽、无丢进度 |
| F4 | 单物品 | 只建“兽肉”干线：只有 `buffers[兽肉]` 被搬走，其它物品 buffer 只增不减；gate 满 → 干线停 |
| F5 | 确定性与存档 | 2 座生物收集器 + 3 条干线的脚本 600 步哈希写死；存档 roundtrip 60 步哈希一致；旧档（无 `buffers`/`slotIndex`）载入后行为等同新档 |
| F6 | 守恒 | Σ`buffers` + gate 缓冲 + 基地库存 == 初始 + Σ产出 − 消耗（含拆除返还） |
| F7 | 扣料/返还 | 建站从出资基地仓库原子扣料（缺料不改状态）；拆除返还成本与 `buffers` 内物品 |
| F8 | 审计（§8.1 第 9 条 A1） | 每区 `table` 项 ∈ `ZONE_ITEM_IDS`（23 野获 + 2 小虫）；与“不纳入 13 项”不相交；每区 `Σslots == 20` 且 ≥ 2 项；节点坐标在 128×80 内、与既有节点间距 ≥ 8 格；每区 `source` 存在；`ef_bio_collector` 引用存在 |
| F9 | 性能 | §7.1 区域预算不变：36 节点 / ≤6 收集器 / 200 采集站下区域 phase ≤ 0.5 ms/步 |
| F10 | E2E | M3 演示脚本追加：区域图 → 牙兽群栖地建生物收集器 → 建电力线 → 建“兽肉”“刺鼻干肉”两条干线到主基地 gate → 回基地看到 gate 两类物品交替入库；拔电停、堵满提示堵塞 |

11. **零散植物野采点（P1-C）**：W1–W8 见 §4.2.10.9（`forage.test.ts`）——采集成功入库、校验顺序与原子性、再生（不欠账）、全部采集、收纳基地、确定性与存档、审计 A4、E2E + 性能。

### 4.2.10 零散植物野采点（P1-C；`content/region.ts` / `eforge/region.ts` / `ForagePanel.tsx`）

> v0.4 新增；与 `docs/PATCH-01.md` §3 同规格。**野采点不是节点**：不建站、不通电、不连干线、不计入 §4.2.1 的 36 个节点。


#### 4.2.10.1 设计意图与边界

- 区域图除 36 个节点外，还散布 **56 处「零散植物野采点」**（静态数据 `FORAGE_SPOTS`）：每处 1 株植物，**不是节点**——不建站、不耗电、不连电力线 / 物流干线、不占 `RegionNode` 数组，只在 `RegionMapView` 上画成小图标。
- **手动采集**：点击已成熟的野采点（或 `ForagePanel` 的「采集 / 全部采集」）→ 立即获得该品种 `yield` 件植物，直接进入**收纳基地**（默认主基地 `home`，可在区域图顶栏切换，仅限已解锁基地槽位）的核心仓库；该点随即进入 `respawnSteps` 步的再生倒计时（整数步），归零后重新可采。
- **与种植的关系**：植物主产线仍是「采种机 + 种植机」（主计划表 8）。野采点是**前期补充**与**稀缺变种的少量来源**——M3 阶段（还没有科技树 / 种植线）就能靠点击拿到 荞花 / 柑实 / 砂叶 / 酮化灌木 / 锦草 / 芽针 / 柔嫩苔藓；武陵科技（`ef_t_wuling1`）后可采 灰芦麦 / 苦叶椒 / 琼叶参 / 金石稻 与 新笋 / 健谈的蘑菇 / 清波竹铃 / 虫角嫩枝 / 异彩菌块；`ef_t_plant` 后可偶遇 4 种变种。**野采不替代种植**，也不产出粉末（粉末走粉碎机（§4.7 表 2）或混天的简易粉末（§4.7 混天 / 杂项配方域））。
- **为什么不做成机器**：用户要的是"零散"与"供采集"；手动点击即可，零电力 / 零链接 / 零进度计算，区域 phase 只多一个 56 次的整数倒计时（预算不变）。
- **明确不做**：自动采集器 / 采集无人机、随机刷新、按时间种子刷新、采集队列、消耗体力或道具。

#### 4.2.10.2 物种表 `FORAGE_SPECIES`（20 种）

itemId 规则沿用本补丁：`ef_` + wiki slug 去掉 `item_`。谷地 6 + 武陵 4 作物与 4 变种沿用主计划 §4.6 第 3 / 5 类既有物品；其余 6 项为**新增第 20 类「野采原生植物」**（§4.6 / §8.1）。`yield`（每次采集件数）与 `respawnSteps`（再生步数，1 步 = 1 模拟秒）全部 `⚠️` 占位，调数值只改本表。

| speciesId | 名称 | itemId | wiki slug | 组 `group` | 解锁科技 | yield | respawnSteps | 备注 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `moss` | 荞花 | `ef_plant_moss_1` | `item_plant_moss_1` | valley | — | 2 | 600 | 主计划表 8 作物 |
| `citrus` | 柑实 | `ef_plant_moss_2` | `item_plant_moss_2` | valley | — | 2 | 600 | 作物 |
| `sandleaf` | 砂叶 | `ef_plant_moss_3` | `item_plant_moss_3` | valley | — | 2 | 600 | 作物 |
| `ketone` | 酮化灌木 | `ef_plant_bbflower_1` | `item_plant_bbflower_1` | valley | — | 2 | 900 | 作物 |
| `grass1` | 锦草 | `ef_plant_grass_1` | `item_plant_grass_1` | valley | — | 2 | 600 | 作物 |
| `grass2` | 芽针 | `ef_plant_grass_2` | `item_plant_grass_2` | valley | — | 2 | 600 | 作物 |
| `sp1` | 灰芦麦 | `ef_plant_sp_1` | `item_plant_sp_1` | wuling | `ef_t_wuling1` | 2 | 900 | 武陵作物 |
| `sp2` | 苦叶椒 | `ef_plant_sp_2` | `item_plant_sp_2` | wuling | `ef_t_wuling1` | 2 | 900 | 武陵作物 |
| `sp3` | 琼叶参 | `ef_plant_sp_3` | `item_plant_sp_3` | wuling | `ef_t_wuling1` | 2 | 900 | 武陵作物 |
| `sp4` | 金石稻 | `ef_plant_sp_4` | `item_plant_sp_4` | wuling | `ef_t_wuling1` | 2 | 900 | 武陵作物 |
| `bamboo` | 新笋 | `ef_drop_hsmob_1` | `item_drop_hsmob_1` | wild | `ef_t_wuling1` | 2 | 900 | 第 20 类；食品主原料（9 条配方） |
| `mushroom` | 健谈的蘑菇 | `ef_plant_grass_spmushroom_1` | `item_plant_grass_spmushroom_1` | wild | `ef_t_wuling1` | 1 | 1200 | 第 20 类；僭越的蜜饼 / 菌王之血 原料 |
| `moss_y` | 柔嫩苔藓 | `ef_drop_babyents_1` | `item_drop_babyents_1` | wild | — | 2 | 900 | 第 20 类；**M3 即可采** |
| `bambell` | 清波竹铃 | `ef_drop_hsmino_1` | `item_drop_hsmino_1` | wild | `ef_t_wuling1` | 1 | 1200 | 第 20 类 |
| `twig` | 虫角嫩枝 | `ef_drop_slwood_1` | `item_drop_slwood_1` | wild | `ef_t_wuling1` | 2 | 1200 | 第 20 类；香焗兽肝 原料 |
| `fungus` | 异彩菌块 | `ef_drop_mushro_1` | `item_drop_mushro_1` | wild | `ef_t_wuling1` | 1 | 1500 | 第 20 类（菌类） |
| `var_moss` | 映火荞花 | `ef_plant_moss_spc_1` | `item_plant_moss_spc_1` | variant | `ef_t_plant` | 1 | 1800 | 变种（表 8 副产） |
| `var_citrus` | 黯银柑实 | `ef_plant_moss_spc_2` | `item_plant_moss_spc_2` | variant | `ef_t_plant` | 1 | 1800 | 变种 |
| `var_grass1` | 蓬茸锦草 | `ef_plant_grass_spc_1` | `item_plant_grass_spc_1` | variant | `ef_t_plant` | 1 | 1800 | 变种 |
| `var_grass2` | 荆刺芽针 | `ef_plant_grass_spc_2` | `item_plant_grass_spc_2` | variant | `ef_t_plant` | 1 | 1800 | 变种 |

- `group` 只用于区域图配色（valley 绿 / wuling 金 / wild 青 / variant 紫）与面板分组，**不参与逻辑**。
- 解锁判定：`requiredTechId` 缺省 → 初始可采；否则 `unlockedTechIds` 含该节点后才可采（未解锁的点在地图上显示灰态 + 锁标，悬停显示"需工业计划「{tech}」"，点击不产生任何状态变化）。
- 采集所得物品即 `itemId`；无副产、不吃供电 / 模块加成、**不掷骰子**。

#### 4.2.10.3 点阵表 `FORAGE_SPOTS`（56 处）

- 静态数组，元素 `{ id, species, x, y }`；`id = forage_01 .. forage_56`（固定、稳定，作为 `forage` 存档字典的 key）。坐标**示例** `⚠️`，落在 128×80 内（本表 x ∈ [4,123]，y ∈ [5,76]），野采点两两欧氏间距 ≥ 4.5 格、与 §4.2.1 的已知示例节点间距 ≥ 7 格。
- **硬约束**：野采点不是节点——不得加入 `RegionNode` 数组、不得计入节点数（36）、不得允许建站 / 建链 / 通电；`RegionMapView` 的命中检测先判野采点再判节点（点击落在野采点半径内时优先采野采点）。实际节点坐标以实施时 `content/region.ts` 为准；若与野采点冲突（间距 < 4 格），只微调**野采点**坐标并在提交信息记录，不改节点。
- 数量：valley 6 种 × 4 = 24；wuling 4 种 × 3 = 12；wild 6 种 × 2 = 12；variant 4 种 × 2 = 8。

| 组 | 点位 `id species (x, y)` |
| --- | --- |
| valley（24） | `forage_01 ketone (4,70)`；`forage_02 ketone (5,43)`；`forage_03 moss (5,55)`；`forage_04 grass2 (6,74)`；`forage_05 sandleaf (8,26)`；`forage_06 grass2 (9,66)`；`forage_07 sandleaf (12,45)`；`forage_08 sandleaf (12,70)`；`forage_09 grass1 (16,25)`；`forage_10 moss (17,67)`；`forage_11 ketone (21,74)`；`forage_12 grass1 (24,67)`；`forage_13 citrus (25,26)`；`forage_14 sandleaf (28,57)`；`forage_15 moss (32,62)`；`forage_16 moss (32,70)`；`forage_17 grass2 (37,69)`；`forage_18 citrus (41,25)`；`forage_19 grass1 (41,51)`；`forage_20 ketone (50,63)`；`forage_21 citrus (57,54)`；`forage_22 citrus (58,59)`；`forage_23 grass1 (60,29)`；`forage_24 grass2 (60,70)` |
| wuling（12） | `forage_25 sp3 (72,29)`；`forage_26 sp4 (83,37)`；`forage_27 sp2 (87,23)`；`forage_28 sp4 (88,33)`；`forage_29 sp2 (93,43)`；`forage_30 sp1 (97,36)`；`forage_31 sp1 (100,44)`；`forage_32 sp1 (105,5)`；`forage_33 sp4 (107,40)`；`forage_34 sp3 (112,8)`；`forage_35 sp3 (116,32)`；`forage_36 sp2 (120,39)` |
| wild（12） | `forage_37 moss_y (65,56)`；`forage_38 twig (66,67)`；`forage_39 moss_y (71,67)`；`forage_40 mushroom (78,72)`；`forage_41 fungus (82,61)`；`forage_42 bamboo (90,59)`；`forage_43 fungus (94,55)`；`forage_44 twig (94,69)`；`forage_45 bambell (99,53)`；`forage_46 bamboo (105,61)`；`forage_47 mushroom (119,52)`；`forage_48 bambell (122,69)` |
| variant（8） | `forage_49 var_grass1 (13,9)`；`forage_50 var_grass2 (19,8)`；`forage_51 var_moss (30,22)`；`forage_52 var_grass1 (31,8)`；`forage_53 var_grass2 (111,13)`；`forage_54 var_citrus (118,16)`；`forage_55 var_moss (119,7)`；`forage_56 var_citrus (123,17)` |

（实施时按上表原样录入 `content/region.ts`，不要用随机或程序生成。）

#### 4.2.10.4 状态与每步结算

```ts
// v48 eforge.region 增量（可选字段，旧档兼容，不升版本号）
interface ForageSpotState { regrow: number }             // 剩余再生步数（只存 > 0 的点；0 即就绪、删除该 key）
interface EforgeRegionState { /* 既有… */ forage?: Record<string, ForageSpotState> }
```

- 初始 / 旧档：`forage ?? {}`（视为全部就绪）。
- 每步（`runRegionPhase` 内新增 **d 步**，在 c 汇总之前）：按 `FORAGE_SPOTS` 顺序遍历 56 个点，若 `forage[id]` 存在：`regrow -= 1`，减到 0 即 `delete forage[id]`（**不欠账**：就绪后不累计"多次成熟"，每点最多存 1 次可采）。
- 复杂度 O(56) 次整数比较 / 步（实测可忽略；区域 phase 预算 ≤ 0.5 ms/步不变）。
- 不落盘（派生）：`ready`、`regrowTotal`、比例、按品种计数。

#### 4.2.10.5 采集动作（`eforge/region.ts` 导出）

```ts
type HarvestFailReason = "unknown_spot" | "locked" | "not_ready" | "base_locked" | "warehouse_full";
function harvestForageSpot(state: GameState, spotId: string, baseSlot?: BaseSlot): HarvestResult;
  // { ok: true, spotId, itemId, qty, baseSlot } | { ok: false, reason }
function harvestAllReadyForage(state: GameState, baseSlot?: BaseSlot): { harvested: HarvestOk[]; skipped: { spotId, reason }[] };
```

**校验顺序（全部通过才改状态，原子）**：
1. `spotId` 存在于 `FORAGE_SPOTS` → 否则 `unknown_spot`；
2. 物种 `requiredTechId` 已解锁（eforge 科技）→ 否则 `locked`；
3. `forage[spotId]` 不存在（就绪）→ 否则 `not_ready`；
4. `baseSlot`（缺省 `"home"`）已解锁（`unlockedBaseSlots` 覆盖）→ 否则 `base_locked`；
5. 向该基地核心仓库入账 `yield` 件（复用核心端口入账 / 托盘增加函数；上游托盘上限 / 规则不满足则失败）→ 失败 `warehouse_full`，不改任何状态。

**成功时**：核心仓库 `+yield` 件；`forage[spotId] = { regrow: species.respawnSteps }`；返回结果给 UI 做 toast。

- **收纳基地**：默认 `home`；`RegionMapView` 顶栏「收纳：[主基地 ▾]」只列已解锁基地（`home` / `verdant` / `prairie`）；选择是视图偏好（可存 UI 设置，不进 `eforge` 状态）。
- `harvestAllReadyForage`：按 `FORAGE_SPOTS` 的 `id` 升序逐个尝试；单个失败记入 `skipped` 并继续；`harvested` 顺序稳定。
- Reducer action：`REGION_HARVEST_FORAGE { spotId, baseSlot? }`、`REGION_HARVEST_ALL_FORAGE { baseSlot? }`；一次点击 = 一次 action；**不进离线结算**（离线只跑数值，不跑手动操作）。
- 禁止：自动采集、定时自动入库、采集概率掉落。

#### 4.2.10.6 读模型与告警（`regionReadModel.ts` / `briefing.ts`）

- `forage` 读数：`{ spots: { spotId, species, itemId, x, y, unlocked, ready, regrow, regrowTotal, ratio }[], bySpecies: { speciesId, itemId, name, total, ready, nextRegrow }[], totals: { total, ready, regrowing, locked } }`。
- 简报「区域页」新增一行：`野采点：{ready}/{total} 可采（下次成熟 {mm:ss}）`；区域图顶栏按钮「野采 {ready}/{total}」。
- 新增提示（`Hint[]`，文案见 §4.2.8 / `docs/PATCH-01.md` §7.2）：
  - `野采可收`：`ready > 0` 时在简报给出可采数量（非阻塞）。
  - `缺料·植物`：当混天（§4.7 混天配方域）或工业配方缺某个植物原料且该原料是 `FORAGE_SPECIES` 的产物 → 提示「去区域图采集 {plant}（{n} 处已成熟），或建采种 + 种植线」。
  - `野采未解锁`：点击灰态野采点时面板显示所需工业计划。

#### 4.2.10.7 界面与交互

- **`RegionMapView`**：
  - 野采点画成小图标（约 10 px 圆底 + 品种首字 / 叶形 glyph；按 `group` 配色：valley 绿、wuling 金、wild 青、variant 紫）；就绪 = 亮色 + 轻微呼吸高亮（仅区域视图激活时渲染）；再生中 = 灰 + 环形进度（`1 - regrow / regrowTotal`）；未解锁 = 灰 + 小锁。
  - 悬停 tooltip：`荞花 · 点击采集 ×2` / `荞花 · 再生中 07:30` / `灰芦麦 · 需工业计划「武陵工业·一期」`。
  - **单击就绪点** = 立即采集（收纳基地 = 顶栏所选，默认主基地）→ toast `采集 荞花 ×2 → 主基地仓库`，该点立刻变为环形倒计时；失败（仓库满）toast 原因。**单击未就绪 / 未解锁点** = 打开 `ForagePanel` 定位到该品种。
  - 顶栏：`[区域图] [基地：主基地 ▾] [收纳：主基地 ▾] [野采 12/56] [M]`；点「野采」按钮打开 `ForagePanel`。
  - 渲染预算：野采点只在区域视图 rAF 内绘制（与节点同一 Canvas2D），切到基地画布暂停；不新开 Canvas、不新增每帧 React 渲染。
- **`ForagePanel`**（右侧面板，新组件 `src/components/eforge/ForagePanel.tsx`）：按 `group` 分组列出 20 种；每个品种行：图标、名称、`ready/total`、`每次 ×yield`、`再生 mm:ss`；展开列出该品种点位（就绪 / 倒计时，可逐个点「采集」）；底部「全部采集（→ 收纳基地）」按钮。所有就绪点都能在此找到（解决小点难点的问题）。
- **`RegionSitePanel`** 不变（野采点不是节点，不进入节点面板）。
- 快捷键：无新增（`M` 仍切区域图）。

#### 4.2.10.8 存档

- v48 `eforge.region.forage?: Record<string, { regrow: number }>`（可选；旧档读为 `{}`）；不升版本号。
- 不落盘：点位 / 物种 / 科技表（静态）、`ready`、进度比例、计数。
- 存档 roundtrip 必须保留 `regrow` 的精确整数值；离线结算 / 连续运行一致（d 步只依赖 `forage` 与步数）。

#### 4.2.10.9 验收与测试（新增 `forage.test.ts`）

| # | 用例 | 断言 |
| --- | --- | --- |
| W1 | 采集成功 | 就绪点 `harvestForageSpot` → 收纳基地核心仓库 +`yield` 件；`forage[id].regrow === respawnSteps`；返回 `{ok:true,…}` |
| W2 | 校验顺序与原子性 | `unknown_spot` / `locked`（未解锁科技，含 `ef_t_wuling1`、`ef_t_plant`）/ `not_ready`（再生中再点）/ `base_locked`（`baseSlot:"verdant"` 而 `unlockedBaseSlots=1`）/ `warehouse_full`（用测试钩子把托盘填满）：均不改任何状态、不扣不加 |
| W3 | 再生 | 采后跑 `respawnSteps-1` 步仍 `not_ready`；第 `respawnSteps` 步后就绪；再多跑 100 步不会变成"可采多次"（不欠账：`forage` 无该 key） |
| W4 | 全部采集 | 初始 56 点全就绪 → `harvestAllReadyForage` 收 56 次，顺序 == `FORAGE_SPOTS` 升序；立刻再调一次 `harvested.length === 0`；中途托盘满时失败项进 `skipped` 且状态不变 |
| W5 | 收纳基地 | `unlockedBaseSlots = 2` 时 `baseSlot:"verdant"` → 物品进 verdant 托盘、不进 home 托盘 |
| W6 | 确定性与存档 | 脚本（采集 8 个点 → 跑 123 步 → 全部采集 → 跑 300 步）600 步哈希写死；存档 roundtrip 后 `forage` 相同、再跑 60 步哈希一致；旧档（无 `forage` 字段）载入后全部就绪、行为 == 新档 |
| W7 | 审计（§8.1 第 12 条 A4） | 56 点 / 20 物种 / 坐标范围与间距 / 科技 id 存在 / itemId 存在 / 新物品第 20 类 6 项 |
| W8 | E2E + 性能 | M3 演示追加：区域图点一个发光的 荞花 野采点 → toast 出现、主基地仓库 +2 荞花、该点变倒计时环、顶栏 `野采 55/56`；区域 phase 预算不变（≤ 0.5 ms/步） |

---

### 4.3 核心、辖区与仓储

| 项 | 规格 |
| --- | --- |
| 基地画布 | **无限大小**（上游无限坐标画布，无边界/无坐标上限）；每座基地 = 一个 `PlanetId` 槽位（`home`/`verdant`/`prairie`）；区域图上的基地节点只是进入画布的入口 |
| `ef_core` 协议核心 | 5×5 格；发电 200 kW；无线覆盖半径 24 格；连线半径 100 格；端口：6 出（原料输出）+ 14 入（成品输入），端口类型 `any`；与核心仓库直连 |
| 核心仓库 | 复用上游“行星托盘”（`planetTrays[planetId]`，每个基地一份）；核心端口/仓储取货口/存货口/协议储存箱都在此存取；**区域图建造也从这里扣料**（出资基地） |
| `ef_secondary_core` 次级核心 | 3×3 格；同一基地最多 2 座；新增 70×70 辖区（可在画布任意位置，辖区可拼接/重叠）；发电 100 kW（`⚠️`）；4 出 6 入（`⚠️`）；成本：`⚠️` |
| 辖区 `zone` | 某核心中心 ±35 格的矩形；`isBuildable(planetId, x, y)` = 位于该基地任一核心辖区（并集）且不与既有实体重叠；画布 overlay：辖区边界线 + 辖区外放置时 ghost 变红并提示“需在集成核心区域内建造（可放置次级核心扩展辖区）”；**辖区不是画布边界**，辖区外仍可自由平移/缩放/查看 |
| 拆除规则 | 拆除核心前必须清空其辖区内其它实体（或提示先拆）；次级核心拆除不回收辖区外实体 |

`eforge/zone.ts` 导出：`getZones(state, planetId)`、`isBuildable(state, planetId, x, y)`、`isEntityInsideZone(...)`；蓝图/施工队列/批量移动共用同一个 `isBuildable`。`ef_gate` 的放置/粘贴同样要求落在辖区内。

### 4.4 电力系统（C2，`src/game/eforge/power.ts`）

**模型（终末地式）**：

- **电力节点**：协议核心、次级核心、中继器、供电桩、息壤中继器、息壤供电桩。每个节点有 `linkRadius`（与其它节点自动连线的半径）与 `coverRadius`（无线覆盖半径，0 表示不覆盖）。
  - 自动连线：两节点距离 ≤ min(linkRadiusA, linkRadiusB) 即连边（距离用平方比较）；连通的节点构成一个**电网**。
  - 覆盖：机器/建筑坐标距任一覆盖节点的圆心 ≤ `coverRadius` → 接入该节点所在电网（多个覆盖时取最近节点，距离相同取实体 id 小者）。
- **发电**：协议核心 200 kW 恒定；`ef_heatpool` 热能池按燃料表（§4.7 表 11）烧料：每步按“本电网需求”决定出力 `min(rated, 剩余需求)`，燃料以 `energyMj` 折算（上游 `fuels`/`generators` 同思路，但并入新子系统）；燃料在建筑输入缓冲里（传送带/手动送入）。
- **区域耦合**：`ef_geothermal` 地热发电站不在基地画布上，而是区域图地热口上的采集站，经**并网电力线**向基地注入 `min(300, capacityKw)`；**外送电力线**（基地→资源点）作为 `export` 负载（优先级 3）参与分配，每条链接的供电比例写回区域（§4.2.4）；外送/并网汇总由 `region.preparePowerDemands` 每步算一次（不落盘）。
- **耗电**：每台设备 `powerDemandKw`（§4.7 设备表）× 运行系数：只有“在运行/试图运行”的设备计入需求；空闲（无配方、被堵塞）不计或计 0（约定：**开工/运行中才计**，与终末地“设备工作耗电”一致）。
- **缺电按比例**：对每个电网，`factor = min(1000, supply_q × 1000 / demand_q)`（千分比整数）；该电网内所有设备本步速度系数 × factor/1000、进度按比例推进（上游机器进度是秒×速度，天然支持小数系数；实现用 `powerFactor` 字段供既有逻辑读）。
- **限电优先级**：设备/建筑有 `powerPriority: 1|2|3`（1 最高，默认 2）；供不应求时先满足 1 级（按需求比例），再 2 级，再 3 级；同一级内按比例。`enabled=false`（开关）的设备需求为 0。**区域外送链接固定 3 级**（最后被满足）。
- **每步开销**：节点数少（几十~几百）；电网连通分量在两两距离 ≤ max(linkRadius) 的空间哈希上增量维护，**仅节点增删/移动/开关时重建**；每步只做 O(设备) 求和与因子计算，并写入各实体的运行时 `powerFactor`（不落盘）。
- **与上游的边界**：eforge 模式下跳过上游星球电网汇总（`getEntityPowerFactor` 返回新子系统的值）；legacy 模式保持上游。
- **验收**：核心 200 kW 带 2 座精炼炉(5)+2 粉碎(5)+1 配件机(20)+… 超载时全部按同一比例降速；把 3 级设备关掉后 1、2 级恢复满速；中继器链 100 格内自动成网；超出 100 格断电（设备显示“未接入电网”）；基地缺电时区域外送先被削减、采集站按比例降速。

### 4.5 基地内物流与仓储（沿用上游 + C3 扩展）

> 采集已移到区域图（§4.2）；基地画布内不再有矿点/矿机。基地内的原料入口只有三个：**接入港输出口**、**核心端口/仓库取货口**、**玩家手动放入**。

- **传送带**：上游原样。Mk.I 30/min；高速传送带 Mk.II 60/min（科技：`ef_t_logistics`）。分拣器档位保留但 UI 文案改“传送带接口”（部分旧文案不改，仅改名映射）。
- **分流器 / 管道分流器**：分流器复用 `splitter_4way`（`distributionMode: "balanced" | "priority"`）改名，成本改为 Eforge 物品；管道分流器为同款流体版（1 入 3 出，P1）。
- **汇流器 / 管道汇流器**：一个目标实体/端口接受多条来源带/管（上游已支持）；检视器提示“多路汇入=汇流器”，不新增实体。
- **物品准入口 / 管道准入口（限速）**：`BeltConnection`/`PipeConnection` 增可选 `rateLimitPerMin?: number`（0/未设=不限；否则为 6 的倍数且 ≤ 该档速率）；过滤语义 = 带子 `itemId` 已经限定（D7）；M10 做“直接吸附到设备端口”的交互。
- **管道（`PipeConnection`）**：流体专用边，字段 `{ id, planetId, source, target, itemId(流体/气体), tier: 1, progress, priority, tunnel?: boolean }`，与 `BeltConnection` 同构但：只允许 `item.kind === "fluid"`；基础速率 120/min；`rateLimitPerMin` 可选（6..60，6 的倍数）。复用带子推进代码（抽 `advanceConveyorLike(edge, seconds)`，或复制精简实现，以改动最小为准）。
- **暗管 / 多口暗管（P1）**：暗管 = `tunnel: true` 的管道对（入口 `ef_udpipe_in` ↔ 出口 `ef_udpipe_out`），直线距离上限 300 格（`⚠️` 按格折算；原作 1.3 起 300 m、按直线距离）；多口暗管入口/出口 = 一进多出/多进一出的端点（`ef_udpipe_in2`/`out2`）；画布虚线渲染；移动端点不断开连接（配对保存）。
- **仓储设备**（读写该基地 `planetTrays[planetId]`）：
  - `ef_loader` 仓库存货口（带→核心仓库，过滤 + 速率上限 `⚠️`）；
  - `ef_unloader` 仓库取货口（核心仓库→带，过滤 + 速率上限 30/min `⚠️`）；
  - `ef_protocol_box` 协议储存箱（1×1，5 kW，直接与核心仓库双向传输、可跨距离，上限 `⚠️` 30/min/箱）；
  - `ef_tank` 储液罐 / `ef_gas_tank` 储气罐（P1，缓冲容器，输入口/输出口各 1，容量 `⚠️` 200 单位，复用上游存储建筑思路）；
  - **仓库存取线源桩 + 基段**（P1）：源桩 1 座/基地，基段可延伸；存货口/取货口只能贴在基段旁；简化为“可放置的线形端口区”，只用现有 `ef_loader/ef_unloader` 的贴靠校验，不建独立网络。
- **接入港 `ef_gate`**：见 §4.2.5（区域物流嵌合点）；其输出口/输入口按普通带子端口参与上游物流。
- **管道桥 / 物流桥**：不做（画布上线路/管道交叉天然不互通，§4.13）。

### 4.6 合成物品（290 种；`src/eforge/content/items.ts`）

ID 规范 `ef_` 前缀；每个物品对象：`{ id, name, category, tier: "P0"|"P1"|"P2", version: "base"|"1.1"|"1.2"|"1.3"|"1.5"|"agri", kind: "solid"|"fluid"|"gas", source }`。名称以官方社区 wiki（森空岛）/华法琳 wiki/bilibili wiki 校对（旧 OCR 异体字：养花→荞花、甘实→柑实、养愈→荞愈 已纠正；**旧表的“赤铜块/灼铜零件”推断已按新版更正：赤铜来自赤铜矿，赫铜来自赫铜溶液**）。`version`：`1.1`=新潮起，故渊离；`1.2`=春晓时；`1.3`=向渊行；`1.5`=穿越甚大蘑境与你相逢；`agri`=农场/食品线（版本待补）。

| # | 类别 | 数量 | 阶段 | 物品（全部加 `ef_` 前缀；带 `*` 为名称已核、配方数值待核） |
| --- | --- | --- | --- | --- |
| 1 | 矿物原料（区域图矿点） | 4 | P0（赤铜 P1） | 源矿、紫晶矿、蓝铁矿、赤铜矿（1.1） |
| 2 | 天然液/气（区域图泉/酸湖） | 4 | P0（后三 P1） | 清水；沉积酸（1.2）、惰气（1.3）、息壤气（1.3） |
| 3 | 种植作物 | 19 | 谷地 6 P0 / 武陵 4 P1 / 农场 9 P2 | 荞花、柑实、砂叶、酮化灌木、锦草、芽针；灰芦麦、苦叶椒、琼叶参、金石稻（武陵）；平薯、茄果、青菜、脆蔗、球豆、多味菇、青叶莓、白瓜、籽油花（农场） |
| 4 | 种子/繁殖体 | 19 | 同上 | 上列 19 种各 1（平薯块茎、多味菇孢子为繁殖体） |
| 5 | 作物变种 / 副产 | 6 | P1/P2 | 映火荞花、黯银柑实、蓬茸锦草、荆刺芽针（变种）；平薯叶、球豆壳（副产） |
| 6 | 粉末 | 24 | 基础 P0 / 武陵+新 P1 / 农场 P2 | 源石、紫晶、蓝铁、赤铜、碳、晶体外壳、砂叶、酮化灌木、荞花、柑实、锦草、芽针粉末；致密源石、致密碳、致密晶体、致密蓝铁、高晶、细磨荞花、细磨柑实、平薯叶、球豆壳、蓬茸锦草、荆刺芽针粉末；面粉 |
| 7 | 精炼与中间体 | 25 | 前 9 项 P0/P1；明晦系 P2 | 碳块、晶体外壳、紫晶纤维、蓝铁块、赤铜块（1.1）、稳定碳块、密制晶体、高晶纤维、钢块、赫铜块（1.2）、灼铜块*、明状赤铜*、晦状赤铜*、衡铜*、辉铜*、息壤、重息壤（1.2）、明状息壤*、晦状息壤*、衡息壤*、壤晶（1.2）、轻壤晶*、膨地啪*、增速膨地啪*、臻品膨地啪* |
| 8 | 液体/气体中间体 | 19 | 溶液/液化/酸气 P0–P1；气体产物 P2 | 酸气、水蒸气*、重息壤气*、气态赤铜*、气态赫铜*、气态灼铜*、气态衡铜*、气态衡息壤*、浊型辉铜气*、清型辉铜气*、锦草溶液、芽针溶液、液化息壤、液化重息壤、壤晶废液、惰性壤晶废液、赤铜溶液、赫铜溶液、污水 |
| 9 | 空容器 | 7 | 基础 4 项 P0；后 3 项 P1 | 紫晶质瓶、蓝铁瓶、高晶质瓶、钢质瓶；赤铜瓶（1.1）、赫铜瓶（1.2）、赤铜耐压罐*（1.5） |
| 10 | 灌装容器（数据生成） | 24 | P0/P1 | 6 种瓶 × 4 种常用液（清水/锦草溶液/芽针溶液/对应溶液）生成的 `ef_<瓶>_<液>` 物品；赤铜耐压罐灌装（气体，P1）；**不手写枚举**，由 `containers.ts` 表生成 |
| 11 | 零件 | 10 | 基础 4 项 P0；赤铜/赫铜/灼铜 P1；明/晦/辉铜 P2 | 紫晶零件、铁制零件、高晶零件、钢制零件、赤铜零件、赫铜零件、灼铜零件、明状赤铜零件*、晦状赤铜零件*、辉铜零件* |
| 12 | 元件 / 组件 | 4 | P2 | 分离芯*、铜封明壤元件*、铜封重装组件*、辉铜能量块* |
| 13 | 装备原件 | 7 | 基础 4 项 P0；赤铜/赫铜 P1；灼铜 P2 | 紫晶、蓝铁、高晶、息壤装备原件；赤铜装备原件（1.1）、赫铜装备原件（1.2）、灼铜装备原件* |
| 14 | 电池 | 6 | 谷地 3 项 P0；武陵 3 项 P1 | 低容/中容/高容谷地电池；低容武陵电池（1.1）、中容武陵电池（1.2）、高容武陵电池* |
| 15 | 药剂 / 成品 | 25 | 谷地线 P0；武陵线 P1；刻术/附术/意乱 P2 | 荞愈胶囊 ×3 档、柑实罐头 ×3 档、锦草软饮 ×2 档、芽针针剂 ×2 档、小瓶/大瓶/精选荞复锭剂、小瓶/大瓶/精选柑实冲剂、锦草凉茶、大碗锦草凉茶、芽针喷剂、大瓶芽针喷剂、荞愈药粉、工业爆炸物、刻术瓶*、附术瓶*、意乱药剂* |
| 16 | 食品工业中间体 | 7 | P2 | 辣椒粉、淀粉、砂糖、菜籽油、一百三十香、饱食饲料、双效饱食饲料（面粉已计第 6 类） |
| 17 | 研究数据（本作原创） | 3 | P0 | 工业数据·基础、工业数据·进阶、工业数据·精密（替代终末地“工业点数”） |
| 18 | 生物野获（区域图生物聚集区，v0.4） | 25 | P1（23 野获 P1/P2 + 2 小虫） | 兽肉、刺鼻干肉、异色油脂、虫肉、水灯虫的灯坠、竹林虫蛹、坚韧的水、天然气泡水、甜腻黑水、速成陈酿、球刺兽的肝脏、彪兽的长绒、咆兽的辫束、尾尖金甲、虬兽的须、大斧角、小墨团、敕律玉球、降劫雨露、影兽衔石、坚硬异香石、高能异香石、中空异香石（23 项动物野获，`ef_drop_*`，§4.2.2）+ 萤壳虫 `ef_bug_glow`、灼壳虫 `ef_bug_scorch`（野外小虫，`eco_swarm`） |
| 19 | 混天制品（食品 / 饮品，混天合成器，v0.4） | 50（新 46；另 4 项复用第 15 类） | P1 25 / P2 25 | 50 种食品 / 饮品，id `ef_food_*`（全表见 §4.7 表 13）；其中柑实罐头 `ef_food_bottled_food_1`、优质柑实罐头 `ef_food_bottled_food_2`、荞愈胶囊 `ef_food_bottled_rec_hp_1`、优质荞愈胶囊 `ef_food_bottled_rec_hp_2` **复用第 15 类 itemId，不新建** |
| 20 | 野采原生植物（区域图野采点，v0.4） | 6 | P1 | 新笋 `ef_drop_hsmob_1`、健谈的蘑菇 `ef_plant_grass_spmushroom_1`、柔嫩苔藓 `ef_drop_babyents_1`、清波竹铃 `ef_drop_hsmino_1`、虫角嫩枝 `ef_drop_slwood_1`、异彩菌块 `ef_drop_mushro_1`（§4.2.10.2；`category: "forage"`） |
| | **合计** | **290** | | 213 + 25 + 46 + 6（第 19 类 4 项与第 15 类同物，不重复计）；物品类别 17 → **20 类**；P0 ≈ 核心闭环（四号谷地+息壤/酸气）；P1 ≈ 武陵二期/三期/多基地/野获/混天/野采；P2 ≈ 气体/阵列/农场/实验 |

**与 v0.2 的差异（为什么从 ~70 变 213）**：旧表只覆盖公测期四号谷地内容，且把赤铜/灼铜写成占位。按用户要求查了官方更新说明与最新 wiki，补入 2026 年全年新增的武陵线：

| 版本（官方更新说明） | 新增的集成工业内容（官方原文要点） | 本表落点 |
| --- | --- | --- |
| 公测（base） | 四号谷地：源矿/紫晶/蓝铁、6 种谷地作物、粉末/纤维/块/瓶/零件/装备原件（4）/电池（谷地 3）/荞愈·柑实·锦草·芽针药剂线 | 第 1–17 类的 P0 部分 |
| 1.1 新潮起，故渊离（03-12，news/6003） | 武陵工业二期；新增设备 水驱矿机、暗管入口/出口；新增矿点 **赤铜矿**；新增工业计划 洪炉扩容 II、水辅矿物采掘、暗管、液辅熔炼 等 | 赤铜矿、赤铜粉末/溶液/块/零件/瓶/装备原件、水驱矿机、暗管 |
| 1.2 春晓时（04-17，news/9343） | 武陵工业三期；新增设备 二型耐酸水泵、多口暗管入口/出口、提纯机、扩容反应池；新增液体采集物 **沉积酸**；新增工业计划 扩容与重息壤、耐酸技术、多口暗管、提纯技术、扩容反应 等 | 沉积酸、赤铜溶液/赫铜溶液/赫铜块/赫铜零件/赫铜瓶/赫铜装备原件、重息壤/液化重息壤、壤晶/壤晶废液/惰性壤晶废液、中容武陵电池 |
| 1.3 向渊行（07-16，news/9335） | 气体相关工业模式：气体收集、气体反应炉、气体散布、气体反应、气体提纯、液气转化、固气转化、储气技术、气体灌装与拆解；新增可采集资源 **惰气、息壤气** | 第 8 类气体产物、气体收集泵、气体反应炉、液气/固气转化机、储气罐 |
| 雪凇幽梦（09-02，news/2653） | 工业侧新增“连续放置”；无新增工业物品 | 仅交互（可选） |
| 1.5 穿越甚大蘑境与你相逢（11-25，news/5979） | 阵列相关工业模式：明炉燃火、重建供应、晦型扩展、清浊平衡、明晦相叠、明晦分影、洪炉扩容 V；新增重建供应端口；新增重建禁区玩法 | 明晦炉/分影明晦炉/平衡炉/重建供应端口、明/晦/衡/辉铜系、铜封元件/耐压罐/分离芯、膨地啪系（P2） |
| 农场/食品线（wiki） | 平薯、茄果、青菜、脆蔗、球豆、多味菇、青叶莓、白瓜、籽油花等；菜籽油、饲料、面粉等 | 第 3/5/6/16 类 P2 |

> 说明：① 游戏内“可用道具 / 培养素材 / 礼物 / 武器 / 基质”等不属于集成工业或混天闭环的不入表；**食物成品（50 项混天制品，第 19 类）与动物野获（25 项，第 18 类）自 v0.4 起入表**，野采原生植物 6 项入第 20 类；无「简易制作」表的 10 种餐馆饮品等未入表料理 / 特产不做；② `*` 项（灼铜/衡铜/辉铜/明晦系/气体产物/元件类）来自 wiki 物品列表（华法琳 wiki、bilibili wiki、endfieldtools），配方细节大多未公开或未校对，按 P2 占位，M8 集中校对；③ 官方只公布“新增了什么”，具体数值一律以社区 wiki 为准并标 `source`。

**v0.4 增量（P1-A / P1-B / P1-C 物品）**：

| 类别 | 数量 | 关键约束 | 详见 |
| --- | --- | --- | --- |
| 第 18 类 生物野获 | 25 | 23 项动物野获由生物聚集区按 20 格循环槽位表产出（`FAUNA_DROPS` 23 + `WILD_CRITTERS` 2）；不纳入 13 项不得入表；id 规则 `ef_` + slug 去 `item_` | §4.2.2 |
| 第 19 类 混天制品 | 50（新 46） | 与 `simpleFoodRecipes[].itemId` 一一对应；4 项复用第 15 类；`tier`：仅需 P1 来源 25 条 → P1，需 P2 聚集区物品 12 条 + 含待补原料 13 条 → P2 | §4.7 混天配方域（表 13） |
| 第 20 类 野采原生植物 | 6 | 由 §4.2.10 野采点产出；谷地 / 武陵作物与 4 变种沿用第 3 / 5 类既有物品，不新建 | §4.2.10.2 |

### 4.7 合成设备与配方（`buildings.ts` / `recipes.ts`）

> **全量数据见 `docs/RECIPES.md`**（warfarin.wiki 抓取：19 设施 / 388 行 → 374 条去重；**简易制作 73 条** = §3.21.1 药剂 / 杂项 17 + §3.21.2 食品 50 + 简易粉末 6；机器可读版 `docs/data/recipes.json`（含 `simpleRecipes` / `simpleFoodRecipes` / `simplePowderRecipes`）、`docs/data/simple_recipes_food.json`）。本节配方表是策划摘要；两者冲突时以 `docs/RECIPES.md` §5 的订正表为准（S12 不存在、液气转化机冲突、满瓶 78 种、表 3/表 5/表 7/表 9 多处占位已有确定数值）。

**设备与设施表（53 种，不含传送带/管道本体）**——耗电取官方「设备图鉴」/版本更新说明，单位 kW；`⚠️`=占位；`family` 决定复用上游通用生产逻辑（`machine`/`smelter`/`assembler`/`chemical`），实际配方由 `recipePolicies` 白名单收紧；`costs` 全部 `⚠️` 占位（M4/M8 调平）。

**表 A · 区域采集/发电设备（9 种，建在区域图资源点 / 生物聚集区上；规格见 §4.2.2）**

| ID | 名称 | 耗电 kW | 用途 | 阶段 | 来源 |
| --- | --- | --- | --- | --- | --- |
| `ef_miner` | 电驱矿机 | 5 | 源矿/紫晶矿 20/min×纯度 | P0 | 设备图鉴 |
| `ef_miner2` | 二型电驱矿机 | 10 | +蓝铁矿 20/min×纯度 | P0 | 设备图鉴 |
| `ef_miner_water` | 水驱矿机 | 0 | 赤铜矿（清水自供能） | P1 | 1.1 更新说明 |
| `ef_portable_miner` | 便携源石矿机 | 0 | 源矿（源矿自供能） | P1 | 设备图鉴 |
| `ef_pump` | 水泵 | 10 | 清水 20/min | P0 | 设备图鉴 |
| `ef_pump2` | 二型耐酸水泵 | 10 `⚠️` | 沉积酸 20/min | P1 | 1.2 春晓时 |
| `ef_gas_pump` | 气体收集泵 | 10 `⚠️` | 惰气 / 息壤气 20/min | P1 | 1.3 向渊行 |
| `ef_geothermal` | 地热发电站 | 发电 300 `⚠️` | 地热口→并网 | P0 | 占位 |
| `ef_bio_collector` | 生物收集器 | 10 `⚠️` | 生物聚集区按 20 格循环槽位表产动物野获（12 件/分）；每物品独立缓冲 50、顺序阻塞 | P1 | 本作原创（P1-A，§4.2.2） |

**表 B · 基地生产设备（25 种）**

| ID | 名称 | family | 耗电 kW | 工序组 | 阶段 | 备注 / 来源 |
| --- | --- | --- | --- | --- | --- | --- |
| `ef_smelter` | 精炼炉 | smelter | 5 | 精炼（含液体模式） | P0/P1 | 设备图鉴；液体模式（赤铜块线）1.1 |
| `ef_crusher` | 粉碎机 | smelter | 5 | 粉碎 | P0 | 设备图鉴 |
| `ef_parts` | 配件机 | assembler | 20 | 零件 | P0 | 设备图鉴 |
| `ef_shaper` | 塑形机 | assembler | 10 | 塑形 | P0 | 设备图鉴 |
| `ef_winder` | 装备原件机 | assembler | 10 | 装备原件 | P0 | 设备图鉴 |
| `ef_packager` | 封装机 | assembler | 20 | 封装 | P0 | 设备图鉴 |
| `ef_filler` | 灌装机 | assembler | 20 | 灌装 / 液体灌装 | P0 | 设备图鉴 |
| `ef_grinder` | 研磨机 | chemical | 50 | 研磨 | P0 | 设备图鉴 |
| `ef_reactor` | 反应池 | chemical | 50 | 反应（武陵液体线） | P1 | 设备图鉴；配方 §4.7 表 10 |
| `ef_reactor_lg` | 扩容反应池 | chemical | 50 `⚠️` | 反应（多端口、并发更多） | P1 | 1.2 春晓时「扩容反应」 |
| `ef_purifier` | 提纯机 | chemical | 50 `⚠️` | 提纯（赤铜溶液→赫铜溶液+沉积酸） | P1 | 1.2 春晓时「提纯技术」 |
| `ef_seeder` | 采种机 | assembler | 10 | 采种 | P0 | 设备图鉴 |
| `ef_planter` | 种植机 | assembler | 20 | 种植 / 液体种植 | P0/P1 | 设备图鉴；田块作物并入（§4.13） |
| `ef_xiran_oven` | 天有洪炉 | smelter | 50 | 洪炉（息壤/重息壤） | P0/P1 | 设备图鉴 |
| `ef_dismantler` | 拆解机 | assembler | 20 | 拆解 | P0 | 设备图鉴 |
| `ef_conv_lg` | 液气转化机 | chemical | 20 `⚠️` | 液气转化 | P0/P1 | TapTap 实测 + 1.3 液气转化 |
| `ef_conv_sg` | 固气转化机 | chemical | 20 `⚠️` | 固气转化 | P1 | 1.3 向渊行 |
| `ef_gas_spreader` | 气体散布机 | assembler | 10 `⚠️` | 扩散（**环境发射器**） | P0 | TapTap 实测（酸气 6/min → 氛围） |
| `ef_gas_reactor` | 气体反应炉 | chemical | 50 `⚠️` | 气体反应 | P2 | 1.3 向渊行 |
| `ef_waste` | 废料处理机 | chemical | 30 `⚠️` | 废液处理 | P2 | wiki 设备列表（配方待核） |
| `ef_balance` | 平衡炉 | chemical | 50 `⚠️` | 明晦中和 | P2 | 1.5 阵列 |
| `ef_magic1` | 明晦炉 | chemical | 50 `⚠️` | 阵列（息壤气激活） | P2 | 1.5「明炉燃火/晦型扩展」 |
| `ef_magic2` | 分影明晦炉 | chemical | 50 `⚠️` | 阵列（生成 2 个指定阵列设备） | P2 | 1.5「明晦分影」 |
| `ef_rebuild_port` | 重建供应端口 | special | — | 吞重建物资 → 建设值 | P2 | 1.5「重建供应」 |
| `ef_huntian` | 混天合成器 | assembler | 15 `⚠️` | 混天（杂项：食品 / 药剂 / 简易粉末） | P1（M4） | 3×3；4 通用输入 + 1 输出；只做 `domain: "misc"` 73 条（见下「混天 / 杂项配方域」） |

**表 C · 核心与电力（7 种）**

| ID | 名称 | 规格 | 阶段 |
| --- | --- | --- | --- |
| `ef_core` | 协议核心 | 5×5；200 kW；覆盖 24 格；连线 100 格；6 出 14 入（§4.3） | P0 |
| `ef_secondary_core` | 次级核心 | 3×3；最多 2 座/基地；新增 70×70 辖区；100 kW `⚠️`；4 出 6 入 `⚠️` | P1 |
| `ef_heatpool` | 热能池 | 燃料表 11；按需出力 | P0 |
| `ef_relay` | 中继器 | 连线 100 格；仅输电 | P0 |
| `ef_pole` | 供电桩 | 覆盖 12 格；连线 50 格 | P0 |
| `ef_relay_x` | 息壤中继器 | 自动连接 80 格内息壤电力设备，小范围供电 | P1 |
| `ef_pole_x` | 息壤供电桩 | 自动连接 80 格内协议核心/息壤中继器 + 30 格内息壤供电桩与设备 | P1 |

**表 D · 仓储、接入与暗管（12 种）**

| ID | 名称 | 说明 | 阶段 |
| --- | --- | --- | --- |
| `ef_gate` | 接入港 | **区域物流嵌合点**（§4.2.5）；3×3；4 出 2 入；入港缓冲 4 槽×50 | P0（原创） |
| `ef_loader` | 仓库存货口 | 带→核心仓库（过滤 + 上限 `⚠️`） | P0 |
| `ef_unloader` | 仓库取货口 | 核心仓库→带（过滤 + 30/min `⚠️`） | P0 |
| `ef_protocol_box` | 协议储存箱 | 1×1，5 kW；远程直连核心仓库（上限 `⚠️` 30/min/箱） | P0 |
| `ef_tank` / `ef_gas_tank` | 储液罐 / 储气罐 | 液体/气体缓冲容器（200 单位 `⚠️`） | P1 |
| `ef_udpipe_in` / `ef_udpipe_out` | 暗管入口 / 出口 | 成对直线 ≤300 格（`⚠️` 格折算） | P1 |
| `ef_udpipe_in2` / `ef_udpipe_out2` | 多口暗管入口 / 出口 | 多端口版本 | P1 |
| `ef_bus_src` / `ef_bus_seg` | 仓库存取线源桩 / 基段 | 存货口/取货口只能贴靠基段；简化为贴靠校验 | P1 |

> 物流件（不计入 53 种）：传送带 Mk.I 30/min、高速传送带 Mk.II 60/min、管道 120/min、分流器/管道分流器（1 进 3 出）、汇流器/管道汇流器（端口多源语义）、物品准入口/管道准入口（带/管上的限速吸附件）。`chemical` 族建筑的输入容量设 `accepts: "any"` 以同时吃固体、流体与气体物品。

**配方表（starter dataset）**；状态：✅=公开资料直接给出；⚠️=推算/占位。速率均按每分钟；“1:1 2s”= 2 秒 1 入 1 出（30/min）。

**表 1 · 精炼炉（5 kW，均 2s，1:1 → 30/min）**

| # | 输入 → 输出 | 状态 |
| --- | --- | --- |
| S1 | 蓝铁矿 → 蓝铁块 | ✅ |
| S2 | 紫晶矿 → 紫晶纤维 | ✅ |
| S3 | 源矿 → 晶体外壳 | ✅ |
| S4 | 致密晶体粉末 → 密制晶体 | ✅ |
| S5 | 致密蓝铁粉末 → 钢块 | ✅ |
| S6 | 高晶粉末 → 高晶纤维 | ✅ |
| S7 | 致密碳粉末 → 稳定碳块 | ✅ |
| S8 | 致密源石粉末 → 致密晶体粉末 | ✅ |
| S9 | 荞花 → 碳块 | ✅ |
| S10 | 砂叶 → 碳块 | ✅ |
| S11 | 赤铜矿 → 赤铜块（精炼炉**液体模式**/液辅熔炼，2s） | ⚠️ 配比占位（1.1 官方确认液体模式典型产物为赤铜块） |
| S12 | 赤铜块×1 + 酸气×1 → 灼铜块×1（**环境：酸气 ≥ 1**，4s） | ⚠️ 占位（环境叠加验证用；灼铜线属 P2） |

**表 2 · 粉碎机（5 kW，均 2s）**：蓝铁矿→蓝铁粉末 1:1 ✅；紫晶矿→紫晶粉末 1:1 ✅；源矿→源石粉末 1:1 ✅；碳块→碳粉末 1:2 ✅；晶体外壳→晶体外壳粉末 1:1 ✅；荞花→荞花粉末 1:2 ✅；柑实→柑实粉末 1:2 ✅；砂叶→砂叶粉末 **1:3** ✅；酮化灌木→酮化灌木粉末 1:2 ✅；锦草→锦草粉末 1:2 ✅；芽针→芽针粉末 1:2 ✅；赤铜矿→赤铜粉末 1:1 ⚠️（推算）；灰芦麦→面粉 1:2 ⚠️（P2）；蓬茸锦草→蓬茸锦草粉末 1:2、荆刺芽针→荆刺芽针粉末 1:2 ⚠️（P2）。

**表 3 · 配件机（20 kW）/ 塑形机（10 kW），均 2s**

- 配件机（1:1，30/min）✅：蓝铁块→铁制零件；紫晶纤维→紫晶零件；钢块→钢制零件；高晶纤维→高晶零件。⚠️：赤铜块→赤铜零件、赫铜块→赫铜零件、灼铜块→灼铜零件（P2 占位，配比同构）。
- 塑形机（2:1，60→30/min）✅：蓝铁块×2→蓝铁瓶；紫晶纤维×2→紫晶质瓶；钢块×2→钢质瓶；高晶纤维×2→高晶质瓶。⚠️：赤铜块×2→赤铜瓶、赫铜块×2→赫铜瓶（1.1/1.2 新增）；赤铜耐压罐（P2 占位）。

**表 4 · 研磨机（50 kW，均 2s，30/min 产出）✅**：`X粉末×2 + 砂叶粉末×1 → 致密X粉末×1`（X=蓝铁/源石/碳/晶体外壳）；`紫晶粉末×2 + 砂叶粉末×1 → 高晶粉末×1`；`荞花粉末×2 + 砂叶粉末×1 → 细磨荞花粉末×1`；`柑实粉末×2 + 砂叶粉末×1 → 细磨柑实粉末×1`。

**表 5 · 封装机（20 kW，均 10s → 6/min 产出）✅**

| 输入 → 输出 | 状态 |
| --- | --- |
| 紫晶零件×5 + 酮化灌木粉末×1 → 工业爆炸物×1（30 + 6 /min） | ✅ |
| 紫晶零件×5 + 源石粉末×10 → 低容谷地电池×1（30 + 60 /min） | ✅ |
| 铁制零件×10 + 源石粉末×15 → 中容谷地电池×1（60 + 90 /min） | ✅ |
| 钢制零件×10 + 致密源石粉末×15 → 高容谷地电池×1（60 + 90 /min） | ✅ |
| 息壤×5 + 致密源石粉末×15 → 低容武陵电池×1 | ✅（来源 ali213） |
| 中容武陵电池（原料含 武陵线中间体，比例待核） | ⚠️ 占位（1.2 物品列表确认存在） |
| 高容武陵电池（原料含 武陵线中间体，比例待核） | ⚠️ 占位（名称已核，配方待核） |

**表 6 · 灌装机（20 kW，均 10s → 6/min）✅**：紫晶质瓶×5 + 荞花粉末×5 → 荞愈胶囊；蓝铁瓶×10 + 荞花粉末×10 → 优质荞愈胶囊；钢质瓶×10 + 细磨荞花粉末×10 → 精选荞愈胶囊；柑实线 3 条同构（柑实罐头/优质/精选）；**液体灌装**（2s，30/min）：6 种瓶（紫晶质瓶/蓝铁瓶/高晶质瓶/钢质瓶/赤铜瓶/赫铜瓶）× 对应液体（清水/锦草溶液/芽针溶液/液化息壤/赤铜溶液/赫铜溶液/沉积酸/惰性壤晶废液…）→ 对应满瓶（§4.6 第 10 类，生成 24 种）；赤铜耐压罐灌装（气体，P1）。**武陵药剂线（P1，配方表在 wiki 上多为同构，数值待逐条校对）**：锦草软饮/优质锦草软饮、芽针针剂/优质芽针针剂、小瓶/大瓶/精选荞复锭剂、小瓶/大瓶/精选柑实冲剂、锦草凉茶/大碗锦草凉茶、芽针喷剂/大瓶芽针喷剂、荞愈药粉 —— 全部 `⚠️` 同构占位（10s 胶囊/锭剂线 或 2s 液体线，按 M8 校对替换）。

**表 7 · 装备原件机（10 kW，均 10s → 6/min）✅**：晶体外壳×5 + 紫晶纤维×5 → 紫晶装备原件；晶体外壳×10 + 蓝铁块×10 → 蓝铁装备原件；密制晶体×10 + 高晶纤维×10 → 高晶装备原件；密制晶体×10 + 息壤×10 → 息壤装备原件；**赤铜零件×10 + 息壤×10 → 赤铜装备原件**（1.1 官方：“可使用赤铜零件与息壤合成赤铜装备原件”，配比 `⚠️`）；**赫铜零件×10 + 重息壤×10 → 赫铜装备原件**（1.2 报道：重息壤 + 赫铜零件，配比 `⚠️`）；灼铜装备原件 ⚠️ P2 占位。

**表 8 · 采种机（10 kW）/ 种植机（20 kW），均 2s ✅（新作物为同构 ⚠️）**：采种：荞花/柑实/砂叶/酮化灌木 ×1 → 种子 ×2；种植：种子×1 → 植物×1（1:1）；液体种植：锦草种子/芽针种子 ×1 + 清水×1 → 锦草/芽针 ×2。**武陵 4 作物（灰芦麦/苦叶椒/琼叶参/金石稻）与农场 9 作物（平薯/茄果/青菜/脆蔗/球豆/多味菇/青叶莓/白瓜/籽油花）并入种植机**（原作为田块，§4.13），配方同构 ⚠️；副产：平薯→平薯叶、球豆→球豆壳（种植副产 ⚠️）；变种（映火荞花/黯银柑实/蓬茸锦草/荆刺芽针）按固定周期（如每 32 次产出 1 个，`⚠️`）确定性副产，不使用随机数。
- 注：植物主产线 = 本表；区域图零散野采点（§4.2.10）是前期补充与稀缺变种来源，**不替代本表**（野采不产粉末；粉末走粉碎机表 2 或混天表 14）。

**表 9 · 洪炉 / 转化机 / 提纯机 / 散布机 / 拆解机（✅=wiki 或实测直接给出）**

| 设备 | 配方 | 周期 | 状态 |
| --- | --- | --- | --- |
| 天有洪炉 | 稳定碳块×2 + 清水×1 → 息壤×1（60+30→30/min） | 2s | ✅ |
| 天有洪炉 | 息壤×2 + 壤晶废液×1 → 重息壤×1（1.2 新增：重息壤以息壤+壤晶废液为原料） | 2s | ⚠️ 比例占位 |
| 液气转化机 | 液化息壤×1 → 酸气×1 + 息壤气×4（6/min → 6 + 24/min） | 10s | ✅（TapTap 实测） |
| 液气转化机 | 沉积酸×1 ⇄ 酸气×1（双向 1:1） | 2s | ✅（endfieldtools 双向列出） |
| 固气转化机 | 息壤气×1 ⇄ 息壤×1 | 2s | ⚠️ 占位（1.3 向渊行新增设备） |
| 提纯机 | 赤铜溶液×4 → 赫铜溶液×1 + 沉积酸×1（30/min 节奏） | 2s | ✅（endfieldtools） |
| 气体散布机 | 酸气×1 → ∅（环境：酸气 +1，半径 10 格=640px，10s/次 = 6/min） | 10s | ✅（6/min 来自“维持氛围至少 6/min”） |
| 拆解机 | 任意满瓶×1 → 空瓶×1 + 内容液×1（赤铜耐压罐同理） | 2s | ✅（同构） |
| 气体反应炉 / 废料处理机 / 平衡炉 / 明晦炉 / 分影明晦炉 | 气体产物（水蒸气/重息壤气/气态赤铜·赫铜·灼铜·衡铜·衡息壤/浊型·清型辉铜气）、废液处理、明晦中和、阵列生成 | — | ⚠️ P2 占位（配方未公开或未校对；M8 校对） |
| 重建供应端口 | 铜封明壤元件 / 赤铜耐压罐 / 分离芯 / 息壤气灌装等重建物资 → 建设值 | — | ⚠️ P2 占位（1.5「重建供应」） |

**表 10 · 反应池 / 扩容反应池（50 kW，均 2s，30/min 节奏）✅（来源：华法琳 wiki 配方页 `mix_pool_1` / `mix_pool_2`）**

| # | 输入 → 输出 | 备注 |
| --- | --- | --- |
| R1 | 息壤×1 + 清水×1 → 液化息壤×1 | 武陵液体线起点 |
| R2 | 液化息壤×1 + 污水×1 → 壤晶废液×1 + 惰性壤晶废液×1 | 双输出；惰性废液去废料处理机（P2） |
| R3 | 壤晶废液×2 + 蓝铁粉末×1 → 壤晶×1 + 污水×1 | 双输出 |
| R4 | 赤铜粉末×1 + 沉积酸×1 → 赤铜溶液×1 | 1.2 赤铜线 |
| R5 | 赫铜溶液×2 + 蓝铁粉末×1 → 赫铜块×1 + 污水×1 | 1.2 赫铜线 |
| R6 | 重息壤×1 + 沉积酸×1 → 液化重息壤×1 | 1.2 |
| R7 | 锦草粉末×1 + 清水×1 → 锦草溶液×1 | 基础 |
| R8 | 芽针粉末×1 + 清水×1 → 芽针溶液×1 | 基础 |
| R9 | 籽油花×1 + 清水×1 → 菜籽油×1 | P2 农场线 |
| R10 | 平薯叶粉末×1 + 清水×1 → 饱食饲料×1 | P2 农场线 |
| R11 | 球豆壳粉末×1 + 清水×1 → 双效饱食饲料×1 | P2 农场线 |

> 反应池与扩容反应池共用配方表；扩容反应池“拥有更多端口并可同时进行更多化学反应”（1.2 官方），并发配方数/端口数 `⚠️` 占位（默认 2 个并行、6 入 4 出）。

**表 11 · 热能池燃料（`fuels`，效率 100%）✅**

| 燃料 | 发电 | 消耗 | 热值 = kW×60÷消耗 |
| --- | --- | --- | --- |
| 源矿 | 50 kW | 7.5/min | 0.4 MJ |
| 低容谷地电池 | 220 kW | 1.5/min | 8.8 MJ |
| 中容谷地电池 | 420 kW | 1.5/min | 16.8 MJ |
| 高容谷地电池 | 1100 kW | 1.5/min | 44 MJ |
| 低容武陵电池 | 1600 kW | 1.5/min | 64 MJ |
| 中容武陵电池 | ⚠️ 占位（估 2200 kW） | 1.5/min | ⚠️ |
| 高容武陵电池 | ⚠️ 占位（估 3000 kW） | 1.5/min | ⚠️ |

**混天 / 杂项配方域（v0.4 新增，P1-B；完整规格见 `docs/PATCH-01.md` §2）**

- **配方域 `domain`**：`type RecipeDomain = "industry" | "misc"`（缺省 `"industry"`）；`RecipePolicy.domain` 同样可选。`ef_huntian` 的 policy 只允许 `"misc"`；其他全部机器与机器族只允许 `domain ?? "industry"`（再叠加各自白名单）——**任何工业机器都选不到 misc 配方，`ef_huntian` 也选不到 industry 配方**。
- **设备 `ef_huntian` 混天合成器**（表 B 25 种之一）：3×3 格、15 kW `⚠️`、**4 个通用输入口**（传送带 / 管道均可，按配方校验）+ **1 个输出口**、输入每槽 50 / 输出 1 槽 50、无环境需求、复用上游 `assembler` family 生产循环（选配方 → 消耗 → 进度 → 产出）；断电 0 进度、缺料停、输出满停；默认不进核心仓库自动入库（同上游生产设备，靠存取口）；科技 `ef_t_huntian`（§4.9）；成本 `ef_iron_part ×10 + ef_crystal_shell ×10` `⚠️`（M4 调平）。
- **73 条 misc 配方**：`ef_simple_01..17`（药剂 / 杂项 ← `simpleRecipes`）+ `ef_food_*`（食品 / 饮品 50 ← `simpleFoodRecipes`，产物 `itemId = "ef_food_" + wikiSlug 去掉 "item_"`）+ `ef_powder_01..06`（简易粉末 6 ← `simplePowderRecipes`，产物沿用既有粉末 itemId）。**全部 `seconds: 2` / 批**（JSON 里 `seconds === null`，`⚠️` 可覆盖）；产出 / 输入数量按 wiki 原值；速率 = `qty × 60 / 2`。
- **生成方式**：`scripts/gen-huntian.mts` 读 `docs/data/recipes.json` → 生成 `src/eforge/content/huntian.ts`（保留 `wikiId` 反查，如 `wf_food_12`；`domain: "misc"`；**不得手抄、运行时不得读 `docs/data`**）；审计 A2 反查 JSON 逐条相等。
- **界面**：配方下拉只列 `misc`（分组：药品 / 食品 / 简易粉末 + 搜索）；空配方提示“混天合成器只生产简易制作类配方（食品 / 药剂 / 杂项）”；配方行标注「简易制作 · 2s/批 ⚠️」；简报物品表新增「混天制品」分组；缺料提示指向聚集区（动物野获）/ 野采点或采种线（植物）/ 工业配方。存档**无 schema 变更**（普通基地实体，含 `recipeId`；科技解锁写 `eforge.unlockedTechIds`）。

**表 12 · 混天配方 · 药剂 / 杂项（17 条，`ef_simple_01..17` ← `simpleRecipes`）**

| # | 配方 id | 配方（产出） | 输入 | 备注 |
| --- | --- | --- | --- | --- |
| 1 | `ef_simple_01` | 小瓶荞复锭剂×1 | 荞愈药粉×5 + 紫晶质瓶×5 |  |
| 2 | `ef_simple_02` | 大瓶荞复锭剂×1 | 荞愈药粉×10 + 蓝铁瓶×10 |  |
| 3 | `ef_simple_03` | 精选荞复锭剂×1 | 荞愈药粉×10 + 钢质瓶×10 |  |
| 4 | `ef_simple_04` | 小瓶柑实冲剂×1 | 柑实冲剂×5 + 紫晶质瓶×5 |  |
| 5 | `ef_simple_05` | 大瓶柑实冲剂×1 | 柑实冲剂×10 + 蓝铁瓶×10 |  |
| 6 | `ef_simple_06` | 精选柑实冲剂×1 | 柑实冲剂×10 + 钢质瓶×10 |  |
| 7 | `ef_simple_07` | 锦草凉茶×1 | 蓬茸锦草粉末×5 + 蓝铁瓶×10 | 变种作物粉末（表 8 副产） |
| 8 | `ef_simple_08` | 大碗锦草凉茶×1 | 蓬茸锦草粉末×5 + 钢质瓶×10 | 同上 |
| 9 | `ef_simple_09` | 芽针喷剂×1 | 荆刺芽针粉末×5 + 蓝铁瓶×10 | 变种作物粉末 |
| 10 | `ef_simple_10` | 大瓶芽针喷剂×1 | 荆刺芽针粉末×5 + 钢质瓶×10 | 同上 |
| 11 | `ef_simple_11` | 刻术瓶×1 | 紫晶质瓶×1 + 萤壳虫×1 | 萤壳虫 ← 虫鸣湿地（§4.2.2） |
| 12 | `ef_simple_12` | 刻术铁瓶×1 | 蓝铁瓶×1 + 萤壳虫×2 | 同上 |
| 13 | `ef_simple_13` | 附术瓶×1 | 紫晶质瓶×1 + 灼壳虫×1 | 灼壳虫 ← 虫鸣湿地 |
| 14 | `ef_simple_14` | 附术铁瓶×1 | 蓝铁瓶×1 + 灼壳虫×2 | 同上 |
| 15 | `ef_simple_15` | 意乱药剂×1 | 荞花粉末×2 + 柑实冲剂×2 + 紫晶质瓶×1 |  |
| 16 | `ef_simple_16` | 荞愈药粉×2 | 映火荞花×1 | 自举链：映火荞花（变种）→ 药粉 |
| 17 | `ef_simple_17` | 柑实冲剂×2 | 黯银柑实×1 | 自举链：黯银柑实（变种）→ 冲剂 |

- 药粉 / 冲剂既是中间体也是混天自身产物（#16 / #17），上层 #1–#6、#15 依赖它们 → 一台混天合成器不够时放两台。
- 原料：紫晶质瓶 / 蓝铁瓶 / 钢质瓶 ← 塑形机（表 3）；蓬茸锦草粉末 / 荆刺芽针粉末 ← 粉碎机 / 种植变种副产 / 混天表 14；萤壳虫 / 灼壳虫 ← 虫鸣湿地生物收集器（§4.2.2）；映火荞花 / 黯银柑实 ← 种植变种副产或野采点（§4.2.10）。

**表 13 · 混天配方 · 食品 / 饮品（50 条，`ef_food_*` ← `simpleFoodRecipes`）**

| # | 配方 id | 配方（产出） | 产物 itemId | 输入 |
| --- | --- | --- | --- | --- |
| 1 | `wf_food_01` | 星融果冻×1 | `ef_food_agfly_1_agmelee_1_moss_2_1` | 中空异香石×1 + 坚硬异香石×1 + 柑实粉末×1 |
| 2 | `wf_food_02` | 仿荤烩荞花×1 | `ef_food_agmelee_1_moss_1_lbmob_1_1` | 坚硬异香石×1 + 荞花×1 + 草籽干粉×1 |
| 3 | `wf_food_03` | 爆辣焗烤源石虫×1 | `ef_food_agmelee_1_sp_2_slimeml_1_1` | 坚硬异香石×1 + 虫肉×1 + 苦叶椒×1 |
| 4 | `wf_food_04` | 雅各布的遗产×1 | `ef_food_agrange_1_erhound_1_sp_1_1` | 高能异香石×1 + 刺鼻干肉×1 + 灰芦麦×1 |
| 5 | `wf_food_05` | 简易镇痛药膏×1 | `ef_food_agrange_1_lbshamman_bottled_1` | 高能异香石×1 + 软骨碎屑×1 + 紫晶质瓶×1 |
| 6 | `wf_food_06` | 手工怪味酸糖×1 | `ef_food_agrange_1_moss_2_lbmob_1_1` | 高能异香石×1 + 柑实粉末×1 + 草籽干粉×1 |
| 7 | `wf_food_07` | 柑实罐头×1 | `ef_food_bottled_food_1` | 柑实粉末×5 + 紫晶质瓶×5 |
| 8 | `wf_food_08` | 优质柑实罐头×1 | `ef_food_bottled_food_2` | 柑实粉末×10 + 蓝铁瓶×10 |
| 9 | `wf_food_09` | 怪味肉酱×1 | `ef_food_bottled_moss_2_animal_1` | 柑实粉末×2 + 兽肉×2 + 紫晶质瓶×1 |
| 10 | `wf_food_10` | 荞愈胶囊×1 | `ef_food_bottled_rec_hp_1` | 荞花粉末×5 + 紫晶质瓶×5 |
| 11 | `wf_food_11` | 优质荞愈胶囊×1 | `ef_food_bottled_rec_hp_2` | 荞花粉末×10 + 蓝铁瓶×10 |
| 12 | `wf_food_12` | 谷地馅饼×1 | `ef_food_corp1_animal_1` | 灰芦麦×8 + 兽肉×4 |
| 13 | `wf_food_13` | 辣炒肉丁×1 | `ef_food_corp2_animal_1` | 苦叶椒×8 + 兽肉×4 |
| 14 | `wf_food_14` | 清炖兽排参须汤×1 | `ef_food_corp3_animal_1` | 琼叶参×8 + 兽肉×4 |
| 15 | `wf_food_15` | 正本补元汤剂×1 | `ef_food_corp3_grass1_1` | 琼叶参×8 + 锦草粉末×8 |
| 16 | `wf_food_16` | 武陵炒饭×1 | `ef_food_corp4_animal_1` | 金石稻×8 + 兽肉×4 |
| 17 | `wf_food_17` | 锦素炒饭×1 | `ef_food_corp4_grass2_1` | 金石稻×8 + 芽针粉末×8 |
| 18 | `wf_food_18` | 罗德岛特制口粮×1 | `ef_food_corp4_spc` | 坚韧的水×1 + 金石稻×2 + 兽肉×1 |
| 19 | `wf_food_19` | 炖肉会议×1 | `ef_food_dog_1_slimeml_1_1` | 兽肉×1 + 虫肉×1 |
| 20 | `wf_food_20` | 田家特色烂肉面×1 | `ef_food_dog_hsmob_corp_1` | 兽肉×2 + 新笋×2 + 灰芦麦×2 |
| 21 | `wf_food_21` | 雾火之花×1 | `ef_food_erhound_1_agmelee_1_moss_1_1` | 刺鼻干肉×1 + 坚硬异香石×1 + 荞花粉末×1 |
| 22 | `wf_food_22` | 回响秘剂×1 | `ef_food_ethillu_1_wgslime_1_wgthorns_1_1` | 回响尘埃×1 + 坚韧的水×1 + 天然气泡水×1 |
| 23 | `wf_food_23` | 可食用巢雕×1 | `ef_food_firebat_1_agrange_1_1` | 异色油脂×1 + 高能异香石×1 |
| 24 | `wf_food_24` | 潘师傅蛋羹×1 | `ef_food_hscrane_1_hsmob_1_grass_1_1` | 竹林虫蛹×1 + 新笋×1 + 锦草粉末×1 |
| 25 | `wf_food_25` | 清炖息壤球×1 | `ef_food_hsfly_1_slimeml_1_hsmob_1_1` | 水灯虫的灯坠×1 + 新笋×1 + 虫肉×1 |
| 26 | `wf_food_26` | 武陵乱炒×1 | `ef_food_hshog_1_hsmob_1_slimeml_1_1` | 球刺兽的肝脏×1 + 新笋×1 + 金石稻×1 |
| 27 | `wf_food_27` | 竹笋炒肉×1 | `ef_food_hsmob_1_dog_1_1` | 新笋×1 + 兽肉×1 + 琼叶参×1 |
| 28 | `wf_food_28` | 炝炒时蔬×1 | `ef_food_hsmob_1_grass_2_1` | 新笋×1 + 芽针粉末×1 + 琼叶参×1 |
| 29 | `wf_food_29` | 草本清凉饮×1 | `ef_food_inkbiter_1_wgshoal_1_1` | 小墨团×1 + 甜腻黑水×1 |
| 30 | `wf_food_30` | 酥麻炸虫蛹×1 | `ef_food_inkkirin_1_hscrane_1_1` | 降劫雨露×1 + 竹林虫蛹×2 |
| 31 | `wf_food_31` | 陈皮拌笋×1 | `ef_food_jzmonk_1_hsmob_1_1` | 百年陈皮×1 + 新笋×2 |
| 32 | `wf_food_32` | 僭越的蜜饼×1 | `ef_food_jzmonk_1_mushbug_spmushroom1_1` | 百年陈皮×1 + 菌王之尘×1 + 健谈的蘑菇×2 |
| 33 | `wf_food_33` | 洗灾秘剂×1 | `ef_food_klbuds_1_hsfly_1_1` | 残影露滴×1 + 水灯虫的灯坠×1 |
| 34 | `wf_food_34` | 蓄石秘剂×1 | `ef_food_klcreatures_1_wgthorns_1_1` | 影兽衔石×1 + 天然气泡水×1 |
| 35 | `wf_food_35` | 塞什卡风肉排×1 | `ef_food_lbmob_1_dog_1_moss_1_1` | 草籽干粉×1 + 兽肉×1 + 荞花粉末×1 |
| 36 | `wf_food_36` | 软骨饼干×1 | `ef_food_lbmob_1_lbshamman_1_sp_1_1` | 草籽干粉×1 + 软骨碎屑×1 + 灰芦麦×1 |
| 37 | `wf_food_37` | 秘方醒神茶×1 | `ef_food_lbmob_1_moss_2_bottled_1` | 草籽干粉×1 + 柑实粉末×1 + 紫晶质瓶×1 |
| 38 | `wf_food_38` | 速食骨汤×1 | `ef_food_lbshamman_1_agmelee_1_1` | 软骨碎屑×1 + 坚硬异香石×1 |
| 39 | `wf_food_39` | 约翰老爹汉堡×1 | `ef_food_lbshield_1_slimeml_1_dog_1_1` | 苦涩麦粉×1 + 虫肉×1 + 兽肉×1 |
| 40 | `wf_food_40` | 开工日肉汤×1 | `ef_food_mimicw_1_moss_1_moss_2_1` | 虬兽的须×1 + 荞花粉末×1 + 柑实粉末×1 |
| 41 | `wf_food_41` | 小蜜虫布丁×1 | `ef_food_slimeml_1_agrange_1_moss_2_1` | 虫肉×1 + 高能异香石×1 + 柑实粉末×1 |
| 42 | `wf_food_42` | 手撕虫肉×1 | `ef_food_slimeml_1_erhound_1_agfly_1_1` | 虫肉×1 + 刺鼻干肉×1 + 中空异香石×1 |
| 43 | `wf_food_43` | 香焗兽肝×1 | `ef_food_slwood_1_hshog_1_1` | 虫角嫩枝×2 + 球刺兽的肝脏×1 |
| 44 | `wf_food_44` | 枢纽区应急餐×1 | `ef_food_sp_1_moss_1_agmelee_1_1` | 荞花粉末×1 + 坚硬异香石×1 + 灰芦麦×1 |
| 45 | `wf_food_45` | 爆辣腌渍水果×1 | `ef_food_sp_2_moss_2_agrange_1_1` | 柑实粉末×1 + 高能异香石×1 + 苦叶椒×1 |
| 46 | `wf_food_46` | 小糖画×1 | `ef_food_wgshoal_1_grass_1_grass_2_1` | 甜腻黑水×1 + 锦草粉末×1 + 芽针粉末×1 |
| 47 | `wf_food_47` | 龙泡泡蔬菜冻×1 | `ef_food_wgslime_1_hsmob_1_grass_2_1` | 坚韧的水×1 + 新笋×1 + 芽针粉末×1 |
| 48 | `wf_food_48` | 神秘气泡饮料×1 | `ef_food_wgslime_1_wgthorns_1_1` | 坚韧的水×1 + 天然气泡水×1 |
| 49 | `wf_food_49` | 油爆“双脆”×1 | `ef_food_wgthorns_1_hshog_1_hsmob_1_1` | 天然气泡水×1 + 球刺兽的肝脏×1 + 新笋×1 |
| 50 | `wf_food_50` | 菌王之血×1 | `ef_food_wgthorns_1_mushbug_spmushroom1_1` | 天然气泡水×1 + 菌王之尘×2 + 健谈的蘑菇×1 |

- **复用第 15 类的 4 项**（与灌装机产物同名同物，沿用既有 itemId，不新建）：`wf_food_07` 柑实罐头 `ef_food_bottled_food_1`、`wf_food_08` 优质柑实罐头 `ef_food_bottled_food_2`、`wf_food_10` 荞愈胶囊 `ef_food_bottled_rec_hp_1`、`wf_food_11` 优质荞愈胶囊 `ef_food_bottled_rec_hp_2` → 双来源（灌装机 + 混天）；其余 46 项为新物品（第 19 类）。
- 原料名 → itemId 规则：`ef_` + wiki slug 去 `item_`（兽肉 `ef_drop_dog_1`、虫肉 `ef_drop_slimeml_1`、坚韧的水 `ef_drop_wgslime_1`、新笋 `ef_drop_hsmob_1`、健谈的蘑菇 `ef_plant_grass_spmushroom_1`、虫角嫩枝 `ef_drop_slwood_1` 等）；粉末 / 瓶 / 药粉 / 冲剂沿用既有物品。
- **可达性分层**：**25 条仅需 P0 / P1 来源**（`wf_food_07`–`20`、`24`–`28`、`40`、`43`、`46`–`49`：动物野获 ← 生物聚集区；新笋 / 健谈的蘑菇 / 虫角嫩枝 ← 野采点；作物 ← 采种 + 种植或野采；粉末 / 瓶 ← 工业配方或混天自身）；**12 条需 P2 聚集区物品**（`wf_food_01`、`03`、`04`、`21`、`23`、`29`、`30`、`34`、`41`、`42`、`44`、`45`：异香石系 `ef_drop_agmelee_1` / `ef_drop_agrange_1` / `ef_drop_agfly_1` ← `eco_aroma`；小墨团 `ef_drop_inkbiter_1`、降劫雨露 `ef_drop_inkkirin_1`、影兽衔石 `ef_drop_klcreatures_1` ← `eco_ink`，两区 P2 灰态）；**13 条含待补来源原料**（`wf_food_02`、`05`、`06`、`22`、`31`、`32`、`33`、`35`、`36`、`37`、`38`、`39`、`50`：`PENDING_SOURCE_INPUTS` 7 项 —— 草籽干粉 `ef_drop_lbmob_1`×5、软骨碎屑 `ef_drop_lbshamman_1`×3、百年陈皮 `ef_drop_jzmonk_1`×2、菌王之尘 `ef_drop_mushbug_1`×2、回响尘埃 `ef_drop_ethillu_1`×1、残影露滴 `ef_drop_klbuds_1`×1、苦涩麦粉 `ef_drop_lbshield_1`×1，均为 P2 敌怪 / 精英掉落，登记 `placeholder-list.md`，不阻塞 M4 验收）。
- 没有「简易制作」表的 17 个物品页：精选柑实罐头、锦草软饮 / 优质锦草软饮、芽针针剂 / 优质芽针针剂、精选荞愈胶囊、工业爆炸物；10 种餐馆饮品（大碗碎茶、瓶装兽奶、玉米汁、瓶装脆蔗汁、梨花香茶、游人酒、瓶装优质兽奶、陈酿葡萄露、潮前龙井、瓶装霞莓饮）→ 只走封装机 / 灌装机，或不入表。

**表 14 · 混天配方 · 简易粉末（6 条，`ef_powder_01..06` ← `simplePowderRecipes`）**

| # | 配方 id | 混天配方 id | 产出 | 产物 itemId | 输入 |
| --- | --- | --- | --- | --- | --- |
| 1 | `wf_powder_01` | `ef_powder_01` | 锦草粉末×2 | `ef_plant_grass_powder_1` | 锦草×1 |
| 2 | `wf_powder_02` | `ef_powder_02` | 芽针粉末×2 | `ef_plant_grass_powder_2` | 芽针×1 |
| 3 | `wf_powder_03` | `ef_powder_03` | 蓬茸锦草粉末×2 | `ef_plant_grass_spc_powder_1` | 蓬茸锦草×1 |
| 4 | `wf_powder_04` | `ef_powder_04` | 荆刺芽针粉末×2 | `ef_plant_grass_spc_powder_2` | 荆刺芽针×1 |
| 5 | `wf_powder_05` | `ef_powder_05` | 荞花粉末×2 | `ef_plant_moss_powder_1` | 荞花×1 |
| 6 | `wf_powder_06` | `ef_powder_06` | 柑实粉末×2 | `ef_plant_moss_powder_2` | 柑实×1 |

- `植物×1 → 粉末×2`，与表 2 粉碎机**同产物、同配比** → 双来源（粉碎机 5 kW / 混天 15 kW，任选）；产物沿用既有粉末物品，不新建 itemId。

**本作原创占位与待校对（明确非终末地数据或未核实）**：研究数据 3 种及其配方、全部 `costs` 与链接成本、环境半径 10 格与叠加上限 3、`ef_geothermal` 300 kW、次级核心数值、仓储口/存取线/储罐数值、扩容反应池并发/端口、所有 `⚠️` 反应与凝胶配方（S11/S12、重息壤比例、武陵药剂线、武陵电池、赤铜/赫铜装备原件配比、气体/明晦/阵列全部配方）、链接在途延迟仅 UI 估算；**v0.4 新增占位**：生物收集器 5s/槽、10 kW、成本 `ef_iron_part ×8 + ef_amethyst_part ×8`、掉落 `slots`；混天合成器 3×3、15 kW、4 进 1 出、成本、misc 配方统一 2s/批；野采点 56 处坐标、20 物种 `yield`（2 或 1）与 `respawnSteps`（600–1800 步）；13 条食品的 7 项待补原料。

### 4.8 合成环境系统（C4，`src/game/eforge/environment.ts`）

| 术语 | 定义 |
| --- | --- |
| 环境因子 `EnvFactor` | `acid`（酸气氛围，`max: 3`，色 `#b6d957`）；引擎支持任意多因子（留 `thermal` 作回归样例） |
| 自然基线 | 每星球每因子基础等级；Eforge 全 0（可配数据） |
| 发射器 | `buildingId → { factor, radius, strength }`；活跃时对覆盖圆内（`dx²+dy² ≤ r²`，坐标取建筑中心）贡献 `strength` 级 |
| 等级 | `level(f, p) = min(max, baseline + Σ 覆盖 p 的活跃发射器 strength)` |
| 活跃判定 | 当且仅当该建筑**本模拟步成功推进了扩散配方**（通电 + 有酸气输入）。酸气断供 → 下一步失去环境 → 范围内依赖设备停机；**不落盘** |
| 环境约束配方 | `environment: { acid: n }`；每步开工前查 `level ≥ n`，否则不推进 `progress`，读数给出 `missingEnvironment` |

```ts
// 运行时（挂在 PersistentSimulationRuntime，与上游核缓存并列）
export interface EnvironmentRuntime {
  revision: number;             // 活跃发射器集合 / 拓扑变化时 +1
  activeKey: string;            // 活跃发射器 id 排序拼接
  emittersByFactor: Record<string, Array<{ x: number; y: number; r2: number; strength: number }>>;
}
export function envLevelAt(rt, rules, planetId, factor, x, y): number;
export function recipeEnvironmentStatus(rt, rules, planetId, recipe, x, y):
  { ok: true } | { ok: false; missing: { factor: string; need: number; have: number }[] };
```

**Tick 接线**（`runPlanetSimulationPhase`，约 `engine.ts:7314–7660`）：

1. 步首：若上步 `emittersDirty`（放置/拆除/配方/开关/切星球）重建发射器表，`revision++`。
2. 机器循环内、推进进度之前：`recipe.environment` 非空 → 查 `recipeEnvironmentStatus`；不满足 → 不推进进度、`utilization=0`、记录缺失；满足照常。发射器建筑本步推进了进度 → 记入 `activeEmitters`；循环结束后与 `activeKey` 比较，变化则 `revision++`（下一步生效，允许 1 步延迟，无环依赖、确定性）。
3. 性能：每步 `levelCache` 以 `(factor, cellX, cellY)` 为键（`cell = 10 格`）；`recipeEnvironmentStatus` 结果缓存在实体运行时对象上，仅在 `revision` 变化时重算 → **稳态每台机器每步 O(1)**；发射器 < 128 个线性扫描（平方距离整数比较），否则空间哈希。
4. 不写任何状态字段；`replacePersistentSimulationRuntimeState`/checkpoint 只重置 `EnvironmentRuntime`。

**界面**：环境层开关（只在开启或选中相关设备时渲染）：活跃发射器半透明圆（因子色 8% 填充 + 虚线边 + “酸气 +1”标签），不活跃灰虚线；环境不足的机器红色角标；设备检视器环境区块（`环境：酸气氛围 1/1 ✓（气体散布机 · 活跃）` / `环境不足：需要 酸气氛围 ≥1，当前 0。把设备移入气体散布机的覆盖范围，或检查散布机的供电与酸气供应。`）；配方卡徽标 `酸气≥1`；告警分组“环境不足 · N 台”；蓝图粘贴预览若含环境需求配方却没有发射器 → 黄色提示。

**测试**：等级叠加/封顶/边界/多星球/断供 1 步后失效/恢复/两散布机叠加到 2/拆一台回 1/存档重载后与连续运行状态哈希一致。

### 4.9 科技 / 工业计划（C6）

- **研究数据**在研发站（`ef_research`，复用上游 `matrix_lab` 重命名，`⚠️` 成本；30 kW）生产（`placeholder`）：`工业数据·基础：源石粉末×4 + 晶体外壳×2 → 2，6s`；`进阶：基础×1 + 紫晶零件×2 → 1，8s`；`精密：进阶×1 + 高晶零件×1 → 1，10s`。
- **引擎**：科技 `costs` 允许引用本包物品；研发站可接受的输入 = 当前（可见）科技成本涉及的物品并集（`eforgeResearch.ts`）；`remainingResearchCosts` 与科研站输入逻辑去掉 `MATRIX_ITEM_IDS` 硬编码（legacy 模式回退 6 矩阵）。
- **科技树**（20 节点，对应官方「基础工业计划 + 武陵工业（二期/三期/气体/阵列）」的桌面化收敛；成本 `⚠️`；`requiredTechId` 绑定到配方/建筑后自动解锁；节点命名尽量沿用官方工业计划名）：

| ID | 名称 | 前置 | 成本 | 解锁（关键项） |
| --- | --- | --- | --- | --- |
| `ef_t_basic` | 基础工业·一期 | — | 初始已完成 | 电驱矿机、便携源石矿机、精炼炉、粉碎机、传送带、热能池、协议核心、**接入港**、物流干线 Mk.I、电力线 Mk.I、供电桩、中继器 |
| `ef_t_logistics` | 物流分拣 | 基础 | 基础×8 | 分流器、物品准入口（限速）、仓库存货口/取货口、协议储存箱、高速传送带、系统蓝图「基础电池模块」 |
| `ef_t_parts` | 零件加工 | 基础 | 基础×8 | 配件机、塑形机、四种零件/瓶 |
| `ef_t_pack` | 封装工艺 | 基础 | 基础×12 | 封装机、低/中/高容谷地电池、工业爆炸物 |
| `ef_t_huntian` | 混天合成 | 基础 | 基础×8 `⚠️` | 混天合成器 `ef_huntian`；杂项配方域（73 条简易制作：药剂 / 杂项 17 + 食品 50 + 简易粉末 6） |
| `ef_t_plant` | 种植调配 | 基础 | 基础×8 | 采种机、种植机、4 条谷地种子循环、锦草/芽针液体种植 |
| `ef_t_grind` | 研磨工艺 | 塑形 | 基础×12 + 进阶×6 | 研磨机、致密/细磨粉末 |
| `ef_t_fill` | 灌装工艺 | 塑形 + 种植 | 基础×14 + 进阶×6 | 灌装机、荞愈胶囊/柑实罐头线、液体灌装、拆解机、系统蓝图「采种循环」 |
| `ef_t_equip` | 装备原件 | 封装 | 基础×16 + 进阶×4 | 装备原件机、4 种基础装备原件 |
| `ef_t_power2` | 电力·二期 | 基础 | 基础×10 + 进阶×4 | 电力线 Mk.II、地热发电站、次级核心（P1） |
| `ef_t_blueiron` | 蓝铁工业 | 封装 | 基础×18 + 进阶×8 | 二型电驱矿机、蓝铁线、钢块、钢制零件/瓶、高速传送带 |
| `ef_t_wuling1` | 武陵工业·一期（洪炉） | 研磨 | 基础×20 + 进阶×10 | 天有洪炉、息壤、液化息壤、液气转化机、气体散布机、酸气氛围、反应池（溶液/液化息壤/壤晶线）、系统蓝图「酸气供料模块」 |
| `ef_t_wuling2` | 武陵工业·二期（水辅采掘/暗管/液辅熔炼） | 武陵一期 + 物流分拣 | 进阶×16 + 精密×4 | 水驱矿机、赤铜矿、赤铜粉末/溶液/块/零件/瓶、暗管入口/出口、物流干线 Mk.II、精炼炉液体模式 |
| `ef_t_wuling3` | 武陵工业·三期（耐酸/提纯/扩容/重息壤） | 武陵二期 + 装备原件 | 进阶×24 + 精密×10 | 二型耐酸水泵、沉积酸、扩容反应池、提纯机、赫铜线（赫铜溶液/块/零件/瓶/装备原件）、重息壤、液化重息壤、赤铜装备原件、中容武陵电池、多口暗管、物流干线 Mk.III |
| `ef_t_dismantle` | 拆解回收 | 武陵一期 | 进阶×8 + 精密×4 | 拆解机、溶液线、储液罐 |
| `ef_t_gas` | 气体工业（向渊行） | 武陵三期 | 精密×16 | 气体收集泵（惰气/息壤气）、固气转化机、气体反应炉、储气罐、气体灌装与拆解、气体产物（P2） |
| `ef_t_array` | 阵列工业（明晦/重建） | 气体工业 | 精密×24 | 平衡炉、明晦炉、分影明晦炉、重建供应端口、重建物资（P2） |
| `ef_t_agri` | 农场与食品 | 种植调配 | 基础×12 + 进阶×6 | 农场 9 作物、面粉/淀粉/砂糖/菜籽油/饲料等（P2） |
| `ef_t_module` | 电驱模块 | 基础 + 零件加工 | 基础×10 + 进阶×4 | 电驱模块开关（采集站/矿机 +50% 产出、耗电×2） |
| `ef_t_outpost` | 前哨基地与据点建设 | 武陵二期 + 装备原件 | 进阶×20 + 精密×8 | 前哨基地槽位 ×2、基地↔基地 物流干线/电力线、据点订单与调度商店升级、息壤供电桩/中继器 |

- 科技页标题“工业计划”，节点显示“解锁：设备/配方”（`getTechUnlocks(techId)` 反向索引）；按计划分组折叠：**基础工业（11 节点）/ 武陵工业（6 节点）/ 拓展（3 节点）**。
- 里程碑：基础×11（含 `ef_t_huntian`）初始；`ef_t_basic` 自动完成。M4 落基础 11 节点 + 武陵一期；M6 落武陵二期（赤铜线，酸气链演示需要）；M8 落武陵三期 + 气体 + 阵列 + 农场 + 拓展（电驱模块 / 前哨基地）。

### 4.10 蓝图与批量模式（C8）

- 复用上游蓝图捕获/粘贴/旋转/队列施工；`BlueprintDefinition` 仅允许 `eforge.core` 可见 ID。
- **含接入港的蓝图**：粘贴时生成的 `ef_gate` 不绑定链接；若蓝图带“区域链接占位”标记，粘贴完成后提示“到区域图为新接入港绑定干线”（可选）。
- **分享码**：`EFB1.` + base64url(zstd(JSON 蓝图最小字段)) + 4 字节校验；导入校验体积（≤ 256 KB）、节点数（≤ 2048）、ID 合法、跨模式拒绝。
- **批量模式**（快捷键 `X`）：框选（画布拖拽矩形）→ 工具栏：移动（拖拽）、旋转 90°、复制、删除、存为蓝图、收纳；一次提交为一个事务（复用上游批量命令/撤销栈）。批量删除含已绑定接入港 → 拦截并列出需先解绑的链接。
- **系统蓝图**（随科技赠送）：`系统·基础电池模块`（源矿→源石粉末→低容电池 6/min 最小闭环，含 1 个接入港）、`系统·采种循环`（1 采种 + 2 种植）、`系统·酸气供料模块`（洪炉→液气→散布机）、`系统·武陵赤铜模块`（P1：赤铜溶液→赤铜块线，含反应池/提纯机选配）。

### 4.11 工业简报与智能提示（C7）

- 数据：复用上游 `productionStatistics` 采样，新增按物品的 `理论产出（满供满电满环境）= Σ 设备 配方速率×速度倍率`、`实际产出/消耗`、`原料收支（净变化）`、`设备状态分布`、电网供需；**新增区域读数**：每采集站 产出/供电比例/缓冲占用/停机原因、每条物流干线 理论容量 vs 实际流量/利用率/回压状态、每条电力线 外送需求 vs 实际供应。
- 面板（`BriefingPanel`）：总览页 + **区域页**（资源点/采集站/干线列表、利用率条、瓶颈排序）；物品表（图标、理论/实际 /min、消耗 /min、净、趋势）、设备表（利用率、状态、缺口）、电网卡片、告警列表；
- 智能提示（`briefing.ts` 纯函数，输入 state + 读数 → `Hint[]`）：`缺电`、`缺料`（指向最上游缺口物品与受影响的配方/资源点）、`堵塞`、`缺环境`、`未接入电网/未在辖区`、**`采集站未通电`（“源矿点 A 未接电力线：在区域图从主基地拉一条电力线”）**、**`干线已满`（“源矿→主基地 干线 120/min 已满，升级到 Mk.II 或再建一条”）**、**`接入港缓冲满`**、**`无空闲接入港`**；在配方详情页与检视器显示（对应终末地“配方详情页智能提示”）。

### 4.12 据点 / 地区建设（C9，P1）

- 状态 `state.eforge = { ..., region: EforgeRegionState, regionLevel, buildValue, tokens, orders: Order[], shop: {...}, claimedBlueprintIds }`（v48 唯一新增段）。
- 订单：3 槽，每 20 分钟（可配）刷新或完成后刷新；`{ itemId, amount, rewardTokens, rewardBuild, outpostId }`；交付从**任一基地核心仓库**扣除（原子，面板选择出资基地）；完成后 +调度券 +建设值；建设值满 → 地区等级 +1，解锁更高档订单、商店货架、**前哨基地槽位**（`unlockedBaseSlots`）。
- 商店：调度券兑换 电驱模块 / 研究数据 / 少量原料 / 蓝图槽 / 前哨基地基座；价格 `⚠️`。
- 面板 `OutpostPanel`：订单卡片、一键交付（仓库不足时说明缺多少）、地区等级进度条、商店；重建供应端口（P2）进度并入本面板。
- 订单物品范围：只用 `eforge.core` 已声明且已解锁的工业物品（M4 起订单池随科技扩充）。

### 4.13 偏差与简化（写进游戏内“关于”页）

| 终末地 | 本作 | 原因 |
| --- | --- | --- |
| 开放世界 3D 地图 + 野外实时采矿/拉带/拉电 | **区域图**：有限节点-链接图（资源点/基地/据点 + 采集站 + 物流干线 + 电力线） | 用户设计的“双层地图”；桌面化抽象，让基地画布专注合成 |
| 3D 网格占地/朝向/端口 | 基地画布无限自由坐标 + 节点端口；可建区按 70×70 格辖区并集判定；区域图无限方向 | 场地/传送带沿用上游（用户要求） |
| 多物品共线 + 准入口过滤 | 单物品带 + 选择带物品；准入口保留“限速”语义；物流干线也是单物品 | 上游 `BeltConnection.itemId` 单物品模型（D7） |
| 物流桥 / 管道桥 | 不需要（线条/管道交叉天然不互通） | 节点-连线画布 |
| 供电桩 30 m 短距运输 / 中继器 90→100 m | 以“格”折算为 12/50/100 格 | 无米制坐标 |
| 区域物流有在途时间；电线有电压/线损 | 物流干线瞬时、限容；延迟只做 UI 估算；电力线只有 kW 容量、无损耗 | 确定性 + 存档小 + 性能（D11） |
| 水驱矿机用清水自供能 | 0 kW，但不真的消耗清水 | 区域图不做多输入采集站（简化） |
| 田块（户外种植 9+ 作物） | 并入基地内种植机配方（P2）；变种按固定周期副产，不用随机数 | 减少一层户外地块实体 |
| 工业点/工业点数 + 采录桩 | 研究数据物品（3 档）+ 科技树 20 节点 | 上游科技为物品成本结构 |
| 气体扩散/液体压力/明晦阵列规则 | 圆域硬边界叠加；管道为速率边；明晦/阵列按 P2 占位（仅保留产物图标与占位配方） | 确定性 + 性能；资料未公开 |
| 生物掉落的物种精确概率 | 每个聚集区 20 格循环槽位表（长期比例 = `slots / 20`），无随机、不掷骰子 | 确定性 + 可审计（P1-A；比例占位 `⚠️`） |
| 开放世界植物采集点 + 刷新时间 | 区域图 56 处零散野采点（非节点）：点击采集直接进收纳基地核心仓库，整数步倒计时再生、不欠账（每点最多存 1 次） | 桌面前期补充与稀缺变种来源；主产线仍是采种 + 种植（P1-C） |
| 物品页「简易制作」（无生产设施） | 混天合成器 `ef_huntian`（3×3、15 kW、4 通用输入 + 1 输出）+ 配方域 `misc` 73 条，统一 2s/批 | 让 73 条无设施配方可机器生产（P1-B） |
| 滑索 / 共享设备 / 留言信标 / 战斗塔 / 装饰 / 探索 / 角色 | 不做（滑索用户明确不要） | 产品定位 + 用户要求 |

---

## 5. 引擎改造清单（C1–C12）

> 通用：只加可选字段/可选分支；`isEforgeRules()` 为 false 时走上游原路；每项配“legacy 回归 + eforge 新测”。

| 编号 | 内容 | 关键点 | 里程碑 |
| --- | --- | --- | --- |
| C1 | 内容替换层与门控 | `catalog.ts`（`getVisibleItemIds/RecipeIds/BuildingIds/TechnologyIds`，始终只显 `eforge.core`）；过滤点：建造栏、配方选择、图鉴、科技页、命令面板、蓝图/施工/批量校验、开局默认、**星球/基地切换**；`bootstrapEforgeContent()` 在主线程与全部 worker 入口调用；原生权威协商在 eforge 下 `unsupported`（照抄上游 `scripted` 内容包的门控路径）；`eforge.core` 包格式 v6 | M1 |
| C2 | 终末地电力 | `eforge/power.ts`：节点表、自动连线、覆盖归属、发电/燃料、优先级分配、`powerFactor` 写回；**区域外送负载/地热并网注入接入**（§4.4）；eforge 模式跳过上游星球电网汇总；读数模型给 overlay（连线、覆盖圆、缺电设备、外送/并网） | M2（基地内）/ M3（区域耦合） |
| C3 | 管道与限流 | `PipeConnection`（复用带子推进，抽 `advanceConveyorLike`）；`BeltConnection.rateLimitPerMin` 令牌桶；`splitter` 支持流体；仓储口/储罐/暗管/多口暗管/存取线 | M5 |
| C4 | 环境场 | §4.8 | M6 |
| C5 | 核心与辖区 | `eforge/zone.ts`：**基地画布无限、辖区局部**；放置/蓝图/批量移动/施工队列统一 `isBuildable`；核心放置即建辖区；拆核心前置检查；`ef_gate` 也受辖区约束 | M2 |
| C6 | 研究货币 | §4.9；`MATRIX_ITEM_IDS` 硬编码改为接受集合；科技成本校验放开到包内物品 | M1（框架）/M4（基础数据）/M8（武陵进阶数据） |
| C7 | 工业简报 | `eforge/briefing.ts` + `BriefingPanel`（总览 + 区域页）+ 智能提示接入配方详情/检视器/区域面板 | M7 |
| C8 | 蓝图分享码与批量模式 | 分享码编解码（新增 `src/eforge/blueprintShare.ts`）；批量工具栏与事务；含接入港蓝图的粘贴/删除校验 | M5 |
| C9 | 据点与 v48 存档 | `GameState.eforge` 段（含 `region`）；`createEforgeInitialState` 生成 v48；旧版存档（v43–v47）一律提示“不属于本作”；订单/等级/商店/重建供应 | M1（段）/M7（逻辑） |
| C10 | **区域图与资源链接（双层地图嵌合）** | `eforge/region.ts` + `regionReadModel.ts` + `gates.ts` + `RegionMapView`/`RegionSitePanel`/`RegionLinkDialog`/`GateInspector`/`ForagePanel`：区域状态与每步 `preparePowerDemands → (基地步) → runRegionPhase`；采集站周期（含**生物收集器**：20 格循环槽位 / 多物品缓冲 `buffers` / 顺序阻塞 / `slotIndex`）；物流干线限容单物品 + `acc`；电力线容量/比例；gate 绑定/校验/缓冲；出资基地仓库扣料；基地 = `PlanetId` 槽位（`home`/`verdant`/`prairie`）与 `BaseSwitcher`；**零散植物野采点**（§4.2.10：`harvestForageSpot` / `harvestAllReadyForage`、d 步倒计时、`forage?` 存档）；区域读数给简报/告警/角标 | M2（骨架 + 基地切换）/ M3（一期：采集站 + 干线 + 外送电力线 + gate + **生物聚集区 / 生物收集器** + **零散野采点**）/ M6（赤铜矿点，随武陵二期）/ M8（二期：多基地、基地↔基地、地热并网、沉积酸/惰气/息壤气点） |
| C11 | 武陵进阶工业（P1/P2 设备与配方） | 武陵三期（二型耐酸水泵/沉积酸/扩容反应池/提纯机/赫铜线/重息壤/液化重息壤/中容武陵电池）、气体工业（气体收集泵/固气转化机/气体反应炉/气体灌装与拆解/气体产物）、阵列工业（平衡炉/明晦炉/分影明晦炉/重建供应端口）、农场 9 作物与食品中间体（P2 占位）、电驱模块开关、息壤供电桩/中继器；相应配方与物品（§4.6–4.7 的 P1/P2 部分）；`recipePolicies` 放开多输出/液体/气体（储罐/暗管/存取线的**机制**属 C3，此处只做数据） | M8 |
| C12 | 混天合成（杂项配方域） | `content/huntian.ts`（`scripts/gen-huntian.mts` 从 `docs/data/recipes.json` 生成 73 条 `domain: "misc"`）+ `recipePolicies.domain` 约束（`eforge/huntian.ts`，可选）+ `ef_huntian`（`assembler` family，3×3、15 kW、4 通用输入 + 1 输出）+ 科技 `ef_t_huntian` + 第 19 类食品 50 项（新 46）；界面：配方下拉只列 misc（药品 / 食品 / 简易粉末 分组）、简报「混天制品」分组、缺料提示 | M4 |

**存档 v48 结构（增量）**：

```ts
type RegionEndpoint =
  | { kind: "site"; siteId: string }
  | { kind: "base"; slot: "home" | "verdant" | "prairie"; gateId?: string };

interface ForageSpotState { regrow: number }        // §4.2.10：剩余再生步数；只存 > 0 的点
interface EforgeRegionState {
  unlockedBaseSlots: 1 | 2 | 3;
  extractors: Record<string, {
    siteId: string; buildingId: BuildingId; enabled: boolean; progress: number; buffer: number; moduleOn?: boolean;
    buffers?: Record<string, number>;      // 生物收集器：key = itemId，0..50
    slotIndex?: number;                    // 生物收集器：0..19（缺省 0）
  }>;
  links: Array<{
    id: string; kind: "logistics" | "power"; tier: 1 | 2 | 3; enabled: boolean;
    from: RegionEndpoint; to: RegionEndpoint; itemId?: ItemId; acc?: number;
  }>;
  gateBindings?: Record<string, { inLinkId?: string; outLinkId?: string }>; // 镜像；权威在 gate 实体
  forage?: Record<string, ForageSpotState>;  // 野采点（§4.2.10）：旧档缺省 {}
}
interface EforgeState {
  region: EforgeRegionState;
  regionLevel: number;
  buildValue: number;
  tokens: number;
  orders: { slot: number; outpostId: string; itemId: ItemId; amount: number; rewardTokens: number; rewardBuild: number }[];
  orderRefreshAtTick: number;
  shopPurchases: Record<string, number>;
  claimedBlueprintIds: string[];
  modules: Record<string, boolean>;        // 电驱模块等开关（按实体/采集站 id）
  rebuildProgress?: { delivered: number; stage: number };
}
interface GameState { /* …v47 字段… */ eforge: EforgeState; }
```

---

## 6. 桌面应用（Electron）

- **主进程**（`desktop/main.cjs`，改）：启动最早处 `app.setPath("userData", path.join(portableRoot, "data"))`，`portableRoot = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(app.getPath("exe"))`；saves/snapshots/logs 全在 `data/`（**不写 C 盘**）。原生宿主缺失时上游已优雅降级 → 不打包 `extraResources`。
- **裁剪入口**（UI 隐藏 + 不初始化，模块保留）：云账号/云存档、排行榜、管理后台、公开站页、自动更新、PWA Service Worker、Android、依赖官网的按钮、legacy 内容包管理器/作者工具。
- **品牌**：`package.json`：`name: "eforge"`、`version: "0.1.0"`、`productName: "集成工造"`、`main: desktop/main.cjs`；`build.appId: "com.panxian.eforge"`、`build.productName: "集成工造"`、移除 `extraResources`、`files` 精简、`artifactName: "eforge-${version}-x64-${ext}"`；新图标 `build/icon.png`（自绘）；`NOTICE-FORK.md`。
- **打包脚本** `scripts/pack-eforge.mjs`（不改上游 `pack.cjs`）：`vite build` → `electron-builder --config eforge-builder.yml`：
  - `target: zip`（主推绿色版，`win-unpacked` 压缩）；
  - 可选 `nsis`（`perMachine: true` + `include` 脚本设默认 `$INSTDIR = E:\Eforge`，可改；卸载保留 `data/` 并提示）。
- **冒烟** `scripts/smoke-eforge.mjs`：Playwright `_electron.launch` 启动打包产物 → 断言窗口标题“集成工造” → 新局 → 放核心 → 区域图建采集站 + 电力线 → 基地放接入港 → 建物流干线 → 保存 → 退出码 0；记录冷启动耗时。
- **验收**：把 zip 拷到无 Node 的目录/另一台 Windows，解压双击可玩、断网可玩、`data/` 只在 exe 同目录；zip ≤ 140 MB；冷启动 ≤ 3.5 s。

---

## 7. 性能工程

### 7.1 预算（写入 `scripts/bench-eforge.mjs`，超标即失败）

| 指标 | 场景 | 预算 |
| --- | --- | --- |
| 模拟步进 · 单基地（档 A） | 150 台生产设备 + 30 台气体散布机 + 6 台接入港 + 600 条传送带 + 200 条管道 + 800 在途物品（主基地一张画布），`advanceSimulation(state, 1)` × 600 步 | 均值 ≤ 25 ms/步，P95 ≤ 40 ms（单 worker） |
| 模拟步进 · 三基地 + 区域（档 B） | 档 A 主基地 + 前哨 ×2（各 40 台设备 + 2 gate + 120 条带）+ 区域图 36 节点（含 6 生物聚集区）+ 56 野采点 / 200 采集站（其中 ≤ 6 生物收集器）/ 60 条物流干线 / 40 条电力线，`advanceSimulation(state, 1)` × 600 步 | 均值 ≤ 35 ms/步，P95 ≤ 55 ms |
| 区域 phase | 档 B 下 `preparePowerDemands` + `runRegionPhase` 单独计时（200 采集站含 ≤ 6 生物收集器 / 60 干线 / 40 电力线 / 56 野采点倒计时） | 合计 ≤ 0.5 ms/步（其中 `preparePowerDemands` ≤ 0.2 ms/步；野采点 d 步 O(56) 整数比较 ≤ 0.01 ms） |
| 环境增量开销 | 档 A 开/关环境判定之差 | ≤ 3 ms/步 |
| 电力求解 | 档 B 60 个基地内电力节点 / 电网重建 + 每步分配（含 ≤ 40 条区域外送/并网链接） | 重建 ≤ 1.5 ms，每步 ≤ 1 ms |
| 内容注册 | `bootstrapEforgeContent()`（290 物品 / 120+ 条工业配方 + 73 条混天配方 / 53 设备 / 20 科技 / 36 区域节点 / 20 物种 56 野采点） | ≤ 80 ms，仅一次 |
| 区域图渲染 | 区域视图 36 节点 + 56 野采点 + 60 链接 + 流动粒子，Canvas2D，1440×900 | rAF 回调 ≤ 1.5 ms/帧；切到基地画布后 rAF 暂停（0 开销） |
| 切换基地 | `BaseSwitcher` 点击 → 目标基地首帧可交互 | ≤ 150 ms |
| 冷启动 | 打包 exe → 主菜单 | ≤ 3.5 s |
| 新局进入 | 点“新建设施”→ 可操作（区域图首帧） | ≤ 2.5 s |
| 画布帧率 | 1440×900 档 A 全部可见（基地画布） | P50 ≥ 55，P95 ≥ 40 FPS |
| 存档 | 档 B 写+读（含区域 200 采集站 / 60 干线 `acc` / ≤ 6 收集器 `buffers` / ≤ 56 条 `forage`） | ≤ 350 ms，≤ 1.6 MB（其中 `eforge.region` 段 ≤ 64 KB） |
| 内存 | 档 B 稳态 RSS | ≤ 500 MB |
| 包体 | zip 绿色版 | ≤ 140 MB |

> 上游历史性能数字散落在 `docs/PERFORMANCE_*.md`、`docs/reviews/*`；M0 本机复测后再引用，禁用历史数字当结论。

### 7.2 设计要点（必须落实）

1. **区域 phase 只做 O(节点+链接)**：`runRegionPhase` 每步只遍历采集站数组与按 id 预排序的链接数组（采集站/链接增删时重建排序缓存），外加 56 个野采点的整数倒计时（在 `FORAGE_SPOTS` 顺序上单次循环、零对象分配，O(56)）；中间量用预分配的类型数组（`Int32Array`/`Float64Array`），零对象分配、零字符串键拼接；物流干线余数 `acc` 用**整数定点**（单位 = 1/1000 件每分钟），既避免浮点漂移也避免存档膨胀；
2. **区域派生量不落盘、按需重算**：链接容量/距离/成本、`supplyFactor`、利用率、瓶颈、预计延迟全部每步/按需计算，只写运行时读数；`regionReadModel` 按 `step` 版本记忆化，UI 每 250 ms 或状态版本变化时采样一次，不在渲染帧里算模拟；
3. **多基地循环只碰已解锁槽位**：eforge 模式下基地阶段只遍历 `unlockedBaseSlots` 对应的 1–3 个 `PlanetId` 槽位（绝不遍历 22 个星球）；无实体的基地 O(1) 跳过；`preparePowerDemands` 只扫 `links` 中 `kind === "power"` 的项；
4. **区域图渲染**：单张 Canvas2D（底图/网格离屏缓存；节点、野采点、链接、粒子在 36 节点 + 56 野采点规模下 O(n) 绘制；命中检测先判野采点再线性遍历 36 个节点）；只画视口内节点 / 野采点；切到基地画布时取消 rAF 循环；
5. **电力**：连通分量只在节点/开关/位置变化时重建；每步 O(设备) 数值累加（预分配数组）；区域外送负载与地热并网注入在 `preparePowerDemands` 一次汇总，基地步只读结果；
6. **接入港与管道**：`ef_gate` 输出口复用“仓库取货口”的批量拉货逻辑（按上限一次搬），不新增每步全表扫描；管道与带子共用同一推进函数，不复制数据结构；
7. **目录/配方/静态表索引**：`getVisible*`、`getRecipesForBuilding`、`getTechUnlocks` 按 `rules.generation` 记忆化（290 物品 / 120+ 工业 + 73 混天配方 / 20 科技，首次构建 ≤ 80 ms）；配方选择器按 `processGroup` 分组 + 长列表虚拟化；区域节点静态表在模块加载时一次性建只读索引（`byId` / `byResource`），不进存档、不进 `GameState`；
8. **简报/诊断**：只在面板打开且数据版本变化时计算（总览页与区域页分开订阅）；overlay 用 Canvas 批量绘制而非每对象一个 React 节点（参照 `canvasLineBatch.ts`）；
9. **既有热点 + 裁剪**：按 `docs/PERFORMANCE_OPTIMIZATION_PLAN_2026-07.md` §4 清单（全状态复制、全局查找、物流重复匹配、按星球重复扫描、画布派生、大堆叠批循环、保存序列化）在档 A/档 B 下逐项确认，只改有证据的；裁掉云 / 排行榜 / PWA 后台请求与定时器。

### 7.3 基准实现

`scripts/bench-eforge.mjs` 用代码生成两套压力档（不依赖手工存档；先读上游 `performanceFixtures.ts`/`performanceHarness.ts` 尽量复用）：**档 A** 单基地满负载；**档 B** 三基地 + 区域图（36 节点 + 56 野采点 / 200 采集站（≤ 6 生物收集器）/ 60 条物流干线 / 40 条电力线，其中基地↔基地干线 10 条、地热并网 2 条）。Node 直接 import 引擎分别测：`advanceSimulation(state, 1)` × 600 步、区域 phase 单独计时（预分配累加器）、电力重建/分配、内容注册、存档写读；区域图渲染、冷启动、切换基地用 Playwright 对打包 App 采样（rAF 计数 + 长任务）。输出 `perf/eforge-baseline.json`，`perf:gate` 对比阈值；每次涉及引擎/内容的里程碑交付附“基线前后”表。

---

## 8. 测试与质量

### 8.1 内容审计（`src/eforge/audit.test.ts`，每次扩数据必绿）

1. ID 闭合：配方 / 设备 / 科技 / 物品 / 输入输出 / 环境因子 / 发射器 / 系统蓝图 / 区域节点 / 采集站适配的 `buildingId` / 链接档位表 / 据点 `outpostId` 引用全部存在，无重复、无核心 id 冲突；
2. 可产出性：从开局物资做闭包可达；每个科技成本物品先于该科技可达；每个设备 `costs` 在解锁它的科技之前可达；**P0 物品必须全部闭包可达**；P1/P2 允许“已声明未可达”，但必须列入 `placeholder-list.md` 的 `unreachable-pending` 清单（数量随 M4→M6→M8 单调下降，M8 收尾只剩 P2 占位）；
3. 设备白名单：配方与 `recipePolicies` / `family` 一致（`ef_reactor` 只做反应池配方、`ef_purifier` 只做提纯配方…）；每台生产设备至少有 1 条可解锁配方（纯功能建筑、采集站、接入港除外）；
4. 可见性：`getVisible*` 全部属于 `eforge.core`；遍历 UI 目录快照不含 legacy DSP 名称；
5. 版本与来源：每条物品 / 设备 / 配方 / 科技都带 `tier ∈ {P0,P1,P2}`、`version ∈ {base,1.1,1.2,1.3,1.5,agri}`、`source ∈ {verified,derived,placeholder}`；`placeholder` 可枚举并导出 `docs/eforge/placeholder-list.md`（分“待校对数值 / 待校对配方 / 整条占位”三节）；`version` 分布统计写入 `docs/eforge/sources.md`（base / 1.1 / 1.2 / 1.3 / 1.5 / agri 各多少条）；
6. 配平与档位对齐：单设备产出 > 90/min 需在审计报告里提示多带；采集站满速（20/min × 纯度 2 = 40/min，电驱模块 ×1.5 = 60/min）对干线档位做承载检查（Mk.I 120/min ≥ 2 台满速二型矿机 80/min）；热能池燃料表每一项热值 = kW×60÷消耗 > 0；物流/电力链接档位容量与成本均递增；
7. 区域图静态数据（`content/region.ts`）：节点总数 = **36**（含 6 个 `creature` 节点）、id 唯一、坐标在 128×80 格内、两两间距 ≥ 8 格；每个资源点的 `resource` 至少被一种采集站 `accepts`、每个 `creature` 节点在 `CREATURE_ZONES` 中有定义；`requiredTechId` 存在于科技表（或为 `null` = 初始可见）；同一 `slot` 的基地节点只有一个；**野采点 56 处（§4.2.10.3）不是节点，单独校验**；
8. 科技树：无环；**20** 个节点全部从 `ef_t_basic` 可达；`requiredTechId` 引用的科技存在；科技解锁的 `buildingId` / `recipeId` 存在；`ef_t_basic` 无成本且初始完成；
9. **生物聚集区（P1-A，审计 A1）**：`CREATURE_ZONES` 每区 `table` 的每个 itemId ∈ `ZONE_ITEM_IDS`（= `FAUNA_DROPS` 23 ∪ {`ef_bug_glow`, `ef_bug_scorch`}）；与「不纳入 13 项」不相交；每区 Σ`slots` == 20 且 ≥ 2 项、`slotIndex` 展开长度 20；所有 `creature` 节点坐标 ∈ [0,128)×[0,80) 且与其它节点间距 ≥ 8 格；每区 `source/version/tier` 字段齐全、locked 区 `requiredTechId` 存在；`buildings` 有 `ef_bio_collector` 且 `requiredTechId` 存在；
10. **混天配方（P1-B，审计 A2）**：`huntianRecipes.length === 73`；`ef_simple_01..17` 逐条 ≡ JSON `simpleRecipes`、`ef_food_*` 逐条 ≡ `simpleFoodRecipes`（含 `outputs[0]` 的 `itemId = ef_food_` + slug 去 `item_` 规则）、`ef_powder_01..06` 逐条 ≡ `simplePowderRecipes`；每条 misc 配方 `domain === "misc"` 且仅 `ef_huntian` 的 policy 允许 `"misc"`；每条 misc 配方输入 itemId 存在且来源 ∈ {region, plant, forage, fauna, recipe} ∪ `PENDING_SOURCE_INPUTS`；`PENDING_SOURCE_INPUTS.length === 7` 且含它们的配方 === 13 条且全部登记 `placeholder-list.md`；
11. **物品表（P1-B / P1-C，审计 A3）**：物品含第 18 类 25 项、第 19 类 50 项（其中 4 项 —— 柑实罐头 / 优质柑实罐头 / 荞愈胶囊 / 优质荞愈胶囊 —— 复用第 15 类 itemId，不重复建 id）、第 20 类 6 项；总数 === 290；第 18 类 itemId 以 `ef_drop_` / `ef_bug_` 开头；第 20 类 6 项 id 与既有 213 项不冲突；
12. **野采点（P1-C，审计 A4）**：`FORAGE_SPECIES` 条目 === 20 且 id 唯一，每项 itemId ∈ items、`respawnSteps > 0`、`yield ≥ 1`、`requiredTechId ∈ technologies ∪ {undefined}`；`FORAGE_SPOTS.length === 56` 且 id 依次为 `forage_01..forage_56` 唯一；每个 `spot.species ∈ FORAGE_SPECIES`、x ∈ [0,128)、y ∈ [0,80)、野采点两两距离 ≥ 4、与 `RegionNode` 距离 ≥ 4；分组物种 / 点位数：valley 6/24、wuling 4/12、wild 6/12、variant 4/8；野采点产出的 itemId 集合 ⋂ `ZONE_ITEM_IDS` = ∅；存档校验：`forage` 的每个 key ∈ `FORAGE_SPOTS` 且 `regrow > 0`。

### 8.2 模拟测试

- 新子系统单测（随里程碑逐步加入）：`power.test.ts`（覆盖/链式/按比例/优先级/燃料/外送负载/地热并网注入）、`region.test.ts`（§4.2.9 全部：容量、单物品、回压、供电、嵌合、多基地隔离、确定性、守恒、性能冒烟）、`gates.test.ts`（端口拉货、入港缓冲 4 槽×50、绑定/解绑/删除校验、蓝图粘贴不绑定、无空闲 gate 路径）、`pipes.test.ts`（120/min、限流档、只允许流体、暗管成对/多口暗管）、`environment.test.ts`（§4.8 全部）、`zone.test.ts`（辖区并集/重叠、**画布无边界**：坐标 ±10⁶ 可平移/查看不报错、辖区外放置被拒、拆核心前置检查）、`research.test.ts`、`briefing.test.ts`（总览 + 区域页读数 + 4 条区域提示 + 聚集区 / 野采点读数）、`outpost.test.ts`、`blueprintShare.test.ts`（分享码往返、系统蓝图 4 张、含 gate 蓝图校验）、`fauna.test.ts`（§4.2.9 F1–F10：20 格循环比例、供电、回压、单物品、确定性与存档、守恒、扣料返还、审计 A1、性能、E2E）、`huntian.test.ts`（H1–H7：域隔离、73 条逐条反查 JSON、可达性、确定性、停机、科技、审计 A2）、`forage.test.ts`（§4.2.10.9 W1–W8：采集、校验顺序与原子性、再生不欠账、全部采集、收纳基地、确定性与存档、审计 A4、E2E）；
- 引擎级：`createEforgeInitialState` 快照（初始物资 / 科技 / 区域空态 `unlockedBaseSlots=1`）；**确定性哈希**（固定种子 + 脚本化操作序列：建站 / 建线 / 建链 / 切基地 / 拆 gate 被拒，跑 600 步，状态哈希写死）；**守恒**（物品总量 = 初始 + 产出 − 消耗，含管道 / gate 缓冲 / 区域采集站 buffer / 核心仓库 / 在途带子）；**存档 roundtrip**（v48 写出→读回→再跑 60 步哈希一致，特别覆盖 `acc` 定点余数、非整数 `progress`、生物收集器 `buffers` / `slotIndex`、野采 `forage.regrow` 与旧档缺省字段）；**离线等价**（连续跑 == 存档重载跑，含区域）；**环境回归**（断酸气 1 步失效 / 恢复 / 叠加 / 拆机 / 重载一致）；**多基地等价**（三基地同跑 600 步 == 各基地单独跑同样步数后合并）；
- 数据快照测试：物品 290 / 设备 53 / 配方 120+ 条工业 + 73 条混天 / 科技 20 / 区域节点 36（含 6 生物聚集区）+ 野采点 56 / 野采物种 20，防止无意增删（有意增删时同步改 §4.6–4.9、§4.2.1、§4.2.10 与本测试）；
- legacy 回归：`npm run test:upstream:core`（`content.test.ts`、`contentPacks.test.ts`、`engine.test.ts`、`save*.test.ts`，实施时按文件名确认）。

### 8.3 质量门命令

| 命令 | 内容 | 何时 |
| --- | --- | --- |
| `npm run check:eforge` | `tsc -b --pretty false` + `vitest run src/eforge src/game/eforge` + `node scripts/check-eforge.mjs` | 每次提交 |
| `npm run test:upstream:core` | 上游核心回归子集 | M1 起每次引擎改动 |
| `npm run test` | 全量单测（460 文件，耗时长） | 每个里程碑收尾 |
| `npm run bench:eforge` / `perf:gate` | §7 | M8 起及之后的引擎/内容改动 |
| `npm run pack:eforge` / `smoke:eforge` | §6 | M9 起 |

---

## 9. 里程碑

> 工作协议：一次只做一个里程碑；先读 §2 与对应章节；每步跑 `npm run check:eforge`；不改上游测试断言；共享文件只做最小接线并在提交信息说明；数值带 `tier/version/source`；进度写 `docs/eforge/PROGRESS.md`（“做了什么 / 证据 / 下一步”）；提交身份 `panxian-AI`，格式 `feat(eforge): M{n} <简述>`。
>
> 编号与 §5 的 C1–C11 对应：M1↔C1 + C6 框架 + C9 段；M2↔C5 + C2 基地内 + C10 骨架；M3↔C10 一期；M4↔物品/设备/配方/科技数据 + C6 + C12；M5↔C3 + C8；M6↔C4 + 武陵二期（赤铜线，酸气链演示所需）；M7↔C7 + C9 逻辑；M8↔C11 + C10 二期 + 性能；M9↔§6 桌面；M10↔P1/P2 补全；M11↔可选。

### M0 · Fork 与基线（0.5–1 天）
把快照落到 `E:\2026-12-23-17-02-06`，`git init`，首提交 `vendor: DSPONLINE 1.3.19 (a07346d) 非官方分支基线`；加 `NOTICE-FORK.md`；`npm ci`（失败则 Node 24 便携版到 `E:\tools\node24`）；`npm run dev` 本体可玩；`npm run typecheck`、`vitest run src/game/content.test.ts` 通过；写 `docs/eforge/ADR-0001-fork.md`、`baseline.md`（环境、首测启动/步进耗时）。
**完成定义**：浏览器 `:4318` 可新建并存档；基线文档提交。

### M1 · 内容替换层 + 新开局壳（2–3 天）
C1（`bootstrapEforgeContent`、`catalog.ts`、过滤点清单与测试、原生门控、`PlanetId`→基地名映射：`home`=主基地、`verdant`=前哨一号、`prairie`=前哨二号，其余 19 个 legacy 星球在 eforge 模式下不出现在任何切换 UI）；C6 框架（`MATRIX_ITEM_IDS` 改为可配置集合）；C9 的 `GameState.eforge` 段（含 `region: { unlockedBaseSlots: 1, extractors: {}, links: [] }` 空态）与 v48 `createEforgeInitialState` 骨架；裁掉云/排行榜/PWA/更新入口；`StartMenu` 改为 Eforge（新建设施 / 继续 / 载入 / 设置）；3 个测试物品 1 条测试配方。
**验收**：`check:eforge` 绿；`test:upstream:core` 绿；eforge 新局 `getVisible*` 只有包内测试物品；新局 `state.eforge.region` 为空态且 `isEforgeRules()` 为真；eforge 模式可访问的 `PlanetId` 槽位只有 3 个；旧存档（v43–v47）被拒并提示；base/legacy 测试全绿。
**演示**：进游戏 → 空局 → 放核心 → 放一台测试设备跑通测试配方 → 存档读档。

### M2 · 核心、辖区、电力与基地画布骨架（3–5 天）
C5 `zone.ts`（70×70 辖区并集、`isBuildable`、overlay、放置/蓝图/批量校验、拆核心前置检查、**画布无边界**断言）；C2 `power.ts` 基地内（节点、自动连线、覆盖、热能池燃料表 11、200 kW 核心、缺电按比例、优先级、开关、overlay 读数）；C10 骨架：`region.ts` 状态容器 + 空 `runRegionPhase`（不改任何数值）、`createEforgeInitialState` 写初始 region（仅 `home` 解锁）、`BaseSwitcher`（三槽位切换，`verdant`/`prairie` 显示“未解锁：需前哨基地”）；基地内**不再有矿点/矿机**（采集在区域图，M3 起供给；开局物资含少量源矿/紫晶矿过渡）。
**验收**：`power.test.ts`、`zone.test.ts`（含无边界与辖区外拒绝）；确定性哈希；空 `runRegionPhase` 跑 60 步不改变除 `step` 外任何字段；`BaseSwitcher` 切到前哨槽位为空画布 + 锁定提示；`test:upstream:core` 绿。
**演示**：新局 → 主基地 200 kW → 热能池烧源矿 → 2 台精炼炉（手动送矿）运转；故意少电看按比例降速与“关 3 级设备恢复”；画布拖到 x=200,000 仍可放核心建辖区，辖区外放置 ghost 变红并提示。

### M3 · 区域图与资源链接一期（4–5 天；+ P1-A 生物聚集区 ≈0.5–1 天 + P1-C 野采点 ≈0.5 天）
C10 一期：`content/region.ts` **36 节点**静态数据（本里程碑开放：主基地、3 据点、2 前哨基座[锁定]、源矿 4 / 紫晶 3 / 蓝铁 3 / 清水泉 3 / 地热口 2、**生物聚集区 4 可用（`eco_fang` / `eco_swarm` / `eco_shoal` / `eco_herd`）+ 2 锁定（`eco_ink` / `eco_aroma`，P2 灰态）**；赤铜 / 沉积酸 / 惰气 / 息壤气节点以“未开发”灰态显示，提示里标所需工业计划）；`RegionMapView`（Canvas2D 单画布：底图、节点、状态环、链接曲线、缩放 0.5–2×、拖拽、`M` 键与顶部切换）；`RegionSitePanel`、`RegionLinkDialog`、`GateInspector`、`BaseSwitcher` 接线；`ef_gate` 建筑与 `gates.ts`（4 出 2 入、入港缓冲 4 槽×50、绑定/解绑、删除拦截、蓝图粘贴不绑定）；采集站 4 种（`ef_miner` / `ef_miner2` / `ef_portable_miner` / `ef_pump`；电驱模块开关 `moduleOn` 本里程碑先留空）；物流干线（资源点→基地；档位表已含 Mk.I–III，本里程碑只开 Mk.I 120/min；单物品；`acc` 整数定点）；电力线（基地→资源点外送，优先级 3 参与基地电网分配）；`preparePowerDemands → (各基地 step) → runRegionPhase` 固定顺序落地，基地阶段改为**循环全部已解锁槽位**；`regionReadModel.ts` 基础读数 + 4 条区域告警（采集站未通电 / 干线已满 / 接入港缓冲满 / 无空闲接入港）；出资基地（当前只有主基地）仓库扣料/返还。
**验收**：§4.2.9 第 1–3、5、7–9 条（容量、单物品、回压、嵌合校验、确定性、守恒、区域 phase ≤ 0.5 ms/步）；外送供电：基地缺电 → 外送按优先级 3 先削、采集站按比例降速；§3.5 标准流程 Playwright E2E 通过；`test:upstream:core` 绿。
**演示**：新局 → 区域图点源矿点 → 建电驱矿机 → 从主基地拉电力线 → 进主基地在辖区内放接入港 → 区域图建物流干线到该 gate → 回基地接带子 → 源矿经 gate 输出口上线进精炼炉 → 核心仓库收到产物；拔掉电力线：下一步采集站停、节点变灰、告警“未通电”；堵满 gate 缓冲看“干线已满/缓冲满”；试着删掉已绑定的 gate 看拦截提示。

**M3 追加（v0.4 内联：P1-A + P1-C；规格见 §4.2.2 / §4.2.10，验收用例见 §4.2.9 F1–F10 / §4.2.10.9 W1–W8）**

**P1-A（生物聚集区 + 生物收集器）**
1. `content/region.ts`：`CREATURE_ZONES`（4 可用 + 2 锁定）、`FAUNA_DROPS`（23）、`WILD_CRITTERS`（2）、`ZONE_ITEM_IDS`；节点数组 +6（总数 30 → 36）。
2. `content/items.ts`：第 18 类「生物野获」25 项（23 野获 + 萤壳虫 / 灼壳虫）。
3. `eforge/region.ts`：采集站循环分支（`buffers` / `slotIndex` / 顺序阻塞）；建站 / 换站 / 拆除含返还 `buffers`；成本校验复用。
4. `regionReadModel.ts`：聚集区读数 + 4 条提示（缺料·动物掉落 / 生物收集器堵塞 / 生物收集器无干线 / 区域未开发）。
5. 组件：`RegionSitePanel` creature 模式、`RegionMapView` 图标 / 生态色 / 锁定态 / 掉落表摘要、`RegionLinkDialog` 物品下拉（来自掉落表）、建站面板适配过滤（只列 `ef_bio_collector`）。
6. 存档兼容（`buffers?` / `slotIndex?`）+ `fauna.test.ts`（F1–F10）+ 审计 A1 + 性能复核。

**P1-C（零散植物野采点）**
1. `content/region.ts`：`FORAGE_SPECIES`（20）、`FORAGE_SPOTS`（56，按 §4.2.10.3 原样录入）；**不改 `RegionNode` 与节点数**。
2. `content/items.ts`：第 20 类「野采原生植物」6 项（新笋、健谈的蘑菇、柔嫩苔藓、清波竹铃、虫角嫩枝、异彩菌块）；谷地 / 武陵作物与变种复用既有物品 id。
3. `eforge/region.ts`：`EforgeRegionState.forage?`；`runRegionPhase` 加 d 步倒计时；`harvestForageSpot` / `harvestAllReadyForage`；action `REGION_HARVEST_FORAGE` / `REGION_HARVEST_ALL_FORAGE`。
4. `regionReadModel.ts`：`forage` 读数 + 「野采可收 / 缺料·植物」提示；`briefing.ts` 区域页一行。
5. 组件：`RegionMapView` 野采点绘制 / 命中 / tooltip / 顶栏「收纳基地」「野采 n/m」；`ForagePanel.tsx`。
6. 存档兼容（无 `forage` 旧档）+ `forage.test.ts`（W1–W8）+ 审计 A4。

**M3 验收追加**：§4.2.9 的 F1–F10 与 §4.2.10.9 的 W1–W8 全绿；演示脚本追加：①「区域图牙兽群栖地建生物收集器 → 建电力线 → 拉兽肉 / 刺鼻干肉两条干线 → 回基地看 gate 交替收两类入库」；②「区域图点发光的 荞花 野采点 → 主基地仓库 +2 荞花 → 顶栏 野采 55/56 → 打开 ForagePanel 看到该点倒计时」。

**若 M3 已封版**：以 `patch-01a` 分支合入；初始状态无收集器、无 `forage` 字段 → 不影响既有 600 步哈希；但节点快照（+6）/ 物品表 / 审计 / 文档需更新。

### M4 · 合成一期 + 工业计划（4–5 天；+ P1-B 混天合成器 ≈0.5–1 天）
`items.ts` **290 种**全量声明（213 + 第 18 类 25 + 第 19 类食品 50（新 46 + 复用 4）+ 第 20 类 6；P0 全部可产出；P1/P2 声明 + 科技锁 + 进 `placeholder-list.md`）；`buildings.ts` 表 B 的 P0 设备（精炼炉/粉碎机/配件机/塑形机/装备原件机/封装机/灌装机/研磨机/采种机/种植机/天有洪炉/拆解机/液气转化机）+ 表 C 基础（协议核心/热能池/中继器/供电桩）+ **P1-B 的 `ef_huntian`**（§4.7 表 B）；`recipes.ts` 表 1–8、11 的 P0 部分 + **混天 / 杂项配方域 73 条（`content/huntian.ts`，由 `scripts/gen-huntian.mts` 从 `docs/data/recipes.json` 生成，不得手抄；`domain: "misc"`、`seconds: 2`；`recipePolicies.domain` 仅 `ef_huntian` 允许 misc）** + 武陵一期（天有洪炉：稳定碳块+清水→息壤、重息壤占位；反应池 R1/R3/R7/R8；液化息壤；液气转化机 液化息壤→酸气+息壤气；气体散布机与 S12 环境配方留给 M6）；`technologies.ts` **20 节点**全量入表（基础 11（含 `ef_t_huntian`）+ 武陵一期可研；电力·二期的地热发电站、武陵二/三期、气体、阵列、农场、拓展节点先声明，解锁内容随 M6/M8 接入）；C6 完整（3 种研究数据、研发站 `ef_research`、`getTechUnlocks`、`remainingResearchCosts`）；`audit.test.ts` §8.1 全部 8 条；`sources.md`、`placeholder-list.md` 首版。
**验收**：审计绿（P0 全可达）；确定性哈希；数据快照测试；演示脚本“源矿→源石粉末 + 紫晶矿→紫晶粉末→紫晶零件/纤维→低容/中容电池→热能池烧电池”（源矿经 M3 接入港进基地）跑通；`test:upstream:core` 绿。
**演示**：新局 10 分钟产出低容谷地电池 6/min；研究并解锁“封装工艺”（`ef_t_pack`）；科技页 20 节点按“基础工业 / 武陵工业 / 拓展”分组显示（基础 11 含「混天合成」），未开放的标“后续开放”。


**M4 追加（v0.4 内联：P1-B；规格见 §4.7 混天 / 杂项配方域、§4.9，验收用例见 H1–H7 与审计 A2 / A3）**
1. 生成脚本 `scripts/gen-huntian.mts`（或并入现有内容生成）：读 `docs/data/recipes.json` → `src/eforge/content/huntian.ts`：`simpleRecipes` → `ef_simple_01..17`；`simpleFoodRecipes` → `ef_food_*`（产物 itemId 取条目 `itemId`）；`simplePowderRecipes` → `ef_powder_01..06`；`seconds: 2`；全部 `domain: "misc"`；保留 `wikiId` 反查。
2. `items.ts`：第 19 类「混天制品」食品 50 项（新 46 + 复用第 15 类 4：柑实罐头 / 优质柑实罐头 / 荞愈胶囊 / 优质荞愈胶囊，复用既有 itemId，不新建）。
3. `buildings.ts`：`ef_huntian`；`recipes.ts`：`domain` 约束 + `recipePolicies`；`technologies.ts`：`ef_t_huntian`。
4. 机器逻辑：复用 `assembler` family（通用输入口 4 + 输出 1）。
5. 界面：配方下拉筛选 / 分组（药品 / 食品 / 简易粉末）、简报「混天制品」分组、缺料提示指向聚集区 / 野采点 / 采种线。
6. `huntian.test.ts`（H1–H7）+ 审计 A2 / A3。

**M4 验收追加**：H1–H7 全绿；演示：“区域图牙兽群栖地 → 兽肉进基地 + 野采点采 灰芦麦 ×2 → 混天合成器做 谷地馅饼（灰芦麦 ×8 + 兽肉 ×4）”；审计 P0/P1/P2 闭合（食品 / 粉末标 P2；13 条含待补原料的食品登记 `placeholder-list.md`）。

### M5 · 物流扩展、蓝图与批量（3–4 天）
C3（`PipeConnection` 流体边 120/min、`rateLimitPerMin` 限流阀（6 的倍数档）、仓储口 `ef_loader`/`ef_unloader`/协议储存箱、储罐 `ef_tank`/`ef_gas_tank`、暗管入口/出口 `ef_udpipe_in`/`ef_udpipe_out`（成对直线 ≤300 格 `⚠️`）、多口暗管、存取线源桩/基段、分流器/管道分流器支持流体）；C8（分享码 `EFB1.`、系统蓝图 2 张：`系统·基础电池模块`、`系统·接入港卸货模块`（gate + 带子 + 分流器 + 仓库存货口）、批量工具栏（移动/旋转/复制/删除/存为蓝图/收纳）与事务、含 gate 蓝图的粘贴/删除校验）；`pipes.test.ts`、`blueprintShare.test.ts`。
**验收**：管道 120/min 与 6/min 档限流实测；分享码往返；批量复制/旋转/删除/收纳原子提交；批量删除含已绑定 gate 被拦截并列出链接；`test:upstream:core` 绿。
**演示**：用管道把清水/锦草溶液送进灌装机灌成满瓶；粘贴“接入港卸货模块”一次成型并自动贴到 gate 输出口；框选 8 台精炼炉批量复制到辖区另一侧。

### M6 · 合成环境与酸气链（3–4 天，核心）
C4（§4.8 全部：因子 / 基线 / 发射器 / 等级 / 活跃判定 / `levelCache` / `revision` / overlay / 检视器 / 告警 / 配方徽标 / 蓝图提示 / `environmentReadModel`）；数据：`ef_t_wuling2` 武陵二期（水驱矿机 `ef_miner_water`、赤铜矿点解锁、赤铜粉末、S11 赤铜矿→赤铜块 精炼炉液体模式、物流干线 Mk.II 档、赤铜零件/瓶/装备原件占位配方）；气体散布机 `ef_gas_spreader` 与 S12 灼铜块（赤铜块×1 + 酸气×1 → 灼铜块×1，环境 酸气 ≥ 1，4s）；表 9 其余 P0 行；`environment.test.ts`。
**验收**：§4.8 全部测试（叠加 / 封顶 / 边界 / 多星球 / 断供 1 步失效 / 恢复 / 两散布机叠到 2 / 拆一台回 1 / 重载一致）；环境增量开销 ≤ 3 ms/步；`ef_t_wuling2` 成本物品可达；`audit.test.ts` 更新并记录赤铜线各条数值的 source 变化（`placeholder` → `verified`/`derived`）。
**演示**：天有洪炉（稳定碳块+清水→息壤）→ 反应池 R1（息壤+清水→液化息壤）→ 液气转化机（液化息壤→酸气+息壤气）→ 气体散布机耗酸气 → 区域图赤铜矿点建水驱矿机（0 kW 自供能）→ 精炼炉液体模式 S11 出赤铜块 → 酸气氛围内 S12 出灼铜块；关掉散布机 1 步后 S12 停机并提示“环境不足：需要 酸气氛围 ≥1，当前 0…”，恢复供气后自动复工；两台散布机覆盖重叠处等级到 2，拆一台回 1。

### M7 · 工业简报 + 据点/地区建设（3–4 天）
C7（理论/实际、原料收支、设备/电网卡片、`Hint[]` 接入配方页、检视器、区域面板与区域图角标；区域页读数：每采集站 产出 / 供电比例 / 缓冲占用 / 停机原因、每条物流干线 容量 vs 实际 / 利用率 / 回压、每条电力线 外送需求 vs 实际供应）；C9 订单 / 调度券 / 建设值 / 等级 / 商店（订单带 `outpostId`、交付任选出资基地并原子扣仓库、商店含前哨基地基座）；`onboarding` 6 步引导（含“区域图 → 基地 → 接入港”三步）。
**验收**：`briefing.test.ts`、`outpost.test.ts`；订单交付原子扣仓库（不足时报告缺多少、不改状态）；等级解锁生效；演示：缺料 / 缺电 / 堵塞 / 缺环境 / 采集站未通电 / 干线已满 六种提示逐条出现；区域页数字与手工计算一致。
**演示**：完成一份订单 → 调度券 → 商店买电驱模块 → 建设值升级 → 解锁前哨基地槽位（`unlockedBaseSlots=2`）。

### M8 · 武陵进阶工业 + 区域二期 + 性能硬化（5–6 天）
C11：武陵三期（`ef_t_wuling3`：二型耐酸水泵 `ef_pump2`、沉积酸泉、沉积酸、扩容反应池 `ef_reactor_lg`、提纯机 `ef_purifier`、赤铜溶液 R4、赫铜线 R5/R6、重息壤、液化重息壤、中容武陵电池、多口暗管、物流干线 Mk.III）、气体工业（`ef_t_gas`：气体收集泵、惰气泉 / 息壤气泉、固气转化机、气体反应炉、储气罐、气体灌装与拆解、气体产物 P2 占位）、阵列工业（`ef_t_array`：平衡炉 / 明晦炉 / 分影明晦炉 / 重建供应端口 / 重建物资 P2 占位）、农场（`ef_t_agri`：9 作物 + 食品中间体 P2 占位）、`ef_t_module` 电驱模块（+50% 产出、耗电×2，`moduleOn` 开关与 UI）、`ef_t_outpost`（前哨基地槽位 ×2、基地↔基地 物流干线 / 电力线、息壤供电桩 / 中继器）；C10 二期：地热发电站 `ef_geothermal` 与并网电力线（注入 300 kW `⚠️`）、基地↔基地 干线 / 电力线（两端各占一个空闲 gate）、`BaseSwitcher` 开放前哨基地、`RegionLinkDialog` 的“无空闲接入港 → 前往基地建造”路径、多基地并行模拟校验；性能：`bench-eforge.mjs` 档 A/档 B、§7.2 逐项落地并记录前后数据、`perf.md`、`perf:gate` 接入。
**验收**：`audit.test.ts` 全绿（P1 全部可达；P2 仅剩明晦/阵列/气体反应/农场占位且已登记）；`region.test.ts` 第 4（地热并网/外送优先级）、6（多基地隔离、基地↔基地）条；§7.1 全部达标；`npm run test` 全量 + `test:upstream:core` 绿。
**演示**：解锁武陵三期 → 沉积酸泉建二型耐酸水泵 → 提纯机（赤铜溶液×4→赫铜溶液+沉积酸）→ 赫铜线 → 中容武陵电池；地热口建站 → 电力线并网 → 主基地电网 +300 kW；解锁前哨 → 在 `verdant` 建第二座核心与接入港 → 基地 A→基地 B 干线经两端 gate 搬运精炼中间体 40/min；压力档档 A/档 B 跑分达标。

### M9 · 桌面应用（2–3 天）
§6 全部；`scripts/pack-eforge.mjs`、`eforge-builder.yml`、便携数据目录（`data/` 只在 exe 同目录，不写 C 盘）、新图标与名称、裁剪入口、zip + 可选 NSIS、`smoke-eforge.mjs`（新局 → 放核心 → 区域图建采集站 + 电力线 → 基地放接入港 → 建干线 → 保存 → 退出码 0）、`docs/eforge/desktop.md`。
**验收**：`pack` + `smoke` 退出码 0；zip ≤ 140 MB；冷启动 ≤ 3.5 s；断网可玩；`data/` 只在 exe 同目录；打包版完整走通 §3.5 标准流程。

### M10 · P1/P2 补全（可选，不阻塞交付）
P1 数据二轮校对（`placeholder` → `verified`，先 P1 后 P2）；`ef_secondary_core` 次级核心；息壤供电桩/中继器自动连接细化；仓储节点/物资调度简化委托；模拟空间 3 关（复用 `OnboardingCoach`）；物品准入口“直接吸附到设备端口”交互；P2：明晦/阵列/气体反应/农场食品线配方补全；`thermal` 因子回归样例；Steam 页面 / 多语言。

### M11 · 可选（不阻塞交付）
Rust 原生核心支持 eforge 环境 / 电力 / 区域规则（当前强制 JS Worker，D6）；连续放置（《雪凇幽梦》交互）；性能二轮（worker 并行多基地、区域图离屏渲染）。

---

## 10. 风险与开放决策

| 风险 | 影响 | 缓解 |
| --- | --- | --- |
| `engine.ts`/`App.tsx` 巨型文件，改动冲突/回归 | 高 | 只加新文件 + 最小接线；`isEforgeRules()` 集中门控；上游测试当安全网；小步提交 |
| 电力重写触及上游 `powerFactor` 广泛消费 | 中 | 不改上游汇总公式本身，eforge 模式在写入 `powerFactor` 处改用新子系统结果；`powerMetrics` 读数单独生成；测试覆盖 legacy |
| 管道/限流与带子模型分叉 | 中 | 坚持“带子同构边”，复用同一推进函数；不实现混带 |
| **区域图是原创设计（节点布局 / 档位容量 / 成本无官方对照），可能“不好玩”** | 中 | 全部标 `⚠️` 且集中在 `content/region.ts` 一个文件；M3 后先做可玩性自测（一局 30 分钟能否顺畅铺开 3 条干线并看到瓶颈）；调数值只改这一个文件 |
| **复用 `PlanetId` 槽位与上游“星球切换 / 多星球模拟 / 行星托盘”假设冲突** | 中 | 只用已存在的 `home`/`verdant`/`prairie` 三个槽位，不改联合类型；eforge 下只遍历 `unlockedBaseSlots` 个槽位；`planetTrays`/`planetViewports`/存档字段原样用；M1 即加“eforge 模式只见 3 个槽位”测试 |
| **上游每步只模拟当前星球，多基地不平行** | 中高 | M3 把 `runPlanetSimulationPhase` 的 eforge 分支改为循环已解锁基地（先核对 `engine.ts` 的 `advanceSimulation` 调用点，legacy 路径不动）；加“多基地等价”回归测试 |
| **区域 `acc` 浮点余数导致读档后结果漂移** | 中 | `acc` 用整数定点（1/1000 件每分钟）存档；roundtrip 测试覆盖非零余数 |
| 资料数值不全 / OCR 异体字 | 中 | `source` + `tier` + `version` 标注、占位清单；M8 前集中校对；玩家可见处注明“占位” |
| 独占目录漏过滤点导致 legacy 内容泄漏 | 中 | 过滤点清单 + 自动测试（`getVisible*` 全量断言 + UI 目录快照） |
| 新子系统拖慢 tick | 中 | 稳态 O(1) 缓存 + 每步 `levelCache` + 区域 phase 独立预算；`bench:eforge` 档 A/档 B 门禁 |
| **生物掉落比例无官方数值**（`slots` 为占位结构） | 低 | 机制为 20 格循环槽位表，只改 `slots` 不改机制；M3 内用 warfarin.wiki 敌人页核对一次来源；登记 `placeholder-list.md` |
| **野采产量 / 再生步数 / 坐标为自定**（`⚠️`） | 低 | 集中在 `FORAGE_SPECIES` / `FORAGE_SPOTS`；不替代种植（单点日均 ≤ 同期采种 + 种植产能 20% 为调平原则）；与节点冲突只微调野采点 |
| **13 条食品含 P2 待补原料**（7 项，P2 敌怪 / 精英掉落） | 低 | `PENDING_SOURCE_INPUTS` 显式白名单 + 登记 `placeholder-list.md`，不阻塞 M4；P2 补来源后转 `verified` |
| 混天 73 条 misc 配方耗时统一 2s/批、无官方数值 | 低 | `seconds` 字段可逐条覆盖；只影响节奏不影响正确性 |
| `npm ci` 在 Node 22 失败 | 低 | Node 24 便携版到 `E:\tools\node24`（不写 C 盘） |
| 许可/商标误用 | 高 | §1.5；`NOTICE-FORK.md`；命名不含上游与终末地字样；非商业 |
| 玩家对“简化项”预期不符 | 中 | §4.13 写进“关于”页；P1/P2 清单公开 |

**开放决策（M3 前定）**：区域图 36 节点坐标与间距（含 6 生物聚集区）；生物收集器 5s/槽、10 kW 与成本；野采 20 物种 / 56 点位 / `yield` / `respawnSteps`；混天 15 kW / 成本；物流干线档位容量（120/240/480）与成本；电力线档位（100/300/600 kW）；`ef_gate` 端口数（4 出 2 入）与入港缓冲（4 槽×50）；前哨基地解锁条件（地区等级 vs 科技 vs 基座材料）；`TILE=64` 与上游节点尺寸的观感；`ef_geothermal` 功率（300 kW `⚠️`）与地热口数量；`ef_data_*` 是否加第四档。

---

## 11. 附录

### A. 关键类型草图

```ts
// contentRules.ts 扩展（rules.eforge 段，内容包 v6）
export interface EforgeBaseSlotRule { slot: "home" | "verdant" | "prairie"; planetId: PlanetId; nameKey: string; }

export interface EforgeRegionRules {
  widthTiles: number; heightTiles: number;                    // 128 × 80（有限区域图）
  nodes: {
    id: string; type: "base" | "outpost" | "geothermal" | "resource" | "creature";   // creature = 生物聚集区（P1-A）
    x: number; y: number;                                     // 格坐标（整数）
    slot?: "home" | "verdant" | "prairie"; outpostId?: string;
    resource?: ItemId; purity?: 1 | 2;                        // 仅 resource 节点
    requiredTechId?: string; nameKey: string;
  }[];
  extractors: {
    buildingId: BuildingId;
    accepts: { nodeType: "resource" | "geothermal" | "creature"; resource?: ItemId }[];
    powerDemandKw: number; baseRatePerMin: number; moduleAllowed?: boolean;
  }[];
  linkTiers: { kind: "logistics" | "power"; tier: 1 | 2 | 3; capacity: number; cost: Record<ItemId, number>; requiredTechId?: string }[];
  gate: {
    buildingId: BuildingId; outputPorts: number; inputPorts: number;
    inputBufferSlots: number; inputBufferPerSlot: number; outputBufferPerSlot: number;
    maxInLinks: number; maxOutLinks: number; cost: Record<ItemId, number>;
  };
}

export interface EforgeRules {
  exclusive: true;
  bases?: EforgeBaseSlotRule[];                               // D9：三个基地槽位
  region?: EforgeRegionRules;                                 // C10
  environments?: {
    factors: { id: string; name: string; max: number; color: string; description?: string }[];
    planetBaseline?: Partial<Record<PlanetId, Record<string, number>>>;
    emitters?: { buildingId: BuildingId; factor: string; radius: number; strength: number }[];
  };
  power?: {
    nodes: { buildingId: BuildingId; linkRadius: number; coverRadius: number; generateKw?: number; storageMj?: number }[];
    fuels?: { itemId: ItemId; energyMj: number; maxOutputKw: number }[];
  };
  zone?: { tileSize: number; coreHalfExtentTiles: number; maxSecondaryCores: number };
  researchItems?: ItemId[];
}

interface ItemExtension   { tier: "P0" | "P1" | "P2"; version: "base" | "1.1" | "1.2" | "1.3" | "1.5" | "agri"; kind: "solid" | "fluid" | "gas"; }
interface RecipeExtension { processGroup?: string; environment?: Record<string, number>; tier: "P0" | "P1" | "P2"; version: string; source: "verified" | "derived" | "placeholder"; }
interface BeltExtension   { rateLimitPerMin?: number; }       // BeltConnection / PipeConnection 共用

// ---------- P1-A 生物聚集区（content/region.ts） ----------
type EcoId = "fang" | "swarm" | "shoal" | "herd" | "ink" | "aroma";
interface CreatureZoneDef {
  nodeId: string;                 // 与 region node 的 id 相同（eco_*）
  eco: EcoId;
  baseCycleSeconds: number;       // 5
  table: { itemId: string; slots: number }[];   // Σslots = 20
  source: "verified" | "derived" | "placeholder";
  version: "base" | "1.1" | "1.2" | "1.3" | "1.5" | "agri";
  tier: "P1" | "P2";
}
interface FaunaDropDef { id: string; wikiSlug: string; name: string; group: EcoId; tier: "P1" | "P2"; version: string; source: string; }

// ---------- P1-C 零散植物野采点（content/region.ts；不是 RegionNode） ----------
type ForageGroup = "valley" | "wuling" | "wild" | "variant";
type ForageSpeciesId = "moss" | "citrus" | "sandleaf" | "ketone" | "grass1" | "grass2"
  | "sp1" | "sp2" | "sp3" | "sp4"
  | "bamboo" | "mushroom" | "moss_y" | "bambell" | "twig" | "fungus"
  | "var_moss" | "var_citrus" | "var_grass1" | "var_grass2";
interface ForageSpeciesDef {
  id: ForageSpeciesId; name: string; itemId: string; wikiSlug: string;
  group: ForageGroup;
  requiredTechId?: string;        // 缺省 = 初始可采
  yield: number;                  // 每次采集件数（2 / 1）
  respawnSteps: number;           // 再生步数（1 步 = 1 模拟秒）
  tier: "P0" | "P1";
  version: "base" | "1.1" | "1.2" | "1.5" | "agri";
  source: "derived" | "placeholder";
}
interface ForageSpotDef { id: string; species: ForageSpeciesId; x: number; y: number; }   // 56 个：forage_01..forage_56
interface ForageSpotState { regrow: number }             // 剩余再生步数；> 0 才存

// ---------- P1-A / P1-B：eforge/region.ts 与 content/recipes.ts 增量 ----------
interface RegionExtractorState {
  siteId: string; buildingId: BuildingId; enabled: boolean; progress: number; buffer: number; moduleOn?: boolean;
  buffers?: Record<string, number>;     // 生物收集器：key = itemId，0..50
  slotIndex?: number;                   // 生物收集器：0..19
}
interface EforgeRegionState { /* 既有… */ forage?: Record<string, ForageSpotState>; }
type RecipeDomain = "industry" | "misc";
interface RecipeDef { /* 既有… */ domain?: RecipeDomain; wikiId?: string; }   // misc 专属
interface RecipePolicy { /* 既有… */ domain?: RecipeDomain; }                  // 缺省 "industry"
```

### B. 数据样例

```ts
// src/eforge/content/region.ts（节选；坐标与成本全部 ⚠️ 占位）
export const REGION: EforgeRegionRules = {
  widthTiles: 128, heightTiles: 80,
  nodes: [
    { id: "base_home",     type: "base",     slot: "home", x: 40, y: 40, nameKey: "region.base.home" },
    { id: "base_slot_2",   type: "base",     slot: "verdant", x: 100, y: 22, requiredTechId: "ef_t_outpost", nameKey: "region.base.outpost1" },
    { id: "res_originium_1", type: "resource", x: 24, y: 34, resource: "ef_originium_ore", purity: 2, nameKey: "region.res.originium" },
    { id: "res_water_1",  type: "resource", x: 18, y: 58, resource: "ef_water",          purity: 1, nameKey: "region.res.water" },
    { id: "res_copper_1",    type: "resource", x: 74, y: 16, resource: "ef_copper_ore",     purity: 1, requiredTechId: "ef_t_wuling2", nameKey: "region.res.copper" },
    { id: "geo_1",           type: "geothermal", x: 58, y: 60, nameKey: "region.geo" },
    { id: "eco_fang",         type: "creature", x: 16, y: 58, nameKey: "region.node.creature.fang" },
    { id: "eco_ink",          type: "creature", x: 68, y: 6, requiredTechId: "ef_t_array", nameKey: "region.node.creature.ink" },
    // … 共 36 个节点 = 1 主基地 + 2 前哨基座 + 3 据点 + 22 资源点（矿 13 + 泉 7 + 气 2… 合计 22）+ 2 地热口 + 6 生物聚集区
  ],
  extractors: [
    { buildingId: "ef_miner", accepts: [{ nodeType: "resource", resource: "ef_originium_ore" }, { nodeType: "resource", resource: "ef_amethyst_ore" }],
      powerDemandKw: 5, baseRatePerMin: 20, moduleAllowed: true },
    { buildingId: "ef_miner2", accepts: [{ nodeType: "resource", resource: "ef_originium_ore" }, { nodeType: "resource", resource: "ef_amethyst_ore" }, { nodeType: "resource", resource: "ef_blueiron_ore" }],
      powerDemandKw: 10, baseRatePerMin: 20, moduleAllowed: true },
    { buildingId: "ef_miner_water", accepts: [{ nodeType: "resource", resource: "ef_copper_ore" }], powerDemandKw: 0, baseRatePerMin: 20 },
    { buildingId: "ef_pump", accepts: [{ nodeType: "resource", resource: "ef_water" }], powerDemandKw: 10, baseRatePerMin: 20 },
    { buildingId: "ef_geothermal", accepts: [{ nodeType: "geothermal" }], powerDemandKw: 0, baseRatePerMin: 0 },
    { buildingId: "ef_bio_collector", accepts: [{ nodeType: "creature" }], powerDemandKw: 10, baseRatePerMin: 12, moduleAllowed: true },
    // …
  ],
  linkTiers: [
    { kind: "logistics", tier: 1, capacity: 120, cost: { ef_amethyst_part: 20 }, requiredTechId: "ef_t_basic" },   // 物流干线 Mk.I
    { kind: "logistics", tier: 2, capacity: 240, cost: { ef_amethyst_part: 40, ef_iron_part: 20 }, requiredTechId: "ef_t_wuling2" },
    { kind: "logistics", tier: 3, capacity: 480, cost: { ef_steel_part: 40, ef_iron_part: 40 }, requiredTechId: "ef_t_wuling3" },
    { kind: "power", tier: 1, capacity: 100, cost: { ef_iron_part: 10 }, requiredTechId: "ef_t_basic" },           // 电力线 Mk.I
    { kind: "power", tier: 2, capacity: 300, cost: { ef_iron_part: 20, ef_steel_part: 10 }, requiredTechId: "ef_t_power2" },
    { kind: "power", tier: 3, capacity: 600, cost: { ef_steel_part: 30 }, requiredTechId: "ef_t_wuling3" },
  ],
  gate: { buildingId: "ef_gate", outputPorts: 4, inputPorts: 2, inputBufferSlots: 4, inputBufferPerSlot: 50,
          outputBufferPerSlot: 50, maxInLinks: 1, maxOutLinks: 1, cost: { ef_iron_part: 10, ef_crystal_shell: 10 } },
};

// src/eforge/content/recipes.ts（节选）
export const RECIPES: EforgeRecipe[] = [
  { id: "ef_smelt_blueiron_ingot", name: "蓝铁块", buildingId: "ef_smelter", duration: 2, processGroup: "精炼",
    inputs: [{ itemId: "ef_blueiron_ore", amount: 1 }], outputs: [{ itemId: "ef_blueiron_ingot", amount: 1 }],
    requiredTechId: "ef_t_basic", tier: "P0", version: "base", source: "verified" },
  { id: "ef_pack_low_battery", name: "低容谷地电池", buildingId: "ef_packager", duration: 10, processGroup: "封装",
    inputs: [{ itemId: "ef_amethyst_part", amount: 5 }, { itemId: "ef_originium_powder", amount: 10 }],
    outputs: [{ itemId: "ef_low_battery", amount: 1 }], requiredTechId: "ef_t_pack", tier: "P0", version: "base", source: "verified" },
  { id: "ef_smelt_copper_ingot", name: "赤铜块（液体模式）", buildingId: "ef_smelter", duration: 2, processGroup: "精炼·液体模式",
    inputs: [{ itemId: "ef_copper_ore", amount: 1 }], outputs: [{ itemId: "ef_copper_ingot", amount: 1 }],
    requiredTechId: "ef_t_wuling2", tier: "P1", version: "1.1", source: "placeholder" },
  { id: "ef_smelt_scorch_copper", name: "灼铜块（酸气氛围）", buildingId: "ef_smelter", duration: 4, processGroup: "精炼",
    environment: { acid: 1 }, inputs: [{ itemId: "ef_copper_ingot", amount: 1 }, { itemId: "ef_acid_gas", amount: 1 }],
    outputs: [{ itemId: "ef_scorch_copper_ingot", amount: 1 }], requiredTechId: "ef_t_wuling2", tier: "P2", version: "1.1", source: "placeholder" },
  { id: "ef_acid_diffuse", name: "酸气扩散", buildingId: "ef_gas_spreader", duration: 10, processGroup: "扩散",
    inputs: [{ itemId: "ef_acid_gas", amount: 1 }], outputs: [], requiredTechId: "ef_t_wuling1", tier: "P0", version: "base", source: "verified" },
];
```

```ts
// content/region.ts（v0.4 节选）
CREATURE_ZONES["eco_fang"] = {
  nodeId: "eco_fang", eco: "fang", baseCycleSeconds: 5, tier: "P1", version: "base", source: "placeholder",
  table: [
    { itemId: "ef_drop_dog_1", slots: 12 },
    { itemId: "ef_drop_erhound_1", slots: 6 },
    { itemId: "ef_drop_firebat_1", slots: 2 },
  ],
};
FORAGE_SPECIES.bamboo = {
  id: "bamboo", name: "新笋", itemId: "ef_drop_hsmob_1", wikiSlug: "item_drop_hsmob_1",
  group: "wild", requiredTechId: "ef_t_wuling1", yield: 2, respawnSteps: 900,
  tier: "P1", version: "1.1", source: "placeholder",
};
FORAGE_SPOTS[0] = { id: "forage_01", species: "ketone", x: 4, y: 70 };

// content/huntian.ts（生成物节选；scripts/gen-huntian.mts 从 docs/data/recipes.json 生成）
{ id: "ef_food_corp1_animal_1", wikiId: "wf_food_12", name: "谷地馅饼", buildingId: "ef_huntian", duration: 2,
  processGroup: "混天·食品", domain: "misc",
  inputs: [{ itemId: "ef_plant_sp_1", amount: 8 }, { itemId: "ef_drop_dog_1", amount: 4 }],
  outputs: [{ itemId: "ef_food_corp1_animal_1", amount: 1 }],
  requiredTechId: "ef_t_huntian", tier: "P1", version: "base", source: "verified" },
{ id: "ef_powder_01", wikiId: "wf_powder_01", name: "锦草粉末", buildingId: "ef_huntian", duration: 2,
  processGroup: "混天·简易粉末", domain: "misc",
  inputs: [{ itemId: "ef_plant_grass_1", amount: 1 }], outputs: [{ itemId: "ef_plant_grass_powder_1", amount: 2 }],
  requiredTechId: "ef_t_huntian", tier: "P1", version: "base", source: "verified" },
```

### C. 文案样例

- 检视器·满足：`环境：酸气氛围 1/1 ✓（来源：气体散布机 · 活跃）`
- 检视器·不足：`环境不足：需要 酸气氛围 ≥1，当前 0。把设备移入气体散布机的覆盖范围，或检查散布机的供电与酸气供应。`
- 配方卡徽标：`酸气≥1`、`【液体】`、`副产物：污水`
- 告警：`环境不足 · 3 台设备停机（赤铜反应池 ×2、灼铜精炼炉 ×1）`
- 电力：`电网缺电：发电 120 / 需求 200 kW（60%），12 台设备降速；可关闭 3 级设备或增加热能池`
- 区域·采集站正常：`源矿点 A · 纯度 ×2 · 电驱矿机 40/min（供电 100%）· 缓冲 12/50 · 物流干线 Mk.I 120/min（已用 40）`
- 区域·未通电：`未通电：源矿点 A 没有电力线。在区域图从主基地（或已并网的地热发电站）拉一条电力线到该点。`
- 区域·缓冲满：`接入港缓冲已满（4/4 槽）：主基地 · 接入港 #1 没有空闲输出，物流干线暂停。在基地内接上传送带，或再加一座接入港。`
- 区域·无空闲接入港：`主基地没有空闲的接入港。请进入主基地，在辖区内建造接入港后再回来绑定。`（按钮：`前往主基地`）
- 区域·删港拦截：`该接入港仍绑定 1 条物流干线（源矿点 A → 主基地 · 接入港 #1）。请先在区域图删除或改绑这条链接。`
- 区域·干线已满：`源矿点 A → 主基地 物流干线 Mk.I 长期满载（120/120 每分钟）。升级到 Mk.II（240/min）或再建一条干线。`
- 区域·未解锁节点：`赤铜矿点：需要工业计划「武陵工业·二期（水辅采掘 / 暗管 / 液辅熔炼）」`
- **v0.4 新增**（全量 i18n key 见 `docs/PATCH-01.md` §7.2）：
  - 生物聚集区：`掉落表（每 5 秒取 1 格，走完 20 格循环）`、`缓冲 12/50`；提示 `生物收集器堵塞：虫鸣湿地 的 虫肉 已满 50/50 —— 建一条 虫肉 干线，或把已有干线升档`、`生物收集器已建好，但没有物流干线：从该聚集区拉一条干线到基地接入港`、`缺 虫肉：在区域图「虫鸣湿地」建生物收集器，并拉一条 虫肉 干线`、`生物聚集区：2 座收集器运行中，合计 24/min`
  - 混天合成器：`混天合成器只生产简易制作类配方（食品 / 药剂 / 杂项）`、`简易制作 · 2s/批`、`生产简易制作类配方（食品 / 药剂 / 杂项）；不接受集成工业配方`
  - 野采点：`荞花 · 点击采集 ×2`、`荞花 · 再生中 07:30`、`灰芦麦 · 需工业计划「武陵工业·一期」`、`采集 荞花 ×2 → 主基地仓库`、`主基地仓库已满，无法入库：荞花`、`野采点（12/56 可采）`、`野采点：12/56 可采（下次成熟 07:30）`、`野采点有 3 处已成熟，可在区域图采集`、`缺 金石稻：区域图有 2 处野采点已成熟，或建采种 + 种植线量产`

### D. 给实施 AI 的交接提示词（复制即用）

**M3 精简版（贴到新会话即可开工）**：

```text
仓库 E:\2026-12-23-17-02-06，《集成工造 Eforge》。先读 docs/IMPLEMENTATION-PLAN.md 的「开工索引」、§0、§9 的 M3 卡片，再把 M3 卡片里点到的 §4.2（含 4.2.10 野采点）、§4.6、§4.7 表 A、§8.1 读完；配方与数据在 docs/RECIPES.md、docs/data/recipes.json、docs/data/simple_recipes_food.json。
P1-A（生物聚集区 + 生物收集器）和 P1-C（零散植物野采点）的规格已经内联在主计划里，同规格的完整验收用例在 docs/PATCH-01.md §1 / §3。
从 M3 开始做；做完一项就跑 npm run check:eforge，进度写 docs/eforge/PROGRESS.md；提交身份 panxian-AI。
```

**通用版（任意里程碑 M{n}）**：

```text
你在仓库 E:\2026-12-23-17-02-06（《集成工造 Eforge》——独立桌面工厂游戏，代码起点为 DSPONLINE 1.3.19 的非官方非商业分支）实施里程碑 M{n}。
1) 先读 docs/IMPLEMENTATION-PLAN.md 的「开工索引」、§0（尤其 D1–D15）、§1.3、§2、§3.2–§3.5、§9 中 M{n} 的卡片，以及卡片里点到的 §4/§5/§6/§7/§8/§11 小节；再读 docs/PATCH-01.md（v1.1：P1-A / P1-B / P1-C 的完整规格与验收用例，已内联进主计划，冲突时以补丁为准）；配方数据读 docs/RECIPES.md 与 docs/data/recipes.json（simpleRecipes / simpleFoodRecipes / simplePowderRecipes）；再读 docs/eforge/PROGRESS.md 里上一里程碑的“证据”。
2) 只做 M{n} 范围内的事。M3 = C10 一期 + P1-A（生物聚集区 + 生物收集器：§4.2.2、§4.2.9 F1–F10、审计 A1）+ P1-C（零散植物野采点：§4.2.10、W1–W8、审计 A4）；M4 = 合成一期 + 工业计划 + P1-B（混天合成器：§4.7 表 12–14、H1–H7、审计 A2–A3）。
3) 硬约束：玩家可见目录只能出现 eforge.core 内容；传送带/带子沿用上游规则不改；基地画布必须保持“无限大小、辖区局部”（§3.4 #8）；基地 = 上游 PlanetId 的 home/verdant/prairie 三个槽位（D9），不得新增 PlanetId；区域图静态数据只放 src/eforge/content/region.ts（含 CREATURE_ZONES / FORAGE_SPECIES / FORAGE_SPOTS）；采集站（含生物收集器）/ 物流干线 / 电力线 / 野采点只在区域 phase 结算，每步顺序固定为 preparePowerDemands → 各基地 step → runRegionPhase（a 采集站与生物收集器 → b 干线 → c 汇总 → d 野采点倒计时，§4.2.6）；接入港是唯一跨图物流通道（§3.4 #7）；野采点不是节点（不计入 36 节点、不建站不通电不连干线）；禁止随机数（掉落是 20 格循环槽位表）；misc 配方只允许 ef_huntian；不改上游测试断言来迁就实现；共享文件只做最小接线并在提交信息说明原因；新子系统必须只在 isEforgeRules() 为真时接管。
4) 每个任务：先写/改测试 → 实现 → 跑 `npm run check:eforge`（M1 起加 `npm run test:upstream:core`；M8 起加 `npm run bench:eforge`；M9 起加 `npm run pack:eforge`、`npm run smoke:eforge`）→ 在 docs/eforge/PROGRESS.md 追加“做了什么 / 证据 / 下一步”。
5) 每个数值必须带 tier/version/source（§3.4 #6）；无资料依据的数值一律 source:"placeholder" 并写入 docs/eforge/placeholder-list.md；增删物品、设备、配方、科技、区域节点必须同步 §4.6–4.9、§4.2.1、（如涉及）§4.2.10 与 src/eforge/audit.test.ts（数据快照测试）。
6) 提交身份 panxian-AI <346913944+panxian-AI@users.noreply.github.com>；提交信息 `feat(eforge): M{n} <简述>`。
7) 结束时输出：改动文件清单、测试命令与结果原文、与验收标准逐条对照、遗留问题。
```

### E. 参考与数据来源（M8 校对时逐条回查）

| 内容 | 来源 | 备注 |
| --- | --- | --- |
| 官方版本更新说明（1.1 / 1.2 / 1.3 / 雪凇幽梦 / 1.5） | `https://endfield.hypergryph.com/news/6003`（1.1 新潮起，故渊离）、`/news/9343`（1.2 春晓时）、`/news/9335`（1.3 向渊行）、`/news/2653`（雪凇幽梦）、`/news/5979`（1.5 穿越甚大蘑境与你相逢） | 各版本“新增了什么”的唯一官方口径（水驱矿机/赤铜矿/暗管、二型耐酸水泵/多口暗管/提纯机/扩容反应池/沉积酸/重息壤、气体收集/气体反应炉/气体散布/液气·固气转化/惰气·息壤气、阵列/明晦炉/分影明晦炉/平衡炉/重建供应端口）；**只公布名称不含数值** |
| 官方基础玩法说明（核心/蓝图/批量/据点等） | `https://endfield.hypergryph.com/news/7235`、`/news/7225`、`/news/1157` | 协议核心 200 电 / 6 出 14 入、次级核心、中继器 100 m / 供电桩 50 m / 40 m、蓝图 / 批量模式 / 准入口 / 工业简报 / 据点 / 地区建设；1.5「重建供应」 |
| 全量物品列表（v0.3 的 213 种核对源；v0.4 增量另见下两条） | `https://warfarin.wiki/cn/items`（华法琳 wiki）；物品页如 `https://warfarin.wiki/cn/items/item_originium_powder` | 物品名称/分类/周期与每分钟速率；英文名对照见 endfieldtools |
| 反应池 / 扩容反应池配方 | 华法琳 wiki 配方页 `mix_pool_1` / `mix_pool_2` | 表 10 的 R1–R11（含双输出与农场线） |
| 设备图鉴（设备清单与耗电） | `https://wiki.biligame.com/zmd?curid=1064`（bilibili wiki「设备图鉴」） | 精炼炉5 / 粉碎机5 / 配件机20 / 塑形机10 / 研磨机50 / 封装机20 / 灌装机20 / 装备原件机10 / 拆解机20 / 采种机10 / 种植机20 / 天有洪炉50 / 反应池50 / 电驱矿机5 / 二型10 / 水泵10 / 热能池；息壤中继器自动连接 80 m |
| 配方总表（社区全面测试） | B 站专栏 `https://m.bilibili.com/opus/1141280713061957633` | 表 1–9、11 的早期来源（含热能池各燃料功率/消耗） |
| 双语物品名 / 双向配方 | `https://endfieldtools.dev` | Cuprium / Hetonite / Precipitation Acid / Acridgen 等（137 条工业产物）；沉积酸⇄酸气、赤铜溶液→赫铜溶液+沉积酸 |
| 封装机配方（武陵电池） | `https://gl.ali213.net/html/2026-1/1742509_48.html` | 息壤×5 + 致密源石粉末×15 → 低容武陵电池 |
| 息壤 / 转化机 / 酸气机制 | TapTap《转化机激活与准入口限速与酸壤一气机》`https://www.taptap.cn/moment/828754118012047129` | 6 息壤液/min → 6 酸气 + 24 息壤气；散布机 ≥6/min 酸气；灼铜需酸气氛围；准入口限速 6/min 档 |
| 酸气氛围 / 赤铜污水线索 | 巴哈姆特 `https://forum.gamer.com.tw/C.php?bsn=74604&sn=1580` | 蓝图备注（赤铜块、污水、重息壤、壤晶废液） |
| 采集 / 产线机制综述 | `https://360game.360.cn/article/content?id=69730564c33821e174fc5271`、`https://3g.ali213.net/gl/html/1740477.html` | 采种 30→60、粉碎 1:2 / 砂叶 1:3、装备原件 / 研磨配比 |
| 物品页「简易制作」表（73 条 misc 配方） | `https://warfarin.wiki/cn/items/<slug>` 的「简易制作」节（本次抓取 90 个消耗品 / 战术物品页；抽取结果 `docs/data/simple_recipes_food.json`、`docs/data/recipes.json` 的 `simpleFoodRecipes` / `simplePowderRecipes`、`docs/RECIPES.md` §3.21.1–3.21.2） | 17 条药剂 / 杂项 + 50 条食品 + 6 条简易粉末；无设备无耗时（统一 2s/批占位）；17 个物品页无简易制作表（10 种餐馆饮品等） |
| 敌人 / 掉落物描述（动物归属校对） | warfarin.wiki 物品页描述（兽肉 = 野生牙兽；新笋 = 莫留财 / 穿林箭；虫角嫩枝 = 虫体树傀；百年陈皮 = 山犼兽；苦涩麦粉 = 碾骨先锋；异彩菌块 = 碾菇破城者 / 碾菇先锋） | P1-A 白名单与 P1-C 物种归属的校对依据；精确掉落概率未公开（`slots` 占位） |
| 野采点 56 处 / 20 物种（P1-C） | 本作原创（按 §4.6 第 3 / 5 类作物表与 wiki 物品名派生） | 坐标 / `yield` / `respawnSteps` 全 `⚠️` 占位 |
| 上游架构 / 玩法 / Mod / 性能 | 本机快照 `E:\tools\ref\DSPONLINE\docs\` | `ARCHITECTURE.md`、`MODDING.md`、`PERFORMANCE_*.md`、`CANVAS_PERFORMANCE_REPORT_2026-08-03.md`、`docs/reviews/` |

> 说明：官方社区 wiki（森空岛）网页端不开放抓取（返回空壳页），本表未列；需要最终核对时以游戏内图鉴与森空岛 App 为准。所有 `⚠️` 占位条目汇总在 `docs/eforge/placeholder-list.md`。

---

*文档结束（v0.4）。修改本计划请递增版本号并在 `docs/eforge/PROGRESS.md` 记录原因。*
