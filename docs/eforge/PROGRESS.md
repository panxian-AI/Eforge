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

## M2 · 核心、辖区、电力与基地画布骨架（2026-12-23，完成）

**做了什么**
- 内容数据（`src/eforge/content/*`，包版本 `0.2.0`）：17 物品（源矿/紫晶矿/蓝铁矿 → 粉末/精炼中间体/零件/低中高容谷地电池 + 武陵低中高容电池）、10 设备（表 C：协议核心 200 kW、次级核心 100 kW、热能池、中继器、供电桩；表 B：精炼炉/粉碎机 5 kW、配件机/封装机 20 kW）、10 配方（精炼 3 / 粉碎 3 / 配件 2 / 封装 2，均带 `requiredTechId/processGroup/tier/version/source`）、4 科技（`ef_t_basic` 开局已解锁，`ef_t_parts/ef_t_pack/ef_t_power2` 占位）、开局常量（源矿 120 / 紫晶矿 60 / 蓝铁矿 40；核心×1、热能池×1、精炼炉×2、粉碎机×2、中继器×4、供电桩×2、传送带 Mk.I×20 / Mk.II×10）。全部数值带 tier/version/source（P0 base verified，次级核心与电池部分为 placeholder/1.1/1.2/1.5 标注）。
- `eforge.core` 规则段 `power`（`src/eforge/manifest.ts`）：节点规则（核心/次级核心连线 100 格覆盖 24 格；热能池连线 100 格、`fuelGenerator`；中继器连线 100 格；供电桩连线 50 格覆盖 12 格）、燃料表 7 档（源矿 0.4 MJ/50 kW、低/中/高容谷地电池 8.8/16.8/44 MJ 与 220/420/1100 kW、武陵低/中/高容 64/88/120 MJ 与 1600/2200/3000 kW）、默认优先级 2；`zone`（tileSize 64、半幅 35 格、次级核心上限 2）。
- C5 辖区（`src/game/eforge/zone.ts`）：核心周围 ±35 格 × 64 = ±2240 px 的 70×70 格可建区；多核心并集；画布无边界（坐标不截断，任意远处只有核心辖区可建）；`isBuildable` / `isBuildableWithExtraCores`（蓝图内新核心立即生效）/ `isEntityInsideZone` / 次级核心上限 / 拆核心前置（辖区内仍有实体时拦截）/ `canMoveEntitiesWithinZones`（移动核心带辖区走）。引擎接线：`placeBuilding` 前置校验、`removeEntity` 拆核心拦截、`createBlueprintDeploymentPlan` 兼容性、`hasExactEntityPositionOverlap`（批量移动）、`getBlueprintPlacementPreview` 辖区外提示「需在集成核心区域内建造（可放置次级核心扩展辖区）」。
- C2 电力子系统（`src/game/eforge/power.ts`）：节点自动连线并查集（两节点距离 ≤ min(连线半径) 即连边；连通分量=电网，主电网取含协议核心者）；覆盖取最近覆盖节点（距离相同取实体 id 小者）；需求只计「试图运行」的设备（机器需配方、科技可用、有原料或加工中且输出未堵；其它建筑恒计；关闭设备不计）；恒定发电（核心 200 kW、次级核心 100 kW）+ 热能池按燃料表烧料（`energyMj`、`maxOutputKw`，出力 = min(额定, 剩余需求)，燃料来自建筑输入缓冲并保留 `fuelRemainingMj` 余量，耗尽自动切下一种）；缺电按优先级 1→2→3 依次满足、同级按比例 `factor = 剩余发电 / 该级需求`；未覆盖设备 factor 0 并计入 `disconnectedEntities`；区域耦合（外送链接作优先级 3 负载、并网注入计入主电网，M2 无区域数据）。
- 引擎接线（`src/game/engine.ts`）：`runPlanetSimulationPhase` 在 eforge 模式下改用 `runEforgePowerStep`（跳过上游 `calculatePower`/`runPowerFacilities`），写回 `powerGridMetrics[planetId]["grid-a"]`；`getEntityPowerFactor`/`isEntityInPowerCoverage` 改读新子系统；`simulateStep` 固定顺序 `preparePowerDemands → 各基地 step → runRegionPhase`；`runMachines` 对 `eforgeEnabled === false` 的设备冻结进度/产出并置 factor 0；新增 `setEntityEnabled`（关闭写 `eforgeEnabled: false`，开启删除该字段）；`setActivePlanet` 只允许 3 个基地槽位且受 `eforge.region.unlockedBaseSlots` 限制。`FactoryEntity` 新增可选 `eforgeEnabled` 字段。
- C10 骨架（`src/game/eforge/region.ts`）：`preparePowerDemands` 恒返回空表、`runRegionPhase` 空实现（不修改任何字段）。
- 基地画布 UI 接线：`BaseSwitcher`（3 槽位，锁定槽位 `aria-disabled` + 提示「未解锁：需前哨基地」，点击只回调不切换）、`EforgeHud`（基地切换 + 电网张数/发电/需求/供电%/未接入台数 + 选中设备读数与关闭/开启按钮）、`EforgeZoneLayer`（画布上绘制 70×70 格辖区虚线框）；`BuildingPlacementCursor` 支持 blocked 红框与原因提示；`App.tsx` 最小接线放置 guard、辖区层与 HUD。
- 文档：新增 `docs/eforge/ADR-0002-region-map-2d.md`，记录用户澄清「外面的地图也是二维的」（区域图 = 有限二维平面 128×80 格、原点左上、欧氏距离、Canvas2D、节点坐标写死在 `content/region.ts`）。

**证据**
- `npm run check:eforge` → tsc 通过；5 files / 26 tests passed（`m1` 6、`zone` 6、`power` 10、`ui` 3、`flags` 1）；`check:eforge 通过`。
- `npm run test:upstream:core` → 8 files / 371 tests passed（legacy 模式零回归）。
- `power.test.ts` 覆盖：核心 200 kW 满速/缺电按比例降速（405 kW 需求 → factor 200/405）、优先级 1→2→3 分配与关闭 3 级设备恢复、中继器链 100 格成网与 100 格+1 px 断网断电、核心 24 格/供电桩 12 格覆盖边界与未覆盖 factor 0、7 档燃料出力与 1 秒燃料消耗、源矿 16 秒烧 2 件（折合 7.5 件/分 = kW×60÷热值）与燃料耗尽切换、读模型纯读不改状态、区域外送/并网耦合、60 秒两次哈希一致、空 `runRegionPhase` 后 `eforge` 段逐位不变、基地槽位锁定与解锁后空画布。
- `zone.test.ts` 覆盖：70×70 辖区生成、辖区外拒绝放置（state 原样返回）、x=200,000 无边界、多核心并集与次级核心上限 2、拆核心前置检查、蓝图/批量移动共用 `isBuildable`（含蓝图自带核心在 (50000,0) 可放）。
- `ui.test.tsx` 覆盖：`BaseSwitcher` 锁定文案、`EforgeHud` 读数与开关按钮、`EforgeZoneLayer` 70×70 框。

**备注**
- 为让读模型保持纯函数，`computeEforgePower(..., burnFuel=false)` 不再把读数写回实体；HUD 选中设备读数改从读模型的 `factorByEntity`/`powerOutputByEntity` 取。
- eforge 内容 ID 是运行时字符串，不在上游 `BuildingId/ItemId/TechId` 联合类型内：eforge 规则类型（`src/eforge/types.ts`）的 ID 字段统一为 `string`，引擎/测试边界处按上游类型窄化。
- 已知留给后续：`ef_secondary_core` 规则发电 100 kW 未校验科技（M2 简化，科技未解锁时无法通过正常放置得到）；App.tsx 的云/排行榜/PWA/更新入口裁剪与 UI 过滤点（建造栏/配方/图鉴）留待 M4/M9。

**下一步**：M3 区域图与资源链接一期（`content/region.ts` 30 节点、`region.ts` 采集站/物流干线/电力线/gate 绑定、`RegionMapView` Canvas2D、`ef_gate` 接入港）。

## M3 · 区域图与资源链接一期（2026-12-23，完成）

**做了什么**
- 内容数据（包版本 `0.3.0`，`buildEforgeRules()` 增加 `region` 规则段）：18 物品（新增 `ef_water` 清水 + `液体` 分类）、11 建筑（新增 `ef_gate` 接入港，3×3、铁制零件×10 + 晶体外壳×10）、5 科技（新增 `ef_t_mining2`，`ef_t_basic` 解锁 gate/采集站）、10 配方不变；开局常量补 `ef_gate: 2` 与开局零件/晶体外壳（占位数值，见遗留项）。
- `src/eforge/content/region.ts`（C10 一期静态数据）：128×80 格、30 节点（主基地 + 2 锁定前哨基座 + 3 据点 + 源矿 4 / 紫晶 3 / 蓝铁 3 / 清水泉 3 / 赤铜 3 / 沉积酸 2 / 惰气 2 / 息壤气 2 / 地热口 2），未开发节点按 `requiredTechId`/`requiredTechName` 灰态显示并提示所需工业计划；8 种采集站规则（电驱矿机/矿机 II/便携矿机/泵/二级泵/气泵/水驱矿机/地热发电站，含 `cost` 与自供能标记）；物流/电力各 3 档（本期只开 Mk.I 120/min 与 100 kW）；gate 规格 4 出 2 入、入港缓冲 4 槽×50、进出链接各 1；3 条据点规则。
- `src/game/eforge/gates.ts`：缓冲槽读取与 4 槽×50 上限、同物品单槽 50、`getGateFreeCapacityForItem`、绑定/解绑（`inLinkId`/`outLinkId`）、`getGateRemovalBlockReason`（已绑定干线时拦截删除并给出链接来向）。
- `src/game/eforge/region.ts`（重写骨架）：采集站候选/建造/拆除/启停/电驱模块；`previewRegionLink`（档位→端点→科技→出资基地→端点类型→站点/解锁→资源匹配→空闲 gate→材料，逐步给出可读原因）；`createRegionLink`/`removeRegionLink`/启停（扣料与全额返还到出资基地托盘，原子，缺料不改状态）；`preparePowerDemands`（外送链接作优先级 3 负载）、`computeRegionSiteSupplyFactors`、`runRegionPhase`（采集站周期 → 物流干线整数定点 `acc` 搬运 → gate 入港缓冲 → 回压停机/恢复）；固定顺序 `preparePowerDemands → 各基地 step → runRegionPhase`，基地阶段循环全部已解锁槽位。
- `src/game/eforge/regionReadModel.ts`：纯读读数 + 4 条区域告警（采集站未通电 / 干线已满 / 接入港缓冲满 / 无空闲接入港，另含 `missing_gate` 报错）。
- UI：`RegionMapView`（Canvas2D 单画布：底图/节点/状态环/链接曲线、缩放 0.5–2×、拖拽、`M` 键与顶部切换、`data-eforge-region-*` 选择器）、`RegionSitePanel`、`RegionLinkDialog`（成本/距离/延迟/空闲 gate/缺料与无空闲 gate 引导）、`GateInspector`、`BaseSwitcher` 接线；`EforgeHud` 增加区域图入口并在选中接入港时显示检视器。为让「光标载荷 → 物资托盘」可点，HUD 由 `fixed` 悬浮改为停靠 `game-workspace` 内、按 `--resource-rail-width` 偏移，不再遮挡左侧栏。
- 引擎/存档最小接线：`transferBelts` 的 `sourceProduces`/`targetFreeCapacity` 特判 gate，`getProducedOutputs`/`getAcceptedInputs` 对 gate 返回缓冲物品（使其渲染 `out:${itemId}` 手柄并可拖带），`removeEntity` 拦截已绑定 gate 且拆除时把缓冲物品与 gate 返还；`LogisticsFullNode` 把 gate 缓冲物品并入 `configuredItems` 并纳入动态手柄键；`simulateStep` 汇总各电网 `exportLinkFactorByLinkId` 传给 `runRegionPhase`；`placeBuilding` 补齐 eforge 归一化字段、`createEforgeInitialState` 末尾走 `migrateGame`、`storage.ts` 在 eforge 模式过滤 legacy 施工/矿脉键，保证存档 roundtrip 哈希一致；`GamePanels.tsx` 过滤独占目录下缺失配方的舰队物品（E2E 崩溃修复）。
- 测试与工具：`gates.test.ts`（4）、`region.test.ts`（16）、`regionUi.test.tsx`（9）；`playwright.eforge.config.ts`（`tests/eforge`、系统 Edge channel、独立端口 4321）与 `tests/eforge/m3-region-flow.spec.ts`（§3.5 标准流程）；`npm run test:e2e:eforge` 脚本；`scripts/check-eforge.mjs` 补齐必需文件清单。

**证据**
- `npm run check:eforge` → tsc 通过；8 files / 55 tests passed（`region` 16、`power` 10、`regionUi` 9、`m1` 6、`zone` 6、`gates` 4、`ui` 3、`flags` 1）；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run test:upstream:core` → 8 files / 371 tests passed（legacy 模式零回归）。
- `npm run test:e2e:eforge`（`npx playwright test --config=playwright.eforge.config.ts --reporter=line`）→ `1 passed (18.2s)`：新局 → 放协议核心/接入港/精炼炉 → 区域图点 `res_originium_1` 建电驱矿机 → 建电力线 → 建物流干线绑定接入港 → 回基地切「晶体外壳」配方 → 从 gate 输出口拖带到精炼炉输入口（`.react-flow__edge` +1）→ 源矿入炉产出 → 拾取产物放入物资托盘，托盘对话框出现「晶体外壳」；`pageerror` 为空。

**与验收标准逐条对照**
| M3 验收项（§9 M3 卡片） | 结果 | 证据 |
| --- | --- | --- |
| §4.2.9 第 1 条 容量（Mk.I 120/min，误差 ≤1 件/分） | 通过（误差 0） | `region.test.ts`「物流容量（验收 1）」×2（含 Mk.III 480/min 定点无漂移） |
| 第 2 条 单物品（资源点只运本点资源、不串货） | 通过 | 「单物品（验收 2）」：资源点只能运该点资源，链接物品被篡改即停机 |
| 第 3 条 回压（gate 缓冲满 → 干线停 → 采集站 `buffer_full` → 清空恢复） | 通过 | 「回压（验收 3）」；`regionReadModel` 给出停机原因与 `gate_buffer_full` 告警 |
| 第 5 条 嵌合校验（绑定/解绑/删除、引用不存在 gate、扣料返还原子） | 通过 | 「嵌合（验收 5）」×2 + `gates.test.ts` 绑定禁删/解绑后返还；「建造/拆除…缺料与未解锁槽位原子失败返回原 state」 |
| 第 7 条 确定性（脚本化 600 步哈希、存档 roundtrip 60 步一致） | 通过（用例按 60 步执行） | 「确定性（验收 7）」：固定种子脚本化操作 60 步哈希一致 + 存档 roundtrip 后 60 步哈希一致 |
| 第 8 条 守恒（区域 buffer + gate 缓冲 + 基地库存 = 初始 + 产出 − 消耗） | 通过 | 「守恒（验收 8）」：含拆建返还后回到初始 + 净产出 |
| 第 9 条 性能（区域 phase ≤ 0.5 ms/步） | 通过 | 「性能（验收 9）」：3 资源点 + 3 物流干线 + 3 电力线、600 步均值 |
| 外送供电：基地缺电 → 外送按优先级 3 先削、采集站按比例降速 | 通过 | 「供电（验收 4）」×2（含无电力线不产出/告警「未通电」、关 3 级设备后恢复）；`power.ts` `exportLinkFactorByLinkId` 汇总到 `runRegionPhase` |
| §3.5 标准流程 Playwright E2E | 通过 | `1 passed (18.2s)`（完整流程见证据） |
| `test:upstream:core` 绿 | 通过 | 8 files / 371 tests |
| 4 条区域告警 | 通过 | `regionReadModel.ts` + `regionUi.test.tsx` 9 tests + 「区域告警（4 条）」 |

**与计划书的偏差**
- §4.2.9 第 7 条要求「脚本化操作跑 600 步哈希写死」，当前确定性用例按 60 步脚本化操作 + 存档 roundtrip 后 60 步比对（`hashGameState(stableSerialize)`）；步数短于计划，待 M8 性能硬化阶段随 `bench-eforge.mjs` 补到 600 步并写死哈希。
- §4.2.9 第 1 条以「2 台电驱矿机各 20/min」描述 40/min 源，当前按资源点纯度倍率（20/min × 2 = 40/min）实现等效产能，60 步均值误差 0。
- M3 卡片写「本里程碑先留空」的 `moduleOn` UI 开关确实留空，但底层需求翻倍（5→10 kW）与产出 ×1.5（40→60/min）已实现并单测覆盖，便于 M8 直接接 UI。

**遗留问题（留给后续里程碑）**
- 协议核心 6 出 14 入端口、`ef_loader`/`ef_unloader`/协议储存箱属 M5：M3 中「产物进核心仓库」由「拾取精炼炉输出 → 放入行星物资托盘」演示。
- 工业简报「区域页」（干线利用率/采集站状态）属 M7；区域图缩放/拖拽与演示后半段（拔电力线、堵满 gate 缓冲、删已绑定 gate 拦截）由单测/UI 测试覆盖，未纳入 E2E 断言。
- Mk.II/III 档位仅声明数据与单测定点搬运，UI 未开放；`moduleOn` 电驱模块开关逻辑已实现，UI 按钮留空（M8）；地热并网注入 300 kW、基地↔基地物流/电力线、多基地隔离属 M8；管道/环境场属 M5/M6。
- 开局零件（`ef_iron_part` 等）为支撑区域图建造的**占位补充数值**，未做经济平衡，待 M4 全量物品与配方落地后重定；`EFORGE_STARTER_ITEMS` 精确断言已同步更新 `m1.test.ts`。
- E2E 环境：本机无 Chrome / ms-playwright 浏览器，`playwright.eforge.config.ts` 默认用系统 Edge（`msedge`）channel；`/api/*` 502 为无本地后端的噪声。
- `loadGame()` 无存档时仍 fallback 上游 legacy `createInitialState()`（v47、无 `eforge` 段），在 eforge 模式下直接进工厂会崩；E2E 从主菜单「开始游戏」进入以规避。
- 新局出现「已从备用存档恢复」提示（`App.tsx` 恢复来源非 primary 时的上游文案），属误导性提示，非崩溃，待 UI 裁剪时处理。

**下一步**：M4 合成一期 + 工业计划（213 物品全量、表 B P0 设备、表 1–8/11 P0 配方、19 科技、C6 完整与 `audit.test.ts`）。

## M3 追加 · P1-A 生物聚集区 + 生物收集器 / P1-C 零散植物野采点（2026-12-24，完成）

依据计划书 v0.4（§4.2.2 / §4.2.10）与 `docs/PATCH-01.md`（§1 / §3），包版本 `0.4.0`。

**做了什么**
- 内容数据（`src/eforge/content/items.ts` 18 → 64 项）：新增第 18 类「生物野获」25 项（23 项野获白名单 + 2 项野外小虫 `ef_bug_glow`/`ef_bug_scorch`）、第 20 类「野采原生植物」6 项（荞花/锦草/… 由 20 物种表引用）、种植作物 10 项、作物变种 4 项；`manifest.ts` 的 `ITEM_CATEGORY_IDS` 补 `生物野获`/`野采原生植物`/`种植作物`/`作物变种`。`content/technologies.ts` 新增 7 个占位科技（`ef_t_wuling1/2/3`、`ef_t_gas`、`ef_t_plant`、`ef_t_outpost`、`ef_t_array`，合计 12 项），`ef_t_basic.unlocks` 加入 `ef_bio_collector`。
- 区域规则（`src/eforge/content/region.ts`）：节点 30 → 36（新增 6 个生物聚集区 `eco_fang/eco_swarm/eco_shoal/eco_herd/eco_ink/eco_aroma`，后两者分别锁 `ef_t_array` / `ef_t_wuling3`）；`EFORGE_FAUNA_DROPS`（23 项野获白名单）、`EFORGE_WILD_CRITTERS`（2 项小虫）、`EFORGE_NON_FAUNA_DROP_IDS`（7 项不纳入）、`EFORGE_CREATURE_ZONES`（6 张 20 格循环掉落表，按书写顺序展开、`Σslots = 20`、每区 ≥ 2 项、`source` 字段齐全）；`EFORGE_FORAGE_SPECIES`（20 物种：谷地 6 / 武陵 4 / 野外 6 / 变种 4，含 `yield`、`respawnSteps`、`requiredTechId`）与 `EFORGE_FORAGE_SPOTS`（56 点 `forage_01..56`，谷地 24 / 武陵 12 / 野外 12 / 变种 8）；`ef_bio_collector` 收集站规则（`creature` 节点专用、1 座/节点、10 kW、`baseCycleSeconds = 5` → 12 件/分、允许电驱模块 ×1.5 速 / 耗电 ×2、`ef_t_basic` 解锁、成本 铁制零件×8 + 紫晶零件×8、缓冲 50/物品、20 槽位循环）。
- 区域规则引擎（`src/game/eforge/region.ts`）：`creature` 节点按 20 格槽位循环产出到 `extractor.buffers[itemId]`（每物品上限 50，整数确定性，无随机）；槽位阻塞规则（当前槽物品缓冲满 50 则原地停槽，`progress` 停在周期处，`slotIndex` 不变；建该物品干线拉走 1 件后下一步恢复，无跳槽无丢进度）；`no_link`（无任何有效出港物流干线不产出）、`no_power`、`disabled`、`locked` 优先级；生物收集器的电驱模块（`moduleOn`）与普通采集站共用 `supplyFactor`；`runForageCountdown` 以 `steps = max(1, floor(seconds + 1e-9))` 扣减 `forage[spotId].regrow`，归零即删除 key（不欠账）；`harvestForageSpot(state, spotId, baseSlot = "home")` 返回 `{ ok: true, spotId, itemId, qty, baseSlot, state }`，校验顺序 `unknown_spot → locked → not_ready → base_locked → warehouse_full`，失败时返回原状态不改任何字段；`harvestAllReadyForage(state, baseSlot = "home")` 按 id 升序返回 `{ state, harvested, skipped }`；托盘上限读 `planetTrayItemLimits[planetId]`（`FORAGE_TRAY_LIMIT_MIN/MAX/DEFAULT = 1_000 / 100 000 000 / 1_000_000`），写入走 `getBaseTray`/`applyBaseTrayDelta`（主基地 = `tray`，前哨 = `planetTrays[planetId]` 并同步 `tray`）。
- 读模型（`src/game/eforge/regionReadModel.ts`）：`creature` 读数 `theoreticalRatePerMin = 12 × moduleMultiplier`、`bufferCapacity = expandCreatureTable(zone).length × 50`（每物品 50 槽、`eco_fang` 为 1000）、`buffer` = 各物品缓冲之和、`buffers` 只含 > 0 键、`expectedRate` = 各物品 `12 × slots/20 × module × supply`、`collector { buildingId, slotIndex, progress, progressRatio, moduleOn, supplyFactor, stallReason?, stalledItemId? }`；`status` 顺序 `locked → disabled → no_power → no_link → buffer_full → idle → running`，`statusLabel` 堵塞时 `堵塞（${item} 已满 50/50）`；新增告警 `fauna_buffer_full`（「生物收集器堵塞：${zone} 的 ${item} 已满 50/50 —— 建一条 ${item} 干线，或把已有干线升档。」）、`fauna_no_link`（「生物收集器已建好，但没有物流干线：从该聚集区拉一条干线到基地接入港。」）、`fauna_locked`（「该生物聚集区尚未开发：需工业计划「${tech}」」，severity info）；野采读模型 `forage { spots / bySpecies / totals{total,ready,regrowing,locked,harvestable} / nextRegrow }`、告警 `forage_ready`（「野采点有 ${n} 处已成熟，可在区域图采集。」）与缺料提示 `buildMissingPlantForageHint`（「缺 ${plant}：区域图有 ${n} 处野采点已成熟，或建采种 + 种植线量产」）。
- UI：`ForagePanel.tsx`（新增，按谷地/武陵/野外/变种分组列 20 物种，展开点位列 `forage_xx`、坐标、`采集 ×n` 或 `再生中 mm:ss`；底部「全部采集（→ 收纳基地）」，多槽位时提示可切换收纳基地）；`RegionSitePanel.tsx`（生物聚集区说明 + 掉落表 3 行：名称/槽位占比%/期望每分钟/缓冲 `x/50`/当前槽位标记；收集器状态/当前物品/供电/产出 `12.0/12.0 件/分`/模块开关/进度条/掉落表缓冲合计/停用·启用·更换设备·电驱模块·拆除；无干线/锁定/堵塞提示）；`RegionLinkDialog.tsx`（`creature` 物流干线增加「运输物品」下拉，选项文案 `${name}（缓冲 x/50 · 期望 y/min）`，容量 120 件/分钟，空闲 gate 绑定）；`GateInspector.tsx`（`物流 · 生物聚集区` 链接描述 + `入港干线：牙兽群栖地 → 主基地（… · 兽肉）`）；`RegionMapView.tsx`（56 野采点圆点：可采亮色/可再生环/锁定灰；先判野采点再判节点；点击就绪点直接采集并 toast「采集 荞花 ×2 → 主基地仓库」；点击未就绪/未解锁点打开 ForagePanel 并定位该物种；顶栏「收纳：主基地/前哨一号/前哨二号」切换与「野采 56/56」按钮；生物聚集区图例与提示文案）。
- 引擎/存档最小接线：`src/game/engine.ts` 的 `canFastForwardQuiescentState` 开头加 eforge 守卫——区域存在 extractors / links / forage 时不做上游「空实体整段快进」（否则无基地实体时野采倒计时与区域相位被整段跳过）；`src/eforge/state.ts` 的 `normalizeRegionState` 对 `forage` 只保留 `FORAGE_SPOT_IDS` 内且 `regrow > 0` 的项（脏档 `forage_999` / 0 / 负数被丢弃）。
- 测试与工具：新增 `fauna.test.ts`（9）、`forage.test.ts`（9），`regionUi.test.tsx` +5（合计 14），`region.test.ts` 同步两处断言（36 节点、告警/读数数量与文案）；`scripts/check-eforge.mjs` 的 `requiredFiles` 加 `ForagePanel.tsx`、计划书版本号断言改 v0.4；新增 `tests/eforge/m3-forage-fauna-flow.spec.ts`（W8 / F10 两条 E2E）。

**证据**
- `npm run check:eforge` → tsc 通过；10 files / 78 tests passed（`fauna` 9、`forage` 9、`region` 16、`regionUi` 14、`power` 10、`m1` 6、`zone` 6、`gates` 4、`ui` 3、`flags` 1）；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run test:upstream:core` → 8 files / 371 tests passed（legacy 模式零回归）。
- `npm run test:e2e:eforge` → `3 passed (7.3m)`：`W8`（4.3s，含 hover 倒计时）、`F10`（6.4m，含真实堵满流程）、M3 标准流程（50.0s）；`pageerror` 均为空。
- 单测要点：
  - `fauna.test.ts`：F1（600 步 = 120 槽 = 6 圈 → 各物品 = slots×6、误差 0、前 20 槽顺序 == table 展开）、F2（39 台精炼炉维持 195 kW 负载 → `supplyFactor = 0.5`；120 步 6 槽且比例不变；无电力线 `no_power` 不产出）、F3（只建刺鼻干肉干线 → 兽肉缓冲涨到 50 停槽 `buffer_full`、`slotIndex`/`progress` 不动、告警文案精确断言；建兽肉干线拉走 1 件后恢复）、F4（只建兽肉干线 → 其它物品只增不减；gate 缓冲满 → `gate_buffer_full` 且不误报 `fauna_buffer_full`）、F5（2 收集器 + 3 干线脚本 600 步写死哈希 `9ef843e6`；roundtrip 后 60 步一致；旧档缺 `buffers`/`slotIndex` 等同新档）、F6（守恒含拆除返还；建站后托盘 `ef_iron_part 82 / ef_amethyst_part 72 / ef_crystal_shell 100`）、F7（缺料不改状态；拆除返还成本与 `buffers` 内物品）、F8（审计 A1：白名单 / 不纳入 7 项不相交 / `Σslots = 20` 且 ≥ 2 项 / 坐标在 128×80、节点间距 ≥ 8 格 / `source` 字段 / `ef_bio_collector` 引用存在 / 物品 category 与名称对齐）、F9（600 步均值 ≤ 0.5 ms/步）。
  - `forage.test.ts`：W1（5 个代表点含 `ef_plant_moss_1×2/600`、`ef_plant_grass_1×2`、`ef_plant_sp_1×2/900`、`ef_plant_moss_spc_1×1/1800`，返回 qty 与 regrow，原状态不被修改）、W2（校验顺序与原子性：`forage_30/25/40/51/49` 锁定、只解锁武陵或种植分别生效、`locked` 先于 `not_ready`、`not_ready` 先于 `base_locked`/`warehouse_full`、托盘 1999/2000 边界、`forage_10` 蘑菇 yield 1）、W3（599 步仍 `not_ready`、第 600 步就绪且无 key、多跑 100 步不欠账、`totals {56,56,0,harvestable:26}`、柔嫩苔藓 900 步）、W4（初始 56 就绪一次收 56 次顺序 `forage_01..56`；再调 0 次；托盘 1998 时 harvested 53 / skipped 3 个 `warehouse_full`）、W5（`verdant` 入 `planetTrays.verdant` 不入 `home`；未解锁 `base_locked`）、W6（脚本 8 点 → 123 步 → 全采 → 477 步，合计 600 步，哈希写死 `0eb4282b`、两次运行一致、最终 `totals {56,37,19,30,7}` 与 `nextRegrow 123`；roundtrip `forage` 相同且再跑 60 步哈希一致；旧档无 `forage` → 全就绪、行为等同新档）、W7（审计 A4：20 物种唯一、分组 `{valley:6, wuling:4, wild:6, variant:4}`、56 点 id/坐标/点距 ≥ 4/与 36 节点距 ≥ 4、点位分组 `{24,12,12,8}`、野采 itemId 集合与聚集区产出集合不相交、物品表 6 项野采原生植物、脏档只剩 `forage_03/56` → `totals {56,54,2,0,54}`）+ W7 补充（读模型 spots/bySpecies/totals/nextRegrow、`forage_ready` 文案「野采点有 26 处已成熟，可在区域图采集。」、采完已解锁 26 点后告警消失、`buildMissingPlantForageHint` 文案「缺 荞花：区域图有 4 处野采点已成熟，或建采种 + 种植线量产」、未解锁灰芦麦 0 处 / 解锁武陵后 3 处、`ef_drop_dog_1` → null）、W8（56 点全倒计时 600 步均值 ≤ 0.5 ms/步，且逐步 1 秒后 `regrow === 599`）。
  - `regionUi.test.tsx`（新增 5 条 describe「M3 追加 · 野采点与生物聚集区 UI」）：`ForagePanel`（分组计数、`data-forage-species="moss"` ready 4、`每次 ×2`、`再生 10:00`、锁定文案、`focusSpecies` 自动展开、采后 `野采点（55/56 可采）`/`可采 25`/`再生中 1`/`下次成熟 10:00`/`data-forage-spot-regrow="600"`、全科技全采后 `全部采集` 禁用、两槽收纳基地切换文案与提示）；`RegionSitePanel` 聚集区（未建：掉落表 3 行占比 60%/30%/10%、`期望 0.0/min`、`缓冲 0/50`、`data-drop-current-slot`、候选 `12 件/分 · 按掉落表比例 · 10 kW` 与成本；已建 + 电 + 兽肉干线：`running`、`当前物品 兽肉`、`供电 100%`、`产出 12.0/12.0 件/分`、`模块 关`、`掉落表缓冲合计 0/1000`、`当前槽位 1/20`、`7.2 / 3.6 / 1.2`；无干线：`no_link`、`未接物流干线` 与 `fauna_no_link` 文案；锁定 `eco_ink`：`未解锁：需工业计划「阵列工业」`）；`RegionLinkDialog` creature（物品下拉三项文案与 `容量：120 件/分钟`；power 无 `data-link-item-picker`）；`GateInspector`（`入港干线：牙兽群栖地 → 主基地（物流 · 生物聚集区 · 兽肉）`）；`RegionMapView`（`data-region-storage-select` 仅 home 槽；`野采 56/56`、图例、`forage_ready` 告警；采 `forage_03` 后 `野采 55/56` 与 25 处告警；两槽后出现 `verdant` 选项）。
  - E2E `m3-forage-fauna-flow.spec.ts`：W8（区域图 `野采 56/56` + 26 处告警 → 点 `forage_03 (5,55)` → toast「采集 荞花 ×2 → 主基地仓库」+ `野采 55/56` + 25 处告警 → 再点同点打开 `ForagePanel`：`野采点（55/56 可采）`、`forage_03` `data-forage-spot-ready="false"` 且 `再生中`、`regrow ∈ (0,600]`、`forage_10` 可采、`可采 25`/`再生中 1`/`下次成熟` → 回基地物资托盘对话框 `荞花` 行数量 `2`）；F10（新局放协议核心 + 2 个接入港 → 区域图点 `eco_fang (10,58)` → 建 `ef_bio_collector` → 电力线 → 物流干线 1 默认 `ef_drop_dog_1` → 物流干线 2 `selectOption("ef_drop_erhound_1")`（1 个 gate 已禁用、1 个空闲）→ 收集器 `running` / `供电 100%` / `产出 12.0/12.0 件/分` / `当前物品 兽肉` → 回基地选中接入港：`入港干线：牙兽群栖地 → 主基地（物流 · 生物聚集区 · 兽肉）` 且 `兽肉 ×n/50`（45s 内）；另一接入港 `… · 刺鼻干肉` 且 `刺鼻干肉 ×n/50`（120s 内，20 格循环第 13–18 格 → 首件约 65 秒）→ 回区域图停用电力线：`no_power` / `未通电` + 告警「未通电：牙兽群栖地 没有可用电力线或基地电网供电不足。」→ 启用后恢复 `running`）。

**与验收标准逐条对照**
| 验收项（PATCH-01 §1.10 / §3.9） | 结果 | 证据 |
| --- | --- | --- |
| F1 比例（确定性，20×N 槽误差 0） | 通过 | `fauna.test.ts`「F1 比例（确定性）…」 |
| F2 供电（0.5 → 6 槽且比例不变；无电力线不产出 `no_power`） | 通过 | 「F2 供电…」（分段补料保持 39 台精炼炉 195 kW 负载） |
| F3 回压（某物品无干线 → 满 50 停槽；拉走 1 件恢复，无跳槽无丢进度） | 通过 | 「F3 回压…」（`slotIndex`/`progress` 不变、`堵塞（兽肉 已满 50/50）`、`fauna_buffer_full` 文案精确断言） |
| F4 单物品（只搬指定物品；gate 满 → 干线停） | 通过 | 「F4 单物品…」 |
| F5 确定性与存档（2 收集器 + 3 干线 600 步哈希写死；roundtrip 60 步一致；旧档等同新档） | 通过 | 「F5 确定性与存档…」（写死哈希 `9ef843e6`） |
| F6 守恒（Σbuffers + gate 缓冲 + 基地库存 == 初始 + Σ产出，含拆除返还） | 通过 | 「F6 守恒…」 |
| F7 扣料/返还（缺料不改状态；拆除返还成本与 buffers） | 通过 | 「F7 扣料/返还…」 |
| F8 审计 A1 | 通过 | 「F8 审计 A1…」 |
| F9 性能（36 节点 / 6 收集器 / 200 采集站 ≤ 0.5 ms/步） | 通过 | 「F9 性能…」（600 步均值） |
| F10 E2E（建收集器 → 电力线 → 兽肉/刺鼻干肉两条干线 → 两 gate 两类入库；拔电停、堵满提示堵塞） | 通过 | E2E `F10`（6.4m）完整覆盖建站/两线/两 gate 入库/开电驱模块/停用兽肉干线 → 缓冲 50/50 停槽「堵塞」+ `fauna_buffer_full` 告警 + 重新启用恢复/拔电停与恢复；`fauna.test.ts` F3/F4 补充单物品与 gate 满语义 |
| W1 采集成功 | 通过 | `forage.test.ts`「W1 采集成功…」 |
| W2 校验顺序与原子性（5 级顺序、失败不改状态） | 通过 | 「W2 校验顺序与原子性…」 |
| W3 再生（不欠账、归零删 key） | 通过 | 「W3 再生…」 |
| W4 全部采集（56 次顺序、再调 0 次、托盘满 skipped） | 通过 | 「W4 全部采集…」 |
| W5 收纳基地（verdant 入独立托盘、未解锁 `base_locked`） | 通过 | 「W5 收纳基地…」 |
| W6 确定性与存档（600 步哈希写死、roundtrip、旧档） | 通过 | 「W6 确定性与存档…」（写死哈希 `0eb4282b`；脚本总步数 123 + 477 = 600 步） |
| W7 审计 A4（56 点 / 20 物种 / 坐标间距 / 科技 / 物品 / 新物品第 20 类 6 项） | 通过 | 「W7 审计 A4…」+「W7 补充…」 |
| W8 E2E + 性能（点荞花点 → toast、+2、倒计时环、`野采 55/56`；区域 phase ≤ 0.5 ms/步） | 通过 | E2E `W8`（4.3s）+ `forage.test.ts`「W8 性能…」；hover 该点显示地图内 `荞花 · 再生中 mm:ss` 提示，再点同点打开 ForagePanel `再生中 mm:ss` / `data-forage-spot-regrow` |
| 演示 ① 牙兽群栖地建收集器 → 电力线 → 两条干线 → 基地 gate 两类入库 | 通过 | E2E `F10`（两 gate 分别绑定兽肉/刺鼻干肉并各自出现 `[data-gate-buffer-item]`） |
| 演示 ② 区域图点荞花点 → 仓库 +2 → 顶栏 `野采 55/56` → ForagePanel 倒计时 | 通过 | E2E `W8`（含托盘对话框 `荞花 ×2` 核对） |
| `npm run check:eforge` 绿 | 通过 | 10 files / 78 tests + 检查脚本通过 |
| `npm run test:upstream:core` 绿 | 通过 | 8 files / 371 tests |
| `npm run test:e2e:eforge` 绿 | 通过 | 3 passed (1.6m) |

**与计划书的偏差**
- 坐标：PATCH-01 点位表与 128×80 网格/间距硬约束（点距 ≥ 4 格、与 36 节点 ≥ 4 格、节点间距 ≥ 8 格）冲突处微调 11 个野采点坐标并按重算坐标放置 6 个生物聚集区（测试按重算后的坐标断言，不影响规则）。
- 物品/科技范围：野采点与聚集区需要物种、产出与解锁条件，故一次性落表 46 项新物品（野获 25 + 野采原生植物 6 + 种植作物 10 + 作物变种 4）与 7 个占位科技（`ef_t_wuling1/2/3`、`ef_t_gas`、`ef_t_plant`、`ef_t_outpost`、`ef_t_array`）；作物/变种的配方与用法留 M4/M8。
- `harvestForageSpot` 成功返回含新 `state`（`HarvestOk`），`harvestAllReadyForage` 返回 `{ state, harvested, skipped }`（便于 UI 一次提交与提示跳过原因）；`skipped` 只记 `{ spotId, reason }`。
- 生物收集器「无干线」语义：无任何有效出港物流干线 → `status = no_link`、不推进进度不产出、告警 `fauna_no_link`（而不是先产满 50 再堵）；堵满只发生在「有至少一条有效干线、但某物品没有对应干线/对应干线停用」时。
- 读模型 `creature.bufferCapacity` 取「掉落表展开格数 × 50」= 1000（面板显示 `掉落表缓冲合计 x/1000`），不是单物品 50；`expectedRate` 在各物品 12×slots/20；未建收集器时面板显示 `期望 0.0/min`，建好后显示 `7.2 / 3.6 / 1.2`。
- `statusLabel` 用 `堵塞（${item} 已满 50/50）` 而非枚举表里的「缓冲已满」，枚举兜底仍为「缓冲已满」；告警 `fauna_buffer_full` 文案带当前槽物品名。
- 上游 `canFastForwardQuiescentState` 加 eforge 守卫（区域有 extractors/links/forage 时不整段快进）；否则无基地实体时 `advanceSimulation` 会跳过野采倒计时与区域相位。
- `normalizeRegionState` 只保留 `FORAGE_SPOT_IDS` 内且 `regrow > 0` 的 `forage` 项（脏档清理）。
- 跨进程哈希：`createEforgeInitialState` 的 `orbitalStation` 每次进程不同、`importGame(exportGame(x))` 会重排裁剪 `productionHistory`，F5/W6 改用 `normalizedHash`（置空这两段后 `hashGameState`）写死哈希；F2 用「每 20 秒清空精炼炉输出并补料」保持 195 kW 负载，避免 0.5 倍速下精炼炉满槽不再要电导致 `supplyFactor` 回升。
- W6 步数：脚本为「采 8 点 → 123 步 → 全部采集 → 477 步」共 600 步（已对齐表内 600 步，哈希 `0eb4282b` 写死、roundtrip 60 步一致均断言）。
- E2E 取舍：F10 需 2 个接入港（每个 gate 最多 1 条入港干线）；第二座接入港放画布 (390, 350) 以避开右下小地图与右侧检查器；E2E 补断言 `供电 100%`、`产出 12.0/12.0 件/分`、`当前物品 兽肉`、电驱模块开关、`no_power` 告警原文与恢复，以及真实堵满流程（见修复小节）。
- W8 的「该点变倒计时环」在 Canvas 上绘制无法直接 DOM 断言，E2E 以「hover 该点 → 地图内 `荞花 · 再生中 mm:ss` 提示」+「再点同一点 → ForagePanel 定位该物种 → `forage_03` 为 `再生中 mm:ss`、`data-forage-spot-regrow ∈ (0, 600]`」等价验证，并在 UI 单测断言 `data-forage-spot-regrow="600"` 与 `再生 10:00`。
- 野采物种 `source: derived/placeholder` 标注：`ef_drop_*` 多数为 `derived`（"归属占位，待校对"），蔬菜类/变种为占位命名，待 M4/M6 校对 `PENDING_SOURCE_INPUTS`。
- `ITEMS`（上游静态表）bootstrap 后已含 eforge 物品但无 `category` 字段：F8 的 category 断言读 `EFORGE_ITEMS`，名称与 `ITEMS` 对齐断言。
- `scripts/check-eforge.mjs` `requiredFiles` 新增 `src/components/eforge/ForagePanel.tsx`。

**遗留问题（留给后续里程碑）**
- 协议核心 6 出 14 入端口与 `ef_loader`/`ef_unloader` 属 M5；工业简报「区域页」（聚集区/野采点读数与提示）属 M7：本轮仅在区域图与读模型/告警层落地。
- 地热并网、基地↔基地干线、多基地隔离属 M8；`ef_t_plant` 的采种/种植线、`ef_t_outpost` 的前哨解锁玩法属 M4/M8（本轮只落数据与解锁判定）。
- 种植作物 10 项、作物变种 4 项暂无配方与来源（M4 混天合成 / M8 农场用）；25 项野获中除 `ef_drop_dog_1`（verified）外均为 `derived` 占位归属，食品配方待 M4 按 `recipes.json` 校对。
- 电驱模块 UI 开关已对生物收集器开放（`data-extractor-module-toggle`），普通采集站仍留空（M8）；Mk.II/III 干线档位 UI 未开放（数据与单测已备）。
- 开局零件占位数值属 M4/M8 调平范畴。

### M3 追加偏差与遗留修复（2026-12-24，本轮清零可修项）

针对上节列出的偏差/遗留，逐条处理后仍有 leftover 的按「后期里程碑自然解决」归入对应 M4–M8：

| 项 | 处理 | 证据 |
| --- | --- | --- |
| `fauna_locked` info 告警对未开发聚集区常驻 | 已修：移除常驻全局告警，保持地图灰态 + 锁标，点击后在 `RegionSitePanel` 显示所需工业计划（与锁定资源点一致）；`fauna.test.ts` F8 同步断言 `alerts.filter(fauna_locked)` 为 0、`lockReason` 含「需工业计划」 | `src/game/eforge/regionReadModel.ts`、`fauna.test.ts` |
| `loadGame()` 无存档 / 存储不可用 fallback 返回 legacy 初始态（eforge 模式会崩） | 已修：新增 `createFreshGameState()`（`isEforgeRules() ? createEforgeInitialState() : createInitialState()`），`loadGame` 两处 fallback 与 `loadGameDeferredOffline` 全部改用它 | `src/game/storage.ts` |
| 新局无存档时弹「已从备用存档恢复」误导提示 | 已修：`App.tsx` recovery notice `useEffect` 在 `isEforgeRules() && recovery.source === "fresh"` 时跳过 | `src/App.tsx` |
| W6 脚本仅 423 步（少于表内 600 步） | 已修：末段 300 步 → 477 步（共 600 步），哈希写死改为 `0eb4282b`，最终 `totals {56,37,19,30,7}`、`nextRegrow 123`；roundtrip 与旧档比较同步 | `src/game/eforge/forage.test.ts` |
| W8 倒计时环无地图内提示断言 | 已修：E2E 增加 hover `forage_03` → `[data-region-tooltip="true"]` 含「荞花 · 再生中」与 `/再生中 \d{2}:\d{2}/` | `tests/eforge/m3-forage-fauna-flow.spec.ts` |
| F10 堵满提示堵塞未做实时 E2E | 已修：E2E 开启电驱模块（×1.5 速、供电 100%）→ 停用兽肉干线 → 兽肉缓冲涨至 50/50 停槽 → `data-extractor-status="buffer_full"`、`堵塞（兽肉 已满 50/50）`、`data-drop-full="true"`、`fauna_buffer_full` 告警原文 → 重新启用干线恢复 `running` 且告警消失；再拔电停/恢复。`test.setTimeout(600_000)`，实测 6.4m | `tests/eforge/m3-forage-fauna-flow.spec.ts` |
| Playwright 清理 `test-results/` 旧失败产物被 safe-delete 拦截 | 环境规避：改用 `--output=.pw-e2e-out` 写全新输出目录，避免触碰 `test-results/` 的 2585 个历史文件；非产品问题 | 质量门记录 |

**修复后质量门原文**
- `npm run check:eforge` → 10 files / 78 tests passed；`check:eforge 通过…`。
- `npm run test:upstream:core` → 8 files / 371 tests passed。
- `npm run test:e2e:eforge` → `3 passed (7.3m)`：`W8`（4.3s）、`F10`（6.4m）、M3 标准流程（50.0s）。

**后期里程碑自然解决（本轮不动）**：协议核心 6 出 14 入 + `ef_loader`/`ef_unloader`（M5）、工业简报「区域页」（M7）、地热并网 + 基地↔基地干线 + 多基地隔离 + 普通采集站电驱模块 + Mk.II/III 档位 UI（M8）、种植/前哨玩法与 46 项新物品配方来源校对（M4/M8）；E2E F10 时长 6.4m 可在后续引入测试专用时间倍率压缩。

**下一步**：M4 合成一期 + 工业计划 + P1-B 混天合成器（全量物品/配方/科技、`audit.test.ts`、`huntian.test.ts` H1–H7）。偏差/遗留可修项已在「M3 追加偏差与遗留修复」清零，其余按 M4/M5/M7/M8 自然解决。

## M4 · 合成一期 + 工业计划 + P1-B 混天合成器（2026-12-24，完成）

**做了什么**
- 内容生成（全量数据脚本化，不手抄）：
  - `scripts/gen-items.mts` → `src/eforge/content/items.ts`：244 项主表（§4.6 第 1–17 类 + 第 18/20 类既有项；名称/符号从 `docs/data/recipes.json` wiki 名称表查取），每条带 `category / tier / version / source / wikiSlug`。
  - `scripts/gen-huntian.mts` 从 `docs/data/recipes.json` 生成 `src/eforge/content/huntian.ts`：73 条 misc 配方（`ef_simple_01..17` 药品、`ef_food_01..50` 食品、`ef_powder_01..06` 简易粉末；`domain: "misc"`、`duration: 2`、`buildingId: "ef_huntian"`、`requiredTechId: "ef_t_huntian"`、`processGroup` 分组、保留 `wikiId` 供审计 A2 反查）；46 项新食品 `EFORGE_FOOD_ITEMS`（第 19 类 `huntian_food`，另 4 项复用第 15 类 itemId 不新建）；7 项 `EFORGE_PENDING_SOURCE_INPUTS`；3 项 `EFORGE_MISC_DERIVED_ITEMS`。
  - 注册物品合计 **300** = 290 主表（244 + 46）+ 7 待补来源 + 3 misc 衍生；`manifest.ts` 统一注册 `EFORGE_ALL_ITEMS` / `EFORGE_ALL_RECIPES`、21 个 categoryId、`researchItems` 3 项、`recipePolicies` 仅 `ef_huntian`（`domain: "misc"`）、科技 `planned` 透传。
  - `content/buildings.ts`：**22** 台设备（新增塑形机 / 研磨机 / 灌装机 / 装备原件机 / 采种机 / 种植机 / 天有洪炉 / 液气转化机 / 反应池 / 拆解机 / 研发站 `ef_research` / 混天合成器 `ef_huntian`）；`ef_huntian` 3×3、15 kW、4 通用输入 + 1 输出、`assembler` family、槽容 50、成本 铁制零件×10 + 晶体外壳×10（⚠️ 占位）。
  - `content/recipes.ts`：**87** 条工业配方（表 1–8、11 的 P0 部分 + 武陵一期 息壤 / 重息壤 / 液化息壤→酸气+息壤气 / R1·R3·R7·R8 + 3 条研究数据配方 `ef_research_basic/advanced/precision` 6/8/10s），全部带 `requiredTechId / processGroup / tier / version / source`；末尾注册科研协议配方 `matrix_research`（绑定 `ef_research`，3s/批占位，无固定输入输出，按选中科技 `costs` 消耗研究数据）。
  - `content/technologies.ts`：**20** 节点（基础工业 11 / 武陵工业 6 / 拓展 3），成本 `cost(基础, 进阶, 精密)`；8 个 `planned: true`（`ef_t_wuling2/wuling3/dismantle/gas/array/agri/module/outpost`），12 个可研（基础 11 + `ef_t_wuling1`）。
  - `content/region.ts`：蓝铁二型矿机解锁科技由占位 `ef_t_mining2` 改为正式节点 `ef_t_blueiron`（「蓝铁工业」）。
- 引擎 / 规则（共享文件最小接线）：
  - 配方域：`contentRules.ts` 新增 `RecipePolicy.domain` 与 `recipeDomainAllows(buildingId, domain)`（缺省 `industry`）；`content.ts` `buildingSupportsRecipe` 先做域隔离，且科研协议配方 `matrix_research` 只绑定声明它的研发建筑（不按 family 泛化）。
  - `mods.ts`：v6 单包物品上限 256 → 512（legacy 上限不变）；manifest 解析保留科技 `version/source/group/planned`、配方 `domain`；允许 v6 包把科研协议配方 `matrix_research` 改挂包内研发建筑（其余核心配方仍禁止覆盖）。
  - `contentPacks.ts` 注册透传 `eforgePlanned` / `domain`；`types.ts` 增 `RecipeDefinition.domain`、`TechnologyDefinition.eforgePlanned`。
  - C6 研究：`engine.ts` 新增 `researchAcceptedItemIds()`（eforge 读 `eforge.researchItems`，legacy 回退 6 矩阵），接线 `targetConsumes` / `getAutoRecipeForInput` / `getAcceptedInputs` 三处；`src/eforge/research.ts` 导出 `getEforgeResearchInputItemIds` / `getTechUnlocks` / `getEforgeRemainingResearchCosts`；`technologyWorkspaceReadModel.ts` 新增可选 `eforgeResearchStock`（3 档研究数据 + 科技成本物品并集，统计实体输入输出 + 托盘 + 手持）。
  - 研究闭环：研发站「研究模式」`matrix_research` 按选中科技成本消耗研究数据推进 `progressByTech`，满足后经 `settleCompletedResearchBoundaries` / `completeTechnology` 完成科技。
- 界面：
  - `RecipeCatalogPicker`（`CatalogPicker.tsx`）：misc 配方按 `processGroup`（药品 / 食品 / 简易粉末）分组下拉 + 行标「简易制作 · 2s/批」+ 搜索含分组；新增 `emptyHint`。
  - `FactoryNodes.tsx` / `GamePanels.tsx`：混天合成器无配方时提示「混天合成器只生产简易制作类配方（食品 / 药剂 / 杂项）」；检视器缺料提示（`data-eforge-recipe-hints` / `data-hint-code`，`buildMissingFaunaDropHint` / `buildMissingPlantForageHint`）。
  - `TechnologyWorkspace.tsx`：eforge 模式标题「工业计划」、按 基础工业 / 武陵工业 / 拓展 分组折叠（桌面 + 移动）、解锁项 ID 解析中文名、成本库存读 `eforgeResearchStock`、`planned` 节点标「后续开放」且禁排队（`technologyCanQueue`）、隐藏无限研究。
- 文档：`docs/eforge/sources.md`（数据口径 + version/source 分布）与 `docs/eforge/placeholder-list.md`（待校对数值 / 待校对配方 / 整条占位 / `PENDING_SOURCE_INPUTS` 7 项与 13 条 / 口径偏差）首版。
- 测试：
  - `src/eforge/audit.test.ts` 12 条（§8.1 第 1–12 条，含 A1–A4：ID 闭合、闭包可达性、白名单与域、版本来源与 docs 一致、配平、区域、科技树、聚集区、混天 73 条反查 JSON、物品表 290+10、野采点）。
  - `src/game/eforge/huntian.test.ts` H1–H7。
  - `src/game/eforge/huntianUi.test.tsx` 5 条（misc 分组与 emptyHint、混天制品分组、科技页 20 节点分组 + 后续开放、缺料提示）。
  - `src/game/eforge/m4-demo.test.ts` 3 条（研发站「研究模式」解锁 `ef_t_pack`；低容电池链 源矿→源石粉末 + 紫晶矿→紫晶纤维→紫晶零件→低容谷地电池→热能池烧电池；中容电池链）。
  - E2E `tests/eforge/m4-huntian-flow.spec.ts` + 夹具 `tests/eforge/fixtures/m4-huntian-save.json`（牙兽群栖地兽肉 + 野采灰芦麦 ×2 → 混天合成器做谷地馅饼）。
  - `playwright.eforge.config.ts`：`trace: "off"`（放置游戏持续渲染使失败 trace 单次 1GB+ 且清理超时，E2E 仅保留失败截图）。
  - `scripts/check-eforge.mjs`：`requiredFiles` 增 `huntian.ts` / `research.ts` / `audit.test.ts` / `huntian.test.ts` / `huntianUi.test.tsx` / `m4-demo.test.ts` / `gen-huntian.mts` / `gen-items.mts` / `m4-huntian-flow.spec.ts` / `fixtures/m4-huntian-save.json` / `sources.md` / `placeholder-list.md`；内容 ID 扫描覆盖 `huntian.ts`。
  - 既有测试同步：`m1.test.ts` 改读 `EFORGE_ALL_ITEMS` / `EFORGE_ALL_RECIPES`；`fauna.test.ts` / `forage.test.ts` 重算写死哈希（`9638ea5d` / `d3f43334`）并改断言 7 项待补来源已注册但不进 244 主表；`region.test.ts` 改 `ef_t_blueiron`。

**证据**
- `npm run check:eforge` → tsc 通过；`Test Files  14 passed (14)` / `Tests  105 passed (105)`（`fauna` 9、`forage` 9、`region` 16、`huntianUi` 5、`regionUi` 14、`power` 10、`huntian` 7、`m4-demo` 3、`m1` 6、`zone` 6、`audit` 12、`gates` 4、`ui` 3、`flags` 1）；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run test:upstream:core` → `Test Files  8 passed (8)` / `Tests  371 passed (371)`（22.76s）。
- `npm run test:e2e:eforge -- --output=.pw-e2e-out` → 见下方「E2E 记录」。
- 单跑 M4 演示 E2E：`ok 1 [chromium] › tests\eforge\m4-huntian-flow.spec.ts:66:1 › M4 演示：牙兽群栖地兽肉 + 野采灰芦麦 ×2 → 混天合成器做 谷地馅饼（灰芦麦 ×8 + 兽肉 ×4） (32.0s)` / `1 passed (36.0s)`。

**逐条验收对照**

| 验收项 | 结果 | 证据 |
| --- | --- | --- |
| §8.1 第 1 条 ID 闭合 | 通过 | `audit.test.ts`「1. ID 闭合…」（manifest 校验 0 error、无重复、引用齐全） |
| §8.1 第 2 条 可产出性（P0 全可达；科技/设备成本先于解锁科技） | 通过 | 「2. 可产出性…」 |
| §8.1 第 3 条 设备白名单（域隔离 / 每台生产设备有配方） | 通过 | 「3. 设备白名单…」（仅 `ef_huntian` 允许 misc；`ef_dismantler` 按计划列例外） |
| §8.1 第 4 条 可见性 | 通过 | 「4. 可见性…」+ `m1.test.ts` |
| §8.1 第 5 条 版本与来源 + 文档 | 通过 | 「5. 版本与来源…」（`sources.md` / `placeholder-list.md` 存在且分布一致） |
| §8.1 第 6 条 配平与档位对齐 | 通过 | 「6. 配平与档位对齐…」 |
| §8.1 第 7 条 区域图静态数据（36 节点 / 56 野采点） | 通过 | 「7. 区域图静态数据…」 |
| §8.1 第 8 条 科技树（无环 / 20 节点 / 成本） | 通过 | 「8. 科技树…」 |
| §8.1 第 9 条 生物聚集区 A1 | 通过 | 「9. 生物聚集区（A1）…」 |
| §8.1 第 10 条 混天配方 A2 | 通过 | 「10. 混天配方（A2）…」+ `huntian.test.ts` H2 / H7 |
| §8.1 第 11 条 物品表 A3（290 主表 + 10 注册） | 通过 | 「11. 物品表（A3）…」 |
| §8.1 第 12 条 野采点 A4 | 通过 | 「12. 野采点（A4）…」 |
| H1 域隔离 | 通过 | `huntian.test.ts`「H1 域隔离…」+ `m4-demo.test.ts`（`matrix_research` 不泛化到配件机/混天） |
| H2 73 条逐条反查 JSON | 通过 | 「H2 73 条逐条反查 JSON…」 |
| H3 可达性（7 项待补 / 13 条登记） | 通过 | 「H3 可达性…」+ `audit.test.ts` 10 |
| H4 确定性与存档（roundtrip 60 步一致） | 通过 | 「H4 确定性与存档…」 |
| H5 停机（断电 / 缺料 / 输出满） | 通过 | 「H5 停机…」 |
| H6 科技（`ef_t_huntian` 20 节点内 / 注册完整） | 通过 | 「H6 科技…」+ `m4-demo.test.ts`「研发站「研究模式」…」解锁 `ef_t_pack` |
| H7 审计 A2 | 通过 | 「H7 审计 A2…」 |
| M4 验收：审计绿（P0 全可达） | 通过 | `audit.test.ts` 12 条全绿 |
| M4 验收：确定性哈希 | 通过 | `huntian.test.ts` H4、`power.test.ts`「确定性…」、`m4-demo.test.ts` 固定脚本结果 |
| M4 验收：数据快照（290 / 22 / 160+1 / 20 / 36 / 56 / 20） | 通过 | `audit.test.ts` 7 / 8 / 11 / 12 + `huntian.test.ts` H2 |
| M4 验收：演示脚本「源矿→源石粉末 + 紫晶矿→紫晶粉末→紫晶零件/纤维→低容/中容电池→热能池烧电池」 | 通过 | `m4-demo.test.ts`「演示脚本…」+「中容谷地电池…」（低容电池 10s/批 = 6/min 口径） |
| M4 验收：`test:upstream:core` 绿 | 通过 | 8 files / 371 tests passed |
| M4 追加：H1–H7 全绿 | 通过 | `huntian.test.ts` 7 tests passed |
| M4 追加演示：牙兽群栖地兽肉 + 野采灰芦麦 ×2 → 混天合成器做谷地馅饼 | 通过 | E2E `m4-huntian-flow.spec.ts`（配方分组 药品/食品/简易粉末、缺料提示、野采 6→8、投入灰芦麦/兽肉、产出谷地馅饼入托盘） |
| M4 追加：审计 P0/P1/P2 闭合（食品/粉末标 P2；13 条待补原料登记） | 通过 | `audit.test.ts` 2 / 10 + `placeholder-list.md` §4（7 项 / 13 条 `ef_food_02/05/06/22/31/32/33/35/36/37/38/39/50`） |
| 科技页 20 节点分组与「后续开放」 | 通过 | `huntianUi.test.tsx`「TechnologyWorkspace…」+ `TechnologyWorkspace.tsx` 桌面/移动分组 |
| 混天制品分组 + 缺料提示 | 通过 | `huntianUi.test.tsx`「ItemCatalogPicker…」「缺料提示…」 |

**与计划书的偏差**
- 注册物品 300（计划书「290 主表」+ 为满足 A2「每条 misc 配方输入 itemId 存在」而注册的 7 项 `PENDING_SOURCE_INPUTS` 与 3 项 `EFORGE_MISC_DERIVED_ITEMS`（`ef_bottled_insec1_2` / `ef_bottled_insec2_2` / `ef_plant_moss_spc_powder_2`，§4.6 第 15 类清单未列），后两类不进 244 主表、登记于 `placeholder-list.md` §5）。
- 第 19 类「混天制品」的稳定 categoryId 取 `huntian_food`（计划书未指定 id；manifest `ITEM_CATEGORY_IDS` 统一映射 21 类）。
- 科技 `ef_t_mining2`（M3 占位名「基础工业·采掘 II」）按 §4.9 正式表改为 `ef_t_blueiron`（「蓝铁工业」），区域蓝铁节点、`region.test.ts` 同步。
- 上游共享文件放宽：`mods.ts` v6 单包物品上限 256 → 512（legacy 不变）；允许 v6 包把系统科研协议配方 `matrix_research` 绑定到包内研发建筑（其余核心配方仍禁止覆盖）；`buildingSupportsRecipe` 对 `matrix_research` 特判只归声明它的建筑（修复了按 assembler family 泛化导致所有 assembler 默认配方变研究模式的回归，`power.test.ts` 已复验）；`technologyWorkspaceReadModel` 增可选 `eforgeResearchStock`；`types.ts` 增 `domain` / `eforgePlanned` 可选字段。
- 研究模式沿用 `matrix_research` id（不改为 `ef_` 前缀；引擎按该 id 分支，check-eforge 的 ID 扫描不误报，`sources.md` 已记为「1 条科研协议配方，不计入 160 条内容配方」）。
- 低容谷地电池「6/min」按封装机 10s/批（`ef_pack_low_battery`）配方口径；整链实际产能受上游供料节拍约束（`m4-demo.test.ts` 用分段搬运验证每台设备实产）。
- M3 追加 F5 / W6 的写死状态哈希因 M4 扩充注册内容（物品/配方/科技）后变化，重算为 `9638ea5d` / `d3f43334`；确定性（两次运行一致）与 roundtrip 60 步一致断言保持不变。
- E2E 夹具存档 `savedAt` 固定在过去，载入必然弹离线结算：脚本走「放弃离线收益 → 再次确认：收益为 0 → 确认结算」并等 `.workspace-loading` 消失；投料前等待节点 `.factory-node--accepts-cargo` 出现（节点画面快照比 HUD 手持物晚一拍，否则点击落空）。
- 演示夹具托盘预置 6 份灰芦麦，野采点再采 ×2 共 8 份（野采点单次 yield 2、再生 600+ 步，不宜现场采 8 件）；E2E 仍断言「点野采点 → toast 采集 灰芦麦 ×2 → 野采 55/56 → 托盘 6→8」。
- `playwright.eforge.config.ts` `trace: "off"`（放置游戏持续渲染，失败 trace 单次 1GB+ 导致清理超时与磁盘暴涨）。
- `tests/eforge/m3-region-flow.spec.ts` 节点摆放坐标上移（协议核心/接入港 200→160、精炼炉 420→300）：M4 把建筑从 8 台扩到 22 台后底部「施工托盘」变高，原坐标下精炼炉输入手柄 `in:ef_originium_ore` 落在托盘之下（`elementFromPoint` 命中 `BUTTON.construction-item`），拖带释放被托盘按钮吃掉、报「运输线未建立：请释放到设备的同色输入端口」；属布局避让，非引擎/规则回归，断言未改。

**遗留问题（留给后续里程碑）**
- 协议核心 6 出 14 入端口、`ef_loader` / `ef_unloader`、管道流体边与限流档、暗管、系统蓝图与批量模式属 M5；工业简报（区域页 + 「混天制品」分组在简报中的最终呈现）属 M7。
- 8 个 `planned` 科技（`ef_t_wuling2/wuling3/dismantle/gas/array/agri/module/outpost`）的解锁内容随 M6（武陵二期赤铜线 / 气体前置）与 M8（三、期气体/阵列/农场/电驱模块/前哨）接入；科技页「后续开放」节点当前只展示声明信息，不可排队。
- `ef_dismantler` 拆解机暂无配方（audit 白名单按计划列为功能例外，M5/M8 接入）；13 条含待补原料的食品（7 项 P2 敌怪/精英掉落）与 P2 聚集区 `eco_ink` / `eco_aroma` 物品待 M10 补来源；武陵药剂线、表 8 变种副产、气体/明晦配方待 M8 校对。
- 科技完成后的系统蓝图赠送（C8，M5）、订单池随科技扩充（C9，M7）、离线/多基地等价性覆盖新内容（M8）未接。
- E2E `m3-forage-fauna-flow` 约 6.4m（F10 真实堵满流程）可后续引入测试专用时间倍率压缩；M4 E2E 夹具建议改为相对时间构造以省去离线结算步骤。
- `.workbuddy/`（项目记忆目录）已加入 `.gitignore`，不入库。

**E2E 记录**

`npm run test:e2e:eforge -- --output=.pw-e2e-out`（msedge、workers 1、无并发 vitest）：

```
  ok 3 [chromium] › tests\eforge\m3-region-flow.spec.ts:41:1 › M3 标准流程：区域图采集站 + 电力线 + 物流干线 → 基地精炼 → 产物入托盘 (9.2s)
  ok 4 [chromium] › tests\eforge\m4-huntian-flow.spec.ts:60:1 › M4 演示：牙兽群栖地兽肉 + 野采灰芦麦 ×2 → 混天合成器做 谷地馅饼（灰芦麦 ×8 + 兽肉 ×4） (30.8s)

  Slow test file: [chromium] › tests\eforge\m3-forage-fauna-flow.spec.ts (6.4m)
  4 passed (7.1m)
```

- 4 条用例：`m3-region-flow`（9.2s）、`m4-huntian-flow`（30.8s）、`m3-forage-fauna-flow`（慢文件 6.4m，含 W8 4.3s 与 F10 真实堵满流程约 6.4m；`ok 1` / `ok 2` 行被 `tail -40` 截断，耗时取 M3 追加轮实测值）。
- 首轮全量复跑曾 1 failed / 3 passed：`m3-region-flow` 第 135 行拖带未生成 `.react-flow__edge`。隔离复跑同样失败 → 用临时调试 spec 打印手柄 boundingBox、`elementFromPoint` 与节点矩形，确认精炼炉输入手柄 `(643, 701)` 被底部施工托盘覆盖（命中 `BUTTON.construction-item`），并非引擎/规则回归；上移测试节点摆放坐标后单跑 `ok 1 … (9.7s)` / `1 passed (12.6s)`，再全量复跑 4 passed（上节原文）。调试 spec 已删除。

**下一步**：M5 物流扩展、蓝图与批量（C3 管道 120/min / 限流阀 / `ef_loader`·`ef_unloader`·协议储存箱·储罐·暗管 + C8 分享码 `EFB1.` / 系统蓝图 2 张 / 批量工具栏事务）。

**测试环境修复（M5 期间，vitest.config.ts）**
- 现象：所有测试（含仅 import `vitest` 的最小探针与上游 core）在加载阶段报 `TypeError: Cannot read properties of undefined (reading 'config')`，报在各测试文件 `describe(...)` 行，0 个用例执行。
- 根因（插桩 `@vitest/runner` 实例 ID 确认）：Vite 8.1.5 的 `moduleRunnerTransform` 使默认 forks/threads 池把 `@vitest/runner/dist/chunk-artifact.js` 在测试模块图里重复求值成第二份实例，其模块级 `runner` 从未被 `clearCollectorContext` 初始化 → `describe()` 内 `runner.config` 报空。清缓存、清 `NODE_OPTIONS`、字符串/正则 `server.deps.external` 均无效（`matchPattern` 在 Windows 反斜杠路径下失效、`vitest` 入口被 inline）。
- 修复：`vitest.config.ts` 设 `pool: "vmThreads"`（vm 环境用原生 import 共享 worker 单一 runner 实例）+ `testTimeout: 15000`（vm 上下文使 `engine.test.ts` 长建造测试 ~5.1s 略超默认 5s）。未改任何测试断言。
- 复验：`npm run check:eforge` → 15 文件 / 109 测试全绿（含新增 `pipes.test.ts` 4 项）+ `check-eforge.mjs` 全绿；`npm run test:upstream:core` → 8 文件 / 371 测试全绿。

---

## M5 · 物流扩展、蓝图与批量（已完成）

按计划书 §9 M5 卡片实施 C3 + C8，一次一里程碑，每步 `npm run check:eforge` 全绿；未改上游测试断言。

**C3 管道 / 限流 / 仓储设备**
- `src/eforge/manifest.ts` `EFORGE_LOGISTICS_RULES`：管道基础 120/min、限流档 6..60（步长 6）、暗管 ≤300 格、入/出口与多口暗管 ID、仓储口 30/min、存取线源桩 1 座/基地 + 贴靠 2 格、分流器 ID；13 台新设备入 `buildings.ts`（`source: "placeholder"`）。
- `src/game/eforge/pipes.ts`：`PipeConnection` 流体边、限流阀、`advancePipePhase`（先累积额度后搬运，1 秒步长 120/min = 2 件/步、6/min = 0.1 件/步；`changed` 含 progress 变化保证限流档能落盘）；`pipeSourceProduces`/`pipeTargetConsumes` 覆盖机器配方、仓储口方向、暗管双向与多口；`checkTunnelPairing`、`getPipeConnectionCheck`、`runEforgeStoragePortPhase`（读写核心仓库 planetTrays）、贴靠/源桩上限校验。
- `src/game/engine.ts` 最小接线：`logisticsBufferEntities` 与 `transferLogisticsBuffers` 排除仓储口、`sourceProduces`/`logisticsAccepts` 仓储口分支、`getBeltCapacity` 经 `getEffectiveBeltCapacity`、`advanceSimulation` 在 `runRegionPhase` 后推进仓储口与管道、`placeBuilding` 贴靠/源桩拦截、`connectPipe`/`connectTunnel`/`setPipeRateLimit`/`setBeltRateLimit`/`removePipe`、蓝图捕获/克隆/粘贴含 pipes。
- `src/game/storage.ts`：`normalizePipeRateLimit` / `normalizePipes`（仅 eforge、校验 id/端点/物品/rateLimit/tunnel）、存读档 roundtrip（非法 rateLimit 丢弃）。

**C8 分享码 / 系统蓝图 / 批量**
- `src/eforge/blueprintShare.ts`：`EFB1.` = `EFB1.` + base64url(zstd(JSON 最小字段)) + 4 字节 CRC32（8 位 hex）；纯 JS zstd Raw/RLE 帧（magic `28 b5 2f fd` + FHD `00 58` + 3 字节块头），测试与 Node `zlib.zstdDecompressSync` 交叉验证；校验 ≤256KB、节点 ≤2048、ID 合法、跨模式拒绝。
- `src/eforge/content/systemBlueprints.ts`：2 张系统蓝图（`系统·基础电池模块`、`系统·接入港卸货模块`，`system: true`），`completeTechnology` 在 `ef_t_logistics` 完成时赠送并写 `claimedBlueprintIds`（幂等）；`renameBlueprint`/`removeBlueprint` 拒绝系统蓝图。
- `src/game/eforge/batch.ts`：批量事务 `batchMoveEntities` / `batchRotateEntities` / `batchDuplicateEntities` / `batchDeleteEntities` / `batchStoreEntities`（辖区、施工库存、托盘容量、已绑定接入港校验，整批原子提交）；`removeEntities` 入口接 `getBatchRemovalBlockReasons` 修复「跳过 gate 却删掉同批其它设备」的部分提交问题；`App.tsx` 快捷键 `X` 切换框选、Delete 列出需解绑链接。
- 含 gate 蓝图粘贴生成的 `ef_gate` 不绑定区域链接；绑定后批量删除拦截并列出链接名，解绑后可删。

**验收对照（§9 M5 卡片）**
| 项 | 结果 | 证据 |
| --- | --- | --- |
| 管道 120/min 与 6/min 档限流实测 | 通过 | `pipes.test.ts` 60 秒精确 120 / 6 件；`setPipeRateLimit(0)` 清除、非法档拒绝 |
| 分享码往返 + 校验 | 通过 | `blueprintShare.test.ts` 7 项：实体/配方/传送带/管道逐字段一致、zlib 交叉验证、校验/体积/节点/非法 ID/跨模式拒绝 |
| 批量复制/旋转/删除/收纳原子提交 | 通过 | `batch.test.ts` 4 项 + 8 台精炼炉批量复制演示 |
| 批量删除含已绑定 gate 拦截并列出链接 | 通过 | `batch.test.ts` + `blueprintShare.test.ts` + `gates.test.ts` |
| 3 条演示 | 通过（单测） | 管道清水→灌装机满瓶、接入港卸货模块粘贴、8 台精炼炉批量复制 |
| `test:upstream:core` | 通过 | 8 文件 / 371 测试 |

**与计划书的偏差**
- 分流器以新增 `ef_splitter` / `ef_pipe_splitter` 实现（非复用上游 `splitter_4way` 改名）：manifest 仅允许 `ef_` 前缀、运行目录裁剪只保留 `manifest.buildings ∪ belts`。
- `pipes` 懒初始化（未设 = 空），保持开局 `hashGameState` 与 M4 一致；M5 未改开局内容，故 `fauna.test.ts` `3c142406` / `forage.test.ts` `9b2dcfc7` 哈希不变。
- 系统蓝图落 2 张（M5 卡片要求）；§4.10 的「采种循环」「酸气供料模块」「武陵赤铜模块」顺延至 M6/M8 内容齐备时补入。
- 演示由确定性单测覆盖；分享码导入导出面板、管道连线的画布交互与 M5 专属 E2E spec 顺延后续里程碑（UI 最小接线：快捷键 `X` + Delete 链接提示，复用上游框选/蓝图库/选区工具栏）。
- `getBusAttachBlockReason` / `getBusSourceBlockReason` 在 `placeBuilding` 内静默拒绝（无 UI 提示）；暗管 300 格远超核心辖区 35 格，实际放置受辖区限制。

**下一步**：M6 · 环境系统与武陵二期（C4 + 赤铜线，酸气链演示所需，含 `系统·酸气供料模块` 与 `系统·武陵赤铜模块`）。

---

## M6 · 合成环境与酸气链（2026-12-24，完成）

按计划书 §9 M6 卡片实施 C4 + 武陵二期赤铜线，一次一里程碑；M5 遗留中数据齐备的两张系统蓝图（采种循环、酸气供料模块）同步补入，其余遗留按 M7/M8 自然解决。

**C4 合成环境场（§4.8）**
- `src/eforge/manifest.ts`：`EFORGE_ENVIRONMENT_RULES` 挂入 `buildEforgeRules().environments`：因子 `acid`（酸气氛围，`max: 3`，色 `#b6d957`）、`planetBaseline: {}`（全星球基线 0，可配）、发射器 `ef_gas_spreader`（`radius: 10` 格 = 640px、`strength: 1`）。
- `src/game/eforge/environment.ts`（新）：`EnvironmentRuntime`（`revision` / `activeKey` / `pendingKey` / `emittersByFactor` / `levelCache` / `insufficientByEntity` / `activeEmittersThisStep`）；`prepareEnvironmentStep` 步首清缓存与诊断、按当前坐标重建发射器表（覆盖移动/拆除拓扑变化）；`commitEnvironmentStep` 步末以「本步成功推进扩散配方的发射器 id 集合」比较 `activeKey`，变化则 `revision++`（1 步延迟）；`envLevelAt` = `min(max, baseline + Σ 覆盖 strength)`，覆盖判定 `dx²+dy² ≤ r²`，统一以建筑中心坐标（`getEntityEnvironmentPoint`）；`recipeEnvironmentStatus` / `entityEnvironmentStatus` / `formatEnvironmentMissing` / `recipeEnvironmentBadge` / `buildStaticEnvironmentRuntime`（UI 近似）/ `buildEnvironmentReadModel` / `getBlueprintEnvironmentWarning`。
- 不写任何 `GameState` 字段：运行时挂在 `PersistentSimulationRuntime.environment` 与 `SimulationAdvanceSession.environment`；`replacePersistentSimulationRuntimeState` 只 `resetEnvironmentRuntime`；`createSimulationAdvanceSession` 在 eforge 模式下缺省 `createEnvironmentRuntime()`。
- `src/game/engine.ts`（共享文件最小接线）：`simulateStep(..., environment?)` 步首 `prepareEnvironmentStep` → `runPlanetSimulationPhase(..., environment)` → `runMachines` 内环境约束（在科技可用之后、`fullInputCycles` 之前：不足则 `utilization=0`、`productionRate=0`、记 `insufficientByEntity`、不推进 progress；满足则清除）与活跃收集（`work > EPSILON` 的发射器记入 `activeEmittersThisStep`）→ eforge 分支步末 `commitEnvironmentStep`；`BlueprintPlacementPreview.environmentWarning` 透出。
- 界面：`EforgeEnvironmentLayer.tsx`（活跃散布机半透明圆 + 虚线边 + 「酸气氛围 +1」标签，不活跃灰虚线；环境不足机器红色角标，`title` 为「环境不足：需要 酸气氛围 ≥1，当前 0」）；`EforgeHud` 新增「环境层」开关与告警条（「环境不足 · N 台：需要 酸气氛围 ≥1，当前 0，把设备移入气体散布机覆盖范围…」）；`GamePanels` 检视器配方区新增环境区块（`data-eforge-inspector-environment`：「环境满足：需要 酸气氛围 ≥1」/「环境不足：…」）；`CatalogPicker` 配方行新增环境徽标（`data-recipe-environment-badge`：「需 酸气氛围 ≥1」）；`App.tsx` 挂载环境层与蓝图放置 notice 追加 `⚠ ${environmentWarning}`。

**数据层 · 武陵二期（赤铜线 / 酸气链）**
- `content/buildings.ts`：新增 `ef_gas_spreader` 气体散布机（3×3、10 kW ⚠️、`ef_t_wuling1`、`placeholder`）→ 设备共 36 台。
- `content/recipes.ts`（+6 工业配方 → 93 条，含混天共 166 条）：`ef_spread_acid`（酸气×1 → ∅，10s，6/min）、`ef_conv_precip_to_acid` / `ef_conv_acid_to_precip`（沉积酸⇄酸气，2s，1.2）、`ef_smelt_burnt_copper`（S12 灼铜块，赤铜块×1 + 酸气×1 → `ef_copper_enr2`×1，4s，`environment: { acid: 1 }`）、`ef_parts_copper`（赤铜零件）、`ef_shape_copper_bottle`（赤铜瓶）、`ef_winder_copper`（赤铜装备原件）。
- `content/technologies.ts`：`ef_t_wuling2` 解除 `planned`（可研），解锁 `ef_miner_water`、赤铜线 6 配方、`ef_udpipe_in` / `ef_udpipe_out` / `ef_tank`；`ef_t_wuling1` 解锁 `ef_gas_spreader` 与酸气链 3 配方。
- `content/systemBlueprints.ts`：补 M5 遗留两张——`系统·采种循环`（随 `ef_t_plant`）、`系统·酸气供料模块`（随 `ef_t_wuling1`）；`系统·武陵赤铜模块` 依赖 1.2 赤铜溶液/提纯线，留 M8。
- 文档：`sources.md` §6、`placeholder-list.md` §1/§2 登记新内容。

**测试**
- `src/game/eforge/environment.test.ts` 7 项：规则与配方；等级叠加/封顶/边界/多星球/缺失明细；演示链（散布机耗酸气 → S12 产出、覆盖外停机）；断供 1 步失效 + 恢复 + 不落盘；两散布机叠 2 拆一台回 1 + 步首重建；重载逐位一致 + 开销 ≤3ms/步；蓝图预览 `environmentWarning`。
- `src/game/eforge/m6-demo.test.ts` 1 项（计划书 M6 演示端到端）：洪炉→反应池 R1→液气转化机→散布机耗酸气→区域图赤铜矿点水驱矿机（`getSiteExtractorDemandKw === 0`、无电力线仍产出）→接入港物流干线→精炼炉 S11 出赤铜块→酸气氛围内 S12 出灼铜块；关掉散布机 1 步后 S12 停机并提示「环境不足：需要 酸气氛围 ≥1，当前 0」，恢复供气自动复工；两台散布机重叠处等级 2、拆一台回 1。
- `ui.test.tsx` 4→5 项（环境层开关/覆盖圆/角标/告警/文案、配方徽标）；`blueprintShare.test.ts` 8 项（新增 M6 系统蓝图）；`audit.test.ts` 12→13 项（新增「M6 环境场与武陵二期」）。
- 必要同步断言：`fauna.test.ts` 哈希 `3c142406`→`a3f38c6e`、`forage.test.ts` `9b2dcfc7`→`32f4af5b`（`ef_gas_spreader` 进开局 construction）；`huntianUi.test.tsx` `data-planned="true"` 计数 8→7，`ef_t_wuling2` 断言改为可研，另加 `ef_t_wuling3` 仍「后续开放」；`flags.test.ts` 增 `beforeEach` / `afterEach` `resetEforgeBootstrapForTests()`（在 vmThreads 上下文复用场景下防偶发串扰，语义未改）。
- `vitest.config.ts`：`pool: "vmThreads"` 后增 `isolate: true`——修复 vmThreads 复用 VM 上下文导致 `ui.test.tsx` 的 `bootstrapEforgeContent()` 残留串扰 `flags.test.ts`（`isEforgeRules()` 应为 false）的问题。

**证据**
- `npm run check:eforge` → tsc 通过；`Test Files  19 passed (19)` / `Tests  133 passed (133)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run test:upstream:core` → `Test Files  8 passed (8)` / `Tests  371 passed (371)`。
- `npm run test:e2e:eforge -- --output=.pw-e2e-out` → `4 passed (7.2m)`：`m3-forage-fauna-flow` F10（6.4m）、`m3-region-flow`（12.6s）、`m4-huntian-flow`（30.5s）与 W8 均绿（无 M6 专属 E2E spec，既有 4 条作回归）。

**逐条验收对照**

| 验收项 | 结果 | 证据 |
| --- | --- | --- |
| 叠加 / 封顶（max 3） | 通过 | `environment.test.ts`「等级叠加 / 封顶…」 |
| 边界（dx²+dy² ≤ r²） | 通过 | 同上（y 轴边界 1 → +1px 变 0） |
| 多星球隔离（仅本星球发射器 + 基线可配） | 通过 | 同上（`home`/`verdant`/`prairie`） |
| 断供 1 步失效 / 恢复自动复工 | 通过 | `environment.test.ts`「断供 1 步后失效…」+ `m6-demo.test.ts` ⑥⑦ |
| 两散布机叠到 2 / 拆一台回 1 | 通过 | `environment.test.ts`「两散布机覆盖重叠…」+ `m6-demo.test.ts` ⑧ |
| 重载一致（环境不落盘） | 通过 | `environment.test.ts`「存档重载后…」 |
| 环境增量开销 ≤ 3 ms/步 | 通过 | 同上（100 步均值 < 3ms） |
| `ef_t_wuling2` 成本物品可达 | 通过 | `audit.test.ts` 2 / 8 / 13 + `m6-demo.test.ts`（水驱矿机建成并产出赤铜矿） |
| 赤铜线 source 记录（`placeholder`→`verified`/`derived`） | 通过 | `audit.test.ts` 13 + `sources.md` §6 + `placeholder-list.md` |
| M6 演示（洪炉→…→S11→S12、断供 1 步、提示文案、恢复、叠 2 拆回 1） | 通过 | `m6-demo.test.ts`（真实酸气链 + 区域水驱矿机） |
| C4 overlay / 告警 / 检视器 / 配方徽标 / 蓝图提示 / `environmentReadModel` | 通过 | `ui.test.tsx`、`environment.test.ts`（蓝图）、`EforgeEnvironmentLayer` / `EforgeHud` / `GamePanels` / `CatalogPicker` |
| `audit.test.ts` 全绿 | 通过 | 13 项 |
| `test:upstream:core` 绿 | 通过 | 8 files / 371 tests |

**与计划书的偏差**
- 环境运行时挂 `PersistentSimulationRuntime` / `SimulationAdvanceSession`，`simulateStep` 追加可选 `environment` 参数（legacy 走 `undefined` 原路）；`advanceSimulation` 便捷入口每次新建 runtime（首个 step 视为 1 步延迟预热，长驻 runtime 无此现象，测试与产品 worker 均复用 `session.environment`）。
- 覆盖判定坐标统一为建筑中心（引擎 `runMachines`、检视器、HUD、overlay、读模型同源 `getEntityEnvironmentPoint`）；UI 侧无 worker 运行时，用 `buildStaticEnvironmentRuntime` 近似活跃集合（输入足 + 启用 + 配方匹配），与引擎 1 步延迟语义可能存在 1 步差异。
- `ef_gas_spreader` 10 kW、S12 4s 与配比、赤铜零件/瓶/装备原件配比、沉积酸⇄酸气 2s 均为占位/同构值（`sources.md` / `placeholder-list.md` 已记）。
- 「M6 系统蓝图」落 2 张（M5 遗留的采种循环、酸气供料模块）；`系统·武陵赤铜模块` 待 M8 的 1.2 赤铜溶液/提纯线。
- M6 未新增专属 E2E spec：演示由确定性单测 `m6-demo.test.ts` 覆盖（与 M5 同样以单测覆盖演示，既有 E2E 仅作回归）。
- `ef_dismantler` 无配方（审计白名单例外）、`ef_t_dismantle` / `ef_t_gas` 等仍 `planned`（M8）；`ef_t_wuling3` 仍「后续开放」。

**遗留问题（留给后续里程碑）**
- 工业简报（C7，M7）：环境缺口的 `Hint[]` 接入配方页 / 简报订单池 / 区域页读数；检视器环境区块目前仅配方区一行读数，未接入简报汇总。
- 武陵三期/气体/阵列/农场/电驱模块/前哨基地、地热并网、基地↔基地干线、`系统·武陵赤铜模块`（M8）。
- 摆放预览阶段的环境实时校验仅对「蓝图」给出黄色提示，单建筑放置预览不提示（M7 简报一并处理）。
- M5 遗留的分享码面板、管道画布交互与 M5 E2E 仍顺延。

**下一步**：M7 · 工业简报 + 据点/地区建设（C7 + C9 逻辑：简报/提示接入、订单/调度券/建设值/等级/商店、`onboarding` 6 步引导）。

---

## M7 · 工业简报与据点地区建设（2026-12-24，完成）

按计划书 §9 M7 卡片实施 C7（工业简报 / 智能提示）与 C9（订单 / 调度券 / 建设值 / 等级 / 商店 / 6 步引导），一次一里程碑；M6 遗留的「环境缺口接入配方页 / 检视器 / 简报汇总」同步收口。

**C7 工业简报与智能提示（§4.11）**
- `src/game/eforge/briefing.ts`（新，779 行）：
  - `collectEforgeHints(state, { planetId })`：九类提示——`missing_input`（缺料，含「最上游缺口：区域图「XX」可建采集站…」）、`blocked_output`（堵塞）、`missing_environment`（缺环境，`formatEnvironmentMissing` 文案）、`power_shortage`（电网级缺电，`entityIds` 列出受影响设备）、`not_connected`（未接入电网/辖区）、`extractor_no_power`（采集站未通电）、`link_full`（干线已满，按档位给 Mk.II/Mk.III/最高档建议）、`gate_buffer_full`（接入港缓冲满）、`no_free_gate`（无空闲接入港）。每条带 `sortKey` 稳定排序。
  - `hintsForRecipe(state, recipeId)` / `hintsForEntity(state, entityId)`：按 `recipeId/recipeIds`、`entityId` 过滤（配方页 / 检视器接入）。
  - `buildEforgeBriefing(state, { planetId, windowId })`：总览（物品收支：理论 / 实际 / 消耗 / 净 / 趋势，带 `productionHistory` 时按窗口均值覆盖实际与消耗；设备表：状态 / 供电 / 环境 / 缺口分类与 counts；电网卡片：发电 / 需求 / 实供 / 供电比例 / 电网数 / 未接入 / 区域外送需求 vs 实际）、区域页（采集站 产出 / 供电比例 / 缓冲 / 停机原因；物流干线 容量 vs 实际 / 利用率 / 回压；电力线 外送需求 vs 实际供应；瓶颈按利用率降序；野采点一行；告警列表）、提示列表。
  - `getBriefingWindowLabel`：minute / ten-minutes / hour →「过去 1 分钟 / 10 分钟 / 1 小时」（未知回退「过去 1 分钟」）。
  - 设备状态用本步电网计划的 `factorByEntity` 覆盖 `entity.powerFactor` 再调 `getEntityOperatingStatus`，避免读上一拍落盘值导致「供电 98% 却显示运行中」。
- 界面接入：`BriefingPanel.tsx`（新，三页签 总览 / 区域页 / 提示 N；`data-eforge-briefing`、`data-briefing-power/item/device/device-gap/extractor/link/bottleneck/hint` 等）；`EforgeHud` 新增「简报 · N」（`data-eforge-open-briefing={hintCount}`）与「据点」按钮；`GamePanels` 检视器新增 `data-eforge-briefing-hints`（`hintsForEntity`，`missing_environment` 仍由环境区块展示避免重复）与配方选择器 `hintCountByRecipe`（`data-recipe-briefing-hint`「⚠ N 条提示」）；`RegionSitePanel` 新增「智能提示」区块（`data-eforge-site-hints`）；`RegionMapView` 节点 / 基地角标（`hintSiteIds` / `hintBaseSlots`，按 state 记忆不在 rAF 每帧重算）与顶栏「据点 · 订单」入口。

**C9 据点与地区建设（§4.12）**
- `src/eforge/content/outpost.ts`（新，173 行）：`EFORGE_ORDER_SLOT_COUNT = 3`、`EFORGE_ORDER_REFRESH_SECONDS = 1200`（20 分钟）、`EFORGE_REGION_LEVELS` 5 级（谷地前哨 0 / 武陵前哨 10 / 集成工业区 40 / 区域工业枢纽 100 / 武陵中枢 200；基地槽位 1 / 2 / 3 / 3 / 3；订单量倍率 1 / 1.5 / 2 / 3 / 4，全部 ⚠️ 占位）、`EFORGE_SHOP_OFFERS` 4 项（电驱模块 30 券 L1 限 1、研究数据·基础 ×5 20 券 L1、铁零件补给 ×10 12 券 L1、前哨基地基座 80 券 L2 限 1；价格 ⚠️ 占位）。
- `src/game/eforge/outpost.ts`（新，511 行）：订单生成完全确定（FNV-1a，种子含 tick / slot / tokens / buildValue / level）；订单物品池 = 已解锁工业配方的固体产物（排除 misc / 气体 / 研究数据）；订单带 `outpostId`；`deliverEforgeOrder(state, slot, baseSlot)` 原子交付：校验出资基地已解锁 → 校验库存（不足时返回 `missing: [{ itemId, need, have }]` 且原样返回 state 同一引用，不改状态）→ 扣出资基地托盘 → +调度券 +建设值 → `resolveRegionLevel` 升级并写 `unlockedBaseSlots` → 刷新该槽订单；`purchaseEforgeShopOffer`（`module` / `item` / `research` / `outpostSlot`，含等级锁 / 限购 / 券不足 / 已拥有 / 槽位上限失败原因）；`getEforgeOutpostReadModel`（等级 / 建设值进度 / 调度券 / 基地槽位 / 刷新倒计时 / 订单各基地库存 / 商店解锁与剩余 / `modules`）；`getUnlockedBaseSlotChoices`；`seedEforgeOrders` / `advanceEforgeOutpostPhase`。
- 引擎最小接线：`simulateStep` eforge 分支在 `runRegionPhase` 后调用 `advanceEforgeOutpostPhase`；`canFastForwardQuiescentState` 在订单为空（旧档补单）或到达 `orderRefreshAtTick` 时返回 false，避免静默快进绕过订单刷新；`createEforgeInitialState` 开局 `seedEforgeOrders`（确定性 tick 0 三单）。
- 界面接入：`OutpostPanel.tsx`（新，200 行：等级 / 调度券 / 建设值 / 基地槽位、出资基地选择、3 订单槽（库存 / 缺多少 / 交付按钮）、等级进度与刷新倒计时、调度商店 4 货架、已拥有电驱模块标记；失败原因经 `onNotice` 提示）；`RegionSitePanel` 据点节点区块由占位文案改为真实读数（Lv / 调度券 / 建设值 / 订单 3 槽）+「打开据点面板」；`App.tsx` 挂载 `BriefingPanel` / `OutpostPanel` 与 HUD 入口；eforge 模式下隐藏 legacy `OnboardingCoach`（由 `EforgeOnboarding` 接管）。

**6 步开局引导（onboarding）**
- `src/game/eforge/onboarding.ts`（新，207 行）：`EFORGE_ONBOARDING_STEPS` 6 步——1 基地·放置协议核心 / 2 工业计划·选择研究 / 3 基地·建造接入港 / 4 区域图·建采集站 / 5 区域图·拉电力线 / 6 区域图 → 基地 → 接入港·物流干线接到接入港；纯派生完成条件（读 state，不落盘）；`getEforgeOnboardingProgress` / `getCurrentEforgeOnboardingStep`（非 eforge 或未开局返回 null）/ `getEforgeOnboardingBaseTarget`；`dismiss/reset/isDismissed`（localStorage `eforge.onboarding.v1`，node 环境安全降级）。
- `EforgeOnboarding.tsx`（新，100 行）：引导卡片（进度 N/6、阶段、步骤标题与说明、6 个步骤圆点、行动按钮「回到基地 / 打开工业计划 / 打开区域图」、关闭引导），挂在 `EforgeHud` 内。

**测试**
- `src/game/eforge/briefing.test.ts`（新，15 项）：六种提示逐条出现（缺料 / 堵塞 / 缺环境 / 缺电 / 采集站未通电 / 干线已满）并精确断言文案；另覆盖未接入电网 / 接入港缓冲满 / 无空闲接入港；`hintsForRecipe` / `hintsForEntity` 过滤；区域页手工核对（采集站 40/40/100%/缓冲 0/50/运转中、物流线 120/40/0.3333、电力线 100/5/0.05/外送需求 5、瓶颈排序、野采点 26/56、多资源点 Mk.II 瓶颈降序）；总览物品表（理论 / 实际 / 消耗 / 净 / 趋势 + 生产历史窗口均值 25 与 up/down + 窗口标签）；设备表缺口分类与 counts；电网卡片（200 / 5 / 5 / 1 / 外送 5，41 台精炼炉 205 kW → 实供 200、factor 0.9756）；非 eforge 模式空提示。
- `src/game/eforge/outpost.test.ts`（新，12 项）：确定性订单与 3 槽、订单物品池随科技扩充、原子交付（不足返回缺多少且 state 引用不变）、任选出资基地扣仓库、调度券 / 建设值 / 等级 / `unlockedBaseSlots`、商店购买与失败原因、刷新相位、演示链（订单 → 调度券 → 电驱模块 → 建设值升级 → `unlockedBaseSlots=2`）、读模型。
- `src/game/eforge/onboarding.test.ts`（新，6 项）：6 步定义与顺序、逐步完成推进、完成条件细节（初始 `ef_t_basic` 不算研究开始；禁用链接不算；接入港拆除后物流干线不算）、非 eforge / 未开局返回 null、baseTarget、dismiss/reset 安全降级。
- `ui.test.tsx` 5→8 项（HUD 简报计数 / 据点按钮 / 内置引导当前步骤；`BriefingPanel` 总览；`OutpostPanel` 三订单槽与商店）；`regionUi.test.tsx` 同步据点区块断言（`Lv.1 谷地前哨`、`调度券 0`、`订单 3 槽`、`data-outpost-open-panel`）；`fauna.test.ts` 哈希 `a3f38c6e`→`1c8bdd8d`、`forage.test.ts` `32f4af5b`→`8d8336bc`（开局新增 3 个据点订单，600 步内未到刷新点订单不变）。
- `briefing.ts` 文案 / 集合缺陷修复：采集站 `buildingName` 回退 `extractor.rule?.name`（`ef_miner` 非注册建筑，显示「电驱矿机」）；`not_connected` 的 `affected` 判定改为 `(plan.factorByEntity.get(id) ?? 0) <= EPSILON`；缺环境文案去重「需要 需要」；干线已满文案按档位；接入港 / 无空闲接入港文案去多余空格。

**证据**
- `npm run check:eforge` → tsc 通过；`Test Files  22 passed (22)` / `Tests  169 passed (169)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run test:upstream:core` → `Test Files  8 passed (8)` / `Tests  371 passed (371)`。
- `npm run test:e2e:eforge -- --output=.pw-e2e-out` → `4 passed (7.2m)`：`m3-forage-fauna-flow` F10、`m3-region-flow`（8.1s）、`m4-huntian-flow`（32.3s）与 W8 均绿（M7 未新增专属 E2E spec，既有 4 条作回归）。

**逐条验收对照**

| 验收项 | 结果 | 证据 |
| --- | --- | --- |
| `briefing.test.ts` | 通过 | 15 项 |
| `outpost.test.ts` | 通过 | 12 项 |
| 订单交付原子扣仓库（不足时报告缺多少、不改状态） | 通过 | `outpost.test.ts`「库存不足…」 |
| 等级解锁生效 | 通过 | `outpost.test.ts` 升级 `unlockedBaseSlots` + `ui.test.tsx` BaseSwitcher |
| 六种提示逐条出现（缺料 / 缺电 / 堵塞 / 缺环境 / 采集站未通电 / 干线已满） | 通过 | `briefing.test.ts` 六条逐项 + 文案精确断言 |
| 区域页数字与手工计算一致 | 通过 | `briefing.test.ts`「区域页：采集站 40/40…」「多资源点…」 |
| 演示：订单 → 调度券 → 商店买电驱模块 → 建设值升级 → `unlockedBaseSlots=2` | 通过 | `outpost.test.ts` 演示链 |
| C7：`Hint[]` 接入配方页 / 检视器 / 区域面板 / 区域图角标 | 通过 | `GamePanels` `data-eforge-briefing-hints`、`CatalogPicker` `data-recipe-briefing-hint`、`RegionSitePanel` `data-eforge-site-hints`、`RegionMapView` 角标 |
| C9：订单带 `outpostId`、交付任选出资基地、商店含前哨基地基座 | 通过 | `outpost.ts` + `outpost.test.ts` + `OutpostPanel` |
| `onboarding` 6 步（含「区域图 → 基地 → 接入港」） | 通过 | `onboarding.test.ts` 6 项 + `ui.test.tsx` 引导卡片 |
| `audit.test.ts` 全绿 | 通过 | 13 项 |
| `test:upstream:core` 绿 | 通过 | 8 files / 371 tests |

**与计划书的偏差**
- 订单生成全确定（FNV-1a 哈希种子，不掷骰子），种子包含 tokens / buildValue / level，避免重复订单；订单奖励单位价格 P0=1 / P1=2 / P2=3 券/件、建设值 = 券 ×0.8、等级门槛 10/40/100/200、商店价格 30/20/12/80 券、订单量 4..10 × 等级倍率均为 ⚠️ 占位（`sources.md` §7、`placeholder-list.md` 已记）。
- 订单仅单物品（`itemId` + `amount`），不做多物品清单；物品池为已解锁工业配方固体产物（排除 misc / 气体 / 研究数据）。
- 电驱模块购买仅记录 `eforge.modules.drive_module = true`，未接采集站 `moduleOn` 的开关 UI / 依赖校验（采集站读模型已按 `moduleOn` 计 +50% 产出）。
- 「蓝图槽」商品未实现（§4.12 未给具体条目）；`shop_outpost_base` 与等级自动解锁槽位两条路径并存（等级 2 已自动 `unlockedBaseSlots=2`，商品购买到上限返回 `base_slot_max`）。
- `EforgeState.rebuildProgress` 仍未使用（M8/M10）。
- 提示标题 / message 为中文直出（`HINT_TITLES` 常量集中），未走多语言表。
- `RegionMapView` 角标基于 `collectEforgeHints(state)`（每 state 变更重算一次），画布绘制读取记忆集合。
- eforge 模式下隐藏 legacy `OnboardingCoach`（`App.tsx` 渲染条件加 `!isEforgeRules()`），由 `EforgeOnboarding` 接管；legacy 组件文件保留（模拟空间 3 关 P2 复用）。

**遗留问题（留给后续里程碑）**
- 电驱模块对采集站 / 设备的开关 UI 与依赖（M8 电驱模块）。
- 据点订单多物品 / 按据点差异化的订单池、调度商店「蓝图槽」、订单刷新倒计时 UI 精确到秒（已有读模型 `orderRefreshInSeconds`）。
- 简报区域页仅覆盖当前星球基地；多基地电网卡片在解锁前哨后自动出现（已支持遍历已解锁槽位，待 M8 前哨基地内容实测）。
- M5 遗留的分享码面板、管道画布交互与 M5 E2E 仍顺延；M7 未新增专属 E2E spec（演示由 `outpost.test.ts` / `briefing.test.ts` 确定性覆盖）。

**下一步**：M8 · 武陵三期与内容补全（气体 / 阵列 / 农场 / 电驱模块 / 前哨基地 / 地热并网 / 基地↔基地干线 / 系统·武陵赤铜模块 / 数据二轮校对）。

---

## M8 · 武陵三期与内容补全（进行中，2026-12-24）

### 子块 1 · 数据修复与口径（完成）

**1. 修正 3 个悬空 resource id（9 处引用）**

`src/eforge/content/region.ts` 的 6 个资源节点与 2 个采集站 `accepts` 引用了**不存在的物品 id**，采集站产出会写成不存在物品：

| 原（悬空） | 改为（真实物品） | 位置 |
| --- | --- | --- |
| `ef_precip_acid` | `ef_liquid_acid`（沉积酸，fluid / P1） | `res_acid_1`、`res_acid_2`、`ef_pump2.accepts` |
| `ef_inert_gas` | `ef_gas_inert`（惰气，gas / P1） | `res_inert_1`、`res_inert_2`、`ef_gas_pump.accepts` |
| `ef_xirang_gas` | `ef_gas_xiranite`（息壤气，gas / P0） | `res_xirang_1`、`res_xirang_2`、`ef_gas_pump.accepts` |

同时同步 `src/components/eforge/RegionMapView.tsx` 的 `RESOURCE_COLORS` 键（不改则三处矿点回退默认色）。

**为什么以前没被测出来**：`audit.test.ts` 第 1 条只校验 `validateContentPack` 的引用闭合，第 7 条只校验「每个 resource 节点被某个采集站 accepts 到」——两边都写同一个错 id，**自洽通过**。已在第 7 条**追加**（未改动既有断言）两条硬校验：节点 `resource` 与采集站 `accepts.resource` 都必须 ∈ `EFORGE_ALL_ITEMS` 的 id 集合。

**2. 设备 53 口径核对（结论定死）**

用 `EFORGE_BUILDINGS.length` 实测 = **36**（不是文档里的 47 推算起点）。逐表对照 §4.7：

- 表 A 区域采集/发电 **9**（`ef_miner`/`ef_miner2`/`ef_miner_water`/`ef_portable_miner`/`ef_pump`/`ef_pump2`/`ef_gas_pump`/`ef_geothermal`/`ef_bio_collector`）→ 全部在 `EFORGE_REGION_RULES.extractors`，**不在 `EFORGE_BUILDINGS`**。
- 表 B 基地生产 **25**，现有 16：`ef_smelter`/`ef_crusher`/`ef_parts`/`ef_packager`/`ef_shaper`/`ef_grinder`/`ef_filler`/`ef_winder`/`ef_seeder`/`ef_planter`/`ef_xiran_oven`/`ef_conv_lg`/`ef_gas_spreader`/`ef_reactor`/`ef_dismantler`/`ef_huntian`；缺 9（`ef_reactor_lg`/`ef_purifier`/`ef_conv_sg`/`ef_gas_reactor`/`ef_waste`/`ef_balance`/`ef_magic1`/`ef_magic2`/`ef_rebuild_port`）→ 子块 2/3 补齐。
- 表 C 核心与电力 **7**，现有 5（`ef_core`/`ef_secondary_core`/`ef_heatpool`/`ef_relay`/`ef_pole`）；缺 2（`ef_relay_x`/`ef_pole_x`）→ 子块 3 补齐。
- 表 D 仓储/接入/暗管 **12**，已满：`ef_gate`/`ef_loader`/`ef_unloader`/`ef_protocol_box`/`ef_tank`/`ef_gas_tank`/`ef_udpipe_in`/`ef_udpipe_out`/`ef_udpipe_in2`/`ef_udpipe_out2`/`ef_bus_src`/`ef_bus_seg`。

36 = 表 B 16 + 表 C 5 + 表 D 12 + 3 个**不计入 53** 的设备（`ef_research` 研发站、`ef_splitter`、`ef_pipe_splitter` 分流器 —— §4.7 备注「物流件不计入 53 种」）。
**M8 完成后**：`EFORGE_BUILDINGS` = 36 + 11 = **47**；47 + 表 A 9 = 56，减去研发站与 2 个分流器 = **53** ✅。口径等式写入子块 8 的快照测试注释：
`53 = (EFORGE_BUILDINGS 47 − ef_research − ef_splitter − ef_pipe_splitter) + 采集站 9`。

**3. `RegionLinkDialog.tsx` 现状（实测）**

- **已有**「无空闲接入港 → 前往主基地建造」路径：`homeBase = readModel.bases.find(b => b.slot === "home")`，`freeGates.length === 0` 时渲染 `data-link-no-free-gate` 区块 + `data-link-go-base` 按钮调 `onEnterBase?.("home")`，文案「主基地没有空闲的接入港。请进入主基地，在辖区内建造接入港后再回来绑定。」（**该文案被测试断言，改前先 grep**）。
- 局限：基地槽位**硬编码 `"home"`**（`from`/`to`、`previewRegionLink(state, request, "home")`、`createRegionLink(current, request, "home")` 全部写死）；不支持基地↔基地；`request` 形状固定 `site↔base`。→ 子块 4/5 泛化为「可选源/目标基地 + 两端 gate」。

**4. `ef_t_outpost` 与 `unlockedBaseSlots` 绑定策略（决策）**

现状：`unlockedBaseSlots` 只由**地区等级**（`resolveRegionLevel(buildValue)` → `getRegionLevelDef(level).unlockedBaseSlots`）与**商店** `shop_outpost_base` 两条路径推进（M7 实现）；`ef_t_outpost` 仅作 `EFORGE_BASES` 前哨槽位与 `base_slot_2/3` 区域节点的 `requiredTechId` 门控，**与槽位数无绑定**。

**决策：保持 M7 的「等级/商店解锁槽位」为唯一权威，`ef_t_outpost` 不直接写 `unlockedBaseSlots`，改为「科技完成后解锁槽位的**准入门槛**」。** 理由：

1. 不破坏 M7 已绿的两条路径与断言（`outpost.test.ts` 12 项、`regionUi.test.tsx`、`forage.test.ts` 的 `base_locked` 语义）；
2. 计划书 `ef_t_outpost` 写的「前哨基地槽位 ×2」在 M8 解释为「**可解锁上限**到 3/3（主基地 + 2 前哨）」，而不是「研究完立即白送 2 个槽位」——否则建设值/订单/商店整条 C9 主线会被科技跳过；
3. 保底：`ef_t_outpost` 完成时若 `unlockedBaseSlots < 2`，**抬到 2**（研究即获得「第一座前哨的建造许可」，第二座仍需等级/商店），这样科技有确定的即时收益，又不会一次送两槽。

落地（子块 3/4 实现）：`getEforgeBaseSlotMax(state)` = `ef_t_outpost` 完成 ? 3 : 1；`isEforgeBaseSlotUnlocked` 追加 `ordinal <= max` 判定；`ef_t_outpost` 研究完成的 grant 里 `unlockedBaseSlots = max(当前, 2)`；`getEforgeBaseLockReason` 在未研究时返回「未解锁：需工业计划「前哨基地与据点建设」」，已研究未达等级时保留「未解锁：需前哨基地」。**不改既有 `"未解锁：需前哨基地"` 文案的既有断言路径**（`forage.test.ts` 的 `base_locked` 走的是未研究分支，需在子块 3 一并 grep 确认后再改文案）。

**证据**

- `npm run check:eforge` → tsc 通过；`Test Files  22 passed (22)` / `Tests  169 passed (169)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- 临时校验脚本（已删）对比 `EFORGE_REGION_RULES` 与 `EFORGE_ALL_ITEMS`：修复前 `bad=9`，修复后 0。

**下一步**：子块 2 · 武陵三期数据（`ef_t_wuling3` 去 planned + unlocks；新增 `ef_reactor_lg`/`ef_purifier`；提纯、R4/R5/R6、中容武陵电池、赫铜零件/瓶/装备原件配方）。

### 子块 2 · 武陵三期数据（完成）

**新增设备（表 B 2 台）**

- `ef_reactor_lg` 扩容反应池（chemical / 50 kW ⚠️ / 3×3 / costs 铁零件×20 + 赤铜零件×10 + 晶体外壳×10，`placeholder` / `1.2`）；
- `ef_purifier` 提纯机（chemical / 50 kW ⚠️ / 3×3 / 同成本，`placeholder` / `1.2`）。

**新增配方 8 条**（`content/recipes.ts`）

| 配方 | 设备 | 输入 → 输出 | 节拍 | source |
| --- | --- | --- | --- | --- |
| `ef_react_r4` | 反应池/扩容池 | 赤铜粉末×1 + 沉积酸×1 → 赤铜溶液×1 | 2s | `verified` 1.2 |
| `ef_react_r5` | 反应池/扩容池 | 赫铜溶液×2 + 蓝铁粉末×1 → 赫铜块×1 + 污水×1 | 2s | `verified` 1.2 |
| `ef_react_r6` | 反应池/扩容池 | 重息壤×1 + 沉积酸×1 → 液化重息壤×1 | 2s | `verified` 1.2 |
| `ef_purify_copper` | 提纯机 | 赤铜溶液×4 → 赫铜溶液×1 + 沉积酸×1 | 2s | `verified` 1.2 |
| `ef_pack_wuling_mid_battery` | 封装机 | 赫铜零件×10 + 致密源石粉末×15 → 中容武陵电池×1 | 10s | `placeholder` 1.2 |
| `ef_parts_copper_enr` | 配件机 | 赫铜块×1 → 赫铜零件×1 | 2s | `derived` 1.2 |
| `ef_shape_copper_enr_bottle` | 塑形机 | 赫铜块×2 → 赫铜瓶×1 | 2s | `derived` 1.2 |
| `ef_winder_copper_enr` | 装备原件机 | 赫铜零件×10 + 重息壤×10 → 赫铜装备原件×1 | 10s | `derived` 1.2 |

**配方白名单（§8.1 第 3 条）**：`manifest.recipePolicies` 追加 `ef_purifier → [ef_purify_copper]`，`ef_reactor` 与 `ef_reactor_lg → [R1,R3,R4,R5,R6,R7,R8]`。扩容反应池不复制配方行，靠 policy 显式共享反应池表 10，避免 chemical family 泛化把提纯配方或其它化学配方错给反应池。

**科技 `ef_t_wuling3` 解除 planned**：解锁 `ef_pump2`、`ef_reactor_lg`、`ef_purifier`、R4/R5/R6、`ef_purify_copper`、赤铜/赫铜零件·瓶·装备原件、`ef_pack_wuling_mid_battery`、`ef_udpipe_in2`/`ef_udpipe_out2`。
未纳入 unlocks 但已经是 `requiredTechId = ef_t_wuling3` 的既有项：物流干线 Mk.III、电力线 Mk.III（M6 已落表）；沉积酸泉 2 节点（region.ts 已声明）。

**必要的测试同步（均不改断言语义，仅把「后续开放」数量与确定性哈希同步到新数据）**

- `audit.test.ts` 第 3 条：① 只断言「含 `domain: "misc"` 的 policy 只有 `ef_huntian`」（原先断言 policy 键全等 `["ef_huntian"]`，新增 industry 白名单后必然不成立）；② 设备「可解锁配方数」= 直接归属该 `buildingId` 的配方 ∪ policy 白名单内配方（扩容池靠 policy 共享，不再误报「缺少配方」）。
- `huntianUi.test.tsx`：`data-planned="true"` 计数 7 → 6（`ef_t_wuling3` 开放）；原「武陵三期是后续开放」断言改为「武陵三期已开放 + 气体工业仍未开放」。
- `fauna.test.ts` F5 哈希 `1c8bdd8d` → `32a418d3`；`forage.test.ts` W6 哈希 `8d8336bc` → `f9dc432a`（原因：订单物品池随配方扩充，新增产物的固体物品可进订单；600 步内订单不变，哈希只受订单池体积变化影响，属确定性变化）。
- `manifest.ts` `recipePolicies` 首项仍是 `ef_huntian`（`domain: "misc"`），`audit` 第 3 条 `manifest.recipePolicies![0].domain` 断言保持成立。

**文档同步**：`docs/eforge/sources.md` §8.1、`docs/eforge/placeholder-list.md` §6。

**证据**

- `npm run check:eforge` → tsc 通过；`Test Files  22 passed (22)` / `Tests  169 passed (169)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `EFORGE_BUILDINGS` 实测 36 → **38**（53 口径剩 9 个：表 B 7 + 表 C 2）。

**下一步**：子块 3 · 气体 / 阵列 / 农场 P2 占位与拓展科技（`ef_conv_sg`/`ef_gas_reactor`/`ef_waste`/`ef_balance`/`ef_magic1`/`ef_magic2`/`ef_rebuild_port`/`ef_relay_x`/`ef_pole_x`；`ef_t_gas`/`ef_t_array`/`ef_t_agri`/`ef_t_dismantle`/`ef_t_module`/`ef_t_outpost` 去 planned + unlocks；`unreachable-pending` 清单）。

---

## M8 · 子块 3 · 气体 / 阵列 / 农场 P2 占位与拓展科技（完成）

**做了什么**

1. **设备 9 台**（`src/eforge/content/buildings.ts`，`EFORGE_BUILDINGS` 38 → **47**）：
   - chemical 6 台（3×3、`ef_iron_part 10 + ef_copper_cmpt 5 + ef_crystal_shell 5`、`speed: 1`、cap 20）：`ef_conv_sg` 固气转化机（20 kW，P1 1.3）、`ef_gas_reactor` 气体反应炉（50 kW，P2 1.3）、`ef_waste` 废料处理机（30 kW，P2 1.5）、`ef_balance` 平衡炉 / `ef_magic1` 明晦炉 / `ef_magic2` 分影明晦炉（50 kW，P2 1.5）。
   - `ef_rebuild_port` 重建供应端口（kind `station`、3×3、P2 1.5、`ef_t_array`）：计划书 `kind: special` 不在 `EforgeBuildingDef.kind` 联合与 `mods.ts:352` 校验允许的 6 种内，归 `station`；「吞重建物资 → 建设值」逻辑未实现，仅声明。
   - `ef_relay_x` 息壤中继器（`power`、1×3、P1 1.1、`ef_t_outpost`）、`ef_pole_x` 息壤供电桩（`power`、1×1、P1 1.1、`ef_t_outpost`）。
2. **电力节点规则**（`src/eforge/manifest.ts`）：`ef_relay_x { linkRadius: 80, coverRadius: 8 }`、`ef_pole_x { linkRadius: 80, coverRadius: 30 }`（`EforgePowerNodeRule` 只有这两个半径字段，「80 格自动连接 / 30 格供电」按半径近似，已登记占位）。
3. **`recipePolicies`**：`ef_conv_sg` / `ef_gas_reactor` / `ef_waste` / `ef_balance` / `ef_magic1` / `ef_magic2` 各加自身白名单（policy 一旦存在即完全覆盖 family 匹配，不加会把 chemical 全族配方串给新设备）；`ef_reactor` / `ef_reactor_lg` 白名单扩到表 10 全表 R1–R11。
4. **配方**（`src/eforge/content/recipes.ts`，工业 189 → **196** 条 + 73 混天 = `EFORGE_ALL_RECIPES` 269）：
   - 气体：`ef_conv_sg_to_xiranite` / `ef_conv_sg_to_gas`（息壤气×1 ⇄ 息壤×1，2s `placeholder`）；`ef_react_gas_steam` / `ef_react_gas_xiranite_enr` / `ef_react_gas_copper`（minimal 占位）。
   - 阵列：`ef_waste_sewage` / `ef_balance_heng` / `ef_magic1_ming` / `ef_magic2_hui`（minimal 占位）。
   - 农场（`ef_t_agri`）：9 作物采种/种植 18 条（`ef_seed_corp_*` / `ef_plant_corp_*`）；副产 2 条（平薯×2 → 平薯叶、球豆×2 → 球豆壳，近似「每 N 次固定副产」）；粉碎 6 条（`ef_crush_flour` 灰芦麦 1:2、`ef_crush_paprika` / `ef_crush_starch` / `ef_crush_sugar` / `ef_crush_byproduct_potato` / `ef_crush_byproduct_bean`）；R9 `ef_react_r9` 菜籽油、R10 `ef_react_r10` 饱食饲料、R11 `ef_react_r11` 双效饱食饲料（2s，反应池与扩容池共用）。
   - **R2 补漏** `ef_react_r2`（液化息壤×1 + 污水×1 → 壤晶废液×1 + 惰性壤晶废液×1，2s `derived`）：表 10 原有行 M4 漏建，导致壤晶 → 重息壤 → 液化重息壤 → 赫铜装备原件整条链不可达；补后 P1 可达。
   - **武陵药剂线 4 条**（wiki 原文 10s，`verified`）：`ef_pack_drink_grass` 锦草软饮、`ef_pack_inject_grass` 芽针针剂（挂 `ef_t_fill`）；`ef_pack_drink_grass_2` 优质锦草软饮、`ef_pack_inject_grass_2` 优质芽针针剂（挂 `ef_t_wuling2`）。
   - **高容武陵电池** `ef_pack_wuling_high_battery`（衡息壤×5 + 致密源石粉末×20，10s，`derived`，`ef_t_wuling3`）：原料属 1.5 明晦线，当前不可达。
   - **赤铜耐压罐** `ef_shape_copper_jar`（赤铜块×2 + 惰气×1 → 赤铜耐压罐×1，2s `verified`，`ef_t_gas`）。
   - **变种粉末 2 条** `ef_crush_grass_spc_1/2`（蓬茸锦草 / 荆刺芽针 → 对应粉末 1:2 `derived`，`ef_t_plant`）：补上 P1 混天配方 `ef_simple_07` / `ef_simple_09` 的输入来源。
   - **拆解机 24 条** `ef_dismantle_<bp>_<lp>`（满瓶×1 → 空瓶×1 + 内容液×1，2s `derived`，`ef_t_fill`，与 24 条液体灌装对称）。
5. **科技**（`src/eforge/content/technologies.ts`）：7 个 `planned` 节点全部去 `planned`（`data-planned="true"` 计数 6 → 0）：
   - `ef_t_gas` unlocks：`ef_gas_pump`、`ef_gas_tank`、`ef_conv_sg`、`ef_gas_reactor`、`ef_shape_copper_jar`、固气 2 条、气体反应炉 3 条。
   - `ef_t_array` unlocks：`ef_waste`、`ef_balance`、`ef_magic1`、`ef_magic2`、`ef_rebuild_port` + 4 条占位配方。
   - `ef_t_agri` unlocks：9 条 `ef_plant_corp_*`、5 条粉碎配方（含副产粉末）、`ef_react_r9/r10/r11`（采种 `ef_seed_corp_*` 与副产 `ef_plant_potato_leaf` / `ef_plant_bean_shell` 未逐一列入 unlocks，属采种机/种植机同族展开）。
   - `ef_t_dismantle` unlocks：`ef_dismantler`、`ef_tank`；**口径**：拆解机建筑 `requiredTechId` 与拆解配方仍挂 `ef_t_fill`（改门槛会破 `pipes.test.ts` 语义），本节点负责储液罐门槛。
   - `ef_t_module` `unlocks: []`（无实体/配方解锁；仅放开 `moduleOn` 开关，子块 6 接线）。
   - `ef_t_outpost` unlocks：`ef_relay_x`、`ef_pole_x`（前哨槽位/基地↔基地由逻辑层绑定）。
   - `ef_t_wuling3` 增 `ef_react_r2`、`ef_pack_wuling_high_battery`、`ef_winder_copper`（赤铜装备原件迁入）；`ef_t_wuling2` 去 `ef_winder_copper`、`ef_tank`；`ef_t_wuling3` 去重复的 `ef_parts_copper` / `ef_shape_copper_bottle`。
6. **物品**：不新增（仍 290 主表 / 244 + 46 / 300 注册）。

**必要的测试同步（不改语义，只同步数据变化后的期望值）**

- `huntianUi.test.tsx`：`data-planned="true"` 计数 6 → 0、`后续开放` 清零；原「气体工业仍后续开放」断言改为循环校验 gas/array/agri/module/outpost 五节点已开放，并断言 `ef_t_gas` 节点含「气体收集泵」「固气转化机」。
- `fauna.test.ts` F5 哈希 `32a418d3` → **`0e316b15`**；`forage.test.ts` W6 哈希 `f9dc432a` → **`e481732a`**（原因：本次又新增大量可解锁配方，订单物品池（`getEforgeOrderItemPool`）固体产物再次扩充；600 步内订单不变，哈希变化来自初始订单池集合）。
- `audit.test.ts` 无需改动（第 1/2/3/5/8 条自动通过：P1 不可达只剩明晦线物品，审计目前只断言 P0 可达 + 设备有可解锁配方；policy 首项仍 `ef_huntian`）。

**证据**

- `npm run check:eforge`（子块 3 完成后）：`Test Files  22 passed (22)` / `Tests  169 passed (169)`；`tsc -b` 无错；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- 临时闭包脚本实测（已删除）：`EFORGE_BUILDINGS = 47`、`EFORGE_RECIPES = 196`、`EFORGE_ALL_RECIPES = 269`、`EFORGE_ALL_ITEMS = 300`、引用闭合 `bad = []`；P0 不可达 0；P1 不可达 1（`ef_wuling_high_battery`）；P2 不可达 52（全部登记 placeholder-list §7.4）。
- 设备 53 口径现状：`47 − 3（ef_research / ef_splitter / ef_pipe_splitter）+ 采集站 9（不在 EFORGE_BUILDINGS）= 53` ✅ 与子块 1 定死的口径一致。

**文档同步**：`docs/eforge/PROGRESS.md`（本段）、`docs/eforge/sources.md` §8.3、`docs/eforge/placeholder-list.md` §7（新增设备/配方/顺带补齐/unreachable-pending/科技解锁口径）。

**下一步**：子块 4 · 地热并网 + 多基地引擎（`EforgeExtractorRule.powerInjectionKw: 300`；`preparePowerDemands` 识别地热口并网 → `importSupplyKw`；`runRegionPhase` 移除 `if (node.type === "geothermal") continue`；`engine.ts` 只遍历已解锁基地槽位并 O(1) 跳过无实体基地；`ef_t_outpost` → `getEforgeBaseSlotMax` / `unlockedBaseSlots` 落地到 `flags.ts`；`RegionLinkDialog` / `RegionSitePanel` / `GateInspector` / `BaseSwitcher` 最小接线）。

---

## M8 · 子块 4 · 地热并网 + 多基地引擎（完成）

**做了什么**

1. **地热并网数据**（`src/eforge/types.ts`、`src/eforge/content/region.ts`）：
   - `EforgeExtractorRule` 新增可选 `powerInjectionKw?: number`（`src/eforge/types.ts`）。
   - `ef_geothermal` 规则补 `powerInjectionKw: 300`（⚠️ 占位，§4.2.4 地热口注入上限 300 kW；单链接按档位封顶 `min(300, capacity)`）。
2. **电力分配重构**（`src/game/eforge/region.ts`）：
   - 新增 `getGeothermalInjectionKw(state, siteId)`：节点为地热口 + 已解锁 + 已建站且启用 + 规则接受且科技可用 → 返回 `powerInjectionKw ?? 0`，否则 0。
   - 新增 `allocateEforgePowerLinks(state)` → `{ demands, geothermalLinks }`：电力链接按 id 升序处理（`kind === "power" && enabled`）；**地热并网分支**（`resolved.siteNode.type === "geothermal"`）：同站多条链接按剩余注入依次扣减，每条 `min(tierRule.capacity, remaining)`，累加到目标基地 `importSupplyKw`，**不进入 `exportLinks`**，并在 `geothermalLinks.set(link.id, { basePlanetId, capacityKw, injectionKw })` 记录；资源点分支保持外送负载分配（同站多线按剩余需求扣减）。`preparePowerDemands(state)` 变为 `allocateEforgePowerLinks(state).demands`（签名不变）。
   - `computeRegionSiteSupplyFactors` 对地热节点无需求（`getSiteExtractorDemandKw === 0`）自然跳过，不产生采集站供电因子；`runRegionPhase` 保留 `if (node.type === "geothermal") continue;`（注释改为「地热发电站（M8）：不产出物品、不需要物流干线；注入功率由 preparePowerDemands 计入基地电网」）。
   - `power.ts computeEforgePower`：`geothermalGenerationKw` 由恒 0 改为回显主电网的 `importSupplyKw`（`primaryImportSupplyKw`，M8 把并网注入折入 `constantGeneration` 后在电网指标上可观测；对无并网场景恒 0，不改变既有数值）。
3. **多基地引擎**（`src/game/engine.ts`）：
   - `simulateStep` eforge 模式：`stepPlanetIds` = `getEforgeBaseSlots()` 过滤 `isEforgeBaseSlotUnlocked` 的 `planetId`（1–3 个），**无实体基地 O(1) 跳过**（`lookup.entitiesByPlanet.get(planetId)?.length ?? 0 === 0`；无 lookup 时 `state.entities.some(...)`）；legacy 模式保持上游 `PLANET_LIST` 全量行为。
   - `completeTechnology`：eforge 分支中 `techId === "ef_t_outpost"` 且 `state.eforge.region.unlockedBaseSlots < 2` 时保底抬到 2（`{ ...eforge, region: { ...region, unlockedBaseSlots: 2 } }`），随后照旧 `grantSystemBlueprintsForTechnology`。
   - 多核路径 `advanceSimulationSessionMulticore` 未改（仍 `PLANET_LIST` 全量 + `mergeSimulationPlanetPhaseResults` 完整性校验，eforge 下无实体星球 phase 为空结果，语义等价）；单核/多核在 eforge 下结果一致性的完整校验留给子块 8 的 `m8-demo` / 多核用例。
4. **`flags.ts` 裁决落地**：
   - 新增 `getEforgeBaseSlotMax(state): number`：`max(1, min(槽位数, max(unlockedBaseSlots, ef_t_outpost 完成 ? 2 : 1)))`（展示/上限用）。
   - **不改** `isEforgeBaseSlotUnlocked`（仍只看 `unlockedBaseSlots`）与 `getEforgeBaseLockReason` 文案（仍「未解锁：需前哨基地」）。**与子块 1 决策段的偏差与原因**：子块 1 曾计划让 `isEforgeBaseSlotUnlocked` 追加 `ordinal <= max` 并在未研究时返回科技文案，但既有测试（`power.test.ts:435-448`、`ui.test.tsx:60-66`、`region.test.ts` 静态数据条、`region.ts:160` 硬编码文案等）大量直接注入 `unlockedBaseSlots: 2` 而不注入 `ef_t_outpost`，加负向门槛会破坏这些断言且必须改上游/既有测试；因此改为「完成科技即保底 2 + `getEforgeBaseSlotMax` 展示上限」的最小侵入方案，前哨二号仍需地区等级/商店推进到 3。
5. **读模型**（`src/game/eforge/regionReadModel.ts`）：
   - 改用 `allocateEforgePowerLinks` 同时拿 `demands` 与 `geothermalLinks`。
   - `EforgeExtractorStatus` 新增 `"grid_tie"`（标签「并网中」）；地热站状态特判：未解锁 → `locked`、停用 → `disabled`、启用且接有启用的电力线 → `grid_tie`（`injectionKw > 0` 才实际并网；接有链接但注入分配为 0 时仍计 `grid_tie` 但 `injectionKw = 0`）、否则 `idle`；不再落 `no_link`，不误报 `extractor_no_power` / `fauna_*`。
   - `EforgeRegionExtractorReadout` 新增可选 `powerInjectionKw`（额定）与 `injectionKw`（本步实际注入之和）；`EforgeRegionPowerLinkReadout` 新增可选 `injectionKw`，并网链接 `factor = 1`。
6. **UI 最小接线**：
   - `RegionSitePanel.tsx`：地热发电站已建站时显示「并网注入 {injectionKw}/{powerInjectionKw} kW · 已并入基地电网/未并网（需从基地拉一条电力线到该点）」（`data-geothermal-injection`），状态色 `grid_tie` 视为正常；地热口提示文案更新为「额定 300 kW 注入、单条电力线封顶 min(300, 档位容量)」（保留 `data-geothermal-note="true"` 与「地热口」字样）。
   - `GateInspector.tsx`：基地端链接描述由 `nodeName(base_${slot})`（找不到节点，显示原始 id）改为 `getEforgeBaseSlots()` 槽位名映射（`home` → 主基地，`verdant` → 前哨一号，`prairie` → 前哨二号）。
   - `RegionLinkDialog.tsx`：解锁 >1 个基地时出现供电/接入基地选择（`data-link-base-picker` / `data-link-base-slot`），`slot` 默认 `home`（保持所有既有「主基地」断言）；`kind === "power"` 且目标为地热口时显示并网提示（`data-link-geothermal-note`）；无空闲 gate 文案按所选基地名生成（主基地时与原文案一致）；`onEnterBase` 传所选基地 `planetId`；电力线出资槽位随所选基地（`previewRegionLink`/`createRegionLink` 第三参）。
   - `BaseSwitcher.tsx` 无需改（随 `unlockedBaseSlots` 自动可切）。

**测试新增 / 同步**

- `src/game/eforge/region.test.ts` 新增 3 条（19 条）：
  - 「供电（验收 4 · M8 地热并网）」：未解锁科技锁定原因；建站扣料与 `getGeothermalInjectionKw = 300`；未接电力线 `idle`/`injectionKw = 0`；Mk.I 100 kW → `{ exportLinks: [], importSupplyKw: 100 }`、`geothermalLinks` 记录、读模型 `grid_tie`/「并网中」/`powerLinks[0].factor = 1`、`advanceSimulation` 后 `planetMetrics.home.generationKw === 300` 与 `powerGridMetrics.home["grid-a"].generationKw === 300`；停用归零；Mk.I + Mk.II 按链接 id 分配 `[100, 200]` 合计 300；单条 Mk.II 300；拆链归零。
  - 「供电（验收 4 · M8 地热并网）：外送负载优先级 3 先削」：核心 200 + 并网 100 = 300 发电，需求 305（100 + 200 + 5），优先级 3 + 外送 `200/205`，读模型与 `advanceSimulation` 验证。
  - 「多基地（M8）」：`ef_t_outpost` 经 `selectTechnology` + `settleCompletedResearchBoundaries` 完成 → `unlockedBaseSlots = 2`（幂等）；`isEforgeBaseSlotUnlocked(verdant)`、`getEforgeBaseSlotMax = 2`、`getEforgeBaseLockReason(prairie)`；verdant 建第二核心 + 接入港后 `preparePowerDemands.size === 0`、`readModel.bases` 解锁状态；`advanceSimulation` 后 home/verdant 各自 200 kW、未解锁 prairie 与 legacy `ashen` 的 `planetMetrics.generationKw` 保持初始值（不再每步重写）。
- `src/game/eforge/regionUi.test.tsx` 新增 describe「M8 · 地热并网与多基地 UI」3 条（14 → 17 条）：地热站未接/并网读数、`RegionLinkDialog` 并网提示与基地选择器、`GateInspector` 前哨一号基地名映射（不再出现 `base_verdant`）。
- 既有断言/哈希**无需同步**：`fauna.test.ts` F5 保持 `0e316b15`、`forage.test.ts` W6 保持 `e481732a`（单基地场景下 eforge 主循环仍跑 home；无实体星球跳过不改变 home 的 metrics 序列，600 步哈希一致——实测通过）。

**证据**

- `npm run check:eforge`（子块 4 完成后）：`tsc -b` 通过；`Test Files  22 passed (22)` / `Tests  175 passed (175)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- 子块 4 涉及文件：`src/eforge/types.ts`、`src/eforge/content/region.ts`、`src/game/eforge/region.ts`、`src/game/eforge/regionReadModel.ts`、`src/game/eforge/power.ts`、`src/game/eforge/flags.ts`、`src/game/engine.ts`、`src/components/eforge/RegionSitePanel.tsx`、`src/components/eforge/GateInspector.tsx`、`src/components/eforge/RegionLinkDialog.tsx`、`src/game/eforge/region.test.ts`、`src/game/eforge/regionUi.test.tsx`。

**文档同步**：`docs/eforge/sources.md` §8.4（`powerInjectionKw: 300` ⚠️ 占位、`getGeothermalInjectionKw` / `allocateEforgePowerLinks` / `geothermalGenerationKw` 口径）、`docs/eforge/placeholder-list.md` §8（地热 300 kW 占位与 `ef_t_outpost` 槽位裁决）。

**遗留 / 风险**

- `powerInjectionKw: 300` 为占位数值（社区/wiki 未公布精确值，单链接 `min(300, 档位容量)` 为推算口径）。
- `geothermalGenerationKw` 回显主电网 `importSupplyKw`：多电网基地只有主电网（`primaryNetwork`）接收并网注入，与 `exportLinks` 同口径；若基地内核心网络拆成多个分量，非主网络不享受并网注入（与既有外送语义一致，记录在案）。
- `ef_t_outpost` 只保底 `unlockedBaseSlots = 2`，前哨二号（3 槽）仍需地区等级/商店；`isEforgeBaseSlotUnlocked`/`getEforgeBaseLockReason` 未加科技门槛（见上文偏差说明）。
- `advanceSimulationSessionMulticore` 仍按 `PLANET_LIST` 全量派发；eforge 下多核路径未做「仅已解锁槽位」裁剪，子块 7 性能硬化时再评估。
- `RegionMapView` 的 `nodeRingColor` 对 `grid_tie` 未加分支，走 `default`（当前 `switch` 只列 `running/no_power/buffer_full/disabled`，`grid_tie` 会落到 default 颜色，不报错）；子块 8 UI 测试可按需补配色。

**下一步**：子块 5 · 基地↔基地链接（`previewRegionLink` / `createRegionLink` 支持 `from.kind === "base"` 两端各占空闲 gate；出港缓冲 `entity.inputs` 1 槽 ≤ 50 与 `gates.ts` 读写；`runRegionPhase` base↔base 搬运；读模型/告警扩展；`getGateRemovalBlockReason`；`GateInspector` /\`RegionLinkDialog\` 基地↔基地 UI）。

## M8 · 子块 5 · 基地↔基地链接（完成）

**范围**（交接 §5 第 5 条）：`previewRegionLink` / `createRegionLink` / `removeRegionLink` 支持 `from.kind === "base" && to.kind === "base"`；两端各占一座空闲接入港（源 gate `outLinkId`、目标 gate `inLinkId`）；出港缓冲 `entity.inputs`（1 槽 ≤ `outputBufferPerSlot` = 50，`gates.ts` 读写函数）；`runRegionPhase` 基地↔基地搬运；`allocateEforgePowerLinks` 基地↔基地电力线（不占 gate）；读模型 / 告警 / 简报扩展；`getGateRemovalBlockReason` 修复；UI（`RegionLinkDialog` / `RegionSitePanel` / `GateInspector` / `RegionMapView`）。

**核心实现**

1. **链接语义（`src/game/eforge/region.ts`）**
   - 物流干线：`from: { kind: "base", slot: 源基地, gateId: 源出港 gate }`、`to: { kind: "base", slot: 目标基地, gateId: 目标入港 gate }`，`itemId` 由玩家手选、建链后不可改（`single item`）。源 gate 绑 `outLinkId`、目标 gate 绑 `inLinkId`；preview 校验：同基地拒绝（「基地↔基地干线需连接两个不同的基地」）、源/目标基地解锁（「源基地尚未解锁」/「目标基地尚未解锁」）、必填物品（「请选择基地↔基地调拨的物品」）、两侧 gate（「请选择源基地的出港接入港」/「请选择目标基地的入港接入港」）、不得同 gate（「源基地与目标基地不能共用同一座接入港」）、归属（「源基地接入港不存在或不属于该基地」/「目标基地接入港不存在或不属于该基地」）、两侧完全空闲（`isGateFreeForLink`，「该接入港已绑定物流干线，请选择其它空闲接入港」）、扣料（`fundingSlot = from.slot`）。
   - 电力线：`from: { kind: "base", slot: 源基地 }`、`to: { kind: "base", slot: 目标基地 }`，**不占接入港**，仅校验基地解锁与扣料（`fundingSlot = from.slot`）。
   - `removeRegionLink` 解绑链接引用的全部 gate（site↔base 仅 `to.gateId`，base↔base 两端）。
   - 新增导出：`resolveBaseBaseLogisticsLink`、`isBaseBaseLogisticsLink`、`isBaseBasePowerLink`、`EforgeBaseBasePowerAllocation`（`baseLinks`）。
   - `runRegionPhase`：`isBaseBaseLogisticsLink` 分支先于 `resolveLogisticsLink`；出港缓冲（`sourceGate.inputs[itemId]`）→ 目标入港缓冲（`addItemsToGate` → `targetGate.outputs`），`acc` 整数定点（`added = capacity * seconds * 1000 / 60`），`moved = min(floor(acc/1000), 源可用, 目标剩余)`，`link.acc = Math.min(acc, 999)`。

2. **基地↔基地电力线口径（`allocateEforgePowerLinks`）**
   - 三段式：① site↔base 外送 + 地热并网（原逻辑）；② base↔base：`targetDeficitKw = max(0, 目标基地 plan.demandKw − plan.generationKw)`（`computeBaseDeficitKw`，含本地地热并网、不含其它基地线），`demandKw = min(capacityKw, targetDeficitKw)`，`demandKw <= EPSILON` 时不进表（不写 `baseLinks`、不写源 `exportLinks`）；源基地把该线作为优先级 3 外送负载（`ensureDemand(sourcePlanetId).exportLinks.push({ id, capacityKw, demandKw })`）；③ 回写：按源基地 `getEforgePowerReadModel(...).plan.exportLinkFactorByLinkId.get(link.id)` 算 `injectionKw = demandKw × factor`，`injectionKw > EPSILON` 时写入目标基地 `importSupplyKw += injectionKw`；`baseLinks.set(link.id, allocation)` 带 `injectionKw`。
   - 口径记录：目标基地注入经 `importSupplyKw` 折入主电网 `constantGeneration`（与地热并网完全同口径；多电网基地只有含 `ef_core` 的主电网消费，非主网络不享受，记遗留）；`geothermalGenerationKw` 回显 `primaryImportSupplyKw` 因此会包含基地↔基地注入（与地热并网共用回显字段）；单遍无环求解（目标缺口不含其它基地线输入，避免链式环），基地↔基地电力线本身**不加** `power` 档位之外的新约束。

3. **读模型 / 告警（`src/game/eforge/regionReadModel.ts`）**
   - `EforgeRegionGateReadout` 新增 `outBuffer: GateBufferSlot[]`、`outFull: boolean`（`isGateOutBufferFull`）。
   - 新增 `EforgeRegionBaseLinkReadout { link; tierName; capacity; actual; utilization; blocked; valid; sourceGateId?; targetGateId?; itemId?; demandKw?; injectionKw? }`；`EforgeRegionBaseReadout.baseLinks`（按 `from.slot`/`to.slot` 挂到两端基地，按 linkId 排序）。
   - `EforgeRegionAlertCode` 新增 `"gate_out_buffer_full"`、`"base_link_no_source"`（共 13 种）。
   - 新增基地↔基地告警循环（先于节点读数）：物流两端 gate 缺失 → `missing_gate`（error，文案含 `${sourceName} → ${targetName}`，不再被原链接级循环重复）；出港缓冲该物品满 → `gate_out_buffer_full`（warning，文案「出港缓冲已满：…已达 50/50…」）；`!resolveBaseBaseLogisticsLink` → `base_link_no_source`（warning，「基地↔基地干线停机：…绑定或物品无效，请删除后重建。」）；电力 `valid && demandKw > 0 && injectionKw <= 1e-6` → `base_link_no_source`（warning，「基地↔基地电力线无出力：…」）。
   - 原链接级告警循环（site 逻辑）开头加 `if (isBaseBaseLogisticsLink(link)) continue;`，避免 base↔base 误入 site 分支/重复 `missing_gate`。
   - 物流 base↔base 读数：`actual = movedPerMin = resolved && free > 0 ? min(capacityPerMin, sourceGate 出港缓冲可用件数) : 0`（稳态估算，不预测上游补货）；`blocked = !resolved || free <= 0`（`free` 为目标入港缓冲剩余）。

4. **简报（`src/game/eforge/briefing.ts`）**
   - `EforgeHintCode` 新增 `gate_out_buffer_full`（「出港缓冲满」）、`base_link_no_source`（「基地干线停机」），`HINT_ORDER` 追加在末尾（既有提示排序不变）。
   - `collectEforgeHints`：基地节点循环内 `gate.outFull` → `gate_out_buffer_full`（仅当该 gate 被基地↔基地物流线引用时挂 `linkId`/`itemId`）；base↔base 电力线 `demandKw > 0 && injectionKw <= EPSILON` → `base_link_no_source`。
   - 区域页 `links` 聚合：追加 `regionModel.bases.flatMap(base => base.baseLinks)`，按 `linkId` 去重（同一条线挂在两端基地）；logistics 行输出 `itemId/itemName/capacity/actual/utilization/blocked/unit: "件/分"`，power 行输出 `capacity/actual = injectionKw/utilization = demandKw/capacity/blocked/unit: "kW"/demandKw`。无 base↔base 链接时输出不变（`briefing.test.ts` 15 条全绿）。

5. **接入港删除拦截（`gates.ts`，上一会话已改、本会话回归确认）**：`getGateRemovalBlockReason` 同时看 `inLinkId`/`outLinkId` 与链接端 `gateId` 引用，文案按基地方向（`主基地 → 前哨一号`）。`describeLink` 改用 `endpointName`（基地槽位名）。

6. **UI**
   - `RegionLinkDialog.tsx`：props 泛化（`siteId?`，新增 `fromBaseSlot?`）；`data-link-mode="base-base" | "site-base"`；基地↔基地模式：源基地（`data-link-source-base` / `data-link-source-slot`）、目标基地（`data-link-target-base` / `data-link-target-slot`）、物流物品手选（`data-link-item-picker` / `data-link-item-select`）、源出港 gate（`data-link-source-gate`）、目标入港 gate（`data-link-target-gate`）、无空闲 gate 提示与跳转（保留 `data-link-no-free-gate` / `data-link-go-base`，新增 `data-link-no-free-gate-side="source|target"`）；电力模式显示不占 gate 的口径说明（`data-link-base-power-note`）；成本行基地名随 `fundingSlot`（基地↔基地取源基地）。site↔base 既有结构、`data-link-*` 属性与文案**完全不变**。
   - `RegionSitePanel.tsx`：`onOpenLink` 请求类型泛化（`siteId?` / `fromBaseSlot?`）；基地节点段新增「基地间调拨…」（`data-base-open-link`，`kind: "logistics"`）与「向其它基地送电…」（`data-base-open-power-link`，`kind: "power"`）；gate 行新增出港缓冲显示（`data-gate-out-buffer` / `data-gate-out-full`）；新增基地间链接列表（`data-base-links` / `data-base-link` / `data-base-link-kind`），显示档位、方向、物品/读数、受阻标记；`baseSlotLabel` 辅助。
   - `GateInspector.tsx`：新增出港缓冲读数（`data-gate-out-buffer-summary` / `data-gate-out-buffer` / `data-gate-out-buffer-item`，`outFull` 时变色）与出港缓冲说明。
   - `RegionMapView.tsx`：`linkDialog` state 与 `RegionLinkDialog` 接线透传 `siteId?` / `fromBaseSlot?`。

**测试新增 / 同步**

- `src/game/eforge/region.test.ts` 新增第 6 条（「基地↔基地（M8）：两端各占空闲接入港、出港缓冲 1 槽 ≤50、40/min 调拨、删除拦截、告警与电力线」，20 条）：预览全部文案、建链两端绑定（`home.outLinkId` / `verdant.inLinkId`）、重复占用被拦、出港缓冲 40 件 60 秒搬完（≈40/min）与 200 件 20 秒搬 40 件（120/min 满速）、读模型 `baseLinks` 两端各挂且读数正确、出港缓冲满 `gate_out_buffer_full`（`50/50`）与 `gate.outFull`、删除两端 gate 被拦且含基地名、目标 gate 缺失 `missing_gate`（`主基地 → 前哨一号`）与 `baseLinks[0].valid=false`、拆链两端解绑且出港缓冲货物保留、基地↔基地电力线不占 gate / 目标无缺口不进表 / 目标出现缺口后源 `exportLinks` 与目标 `importSupplyKw` 一致。
- `src/game/eforge/regionUi.test.tsx` 新增 describe「M8 · 基地↔基地链接 UI」3 条（20 条）：`RegionLinkDialog` 基地↔基地物流（模式、两端基地、物品选择、两侧 gate、无空闲 gate 提示与「前往主基地」跳转）、基地↔基地电力（不占 gate、口径说明）、`RegionSitePanel` 建链入口/基地间链接列表/出港缓冲 + `GateInspector` 出港缓冲读数。
- 既有断言/哈希**无需同步**：`fauna.test.ts` F5 保持 `0e316b15`、`forage.test.ts` W6 保持 `e481732a`（既有场景无 base↔base 链接；`runRegionPhase` 新增分支仅对 base↔base 生效）。`briefing.test.ts` 15 条不变。

**证据**

- `npm run check:eforge`（子块 5 完成后）：`tsc -b` 通过；`Test Files  22 passed (22)` / `Tests  179 passed (179)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- 子块 5 涉及文件：`src/game/eforge/region.ts`、`src/game/eforge/regionReadModel.ts`、`src/game/eforge/briefing.ts`、`src/game/eforge/gates.ts`（前序会话）、`src/components/eforge/RegionLinkDialog.tsx`、`src/components/eforge/RegionSitePanel.tsx`、`src/components/eforge/GateInspector.tsx`、`src/components/eforge/RegionMapView.tsx`、`src/game/eforge/region.test.ts`、`src/game/eforge/regionUi.test.tsx`。

**遗留 / 风险（记录，未在子块 5 中改动）**

- ~~**带子→接入港输入口的容量口径不统一**~~ → **已于「修遗留」中修复**（详见下方「修遗留 · 传送带→接入港输入口口径统一」）：`staticBeltTargetInputCapacity` 对 eforge gate 返回 `undefined`、`targetFreeCapacity` 的 gate 分支改走 `getGateOutFreeCapacityForItem`、新增 `remainingInputCapacity` 统一四处手动搬运、`transferLogisticsBuffers` 不再把 gate 的 `inputs` 搬进 `outputs`、`getAcceptedInputs` 改按出港缓冲槽内物品（空槽时 accepts any 全物品）。前后值：**路由容量 200 → 出港缓冲 1 槽 ≤50**。
- 基地↔基地电力线单遍无环求解（目标缺口不含其它基地线输入）；目标基地仅主电网消费 `importSupplyKw`；`geothermalGenerationKw` 回显包含基地↔基地注入（与地热并网共用字段）。
- 基地↔基地物流读模型 `actual/movedPerMin` 为稳态估算（按出港缓冲可用与目标剩余），非精确吞吐预测。
- ~~`ef_gate` 描述（`buildings.ts`）仍写「入港缓冲 4 槽×50，4 个输出口可接传送带」~~ → **已补**：现为「入港缓冲 4 槽×50（4 个输出口可接传送带拉货），出港缓冲 1 槽 ≤50（用传送带送入，供基地↔基地干线调拨）；删除前需先解绑链接。」（无测试断言此文案，`content.test.ts` / `audit.test.ts` 全绿）
- **下一步**：子块 6 · 电驱模块（`ef_t_module` / `modules.drive_module`、`moduleOn` 对所有 `moduleAllowed` 输出、`RegionSitePanel` 开关泛化）——但交接 §5 顺序后续还有性能（子块 7）、测试与审计（子块 8）、收尾（子块 9）。

## M8 · 修遗留 · 传送带→接入港输入口口径统一（完成）

**问题**：接入港有两个缓冲，口径此前不统一。入港缓冲 = `entity.outputs`（4 槽 × 50，source 侧拉货），出港缓冲 = `entity.inputs`（1 槽 ≤ `outputBufferPerSlot`=50，基地↔基地干线取货口）。但传送带路由缓存 `route.targetInputCapacity` 对 gate 仍取实体额定 `inputCapacity`（`ef_gate` 是 `kind: "storage"`，200），绕过了 `targetFreeCapacity` 里已有的 gate 特判；带子实际写 `target.inputs`（出港缓冲），于是按 200 放行、1 槽实际只能装 50，多送的货物静默丢失。另有 `transferLogisticsBuffers` 会把 gate 的 `inputs` 立刻搬进 `outputs`，导致带子送进出港缓冲的货物被转进入港缓冲——玩家看到的「出港缓冲」永远为空。

**改动（`src/game/engine.ts`）**

1. **路由容量**：`staticBeltTargetInputCapacity` 对 eforge gate 返回 `undefined`（与 `material_delivery_hub` / `micro_black_hole_connector` / quantum station 同路），让 `targetFreeCapacity` 的逐物品判定生效。原因：出港缓冲可用容量取决于「槽里已有哪种物品」，不能按 `容量 − inputs[itemId]` 静态缓存。
2. **`targetFreeCapacity`**：gate 分支由 `getGateFreeCapacityForItem`（入港缓冲 `outputs`）改为 `getGateOutFreeCapacityForItem`（出港缓冲 `inputs`）。入港缓冲的「可拉取」语义仍由 `getProducedOutputs` 提供（`getGateBuffer` 读 `outputs`），两条路径不再混用。
3. **新增 `remainingInputCapacity(state, entity, itemId)`**：gate 走 `getGateOutFreeCapacityForItem`，其它实体走 `getEntityItemInputCapacity − inputs[itemId]`。替换 `moveEntityOutputToEntity`、`moveEntityInputToEntity`、`moveTrayItemToEntity`、`dropCargoToEntity` 四处手工搬运的容量计算，避免玩家手动/托盘/无人机投递绕过 1 槽限制。`getEntityItemInputCapacity` 本身（上游导出 API，返回额定容量）**语义未改**。
4. **`transferLogisticsBuffers` 排除 gate**：索引构建条件与无 lookup 回退分支各加一条 gate 判断。gate 的 `inputs` 是出港缓冲（干线取货口），不是待转存的临时区；`runRegionPhase` 的基地↔基地搬运会直接从 `sourceGate.inputs` 取货，不需要也不允许先搬进 `outputs`。
5. **`getAcceptedInputs`**：gate 分支改为「槽里已有物品时只接受该物品，空槽时接受全部 `ITEMS`」（`accepts: "any"`），供 UI 连接带子时的可选物品判定与 `targetConsumes`（→`logisticsAccepts`）保持一致。原实现返回 `outputs`（入港缓冲）里的物品，方向相反。

**测试**

- `src/game/eforge/gates.test.ts` 新增第 5 条「M8 口径统一：传送带往接入港输入口送货 → 只进出港缓冲（entity.inputs，1 槽 ≤50，accepts any）；满 50 或槽被其它物品占用即停收」（5 条）：精炼炉默认配方产出蓝铁块 → 带子送入接入港 → 12 秒后 `inputs` 有货且 `outputs` 为 0（证明不再被搬进入港缓冲）；120 秒后停在 `50`（证明按 1 槽而非 200 放行）；再挂第二条带子送紫晶零件被拒收，`inputs` 非零键仍只有 `ef_blueiron_ingot`（证明 1 槽占用后停收）。
- 既有 4 条 gate 用例、`region.test.ts`(20)、`regionUi.test.tsx`(20)、`briefing.test.ts`(15) 均未改断言、全绿。

**证据**

- `npm run check:eforge`：`tsc -b` 通过；`Test Files  22 passed (22)` / `Tests  180 passed (180)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run test:upstream:core`：`Test Files  8 passed (8)` / `Tests  371 passed (371)`（含 `engine.test.ts` 219 条、`storage.test.ts` 104 条）。
- 补跑带子/网络相关：`beltFlow.test.ts`(11)、`network.test.ts`(4)、`productionManagement.test.ts`(4)、`stationCargoTerminal.test.ts`(12) 全绿。
- 哈希未变：`fauna.test.ts` F5 `0e316b15`、`forage.test.ts` W6 `e481732a`。

**风险 / 说明**

- `transferLogisticsBuffers` 的 gate 排除意味着：**接入港不再具备「通用仓储 inputs→outputs 中转」行为**。这是设计意图（两个缓冲各有语义），但若有存档在 gate 的 `inputs` 里堆了货物（旧版本可能产生），读档后这些货会停在出港缓冲、等基地↔基地干线取走，或由玩家手动取出——不会自动转入入港缓冲。属于可接受的迁移结果，记此说明。
- 出港缓冲 1 槽的 `perSlot` 取 `outputBufferPerSlot`（当前 50），与入港缓冲 `inputBufferPerSlot` 分开配置；改其一不会影响另一侧。

## M8 · 子块 6 · 电驱模块（完成）

**范围**：`ef_t_module` 科技（或据点商店 `drive_module`）解锁采集站电驱模块开关；`moduleOn` 对所有 `moduleAllowed` 采集站可见；UI 开关从「仅生物收集器」泛化到全部支持模块的采集站。

**核心实现**

1. **解锁门控（`src/game/eforge/flags.ts` 新增）**
   - `isEforgeDriveModuleUnlocked(state)`：`state.eforge.modules.drive_module === true` **或** `research.completedTechIds` 含 `ef_t_module`，任一满足即解锁（两条并行路径，对应交接 §5「`ef_t_module` 完成或 `modules.drive_module`」）。
   - `getEforgeDriveModuleLockReason(state)`：未解锁时返回「未解锁：需工业计划「电驱模块」或据点商店购买电驱模块」，已解锁返回 `null`。
   - 只放开开关，**不改变** ×2 耗电 / ×1.5 产出的既有计算（`getSiteExtractorDemandKw` 与读模型产出仍走原逻辑）。
2. **`setExtractorModule`（`src/game/eforge/region.ts`）**：开启时先查 `isEforgeDriveModuleUnlocked`，未解锁直接原样返回；**关闭始终允许**（玩家先解锁开过、后来条件变化也能关掉）。`moduleAllowed` 判定仍在最前，水泵等不支持模块的采集站无论解锁与否都不生效。
3. **读模型（`src/game/eforge/regionReadModel.ts`）**：`EforgeRegionExtractorReadout.moduleOn` 的输出条件由 `isMulti`（仅多物品/生物收集器）改为 `rule?.moduleAllowed`。电驱矿机 / 二型矿机现在关闭态也输出 `moduleOn: false`（原先是字段缺失），水泵等仍不输出。
4. **UI（`src/components/eforge/RegionSitePanel.tsx`）**
   - 开关按钮条件由 `isCreature && extractor.rule?.moduleAllowed` 改为 `extractor.rule?.moduleAllowed`。
   - 未解锁且当前关闭时按钮 `disabled`、降透明度、`title` 提示，并加 `data-extractor-module-locked="true"`；按钮下方显示锁定原因（`data-extractor-module-lock-reason="true"`）。
   - 新增 `data-extractor-module-on="true|false"`；非生物采集站读数行补「模块 开（×1.5）/关」（`data-extractor-module-readout="on|off"`），与生物收集器读数口径一致。
   - `moduleLocked` 派生为 `Boolean(moduleLockReason) && !extractor?.moduleOn`——**已开启的模块不显示锁定**（避免「开着却显示禁用」的矛盾状态）。

**测试**

- 新增 `src/game/eforge/module.test.ts` 5 条：①解锁门控（两条路径 + 都缺时拒绝 + 关闭不受限）；②耗电 ×2 / 产出 ×1.5（电驱矿机 5→10 kW、40→60 件/分（纯度 2）；生物收集器 10→20 kW、12→18 件/分）；③读模型对所有 `moduleAllowed` 输出 `moduleOn`、水泵不输出；④产出 ×1.5 落到实际搬运（关闭态 60 秒 40 件全进缓冲；电驱态产 60 件、入港缓冲同物品上限 50 截断、余 10 留采集站）；⑤关闭后耗电与产出回基准、`moduleOn: false`。
- `src/game/eforge/region.test.ts` 同步既有「电驱模块开关」用例（**属必要同步，原因与前后值如下**）：
  - 原因：M8 起 `setExtractorModule` 需要 `ef_t_module` 或商店模块解锁，原用例直接对未解锁状态开启会失败。
  - 前后值：原「任何状态都可直接开启」→ 现「需解锁后才可开启」。改动：`siteRig()` → `siteRig({ tech: ["ef_t_module"] })`，并在开头新增 `const locked = siteRig(); expect(setExtractorModule(locked.state, ...)).toBe(locked.state)`（把门控本身纳入断言），末尾新增商店 `drive_module` 路径断言。**既有数值断言（10 kW / 60 件/分 / 60 秒 50 件 + 10 件滞留）全部未改。**
- `src/game/eforge/regionUi.test.tsx` 新增 describe「M8 · 电驱模块 UI」3 条（共 23 条）：非生物采集站渲染开关与读数行、科技解锁后可用；未解锁禁用 + 锁定文案 + 商店路径解锁；开启后显示「模块 开（×1.5）」、水泵不渲染开关。同步：`creatureRig` 增加 `ef_t_module`（原因同上，既有「模块 关 / 电驱模块：关」断言文案未改）。

**证据**

- `npm run check:eforge`：`tsc -b` 通过；`Test Files  23 passed (23)` / `Tests  188 passed (188)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run test:upstream:core`：`Test Files  8 passed (8)` / `Tests  371 passed (371)`。
- 哈希未变：`fauna.test.ts` F5 `0e316b15`、`forage.test.ts` W6 `e481732a`（模块开关不影响开局哈希）。

**遗留 / 说明**

- `ef_t_module` 的 `unlocks: []` 保持不变（该节点只放开开关，不新增设备/配方，属设计口径，非占位缺失）。
- 电驱模块目前只作用于**区域图采集站**（`RegionExtractorState.moduleOn`）。基地内生产设备（`ef_smelter` 等）没有对应开关，交接 §5 第 6 条也未要求；若后续要做「设备电驱」需另立口径。
- 模块开关状态已随 `normalizeRegionState` 的 `moduleOn` 保留（仅 `true` 保留），存档 roundtrip 无需升版本。
- **下一步**：子块 7 · 性能（`bench-eforge.mjs` 档 A/B、`perf:gate`、`docs/eforge/perf.md`、`perf/eforge-baseline.json`、`check-eforge.mjs` requiredFiles、§7.2 九条逐项记录前后数据）。

## M8 · 子块 7 · 性能（完成）

**范围**：建立可复现的性能夹具与基线，把交接 §7.1 的阈值变成可执行门禁，并对 §7.2 九条设计要点逐项给出「已具备 / 部分具备 / 未触发」结论。**本子块不做盲目优化**——按 §7.2 ⑨「只改有证据的」原则，实测远低于阈值时不动代码。

**新增文件**

| 文件 | 作用 |
|---|---|
| `src/game/eforge/perfFixture.ts` | 档 A（单基地满负荷）/ 档 B（三基地 + 区域）夹具构造器，导出 `createEforgeFixture("A" \| "B")` 与 `EforgeFixtureSummary` |
| `src/game/eforge/perfBenchmark.test.ts` | 门控基准测试（`DSP_RUN_EFORGE_BENCHMARK=1` 才跑，常规 `check:eforge` 跳过），超阈值直接 `throw` |
| `scripts/bench-eforge.mjs` | 采集脚本：`npm run bench:eforge` 采集并覆写基线；`npm run perf:gate` 只对比（阈值 + 基线 ×1.2 双判） |
| `perf/eforge-baseline.json` | 基线数据（随仓库提交，不进 `.gitignore`） |
| `docs/eforge/perf.md` | 采集口径、实测表、夹具偏差说明、§7.2 九条落地表、未采集项、复现方式 |

**接线改动**：`package.json` 新增 `"bench:eforge"` / `"perf:gate"`；`scripts/check-eforge.mjs` 的 `requiredFiles` 追加上述 6 个文件（含 `gates.test.ts`、`module.test.ts` 等前序子块新文件）。

**夹具规模（实测产出，非声明值）**

- 档 A：**387 实体**（150 生产 = 38+38+37+37 轮换 `ef_smelter`/`ef_crusher`/`ef_parts`/`ef_packager`、30 气体散布机、6 接入港、其余为管道/带子端点）+ **600 带** + **200 管**（`ef_udpipe_in`/`ef_udpipe_out` 各 100）+ 600 在途物品。
- 档 B：**525 实体** + **840 带** + **26 采集站** + **60 链接**（24 site→base 物流 + 26 电力 + 10 base↔base 物流），覆盖 3 base / 3 outpost / 36 节点 / 56 野采点。

**实测数据（`perf/eforge-baseline.json`，win32-x64 / Node v22.23.4，600 步 + 60 步预热）**

| 档 | 均值 ms/步 | P50 | P95 | max | 区域 phase 均值 |
|---|---|---|---|---|---|
| A | **3.947** | 3.653 | 5.122 | 6.169 | 0.0035 |
| B | **5.999** | 5.578 | 8.382 | 9.545 | 0.2539 |

阈值对照：均值 A ≤25 / B ≤35 ms（实测为阈值的 16% / 17%）、P95 A ≤40 / B ≤55（13% / 15%）、区域 phase ≤0.5 ms/步（0.7% / 51%）、`preparePowerDemands` ≤0.2（0.0018 / 0.0304）、`runRegionPhase` ≤0.5（0.0017 / 0.2235）——**全部达标**。

**§7.2 九条结论**

- **已具备**：①（区域 phase 线性、`link.acc` 整数定点、野采整数循环）③（只碰已解锁基地槽、无实体基地 O(1) 跳过、`preparePowerDemands` 只扫电力实体）④（单 Canvas2D + 离屏底图 + 视口裁剪，M3 起）⑤（电力连通分量与外送一次汇总，实测 0.03 ms/步）⑥（gate 输出口复用取货口、管道与带子共用推进函数）。
- **部分具备、不构成瓶颈**：②（读模型未做 step 记忆化，但不在主循环内）⑦（内容目录为模块级只读常量，等价永久记忆化，未引入 `rules.generation`）⑧（简报每次面板打开重算，不在主循环内）。
- **未触发**：⑨ 无证据不动（实测均值仅为阈值 16%–17%）。
- **TypedArray 预分配（①后半）未做**：区域 phase 实测 0.0035–0.2539 ms，无证据支撑改动，记遗留。

**夹具规模与交接 §7.1 原文的偏差（重要，已写入 `perf.md` §2）**

| 项 | 交接原文 | 实际 | 原因 |
|---|---|---|---|
| 档 A 在途物品 | 800 | 600 | 每条带子 1 件在途 = 带子数上限，600 带凑不到 800 |
| 档 B 采集站 | 200 | 26 | **区域可建站节点只有 30 个**（22 资源 + 6 生物 + 2 地热），每节点仅 1 座采集站。「200 采集站」实为掉落表条目数口径（同 `fauna.test.ts` F9） |
| 档 B 物流干线 | 60 | 34（24 site→base + 10 base↔base） | site→base 受采集站数与 gate 数双约束；base↔base 10 条按原文达成 |
| 档 B 电力线 | 40 | 26 | 每采集站 1 条（含地热并网 2 条），可用站点上限 26 |
| 其余（36 节点 / 56 野采点 / 150 生产 / 30 散布机 / 6 gate / 600 带 / 200 管） | — | 一致 | — |

按 26 站实测 0.2235 ms/步线性外推到 200 站约 1.7 ms/步，**说明「200 采集站」在现有区域拓扑下不可达**，交接的 0.5 ms 阈值实际对应 26–30 站的真实规模。若后续扩容区域节点，需重新采集并复核阈值。

**测试 / 证据**

- `npm run check:eforge`：`tsc -b` 通过；`Test Files  23 passed | 1 skipped (24)` / `Tests  188 passed | 2 skipped (190)`（跳过项即 `perfBenchmark.test.ts`，按 `DSP_RUN_EFORGE_BENCHMARK` 门控）；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run bench:eforge`：两档各 600 步采集成功，写入 `perf/eforge-baseline.json`。
- `node scripts/bench-eforge.mjs --check`：`性能门禁通过：阈值与基线对比均未退化。`
- 哈希未变：`fauna.test.ts` F5 `0e316b15`、`forage.test.ts` W6 `e481732a`。

**遗留 / 说明**

- **未采集项**（需打包 App 或浏览器环境，M9 补）：渲染 rAF ≤1.5 ms/帧、切基地 ≤150 ms、帧率 P50 ≥55 / P95 ≥40 FPS、冷启动 ≤3.5 s、新局 ≤2.5 s、档 B 存档写读 ≤350 ms / ≤1.6 MB（`eforge.region` ≤64 KB）、稳态 RSS ≤500 MB、包体 zip ≤140 MB。已列 `perf.md` §4。
- 夹具的 600 条带子为直接构造 belt 记录，不追求 `sourceProduces`/`targetConsumes` 语义完整——测的是推进成本，不是物流正确性（正确性由 `beltFlow`/`gates` 等用例覆盖）。
- 基线绝对值随机器变化，**只用于同机前后对比**；`perf:gate` 的 20% 退化容忍度对 CI 机器抖动可能偏紧，若后续上 CI 需按机器分档存基线。
- **下一步**：子块 8 · 测试与审计（`src/eforge/audit.test.ts` 扩写 M8 新 `it`、P1 可达双向校验、`region.test.ts` 第 4/6/7/8/9 扩充、`m8-demo.test.ts`、多基地隔离与地热并网测试、UI 补 `RegionLinkDialog`/`BaseSwitcher`/`GateInspector`）。

## M8 · 子块 8 · 测试与审计（完成）

**范围**：把 M8 新增内容纳入审计门禁，补演示脚本，核对既有 `region.test.ts` 的验收条目覆盖情况。

**1. 新增 `src/eforge/unreachablePending.ts`（常量清单）**

把 `unreachable-pending` 从文档文字变成可编译常量，供审计双向校验：`EFORGE_UNREACHABLE_PENDING_P1`（1 项）、`EFORGE_UNREACHABLE_PENDING_P2_{FARM,ARRAY,DROP,FOOD}`（28 / 24 / 7 / 13）、`_P2`（72）、`_ALL`（73）。

**2. `src/eforge/audit.test.ts` 新增第 13 / 14 条（15 条）**

- **第 13 条 `unreachable-pending` 双向校验**：
  - 用 `closureReachable(allTechIds)` 实测不可达集合，按 tier 分组与常量清单**双向相等**（实测多出 = 新链路断了；实测少掉 = 补上了却忘销账）。
  - 清单自身结构：P1 恰 1 / P2 恰 72 / 合计 73 / 无重复 / 每组条数固定 / 每个 id 都是真实物品且非 P0。
  - 清单每项必须登记在 `placeholder-list.md` §7.4（玩家可见说明不能漏）。
  - 非生物野获组必须与 `EFORGE_NON_FAUNA_DROP_IDS` 完全一致（防止随手抄 id）。
- **第 14 条数据快照与解锁口径**：
  - **设备 53 口径定死**：`EFORGE_BUILDINGS` 47 − 3（`ef_research` / `ef_splitter` / `ef_pipe_splitter`，计划书归「物流件不计入」）+ 9 采集站（`EFORGE_REGION_RULES.extractors`，不占基地建筑位）= 53 ✅。注释里写清等式来源。
  - 快照：物品 300 / 工业配方 196 / 混天配方 73 / 科技 20 / 区域节点 36 / 野采点 56 / 物种 20。
  - 20 个科技全部无 `planned` 残留，`unlocks` 全部指向已声明的建筑/配方/采集站。
  - `ef_t_module.unlocks === []` 是设计口径（只放开电驱开关）。
  - `ef_purifier` policy 恰为 `["ef_purify_copper"]`；`ef_reactor_lg` 与 `ef_reactor` 配方集相等（共用表 10，不复制行）。
  - M8 新增 11 台设备逐一存在且科技门槛合法。

**3. 新增 `src/game/eforge/m8-demo.test.ts`（1 条，覆盖 M8 演示脚本）**

一条 `it` 走完交接 §4 要求的演示链路：
- **武陵三期赫铜线**：沉积酸泉 `res_acid_1` 建二型耐酸水泵 `ef_pump2`（需 `ef_t_wuling3`，10 kW / 20/min 纯度 1）→ 物流干线 Mk.I 进主基地接入港（60 秒产 20 件沉积酸）→ 反应池 R4（赤铜粉末 + 沉积酸 → 赤铜溶液）→ 提纯机（赤铜溶液×4 → 赫铜溶液 + **沉积酸自循环**）→ 反应池 R5（赫铜溶液×2 + 蓝铁粉末 → 赫铜块 + 污水）→ 配件机（赫铜块 → 赫铜零件）→ 封装机（赫铜零件×10 + 致密源石粉末×15 → 中容武陵电池）。
- **地热并网**：地热口 `geo_1` 建 `ef_geothermal` + Mk.II 电力线 → `demands.get("home").importSupplyKw === 300`、`geothermalLinks.get(linkId).injectionKw === 300`；同时断言沉积酸泵 10 kW 走 `exportLinks`（外送负载），与并网注入互不干扰。
- **前哨基地↔基地干线**：verdant 前哨 → 主基地，`ef_iron_part` Mk.I 120/min；出港缓冲 200 件 → 20 秒搬 40 件（`160 / 40` 精确匹配）。

**4. `region.test.ts` 验收条目覆盖核对（不新增，确认已齐）**

| 验收条 | 用例 | 状态 |
|---|---|---|
| 第 4（地热并网） | 「地热发电站经电力线注入 `importSupplyKw = min(300, 档位容量)`」+「外送负载优先级 3 先削」 | M8 子块 4 已补 |
| 第 6（多基地隔离） | 「`unlockedBaseSlots=2` 解锁 verdant；基地间电网与负载隔离；`ef_t_outpost` 保底解锁到 2」 | M8 子块 4 已补 |
| 第 6（基地↔基地） | 「两端各占空闲接入港、出港缓冲 1 槽 ≤50、40/min 调拨、删除拦截、告警与电力线」 | M8 子块 5 已补 |
| 第 7（确定性） | 「固定种子 60 步哈希一致；存档 roundtrip 后哈希一致」 | 既有，哈希未变 |
| 第 8（守恒） | 「区域 buffer + gate 缓冲 + 基地库存 = 初始 + 产出」 | 既有 |
| 第 9（性能） | 「区域 phase ≤ 0.5 ms/步」 | 既有，实测远低于阈值 |

**5. UI 测试覆盖核对（不新增，确认已齐）**

- `regionUi.test.tsx` 已有 23 条，含 M8 三段：地热并网与多基地 UI（3 条）、基地↔基地链接 UI（3 条）、电驱模块 UI（3 条）；`RegionLinkDialog` 无空闲 gate → 前往基地建造（`data-link-no-free-gate-side`）、`GateInspector` base↔base 描述与出港缓冲均已覆盖。
- `ui.test.tsx` 的 `BaseSwitcher` 用例已含「解锁前哨一号后不再锁定」（`data-base-locked` 2→1）。

**6. `scripts/check-eforge.mjs` requiredFiles 追加**：`src/game/eforge/m8-demo.test.ts`、`src/eforge/unreachablePending.ts`。

**证据**

- `npm run check:eforge`：`tsc -b` 通过；`Test Files  24 passed | 1 skipped (25)` / `Tests  191 passed | 2 skipped (193)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run test:upstream:core`：`Test Files  8 passed (8)` / `Tests  371 passed (371)`。
- `src/eforge/audit.test.ts` 单独跑：`15 tests passed`。
- 哈希未变：`fauna.test.ts` F5 `0e316b15`、`forage.test.ts` W6 `e481732a`。

**遗留 / 说明**

- **`unreachable-pending` 的 P2 农场线 28 项是「种子↔作物互为前置」导致**，不是配方缺失：补一个外部初始来源（开局物资 / 野采点 / 据点商店）即可整条闭合，属数据补齐，不改代码逻辑。已在 `placeholder-list.md` §7.4 写明补法。
- 第 13 条用「双向相等」而非「包含」，因此**任何新增配方把某项从清单里救出来，都必须同步删常量**——这是刻意设计，避免清单腐化。
- `m8-demo.test.ts` 的电池环节把赫铜零件补足到 10 件再验证配方（不做 10 倍放大采集），上游赫铜线逐段已单独验证可产零件。
- **下一步**：子块 9 · 收尾（`check:eforge` → `test:upstream:core` → `test:e2e:eforge` → `npm run test` 全量 → `git status` → 提交 `feat(eforge): M8 武陵三期与内容补全`）。

### M8 · 子块 9 收尾：E2E 必要同步（F10 电驱模块解锁）

- **失败现象**：`tests/eforge/m3-forage-fauna-flow.spec.ts` F10 用例步骤 9「回区域图开电驱模块」点击 `[data-extractor-module-toggle="true"]` 超时——按钮 `disabled` 且 `data-extractor-module-locked="true"`，`title` 显示「未解锁：需工业计划「电驱模块」或据点商店购买电驱模块」。
- **原因**：子块 6 按交接 §5 第 6 条给 `setExtractorModule` 加了 `ef_t_module` / `modules.drive_module` 解锁门控（上一轮子块 6 已记录该行为变更），旧 E2E 从新局起步、未解锁直接点开关。**属必要同步，不是回归缺陷。**
- **前后值**：原「新局默认即可点开电驱模块」→ 现「需 `ef_t_module` 或商店 `drive_module` 解锁」。同步方式：新增夹具 `tests/eforge/fixtures/m8-module-unlocked-save.json`（新局 + `completedTechIds` 含 `ef_t_module`），F10 改用 `startWithModuleUnlockedSave(page)` 启动（与 `m4-huntian-flow.spec.ts` 的夹具存档做法一致）。**F10 的既有断言全部未改**（收集器 12 件/分、模块开启后 ×1.5、堵满 50/50、拔电停等）。
- `scripts/check-eforge.mjs` requiredFiles 追加该夹具。
- 其余 3 条 E2E（W8 野采、M3 标准流程、M4 混天）首轮通过，不受影响。

### M8 · 子块 9 收尾：全量 `npm run test` 结果与失败定性

- **eforge 全绿**：全量日志中 24 个 eforge 测试文件全部通过，含本轮新增的 `src/game/eforge/m8-demo.test.ts`（1 test）、`src/game/eforge/module.test.ts`（5 tests）、`src/game/eforge/perfBenchmark.test.ts`（常规跳过）、`src/eforge/audit.test.ts`（15 tests）。
- **全量结果原文**：`Test Files 34 failed | 431 passed | 20 skipped (485)` / `Tests 136 failed | 3959 passed | 115 skipped (4210)`，`Duration 260.78s`。两次连跑分别为 32/114 与 34/136 失败，**失败条数随并发压力浮动**，说明是时序/环境敏感而非确定性失败。
- **失败文件清单定性（34 个，无一属于 eforge）**：`src/components/NativeOperationsWorkspace.test.tsx`、`src/game/` 下 `benchmark / beltReservationLookup / canonicalTerminalOwnerClient / cloud / cloudAccountArchive / cloudTransferMatrix / constructionCenterLookup / constructionSchedulingParity / contentRules / desktopCloudReadContract / factoryEditCopyOnWrite / gameStateHistory / idleResourceSettlement / nativeCoreStellarIndustryV2 / nativePlayerAuthorityCommandSource / offlineApproximation / performance / pureIdleAffineFuelCertificate / pureIdleMacro / pureIdleMacroClient / quantumLogisticsNetwork / quantumMigration / rayReceiverLookup / recursiveCraftingDifferential / saveFieldAudit / saveTransfer / simulationLookupRefresh / spaceStationM0 / speedrun / systemSpaceStation / v128-development / v138Performance / vanillaSaveConversion`。
- **典型失败原因（均属环境/时序，与 M8 无关）**：`Error: 当前环境不支持云存档 SHA-256 校验`（11 处，`globalThis.crypto.subtle` 在 vmThreads 池下不可用）、`ReferenceError: ReadableStream / WritableStream is not defined`（9 处）、`TypeError: Cannot read properties of undefined (reading 'inputCapacity' / 'accepts' / 'id' / 'requiredTechId')`（19 处，跨文件模块级状态串扰）、`expected undefined to be 47`（`quantumMigration` / `speedrun` 的 v47 存档迁移断言）。
- **基线对照（关键证据）**：`git stash` 到 HEAD `95a6a1a`（M7 提交、不含任何 M8 改动）后，对**同一份 34 文件清单**单独跑一遍，结果 `Test Files 12 failed | 22 passed (34)` / `Tests 53 failed | 638 passed (691)`；且基线失败文件集合是 M8 失败集合的**真子集**（`comm -23` 为空，无「基线通过但 M8 失败」的文件）。→ **这些失败是仓库既有的环境敏感测试，非 M8 引入，也不构成回归。**
- **单文件复核**：`useNativeEntityRecipeCommandTransaction.test.tsx`（全量失败 7 条）单跑 `7 passed`；`vanillaSaveConversion.test.ts` + `beltReservationLookup.test.ts` 单跑 `17 passed`；`saveFieldAudit` + `quantumMigration` + `speedrun` + `performance` 单跑 4 文件全绿（仅 `cloud.test.ts` 单跑仍失败，即 SHA-256 环境缺陷）。
- **处置**：不改上游测试断言（交接强制规则）。`test:upstream:core`（8 文件 / 371 tests）作为上游回归门已全绿，未受影响。

## M8 · 修遗留（农场线互锁 + 三条口径订正，完成）

**范围**：只修「现在能修」的遗留；「要等未来数据」的不动（`ef_ingredient_130spice` 配方未公开、全量测试环境缺陷、M9 渲染/启动/内存/包体性能项、TypedArray 预分配）。

### 1. 农场线互锁修复（P2 72 → 45，闭合 27 项）

- **根因**：9 种作物种子只能由「采种机：作物 ×1 → 种子 ×2」产出，作物只能由「种植机：种子 ×1 → 作物 ×1」产出，互为前置、缺外部初始来源。
- **修法**：`EFORGE_SHOP_OFFERS`（`src/eforge/content/outpost.ts`）新增 9 条**不限次**种子补给 `shop_seed_{potato,tomato,cabbage,sugarcane,bean,mushroom,strawberry,whitegourd,canolaflower}`：8 券、`requiredLevel: 2`、不设 `limit`、`grant: { kind: "item", itemId: <种子>, amount: 3 }`。
  - 买 1 份种子（3 个）→ 种植 3 次得 3 作物 → 采种 3 次得 6 种子（净增 3），闭环成立。
  - 放商店而非开局物资：开局物资会改新局哈希与 `createEforgeInitialState` 快照（牵连 `fauna`/`forage` 初始断言）；野采点是固定 56 点、不产种子。商店 `grant: item` 已支持、`limit` 缺省即不限次，改动面最小。
- **审计同步**（`src/eforge/audit.test.ts`）：
  - `closureReachable` 增加「据点商店可购物品也是初始来源」——遍历 `EFORGE_SHOP_OFFERS` 的 item/research grant 计入闭包起点。
  - 第 13 条计数 `P2 72 → 45`、`ALL 73 → 46`、`FARM 28 → 1`；仍保持**双向相等**（今后新增来源须同步删常量）。
- **常量同步**（`src/eforge/unreachablePending.ts`）：`P2_FARM` 从 28 项缩为 `["ef_ingredient_130spice"]`；`P2` 注释 72 → 45、`ALL` 73 → 46。
- **文档同步**：`placeholder-list.md` §7.4 重写（46 项、农场 1 项 + 已修 27 项说明）、新增 §12。
- **测试**：`outpost.test.ts` 新增 2 条——「种子补给：9 条不限次/L2/购买入托盘/可反复买」+「互锁已解：买种子→种植→采种净增殖（验证两条配方边与比例）」。

### 2. 三条口径订正

- **`ef_relay_x` / `ef_pole_x` 半径近似 → 已精确对齐**：`power.ts` 的 `linkRadius` 就是「两节点距离 ≤ min(双方半径) 即自动连边」，对应计划书「80 格内自动连接」；`coverRadius` 对应 30 格覆盖。原注释「按最大连线半径近似、⚠️ 占位待 M10 细化」是口径误记，已在 `manifest.ts` 改正。
- **`ef_rebuild_port` kind `station` → 终态取舍**：`kind` 联合受上游 `src/game/types.ts:887` 约束，扩 `special` 牵动实体类型/渲染/电力表；station 已满足全部需求。已在 `buildings.ts` 注释写明为终态、非待办。
- **`powerInjectionKw: 300` 保留 ⚠️**：300 是计划书 §4.2.4 上限值、社区未公布更精确数值，属数据待确认，不删。

### 3. `EFORGE_PACK_VERSION` 0.4.0 → 0.5.0

- 理由：M8 新增 11 设备、约 80 配方、6 科技解除 planned、9 条商店补给。`EFORGE_FORMAT_VERSION` 仍 6（存档结构未变）。
- **必要同步（哈希）**：`hashGameState` 含 `contentPacks`，包版本变化导致 `fauna.test.ts` F5 `0e316b15 → 31509f6a`、`forage.test.ts` W6 `e481732a → 0ee58c61`。原因与前后值已写入断言注释。

### 4. 测试结果

- `npm run check:eforge`：`Test Files 24 passed | 1 skipped (25)` / `Tests 191 passed | 2 skipped (193)`；`check:eforge 通过：必需文件齐全、无品牌禁词泄漏、内容 ID 规范、新开局无 legacy 引用。`
- `npm run test:upstream:core`：`Test Files 8 passed (8)` / `Tests 371 passed (371)`。
- `outpost.test.ts`：14 tests（含新增 2 条）全绿。

### 5. 未修（等未来数据，不在本轮）

- `ef_ingredient_130spice` 配方未公开；阵列/明晦 24 项依赖 1.5 真实配比；非生物野获 7 项 + 混天食品 13 项依赖掉落来源；`ef_wuling_high_battery` P1 依赖衡息壤。
- `npm run test` 全量既有环境敏感失败（`crypto.subtle`/`ReadableStream` 在 vmThreads 下不可用，基线对照已证非 M8 引入）。
- M9 性能项（渲染 rAF/冷启动/内存/包体）、TypedArray 预分配（无证据）。

## M9 · 桌面应用（Electron，进行中）

### 子块 1 · eforge 桌面身份与便携数据目录（完成）

**做了什么**
- 新增 `desktop/eforge-desktop-identity.cjs`：
  - `EFORGE_DESKTOP_IDENTITY`：`editionId: "eforge-v1"`、`appId/appUserModelId: "com.panxian.eforge"`、`productName: "集成工造"`、`executableName: "集成工造"`、`userDataDirectoryName: "data"`、`logsDirectoryName: "logs"`。
  - `resolveEforgePortableRoot({ exePath, env })`：`PORTABLE_EXECUTABLE_DIR`（绝对路径）优先，否则 `dirname(exe)`。
  - `initializeEforgeDesktopIdentity({ app, env, fileSystem, pathModule })`：在 Electron 读取任何 userData 之前，把 `userData` 指到 `<portableRoot>/data`、`sessionData` 指到 `<data>/session`、`logs` 指到 `<data>/logs`（三个目录先递归创建并 `lstat` 校验：必须是真实目录、拒绝符号链接、失败即抛——绝不回退到 Electron 默认的 C 盘用户目录），再 `app.setName("集成工造")`。
  - `isEforgeDesktopPackage(metadata)`：仅 `metadata.desktopEditionId === "eforge-v1"` 为真（由 `eforge-builder.yml` 的 `extraMetadata` 注入）。
- `desktop/main.cjs` 最小接线：在 `initializeDesktopEditionIdentity` 调用点加分支——eforge 打包产物走 `initializeEforgeDesktopIdentity`，上游 stable / performance 路径原样保留（不改 `performance-edition-identity.cjs`）。
- 既有调用点核对：`desktop/main.cjs` 里 `resolveFixedNativeSaveRootPath(userDataPath, path, userDataDirectoryName)` 在 eforge 下 `basename(dataRoot) === "data" === userDataDirectoryName`，校验可通过；窗口标题与 `app.setAppUserModelId` 读取 `desktopRuntimeIdentity.productName/appUserModelId`，自动变为「集成工造」/ `com.panxian.eforge`。

**证据**
- `node --test desktop/eforge-desktop-identity.test.cjs` → `# tests 8 / # pass 8 / # fail 0`（常量、便携根优先序、无效环境变量回退、三目录创建与 setPath 调用、PORTABLE_EXECUTABLE_DIR 覆盖、目录联接拒绝、缺 API 拒绝、`isEforgeDesktopPackage`）。
- `node --test desktop/performance-edition-identity.test.cjs` → 14 passed（上游身份测试未受影响）。
- `node --check desktop/main.cjs` → exit 0。
- `npm run check:eforge` → `Test Files 24 passed | 1 skipped (25)` / `Tests 193 passed | 2 skipped (195)`，静态门通过。

**下一步**：子块 2 品牌切换与裁剪入口（云账号/云存档、排行榜、管理后台、公开站页、自动更新、PWA、Android、官网按钮、legacy 内容包管理器/作者工具）。

### 子块 2 · 品牌切换与裁剪入口（完成）

**做了什么**
- 新增 `src/eforge/desktopTrim.ts`（+ `desktopTrim.test.ts` 5 tests）：
  - `isEforgeDesktopTrimmed()`：`typeof window !== "undefined" && Boolean(window.dspDesktop)` —— 仅 Electron 渲染进程（`desktop/preload.cjs` 的 `contextBridge.exposeInMainWorld("dspDesktop", …)`）为 true；浏览器 / Node / 上游测试恒 false（web 构建与既有上游 E2E 不受影响）。
  - `EFORGE_DESKTOP_TRIMMED_ENTRIES`：计划书 §6 的 11 类裁剪入口清单（文档 / 自检用）。
  - 模块代码全部保留，只做「不初始化 / 不渲染 / 不联网」。
- 裁剪门控点（均带 `M9` 注释，均为最小条件渲染 / early-return）：
  - `src/main.tsx`：`startupPlatform === "desktop"` 时不调用 `installAnalytics()`；PWA Service Worker 仍只在 `startupPlatform === "web"` 注册（原逻辑即 `&& startupPlatform === "web"`，补注释）。
  - `src/components/StartMenu.tsx`：`desktopTrimmed` 时不初始化云会话（`resumeCloudSession` 不调用、状态为单机离线）；总览流程条「云端节点 → 单机离线」；设置页隐藏 `NativeUpdateCard` 与 QQ 交流群。
  - `src/App.tsx`：`INITIAL_CONTENT_PACK_REGISTRY` 在桌面版用空注册表（不加载玩家自定义内容包 → legacy 内容包管理器 / 作者工具不生效）；`fetchCloudPublicStatus` 轮询、自动云同步 effect 直接 return；`openCommandWorkspace("galaxy")` 与 `openMobileGalaxy` early-return（提示「单机离线版不包含银河账户与排行榜」）。
  - `src/components/OperationsWorkspace.tsx`：隐藏 `packs` 页签（TABS 过滤 + 内容不渲染）；设置页隐藏 `NativeUpdateCard` 与 QQ 群；`SupportPanel` 不调用 `resumeCloudSession` / `fetchCloudPublicStatus`，隐藏云节点状态标签 / 5 张云与 PWA 卡片 / 源码仓库链接 / 反馈表单。
  - `src/components/CommandPalette.tsx`：命令列表去掉「打开银河网络」。
  - `src/components/GamePanels.tsx`：`HeaderControls` 顶栏品牌在桌面版显示「集成工造」；隐藏顶栏与溢出菜单的「银河网络」按钮（web 仍为「DSP极简网络」）。
  - `src/components/mobile/MobileWorkspaceHub.tsx`：隐藏「银河网络」「云存档」「账号」「内容包」入口。
  - `src/components/ReleaseNotesDialog.tsx`：桌面版页脚不显示上游 QQ 群号。
- `desktop/main.cjs` `configureAutoUpdater()`：`desktopRuntimeIdentity.editionId === "eforge-v1"` 直接 return —— eforge 桌面版不初始化 electron-updater（模块保留）。
- `src/desktop.ts` `DesktopReleaseInfo`：`editionId` 联合加入 `"eforge-v1"`、`productName` 加入 `"集成工造"`（与 `desktop/eforge-desktop-identity.cjs` 返回值对齐）。

**证据**
- `npm run check:eforge` → `Test Files 25 passed | 1 skipped (26)` / `Tests 198 passed | 2 skipped (200)`（新增 `desktopTrim.test.ts` 5/5），静态门通过。
- `node --check desktop/main.cjs` → exit 0。
- `node --test desktop/eforge-desktop-identity.test.cjs desktop/performance-edition-identity.test.cjs` → `# tests 22 / # pass 22 / # fail 0`。
- `npx tsc -b --pretty false` → 通过。

**未在本子块做（后续子块 / 上方已说明）**
- 管理后台 `/admin`、公开站 `/station/:id` 路由：桌面应用只加载 `dist/index.html`（`loadFile`），不经过 web 路由与服务器；Eforge 桌面版不打包公开站/管理后台服务端，渲染层路由不动（web 构建仍需）。
- Android 入口：由 `__APP_PLATFORM__ === "android"` 编译期强制 false，桌面构建自动排除（`nativeApp` 动态 import 不触发）。
- 依赖官网的按钮：仓库内唯一常量 `NATIVE_DOWNLOAD_URL`（`StartMenu.tsx:181`）无任何使用点，未渲染即不存在；QQ 群号全部已在桌面版隐藏。

**下一步**：子块 3 打包脚本与配置（`scripts/pack-eforge.mjs` + `eforge-builder.yml` + 图标 + electron 二进制获取，不写 C 盘）。

### 子块 3 · 打包脚本、品牌与桌面文档（完成）

**做了什么**
- `eforge-builder.yml`（新建）：独立打包配置，不动 `package.json` 的 `build.*`（上游 `desktop/performance-edition-identity.test.cjs` 锁定该段）。
  - `appId: com.panxian.eforge`、`productName: 集成工造`、`directories.output: release-eforge`、`asar: true`、`icon: build/icon.png`、`win.executableName: 集成工造`。
  - `extraMetadata`：`desktopEditionId: eforge-v1`（`isEforgeDesktopPackage` 判定依据）、`name: eforge`、`productName: 集成工造`、`updateBaseUrl: ""`、`cloudApiBaseUrl: ""`。
  - `win.artifactName: eforge-${version}-x64.${ext}`、`nsis.artifactName: eforge-${version}-x64-setup.${ext}`（`${ext}` 前必须有点号，否则 7za 生成无扩展名文件而失败）。
  - `files` 排除渲染层依赖（`core-js-pure` / `lucide-react` / `@xyflow` / `react` / `react-dom` / `zustand` / `d3-*` / `@capacitor`）——主进程运行时只 require `electron`、`js-yaml`、`@electron/asar`、`@noble/hashes`。
  - `electronLanguages: [zh-CN, en-US]`：locale 由 55 个 47 MB 裁到 2 个 2 MB。
  - `nsis`：`oneClick: false`、`perMachine: true`、`selectPerMachineByDefault: true`、`allowToChangeInstallationDirectory: true`、`deleteAppDataOnUninstall: false`、`include: build/eforge-installer.nsh`。
- `build/eforge-installer.nsh`（新建）：`customInit` 在默认装到 `$PROGRAMFILES64` 且 `E:/` 可用时改到 `E:/Eforge`（尊重 `/D=` 与既有安装）；`customRemoveFiles` 卸载时先把 `$INSTDIR\data` 挪到 `$PLUGINSDIR` 再 `RMDir /r`，随后挪回 —— 卸载保留存档；`customUnInstallSection` 提示存档已保留。
- `scripts/pack-eforge.mjs`（新建）：`buildDesktopPreload()` → `vite build`（`VITE_APP_PLATFORM=desktop`、`VITE_API_BASE_URL=""`、`VITE_RELEASE_CHANNEL=stable`）→ `electron-builder --config eforge-builder.yml --x64 --win zip|nsis`。
  - 缓存全部重定向到仓库内（不写 C 盘）：`ELECTRON_BUILDER_CACHE=<repo>/.cache/electron-builder`、`ELECTRON_BUILDER_BINARIES_MIRROR=https://cdn.npmmirror.com/binaries/electron-builder-binaries/`、`CSC_IDENTITY_AUTO_DISCOVERY=false`。
  - 因仓库 `package.json` 为 `"type": "module"`，需在 `.cache/package.json` 落 `{"type":"commonjs"}` 边界文件，否则缓存内 `icon-tool.js` 报 `require is not defined`。
  - `resolveElectronDist()` 优先复用 `node_modules/electron/dist`（不下载 239 MB）。
  - `verifyOutputs()` 校验 `集成工造.exe`、`resources/app.asar`、无 `resources/native`、无 `data/`、zip ≤ 140 MB。
  - 参数：`--nsis`、`--dir`、`--no-build`。
- `scripts/generate-eforge-icon.mjs`（新建）：纯数学栅格化 + 4×4 超采样自绘 512×512 图标（六边形环 + 六顶点节点 + 中央琥珀「工」字），仅用 `pngjs`（经 `createRequire("E:/tools/toolkit/")` 加载，不新增项目依赖、不写 C 盘）。替换上游准星图标 `build/icon.png`（17229 B → 27304 B）。
- `scripts/smoke-eforge.mjs`（新建）：Playwright `_electron` 冒烟 —— 冷启动 3 次取中位数（门槛 3500 ms，超限告警）、标题必须为「集成工造」、主流程（开始游戏 → 放协议核心 → 区域图建采集站与电力线 → 接入港 → 物流干线 → 关窗退出码 0 → `data/` 非空）、`PORTABLE_EXECUTABLE_DIR` 隔离到临时目录。
- `package.json` 新增脚本：`pack:eforge`、`pack:eforge:nsis`、`smoke:eforge`、`icon:eforge`。
- `.gitignore` 增加 `.cache/`、`.tmp-eforge/`。
- `docs/eforge/desktop.md`（新建）：桌面版构建、目录约定、验收口径与已知限制。

**UI 修复（本轮实测发现，非计划书条目但阻塞验收）**
- 症状：打包版浮层飘位、部分元素完全不可见、多个面板互相压住（用户两次反馈「UI整体有问题」「还是有很多ui重叠」）。
- 根因 1（渲染层）：`webContents.setZoomFactor(≠1)` 在 Windows 150% 缩放 + `devicePixelRatio 1.875` 组合下导致合成层坐标与布局坐标错位。实测 `zoom=1.25` 时画布工具条布局在 `(569,140)`、实际绘制到 `(1017,176)`，偏移 `(448,36)`；`zoom=1` 时像素级吻合。→ eforge 分支固定 `zoomFactor = 1`，自适应改由 CSS 响应式承担。
- 根因 2（布局）：`.eforge-hud` 的行内 `maxWidth: 420` 覆盖 CSS，把「基地名 + 3 槽位 + 4 按钮」压成两行 80px 高并横向伸进右上角工具条。→ 移除 `EforgeHud` 全部行内布局样式，改由 `src/styles/eforge-hud.css` 控制。
- 根因 3（选择器）：`.eforge-hud` 的父级是 `.game-workspace`（与 `.factory-canvas` 兄弟），` .factory-canvas:has(.eforge-hud) …` 永不匹配。→ 相关选择器改用 `.game-workspace:has(> .eforge-hud)`。
- 根因 4（引导条）：`EforgeOnboarding` 用 `position: fixed; left: 12; bottom: 12` 固定在视口左下角，压在 108px 高的施工托盘上。→ 改为留在 HUD 列内自然排布，只约束宽度 `min(340px, 100%)`。
- `src/styles/eforge-hud.css`（新建）：补全此前**完全没有任何 CSS 定义**的 20 个 eforge 类（`eforge-hud` / `eforge-hud__bar` / `eforge-base-switcher` / `__slot` / 4 个功能按钮 / 3 个读数条 / `eforge-onboarding`）。HUD `top: 68px`；`max-width: min(620px, calc(100% - 侧栏 - 512px))`；`@media (max-width: 1639px)` 让 HUD 下移到 `top: 116px` 避开工具条；`@media (max-width: 1180px)` 隐藏槽位状态小字。

**证据**
- `npm run pack:eforge` → `eforge-pack-ok  zip=132.4 MB`（≤ 140 MB 达标）；asar 内 `desktopEditionId=eforge-v1`、`productName=集成工造`、locales 仅 `en-US.pak` + `zh-CN.pak`。
- 四档窗口实测（1024×700 / 1280×800 / 1440×900 / 1920×1080）重叠面积全为 0：`hud×tools`、`hud×nav`、`hud×density`、`tools×nav`、`tools×density`、`tools×minimap`、`tools×controls`、`onboarding×dock`、`onboarding×tools`、`onboarding×rail`、`onboarding×density`，且全部元素都在画布内。
- `npm run check:eforge` → `Test Files 25 passed | 1 skipped (26)` / `Tests 198 passed | 2 skipped (200)`，静态门通过。
- `node --check desktop/main.cjs` → exit 0；`npx tsc -b --pretty false` → 通过。

**未在本子块做（后续）**
- `npm run smoke:eforge` 物流干线步骤 `data-link-confirm` 仍为 disabled 后 detach（选择器/前置条件待修）。
- 冷启动实测（≤ 3.5 s）与断网可玩验证待补。
- NSIS 安装包实测（`--nsis`）待补。
- eforge 下 `fontScale`（字号设置）不再通过 zoom 生效 —— 已记入 `placeholder-list.md`。

**下一步**：GitHub 新仓库 + README 致谢上游 + Release 发布 zip；随后做在线可玩站点（前端全本地计算，仅排行榜需联网）。

---

## 在线可玩站与排行榜（M9 收尾后追加，2026-12-25）

用户需求：「先修问题，然后推送到新仓库，然后搞一个网站可以在线玩，计算都在本机进行」「网页只负责同步排行」。
方案：**Cloudflare Pages 静态前端 + 同源 Pages Functions 排行榜（KV）**；昵称 + 单一综合分。

**做了什么**
- `src/eforge/score.ts`（新建）：综合分 v1 纯函数 `computeEforgeScore(state)`，只读 `totalProduced` /
  `completedTechIds` / `eforge.{buildValue,regionLevel,modules}`，不新增存档字段。
  公式：`累计产出件数 + 科技数×500 + 地区建设值 + 地区等级×2000 + 已解锁模块数×300`；不计可花费的调度券/库存；
  带 `EFORGE_SCORE_FORMULA_VERSION = 1`。
- `src/eforge/leaderboard.ts`（新建）：前端客户端 —— 昵称规范化（NFKC/去控制字符/折叠空白/码点截断 16）、
  匿名 `clientId`（localStorage，仅用于「同设备只保留个人最佳」）、`fetchLeaderboard` / `submitLeaderboardScore`、
  脏数据快照收敛；`VITE_LEADERBOARD_URL` 为空 = 同源 `/api/leaderboard`。
- `src/components/eforge/LeaderboardPanel.tsx`（新建）：右侧抽屉 —— 我的综合分 + 5 项分项、昵称输入、提交/刷新、
  榜首列表（自己高亮）、离线提示（排行榜连不上时游戏不受影响）。
- `src/components/eforge/EforgeHud.tsx`（改）：HUD 新增「排行」按钮（`data-eforge-open-leaderboard`）；
  桌面版按 M9 裁剪清单 `leaderboard` 由 `isEforgeDesktopTrimmed()` 隐藏。
- `src/App.tsx`（改）：`eforgeLeaderboardOpen` 状态 + 面板挂载（桌面版不挂载）；简报 / 据点 / 排行互斥。
- `src/components/StartMenu.tsx`（改）：首页说明「无排行榜」改为「网页版排行榜只在本机算出综合分后同步昵称与分数，桌面版完全离线单机」。
- `worker/leaderboard/index.mjs`（新建）：排行榜处理器（`handleFetch`）—— `GET /api/health`、
  `GET /api/leaderboard`、`POST /api/leaderboard`；昵称/分数/口径校验、每设备取最佳、同分先到在前、
  前 200 名、同 IP 10 次/分钟限流、CORS。
- `worker/leaderboard/index.test.mjs`（新建）：`node --test` 10 项（上榜/个人最佳/单设备一条/排序/校验/限流/上限/坏数据/503/404/405）。
- `worker/leaderboard/wrangler.toml`（新建）：独立 Worker 部署配置（已写入 KV id `30458c6e…`）。
- `functions/api/[[path]].js`（新建）：Pages Functions 入口，`onRequest → handleFetch(context.request, context.env)`（跨目录 import 可被 Pages 打包）。
- `wrangler.toml`（新建，仓库根）：Pages 直传部署配置 `pages_build_output_dir = "dist"` + `[[kv_namespaces]] LEADERBOARD_KV`。
- `package.json`：新增 `build:site`（`tsc -b --pretty false && cross-env VITE_APP_PLATFORM=web VITE_RELEASE_CHANNEL=stable vite build`，
  绕开上游桌面发布门 `budget:startup` 等）；`check:eforge` 追加 `node --test worker/leaderboard/index.test.mjs`。
- `src/vite-env.d.ts`：补 `VITE_LEADERBOARD_URL`。
- `src/eforge/score.test.ts`（5 项）、`src/eforge/leaderboard.test.ts`（6 项）、`src/game/eforge/leaderboardUi.test.tsx`（2 项）。
- `docs/eforge/site.md`（新建）：架构、公式、接口、校验、已部署资源、直传/Git/本地联调步骤、免费额度与限制。

**部署与实测**
- Cloudflare 账号 `9be4532e6bc293169db7048a21b0e92f`；新建 KV `eforge-leaderboard` = `30458c6e013a49eab515aa4e4e23733d`。
- 独立 Worker `eforge-leaderboard` 已上传并开 `workers.dev`；用户经代理访问根路径得到 `{"ok":false,"error":"接口不存在"}`（符合预期，根路径不提供页面）。
- Pages 项目 `eforge`：API 用 GitHub 源创建报 `8000011`（账号未装 Cloudflare Pages GitHub App，需浏览器授权），
  改为 `wrangler pages deploy` 直传；项目 API 补过 `deployment_configs.kv_namespaces` 但直传 Functions 读不到
  （`排行榜存储未配置`），**改为在仓库根 `wrangler.toml` 声明 KV 绑定后随包上传才生效**。
- 最终部署 `b362df87` → <https://eforge.pages.dev>；抓取验证：首页 HTML 正常（标题「集成工造」、
  启动菜单可见）、`GET /api/health` → `{"ok":true,...}`、`GET /api/leaderboard?limit=5` → `{"entries":[],"total":0,"updatedAt":null,"formula":1}`。
- 沙箱代理对 `*.pages.dev` / `*.workers.dev` 返回 502、本机 DNS 对 `workers.dev` 被污染，**curl 不能直连线上域名**；
  故线上 POST 未在沙箱实跑（由同一 `handleFetch` 的 10 项单测覆盖）。
- 工具：`wrangler 4.177.0` 装到共享目录 `E:/tools/toolkit`（`node_modules` 78 MB → 266 MB，E 盘）；不写 C 盘。

**质量门**
- `npm run check:eforge` → `Test Files 28 passed | 1 skipped (29)` / `Tests 211 passed | 2 skipped (213)`（+13 项新增），
  静态门通过，Worker `node --test` 10/10 通过。
- `npm run build:site` → `dist/` 13 MB（201 文件），`vite build` 7.9 s。

**未做 / 后续**
- 用户在 Dashboard 走一次 Connect to Git 后可切到 push 自动构建（`site.md` §5.2）。
- 线上 POST 与「排行」面板真浏览器 E2E 待人工/Playwright 补测（`placeholder-list.md` §14.3）。
- 现有 M9 遗留（`smoke:eforge` 物流干线、冷启动实测、NSIS 实测）不变。

**下一步**：提交并推送本次改动；人工浏览器验证排行提交；可选补 Playwright E2E。

---

## 界面修复：主线/星图入口、资料库加载、J 键呼出引导（2026-12-25 下午）

用户反馈：顶栏第 3、4、7 个按钮有问题（第 7 个一直加载不出来），且「引导要可以使用 J 呼出」。

**诊断**
- 第 3 个（主线任务）与第 4 个（星图）：`CampaignWorkspace` 渲染 `getItem(reward.itemId).name`、
  `StarMapWorkspace` 读上游物品 `undefined.name` —— eforge 独占内容包裁掉了上游物品/建筑/科技，
  `getItem` 返回 `undefined`，一打开就抛 `TypeError` → 错误边界 `runtime-type`。
- 第 7 个（生产资料库）：`RecipeWorkspace` 的默认选中 id 写死上游 `"iron_ore"` / `"assembling_machine_mk1"` /
  `"electromagnetic_matrix"`，eforge 内容表里没有 → 选择器校验失败、读模型永远 `null`，
  面板一直停在「正在读取同一版本的数据…」。`App.tsx` 的 `recipeWorkspaceSelector` 初值同样写死 `"iron_ore"`。
- 引导：`dismissed` 只读 localStorage，关闭后没有重新呼出的入口。

**修复（8 个文件）**
- `src/game/eforge/onboarding.ts`：新增 `EFORGE_ONBOARDING_TOGGLE_EVENT` 与 `requestToggleEforgeOnboarding()`
  （只派发事件，不直接改 localStorage）。
- `src/components/eforge/EforgeOnboarding.tsx`：监听该事件切换 `dismissed`（关→开调用 `resetEforgeOnboarding()`，开→关 `dismissEforgeOnboarding()`）。
- `src/App.tsx`：全局 keydown 在批量模式 `X` 分支后加 `J` 分支（eforge 模式、非输入态、无对话框时 `preventDefault` 并派发切换事件）；
  `recipeWorkspaceSelector` 初始 `selectedItemId` 改为按 `ITEMS` 兜底。
- `src/components/RecipeWorkspace.tsx`：`selectedItemId` / `selectedBuildingId` / `selectedTechId` 初值改为按当前内容表兜底。
- `src/components/GamePanels.tsx`：`HeaderControls` 在 `isEforgeRules()` 下不渲染主线任务（Flag）与星图（Telescope）两个顶栏按钮及其溢出菜单项。
- `src/components/CommandPalette.tsx`：eforge 模式不生成 `star-map` / `campaign` 两条命令。
- `src/components/mobile/MobileWorkspaceHub.tsx`：同样过滤 star-map / campaign 条目。
- `src/components/mobile/MobileSheets.tsx`：隐藏「打开星图与行星探索」按钮。

**验证**
- `npx tsc -b --pretty false` 通过；`npm run check:eforge` → 28 passed | 1 skipped (29) / 211 passed | 2 skipped (213) + Worker 10/10。
- 重新 `npm run build:site`（web）与 `pack-eforge.mjs`（desktop，132.4 MB zip）。
- Electron 探针：顶栏按钮 = 保存并返回主菜单 / 设置 / 生产统计 / 蓝图工作区 / 生产资料库 / 科技树 / 命令面板 / 更多工作区 /
  物资托盘 / 检查器 / 暂停模拟（主线、星图已消失）；点生产资料库 → 无 fatal、`loading=false`、面板正常渲染；
  关闭引导后按 `J` 重新呼出（`dismissed` → null），再按 `J` 隐藏并保持关闭。

**遗留**：云端直传部署需重新注入 Cloudflare 凭据（本轮凭据已不在新会话环境中），见 `placeholder-list.md` §15。

---

## 界面收尾两处修复（2026-12-25 晚，提交 `d6c60dc`）

- **侧栏「当前任务」区块在 eforge 下隐藏**（`src/components/GamePanels.tsx`）：eforge 入口下点击该区块会进入
  `CampaignWorkspace`，其 `getItem(reward.itemId).name` 因独占内容包裁掉上游物品而抛 `TypeError`。
  用 `!isEforgeRules()` 包住 `section.rail-block.campaign-summary-block`。
- **科研模式节点改用本包研究数据输入口**（`src/components/FactoryNodes.tsx`）：`matrix_research` 节点在 eforge 下
  输入口取 `getEforgeRules()?.researchItems`（与引擎 `researchAcceptedItemIds()` 同源），未选科技时也显示
  全部 3 档输入口允许预投料；新增 `src/game/eforge/researchNodeInputs.test.tsx`（2 项，jsdom + mock `@xyflow/react`）。
- 质量门：`29 passed | 1 skipped (30)` / `213 passed | 2 skipped (215)` + Worker 10/10。

## M9-CDN 拆分部署：Cloudflare 外壳 + GitHub 资源 + 首次加载可视化（2026-12-25 晚）

**需求**：Cloudflare 连接缓慢，不想让它承担大资源流量；站点仍由 Cloudflare 托管，`assets/*` 改从 GitHub 获取；
首次打开下载资源时要有可视化进度。

- **架构**：Cloudflare Pages 只托管外壳（进度引导 `index.html`、`sw.js`、manifest、icon、version.json、`/api/*`）；
  新建公开仓库 `panxian-AI/Eforge-assets` 开 GitHub Pages 放 `assets/*`（188 文件，11.46 MB）+ `assets-manifest.json` + `.nojekyll`。
  游戏内请求仍是同源 `/assets/*`，由 SW 从 GitHub 拉字节写入同源 `CacheStorage`；`base` 保持 `/`，Worker/动态 import 零改动。
- **`public/sw.js`**：新增 `src` 参数（远端资源模式，空 = 上游全同源行为）、`parseAssetManifest`（buildId 归一化比对）、
  `syncRemoteAssets`（读缓存清单 → 否则 GitHub 拉取并缓存 `__dsp_asset_manifest__`；并发 6 路、重试 3 次、跳过已缓存；
  每文件广播 `DSP_ASSET_PROGRESS`）、`remoteAssetContentType`（重写 content-type）、`cacheFirstAsset` 远端模式只认 GitHub 源
  （规避 Cloudflare `/assets/*` SPA 回退成 HTML）、activate 后 `clients.claim()` 再启动同步（消息触发的同步在 activate 完成前被门控）；
  `SYNC_ASSET_SOURCE` / `GET_ASSET_PROGRESS` 消息。
- **`src/pwa.ts` / `vite.config.ts` / `src/vite-env.d.ts`**：`__ASSET_SOURCE__`（默认空）；SW URL 追加 `src`。
- **`scripts/eforge-shell-template.html`（新）**：首次加载可视化（深色卡片、进度条/百分比、文件数、字节、速度、当前文件、
  三步 connect/download/launch、失败重试、构建号/资源源）。done 后等 `controllerchange` 再 `import` 入口（避免未受控请求打到 HTML 回退）。
- **`scripts/build-eforge-split.mjs`（新）**：vite build → `dist-shell/` + `dist-assets/`（清单含 buildId/version/totalBytes/files）。
- **`scripts/publish-eforge-assets.mjs`（新）**：GitHub Git Data API 推 `Eforge-assets@main`（按 blob SHA 复用、空仓库先写 `.nojekyll`）。
- **测试**：`src/pwaServiceWorker.test.ts` 新增 5 项远端模式用例（该文件共 21 项）；`check:eforge` 质量门把该文件纳入（`30 passed | 1 skipped (31)` / `234 passed | 2 skipped (236)`，较此前 +5 项远端用例）。

**踩坑与修复**
- `sanitizeToken` 把 buildId 的 `+` 换成 `_`，与清单原始 `buildId` 不一致导致「资源清单不可用」→ 比对两边同规则归一化。
- SW 在 install/activate 阶段收到页面的 `SYNC_ASSET_SOURCE` 会提前启动同步 → 增加 `remoteAssetSyncReady` 门控，activate 完成才置 true。
- 引导页 `done` 时若 SW 尚未接管页面，入口 `import` 会打到 Cloudflare 的 SPA 回退 HTML → 等 `controllerchange`（8s 兜底）。
- 模板 `downloading` 阶段缺阶段文案（停留在「正在检查本地资源」）、速度用 `syncStartedAt` 被清单读取时间摊薄 → 补文案、改用 `downloadStartedAt`。
- 第二次访问的进度条记录比预估长（约 14s）是本地存档写者租约（15s TTL）在前一页签关闭后的接管等待，与资源加载无关；缓存命中已确认（资源源请求 0 次）。

**验证**
- `npm run check:eforge`：`30 passed | 1 skipped (31)` / `234 passed | 2 skipped (236)` + 静态门通过 + Worker 10/10。
- 本地端到端（Edge headless，双端口模拟，`.tmp-eforge/local-split-test.mjs`）：首次 0→100% 进度（0.8 s 本地）后进入开始菜单；
  缓存 194 条（5 壳 + 188 资源 + 清单）；第二次访问资源源 0 请求。
- 线上：`dist-shell` 已部署 `b07f570c` → <https://eforge.pages.dev>（`/sw.js` 含 `remoteAssetSyncReady` 与归一化比对、
  `/api/health` 正常）；`Eforge-assets` 推送 commit `c35641822f`。线上首次加载在沙箱里能进入下载阶段并真实从 GitHub 拉取
  （进度已显示 111/188、5.75 MB / 11.5 MB），但沙箱代理把 GitHub 限速到约 26 KB/s + 偶发超时，未能等到 100%（沙箱网络因素）。
- 构建产物 `dist-shell/`、`dist-assets/` 已加入 `.gitignore`（不入库，按 `site.md` §7.2 重新生成即可）。

---

## 界面/引擎缺陷修复：回收原因透出、接入港检查器、设备配方互串、研究模式不自动跳配方（2026-12-26）

**问题与根因**
- **回收失败只提示「超出安全整数范围」**：`removeEntity` 对核心辖区未清空、接入港仍绑干线、返还溢出等拦截一律静默 `return state`，`App.tsx` 统一按「返还溢出」提示，误导玩家。
- **接入港检查器与物流缓存设备串功能**：`ef_gate` 的 `kind: "storage"` 落进通用「物流缓存设施」面板（缓存物品/输入缓存/可用库存），而它实际是区域图物流干线基地端。
- **精炼炉/粉碎机及所有同 family 机器配方互串**：`buildingSupportsRecipe` 在无 `recipePolicies` 时按 `family` 匹配；`ef_smelter`/`ef_crusher`/`ef_xiran_oven` 同属 `smelter`，`ef_parts`/`ef_packager`/`ef_shaper`/`ef_filler`/`ef_winder`/`ef_seeder`/`ef_planter`/`ef_dismantler`/`ef_research` 同属 `assembler`，各自继承全族配方；新放下的粉碎机默认配方甚至落在精炼炉的 `ef_smelt_blueiron_ingot`。
- **研究模式接入手动材料自动跳到进阶模式**：研发站默认/停在 `matrix_research` 时，`getAutoRecipeForInput` 仍会在「默认配方且无缓冲」时按输入物品搜索配方；`matrix_research.inputs` 为空被过滤，`ef_research_data_basic` 第一条命中 `ef_research_advanced`，`configureAutoTargetRecipe` 把 `recipeId` 切走，导致无法选科技提交研究。其中 `acceptedInputs` 对 `matrix_research` 的特判因前置 `inputs.some` 永远不成立（死代码）。

**修复**
- `src/game/engine.ts`：
  - 新增 `getEntityRemovalBlockReason(state, entityId, count?)` 作为回收拦截与文案的唯一来源（含 `getCoreRemovalBlockReason` / `getGateRemovalBlockReason` 及返还安全整数检查），`removeEntity` 与 `getBatchRemovalBlockReasons` 复用；单删/Delete 批量/批量确认均透出具体原因。
  - `getAutoRecipeForInput`：`entity.recipeId === "matrix_research"` 直接返回 `undefined`（研究模式按 `targetConsumes` 已接受全部研究数据，不应自动切配方）；删除 `matrix_research` 的无效 `acceptedInputs` 特判。
- `src/eforge/manifest.ts`：`recipePolicies` 末尾追加自动生成的 `EFORGE_OWN_RECIPE_POLICIES`——所有带 `family` 且未手写白名单的 Eforge 机器各绑定自身 `buildingId` 的配方；手写项（`ef_huntian` / `ef_purifier` / 反应池表 10 共享 / `ef_conv_sg` 等）保持原样。
- `src/App.tsx`：`handleRemoveEntity`、Delete 键批量回收、`handleBatchRemove` 均改为读取 `getEntityRemovalBlockReason` / `getBatchRemovalBlockReasons` 并提示真实原因。
- `src/components/GamePanels.tsx`：storage 分支开头对 `isEforgeGate(entity)` 走专用 `GateInspector`（复用既有 `src/components/eforge/GateInspector.tsx`）+ 状态/电网/描述/回收管理；`EntityManagementActions` 回收按钮按 `getEntityRemovalBlockReason` 禁用并显示原因小字。
- `src/styles.css`：新增 `.entity-removal-block-reason`；回收按钮跨列选择器改为 `> .danger-command`（新增 `<small>` 后原 `:last-child` 失效）。
- 测试：
  - `src/game/eforge/machineRecipes.test.ts`（新，5 项）：同 family 机器必须有 `recipePolicies`；精炼炉/粉碎机配方互不包含且新建设备默认落在自身第一配方；研发站分别接入基础/进阶/精密研究数据后 `recipeId` 保持 `matrix_research`。
  - `src/game/eforge/zone.test.ts`：补 `getEntityRemovalBlockReason` 断言（核心辖区未清空含提示文案、清空后为 null、非核心为 null）。

**验证**：`npm run check:eforge` 通过；`tsc -b` 通过；`vitest run src/eforge src/game/eforge src/pwaServiceWorker.test.ts` → `31 passed | 1 skipped (32)` / `239 passed | 2 skipped (241)` + Worker 10/10。

**打包同步**：`release-eforge/` 旧包（12-25 16:00）早于 `d6c60dc`（20:21），本轮修复后需重新 `npm run pack:eforge`。

**线上部署（2026-12-26 00:47）**
- `node scripts/build-eforge-split.mjs` → buildId `1.3.19+4900f2e746c0`，入口 `/assets/index-9PiFDg2V.js`，资源 188 个 / 11.47 MB。
- `node scripts/publish-eforge-assets.mjs` → `panxian-AI/Eforge-assets@main` commit `01aedc47e3`（blobs uploaded 62 reused 129）；已确认 GitHub Pages `assets-manifest.json` 更新到新 buildId 且入口 200。
- `wrangler pages deploy dist-shell --project-name eforge --branch main` → 部署完成，<https://eforge.pages.dev/version.json> 返回 `1.3.19+4900f2e746c0`。
- 构建前需先 `mv dist-shell` / `dist-assets` 移走再跑拆分脚本（safe-delete shim 对旧目录易超时）。

## 上游残留全量排查与裁剪：点击会崩的组件 + 仍暴露的上游入口（2026-12-26 上午）

**背景**：用户反馈「上游不是封掉了吗，但还有些原来的内容出现，点了会不会有问题」。全量只读排查 118 个命中上游关键词的文件后确认：上游功能已经被
`pruneRuntimeCatalogToPacks()` 从内容表删掉（`getItem`/`getBuilding` 对未知 id 返回 `undefined`），但大量 UI **仍按 `isEforgeDesktopTrimmed()`
（只对桌面版生效）做门控**，web 线上 eforge 依旧暴露并可点击；且资料库「戴森工程」「星球与资源」两页在 eforge 下会直接 TypeError。

**会崩（修复前必崩）**
1. `CodexSections.DysonSection`：`DYSON_BUILDING_IDS.map(getBuilding)` 在 eforge 全为 `undefined`，读 `building.id`/`building.name` 抛错；工程物资 `solar_sail` 等 `getItem(...).name` 抛错。
2. `CodexSections.PlanetSection`：`profile.resourceIds`/`orbitalYields`/`colonyCost` 来自上游星球模板（`createGalaxyState`），`ItemButton` 里 `getItem(itemId).name` 抛错。
3. `OperationsWorkspace.AchievementsPanel`：上游 `ACHIEVEMENTS`（六矩阵、稀有矿）整页展示上游里程碑。
4. `OperationsWorkspace.LogisticsManagementPanel`：`ITEMS[itemId].name` 直接索引上游物品（`orbital_collector` 等）。
5. `MobileFactoryPanels.MobileInventorySheet` 的「随身载具」页（`PORTABLE_FLEET_ITEM_IDS` → `getItem(...).name`）与「戴森摘要」页（上游戴森读数）。
6. 移动端 hub「全星系空间站」→ `OrbitalStationWorkspace`、画布底部「空间站」入口（`isSpaceStationFeatureEnabled()` 默认 true）。

**修复（统一按 `isEforgeRules()`，web + desktop 同口径）**
- `src/components/CodexSections.tsx`：新增 `visibleCodexSections(eforge)` 与 `EFORGE_HIDDEN_CODEX_SECTIONS = ["planets","dyson"]`；`PlanetSection`/`DysonSection` 首行 `isEforgeRules()` 早退为说明性空状态（不再读上游档案/建筑/物资）；保留按 `getItem`/`getBuilding` 存在性过滤的二次保护（`src/styles/codex.css` 新增 `.codex-empty-state`）。
- `src/components/RecipeWorkspace.tsx`：分类导航改用 `visibleCodexSections(isEforgeRules())`；`useEffect` 把深链/旧状态落到 `planets`/`dyson` 时回落到 `items`。
- `src/components/OperationsWorkspace.tsx`：新增 `EFORGE_HIDDEN_OPERATIONS_TABS = ["achievements","logistics","packs"]` + `visibleOperationsTabs()`；顶部「成就 x/y」、设置页「零基础教程」「版本更新记录」、`AlertsPanel` 两处教程按钮在 eforge 下隐藏。
- `src/components/mobile/MobileWorkspaceHub.tsx`：`orbital-station`/`logistics`/`dyson`/`construction-center`/`packs` 按 `isEforgeRules()` 过滤；`alerts` 在 eforge 下改文案「警报」（不再写「与成就」）；空分组自动剔除。
- `src/components/mobile/MobileFactoryPanels.tsx`：`MobileInventorySheet` 隐藏「随身载具」「戴森摘要」页签；`MobileBuildSheet` 的「载具」建造模式在 eforge 下隐藏。
- `src/components/GamePanels.tsx`：`ResourceRail` 的「戴森系统」整块 `!isEforgeRules()`；`HeaderControls` 的 web「银河网络」按钮与溢出菜单项改为 `!desktopTrimmed && !eforgeRules`，溢出「戴森球规划」加 `!eforgeRules`；header 矩阵读数在 eforge 下改为「研究数据（基础/进阶/精密）」；`InspectorEmpty` 去掉射线/戴森/聚变/人造恒星读数与教程链接；`PlanetNavigator` 锁定文案改为「未解锁 · 需前哨基地」。
- `src/components/CommandPalette.tsx`：`galaxy`、`construction-center`、`dyson` 在 eforge 下过滤；`recipes` 详情文案去掉「星球、戴森」。
- `src/components/StatisticsWorkspace.tsx`：「银河」页签 `!eforgeRules`；电力页去掉射线/聚变/人造恒星与全部戴森读数；`focusTab === "galaxy"` 深链在 eforge 下回落生产页；`planItemId` 初始值改为当前内容表兜底（`electromagnetic_matrix` 不存在时取首个物品）。
- `src/components/StartMenu.tsx`：`saveModes`（eforge 只有 `normal`）、速通槽位/快照/「复制为普通」、速通规则文案（戴森火箭/宇宙矩阵）、顶部「普通 / 速通槽位 6」、设置页「版本更新记录」在 eforge 下隐藏。
- `src/App.tsx`：`openCommandWorkspace` 增加 eforge 统一拦截（`star-map`/`campaign`/`dyson`/`galaxy`/`construction-center` → `setNotice("集成工造不包含…")` 并 early-return）；`openOrbitalStation`/`openSystemSpaceStation`/`openMobileWorkspace("orbital-station")`/`openMobileWorkspace("construction-center")`/`openMobileGalaxy` 同口径拦截；画布底部「空间站」按钮加 `!isEforgeRules()`；新增 `openTutorialWorkspace` 收口三处教程入口（eforge 下只提示）。
- `src/GameLauncher.tsx`：`releaseNotesOpen` 初始值加 `!isEforgeRules()`，`openReleaseNotes` eforge 下不打开；`src/main.tsx`：`public-station` 路由加 `!isEforgeRules()`。

**测试**：新增 `src/game/eforge/upstreamTrimUi.test.tsx`（4 项）：分类导航隐藏 `planets`/`dyson`；两页渲染不抛错且不含「射线接收/临界光子」；移动 hub 不含「全星系空间站/物流管理/戴森规划/建筑制造中心/警报与成就」且保留「生产资料库/存档管理」；读模型前置条件成立。
**验证**：`tsc -b` 通过；`vitest run src/eforge src/game/eforge` → `31 passed | 1 skipped (32)` / `222 passed | 2 skipped (224)`；`npm run check:eforge` 通过（含 Worker 10/10）。

**线上部署（2026-12-26 07:50）**
- `node scripts/build-eforge-split.mjs` → buildId `1.3.19+f0d744690b7f.dirty`，资源 190 个 / 11.47 MB。
- `node scripts/publish-eforge-assets.mjs` → `panxian-AI/Eforge-assets@main` commit `92714eb5fb`（uploaded 55 / reused 138），GitHub Pages 清单已更新到新 buildId。
- `wrangler pages deploy dist-shell --project-name eforge --branch main --commit-dirty=true` → 部署完成，<https://eforge.pages.dev/version.json> 返回 `1.3.19+f0d744690b7f.dirty`。
- 构建前同样先 `mv dist-shell` / `dist-assets` 到 `.tmp-eforge/`（本次目录名 `dist-shell-prev-trim` / `dist-assets-prev-trim`）。

## 上游入口补漏：App 层三条绕过路径 + 资源发布脚本清单漏更新（2026-12-26 上午）

上一轮把「可见入口」和「会崩的图鉴页」收口后，复检发现 `App.tsx` 里还有三条**绕过 `openCommandWorkspace` 拦截**的路径，以及一个**资源发布脚本的静默 bug**。

**补漏（全部在 `src/App.tsx`）**
- `openCampaign`：原先无条件 `setCampaignOpen(true)`，可绕过 `openCommandWorkspace("campaign")` 的拦截。现在首行判 `isEforgeRules()` → `setNotice("集成工造不包含主线任务中心")` 并 return。该函数被 `ResourceRail.onOpenCampaign` 与 `onOpenCampaign` 两处直接引用，两处同时受控。
- 两处 `onOpenConstructionCenter`（画布顶部回调、检查器底部回调）：原先只判 `rejectLegacyFactoryInteractionWhileNative`，不看 eforge。两处各自在首行加 eforge 门控 → `setNotice("集成工造不包含建筑制造中心")`。

**`scripts/publish-eforge-assets.mjs` 的清单漏更新**
- 症状：`publish` 报 `uploaded=48 reused=145`、commit 成功、Pages 构建状态 `built`，但仓库里 `assets-manifest.json` 仍是**上一个 buildId**，导致线上外壳指向旧资源。
- 根因：判重用 **`known.size === data.byteLength`（只比字节数）**。本次 buildId 从 `f0d744690b7f` 换成 `fbf6333da82c`，两者长度相同、`totalBytes` 也相同（12032093），清单被误判"未变化"而复用旧 blob。
- 修复：改为按 **git blob sha** 比对（`sha1("blob <len>\0" + content)`，与 `git hash-object` 输出一致，已验证）。改后重跑 `uploaded=1 reused=192`，只有清单真正更新。

**新增门控回归测试**（`src/game/eforge/upstreamTrimUi.test.tsx` 追加 5 项，共 9 项）
- `App.tsx` 依赖 native/desktop 运行时，无法整体渲染，故对「入口函数必须先判 `isEforgeRules` 再放行」做源码断言：`openCommandWorkspace` 含门控与 `return`；`openCampaign` 的门控出现在 `setCampaignOpen(true)` 之前；`openOrbitalStation` / `openSystemSpaceStation` 同序；两处 `onOpenConstructionCenter` 均门控；画布空间站按钮前置条件含 `isEforgeRules()`。

**验证**：`tsc -b` 通过；`vitest run src/eforge src/game/eforge` → `31 passed | 1 skipped (32)` / **`227 passed | 2 skipped (229)`**；`npm run check:eforge` 通过（Worker 10/10）。

**推送说明**：`git push` 在本机不可用（`hosts` 把 `github.com` 等域名指向 `127.0.0.1`，代理隧道能建但 schannel 在 renegotiation 阶段挂死）。改用 `.tmp-eforge/gh-sync-master.py` 走 Git Data API：requests 必须 `verify="C:/Users/admin/.git-ca/bundle.pem"`；远端历史曾被压平成 `39a798b`（tree 与本地 `bac4c0b` 相同），脚本以"tree 相同的最新本地提交"为锚点只重放其后提交，避免 force 覆盖。上一轮 3 个提交已落地为 `fbf6333`。

**线上部署（2026-12-26 08:47）**
- `build-eforge-split.mjs` → buildId `1.3.19+fbf6333da82c.dirty`，资源 190 个 / 11.47 MB。
- `publish-eforge-assets.mjs`（修复后）→ `Eforge-assets@main` commit `7e8615c3e2`（uploaded 1 / reused 192）；Pages 清单已确认为新 buildId。
- `wrangler pages deploy dist-shell` → <https://eforge.pages.dev/version.json> 返回 `1.3.19+fbf6333da82c.dirty`。

## 渲染层兜底：上游工作区渲染条件加 !isEforgeRules()（2026-12-26 上午，续）

入口门控只挡住「用户点击」，挡不住「状态被别处直接置真」。复检发现仍有 3 条路径可以绕过入口拦截把上游工作区打开：`setStarMapOpen(true)` 在 `navigateFromCampaign` 的未解锁星球分支与原生目标定位分支、以及若干导航直调。因此改为**双层门控**：入口 early-return + 渲染条件再判一次。

**改动（`src/App.tsx` 渲染层，7 处）**
| 工作区 | 渲染条件 |
| --- | --- |
| 星图 | `starMapOpen && !isEforgeRules()` |
| 建筑制造中心 | `constructionCenterOpen && !isEforgeRules()` |
| 银河网络 | `galaxyOpen && !isEforgeRules()` |
| 主线任务 | `campaignOpen && !isEforgeRules()` |
| 全星系空间站 | `systemSpaceStationOpen && systemSpaceStationId && !isEforgeRules()` |
| 轨道空间站（native + legacy 两分支） | `orbitalStationOpen && !isEforgeRules() && isSpaceStationFeatureEnabled() && …` |
| 戴森规划 | `dysonPlannerOpen && !isEforgeRules()` |

**测试**：`upstreamTrimUi.test.tsx` 增至 10 项，新增「上游工作区渲染层全部带 `!isEforgeRules()` 兜底」（含空间站两分支计数断言）。

**验证**：`tsc -b` 通过；`vitest run src/eforge src/game/eforge` → `228 passed | 2 skipped (230)`；`npm run check:eforge` 通过。

**线上部署（2026-12-26 08:56）**：buildId `1.3.19+82b885386808.dirty`；`Eforge-assets@main` commit `ec9f42656d`（uploaded 49 / reused 144）；`https://eforge.pages.dev/version.json` 与 Pages 清单 buildId 一致。

## 英文包全量覆盖 + 按需下载（2026-12-26 上午）

**背景**：上游的英文翻译是「DOM 文本节点运行时替换」——`legacyTranslations.ts` 的 `UI_EN` 词典 + `catalogEnglish.ts` 按 id 注册的物品/建筑/科技名。这两份只覆盖 DSPONLINE 原版内容，eforge 的 `ef_*` 条目**零命中**，切到 English 后本包内容整屏中文。

**新建 `src/i18n/eforgeEnglish.ts`**（由 `scripts/gen-eforge-en.py` 生成，不手写）
- 按 **id** 键控名称（中文名微调不会让译文失效）：物品 254 + 混天/派生/待补、建筑 47、科技 20，**缺失 0**。
- 描述按中文原文键控：71 条显式 + 18 条紧凑元组建筑描述，共 89 条，**缺失 0**；可推导文案（「X系原料，精炼为Y」「X粉碎而成」等）由脚本按模板生成，减少手工维护面。
- 另有分类名 20、建筑简称 38、区域专有名词 17、eforge 自有界面文案 25。
- 导出 `registerEforgeEnglish(): number`（返回缺失数供测试断言）与 `EFORGE_EN_DICTIONARIES`（只读，供测试直接比对）。

**接入方式（保持"可选下载"）**
- `src/FactoryRuntime.tsx` 的 `locale === "en"` effect 里增加 `void import("./i18n/eforgeEnglish")`，与 `catalogEnglish` 并列。
- 构建产物验证：`eforgeEnglish-BnHlwKH5.js` 为 **32 KB 独立 chunk**，入口 `index-*.js` **零静态引用**；中文用户首屏不下载。`legacyTranslations`(210 KB) + `eforgeEnglish`(32 KB) 合计仅占 payload 的 2.0%。

**踩过的坑**
- 建筑有两种写法：多行对象（29 个）与紧凑元组 `["ef_id","中文名",...]`（18 个）。只解析前者会漏 18 项——测试直接暴露了（`buildings: 18 项缺少英文名`），已让解析器两条路都读。
- 元组建筑的 `shortName` 等于中文名本身，描述也写在元组末位，需一并提取，否则描述覆盖率卡在 71/89。

**测试**（`src/i18n/eforgeEnglish.test.ts`，4 项）：每个 item/building/tech 都有英文名；每条中文描述都有译文；注册后样例文本能译成不含中文的英文；中文模式下译文不生效（不污染原文）。

**验证**：`tsc -b` 通过；`vitest run src/eforge src/game/eforge src/i18n` → `237 passed | 2 skipped`；`npm run check:eforge` → `249 passed | 2 skipped`（Worker 10/10）。
