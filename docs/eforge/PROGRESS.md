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
