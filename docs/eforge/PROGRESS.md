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
