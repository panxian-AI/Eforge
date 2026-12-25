# 交接说明 · M8 待实施（新对话直接复制本文件即可继续）

> 生成时间：2026-12-24 17:51（GMT+8）。本文是上个对话的浓缩交接，**只读、未改任何代码**。工作区：`E:\2026-12-23-17-48-12`（git bash `/e/2026-12-23-17-48-12`），`git status --short` 为空，HEAD = `95a6a1a feat(eforge): M7 工业简报与据点地区建设`。

## 0. 开工前必读（10 秒）

- 先读 `docs/IMPLEMENTATION-PLAN.md` 的 M8 卡片（约 1456–1460 行）+ §4.2 / §4.7 / §4.9 / §7.1–7.3 / §8.1–8.3；再读 `docs/eforge/PROGRESS.md` 末尾 M7 段落（含“遗留问题”与“下一步”）。
- 强制规则（贯穿全程）：
  - 一次只做一个里程碑；每步跑 `npm run check:eforge`；里程碑收尾跑 `npm run test:upstream:core`、`npm run test`（全量，可能很长，先确认时间）、E2E `npm run test:e2e:eforge -- --output=.pw-e2e-out`（约 7 分钟）；
  - **不改上游测试断言**（除非必要的同步且必须在提交信息 / PROGRESS 说明原因，如 P1/P2 占位减少导致审计数量变化）；
  - 共享文件（`src/game/engine.ts`、`src/game/types.ts`、`src/eforge/types.ts`、`src/components/eforge/...`、`src/App.tsx` 等）只做最小接线；
  - 不往 C 盘写任何东西（依赖/缓存/临时文件全放 E 盘；`E:\tools\...` 已有共享工具，见用户长期备忘）；
  - 付费 API 严禁私自探测；
  - 提交身份 `panxian-AI <346913944+panxian-AI@users.noreply.github.com>`（已配好）；提交格式 `feat(eforge): M8 <简述>`；
  - 完成后把进度写到 `docs/eforge/PROGRESS.md`（追加段落：改动 / 测试 / 证据 / 逐条验收对照 / 与计划书偏差 / 遗留问题），并同步 `docs/eforge/sources.md`、`docs/eforge/placeholder-list.md`；同时往 `.workbuddy/memory/2026-12-24.md` 或当天日期文件追加一条简短记录；
  - 最终回复必须给出：改动文件清单、测试结果原文（`check:eforge` / `test:upstream:core` / `test:e2e:eforge` / `npm run test` 摘要）、逐条验收对照、遗留问题。

## 1. 项目现状速览（M7 已提交，以下均为实测）

- 质量门脚本：`package.json` 已有 `check:eforge`（`tsc -b --pretty false && vitest run src/eforge src/game/eforge && node scripts/check-eforge.mjs`）、`test:upstream:core`（8 个上游 core 测试文件）、`test:e2e:eforge`、`test`（`vitest run`）。**尚无 `bench:eforge` / `perf:gate`（M8 需新增）**。
- `vitest.config.ts`：`maxWorkers: 1`、`pool: "vmThreads"`、`isolate: true`、`testTimeout: 15000`。**别改回 forks**（Vite 8.1.5 会把 @vitest/runner 求值成两份，describe 报错——M5 踩过）。
- `scripts/check-eforge.mjs`：`requiredFiles` 白名单 62 项（末尾当前为 `src/components/eforge/EforgeOnboarding.tsx`）、品牌禁词检查（`src/eforge`、`src/game/eforge`、`src/components/eforge` 非测试文件禁止 `(戴森球|DSPONLINE|明日方舟|终末地)`，注释除外）、`id:` 必须 `ef_` 前缀、`createInitialState.ts` 不引用 legacy、计划书须含“实施计划 v0.4”。**M8 新增文件要追加进 `requiredFiles`**。
- M7 复核基线：`check:eforge` 22 files / 169 tests 全绿；`test:upstream:core` 8 files / 371 tests；E2E 4 passed（7.2m）。
- 测试 `src/eforge/audit.test.ts` 当前 13 个 `it`（最新第 10 条为 M6 环境/武陵二期），**M8 需扩写**（见 §4）。
- 确定性哈希用例（新增内容会改变开局 / 模拟状态哈希，需要同步）：`src/game/eforge/fauna.test.ts` 当前 `1c8bdd8d`、`src/game/eforge/forage.test.ts` 当前 `8d8336bc`（M7 开局加了 3 个据点订单后改的）；`region.test.ts` 第 7 条 60 步哈希未写死具体值（只比较两次一致）。

## 2. M8 目标（计划书卡片原文，`docs/IMPLEMENTATION-PLAN.md:1456-1460`）

> ### M8 · 武陵进阶工业 + 区域二期 + 性能硬化（5–6 天）
> C11：武陵三期（`ef_t_wuling3`：二型耐酸水泵 `ef_pump2`、沉积酸泉、沉积酸、扩容反应池 `ef_reactor_lg`、提纯机 `ef_purifier`、赤铜溶液 R4、赫铜线 R5/R6、重息壤、液化重息壤、中容武陵电池、多口暗管、物流干线 Mk.III）、气体工业（`ef_t_gas`：气体收集泵、惰气泉 / 息壤气泉、固气转化机、气体反应炉、储气罐、气体灌装与拆解、气体产物 P2 占位）、阵列工业（`ef_t_array`：平衡炉 / 明晦炉 / 分影明晦炉 / 重建供应端口 / 重建物资 P2 占位）、农场（`ef_t_agri`：9 作物 + 食品中间体 P2 占位）、`ef_t_module` 电驱模块（+50% 产出、耗电×2，`moduleOn` 开关与 UI）、`ef_t_outpost`（前哨基地槽位 ×2、基地↔基地 物流干线 / 电力线、息壤供电桩 / 中继器）；C10 二期：地热发电站 `ef_geothermal` 与并网电力线（注入 300 kW `⚠️`）、基地↔基地 干线 / 电力线（两端各占一个空闲 gate）、`BaseSwitcher` 开放前哨基地、`RegionLinkDialog` 的“无空闲接入港 → 前往基地建造”路径、多基地并行模拟校验；性能：`bench-eforge.mjs` 档 A/档 B、§7.2 逐项落地并记录前后数据、`perf.md`、`perf:gate` 接入。
> **验收**：`audit.test.ts` 全绿（P1 全部可达；P2 仅剩明晦/阵列/气体反应/农场占位且已登记）；`region.test.ts` 第 4（地热并网/外送优先级）、6（多基地隔离、基地↔基地）条；§7.1 全部达标；`npm run test` 全量 + `test:upstream:core` 绿。
> **演示**：解锁武陵三期 → 沉积酸泉建二型耐酸水泵 → 提纯机（赤铜溶液×4→赫铜溶液+沉积酸）→ 赫铜线 → 中容武陵电池；地热口建站 → 电力线并网 → 主基地电网 +300 kW；解锁前哨 → 在 `verdant` 建第二座核心与接入港 → 基地 A→基地 B 干线经两端 gate 搬运精炼中间体 40/min；压力档档 A/档 B 跑分达标。

## 3. 现状代码地图（M8 改动点精确位置）

### 3.1 引擎接线（`src/game/engine.ts`）
- `simulateStep` 内 eforge 分支（约 7943–7985 行）：
  - `const regionPowerDemands = eforgeMode ? preparePowerDemands(state) : undefined;`
  - **问题：紧接 `for (const planet of PLANET_LIST)` 遍历全部星球（home/verdant/prairie + 上游 legacy 星球），M8 需改为仅已解锁基地槽位（`getEforgeBaseSlots()` + `isEforgeBaseSlotUnlocked`，O(1) 跳过无实体基地）**，这是 §7.2 第 3 条与“多基地并行模拟校验”的核心。
  - `runPlanetSimulationPhase(..., regionPowerDemands?.get(planet.id), environment)` 返回 `result.powerPlan`；随后汇总所有 `exportLinkFactorByLinkId` → `linkFactors`；`runRegionPhase(state, seconds, linkFactors)`。
  - 每个基地只拿到自己 `regionPowerDemands.get(planet.id)`，地热并网注入也走这个 `EforgeRegionPowerDemand.importSupplyKw`（已在 `power.ts` 读取：line 310 `const importSupply = ni === primaryNetwork && external ? Math.max(0, external.importSupplyKw) : 0;`，line 313 `let constantGeneration = importSupply;`；`geothermalGenerationKw` 输出目前恒 0，M8 可把 importSupplyKw 写到该字段或保持 0 并只在 networks 里体现）。
  - `runRegionPhase` 末尾还有 `advanceEforgeOutpostPhase`、`runEforgeStoragePortPhase`、`advancePipePhaseInPlace`。
- `power.ts`：`computeEforgePower` 每步重建节点/并查集/覆盖/需求；`EforgePowerPlan` 含 `exportLinkFactorByLinkId`、`networks`、`nodeNetworkByEntity`、`coveredByEntity`。`preparePowerDemands` 每个基地只把外送链接（base→site）放进 `exportLinks`，**并网（site→base / 地热）尚未实现（M3 代码注释：`importSupplyKw: 0`，M8 接入）**。
- `region.ts`：
  - `EforgeRegionPowerDemand = { exportLinks: {id, capacityKw, demandKw}[]; importSupplyKw: number }`。
  - `preparePowerDemands`（line 651）：仅处理 `link.kind === "power" && link.enabled`，`resolvePowerLink` 要求两端 `base + site`；只按 site 需求分配 `exportLinks`，**不识别地热口节点（type: "geothermal"）的并网**、**不识别 base↔base 电力线**。
  - `runRegionPhase`（line 790）：a 采集站/生物收集器（line 793 `if (node.type === "geothermal") continue; // 地热发电站并网在 M8 接入`）→ b 物流干线搬运（`resolveLogisticsLink` 只接受 `from.kind === "site" && to.kind === "base"`，**base↔base 完全未实现**）→ c 野采/读模型 → d `runForageCountdown`。
  - `setExtractorModule`（line 402）：`moduleAllowed` 才生效；`getSiteExtractorDemandKw`（line 626）moduleOn 时需求 ×2；产出 ×1.5 在 line 824 / 893。
  - `createRegionLink` / `previewRegionLink` / `removeRegionLink` / `setRegionLinkEnabled`：gate 绑定写 `entity.inLinkId` / `entity.outLinkId`（line 592 解绑删除），`nextRegionLinkId` 生成 `link_N`。
  - 采集站/链接增删重建顺序：目前每次 `runRegionPhase` 内 `.sort(compareIds)`（性能硬化可改为缓存）。
- `gates.ts`：入港缓冲用 `entity.outputs`（4 槽×50）；**无出港缓冲函数**（M8 base↔base 物流需要出港缓冲：`entity.inputs` 1 槽 ≤ `outputBufferPerSlot`=50，或设计取舍后写明）；`describeLink` 用 `regionNodeName(\`base_${slot}\`)` 找不到 `base_home`/`base_slot_2/3` 节点名 → 显示原始 id，M8 可顺带修。
- `state.ts`：`normalizeRegionState` 已兼容 `unlockedBaseSlots`、`extractors`（`moduleOn` 仅 true 保留、`buffers`、`slotIndex`）、`links`（`acc` floor）、`gateBindings`、`forage`；`normalizeEndpoint` 支持 `{kind:"base", slot, gateId?}`。**存档结构不需要升版本**，base↔base 链接可直接 roundtrip。
- `flags.ts`：`isEforgeBaseSlotUnlocked(state, planetId)` 只看 `state.eforge.region.unlockedBaseSlots`（1–3），`getEforgeBaseLockReason` 返回“未解锁：需前哨基地”。**注意：`ef_t_outpost` 科技与槽位解锁目前没有绑定**（M8 要决定：解锁前哨基地槽位 ×2 是科技 `ef_t_outpost` 完成后 `unlockedBaseSlots` 至少 2，还是仍靠据点等级/商店；计划书 `ef_t_outpost` 写“前哨基地槽位 ×2”，而 M7 商店 `shop_outpost_base` 与地区等级自动解锁并存——需在 PROGRESS 里记录决策）。
- `outpost.ts`（`src/game/eforge/outpost.ts`）：`resolveRegionLevel(buildValue)` → `{level, unlockedBaseSlots}`（L1=1、L2=2、L3+=3）；`purchaseEforgeShopOffer` 的 `module` 写 `eforge.modules.drive_module = true`；`outpostSlot` 增 `unlockedBaseSlots`；`drive_module` **未与采集站 `moduleOn` / `ef_t_module` 接线**（M8 要接：`ef_t_module` 研究完成或 `modules.drive_module` 均可开启 `moduleOn`）。
- `manifest.ts`：`EFORGE_POWER_RULES.nodes` 现有 `ef_core / ef_secondary_core / ef_heatpool / ef_relay / ef_pole`；**M8 需加 `ef_relay_x` / `ef_pole_x` 的节点规则**（计划 §4.7 表 C：息壤中继器自动连接 80 格内息壤电力设备、小范围供电；息壤供电桩自动连接 80 格内协议核心/息壤中继器 + 30 格内息壤供电桩与设备 —— 当前 `EforgePowerNodeRule` 只有 `linkRadius/coverRadius/generateKw/fuelGenerator`，可能需要扩展字段或按现有半径近似并记占位）。`EFORGE_POWER_RULES.fuels` 已有 `ef_wuling_mid_battery`（88 MJ / 2200 kW）。`EFORGE_BASES` 中 `verdant`/`prairie` 的 `requiredTechId: "ef_t_outpost"`。`EFORGE_PACK_VERSION = "0.4.0"`（可升 0.5.0）。`EFORGE_FORMAT_VERSION = 6`。`buildEforgeManifest()` 自动映射 buildings/items/recipes/techs。
- `types.ts`（`src/eforge/types.ts`）：`EforgeExtractorRule` **无注入字段**（地热 300 kW 需新增如 `powerInjectionKw?: number` 或常量）；`EforgePowerNodeRule` 如上；`EforgeGateRule` 有 `outputBufferPerSlot: 50`。

### 3.2 内容数据（`src/eforge/content/`）
- `buildings.ts`：`EFORGE_BUILDINGS` 现 36 个（表 B 16+research+splitter×2 + 表 C 5 + 表 D 12）。**M8 缺 11 个设备**（依据 §4.7 表 B/C 与设备 53 口径 = 表 B 25 + 表 C 7 + 表 D 12 + 采集站 9，**不含 `ef_research` 与分流器 ×2**）：
  - 表 B 新增 9：`ef_reactor_lg` 扩容反应池（chemical 50 kW ⚠️ P1 1.2）、`ef_purifier` 提纯机（chemical 50 ⚠️ P1 1.2）、`ef_conv_sg` 固气转化机（chemical 20 ⚠️ P1 1.3）、`ef_gas_reactor` 气体反应炉（chemical 50 ⚠️ P2 1.3）、`ef_waste` 废料处理机（chemical 30 ⚠️ P2，配方待核）、`ef_balance` 平衡炉（chemical 50 ⚠️ P2 1.5）、`ef_magic1` 明晦炉（chemical 50 ⚠️ P2 1.5）、`ef_magic2` 分影明晦炉（chemical 50 ⚠️ P2 1.5）、`ef_rebuild_port` 重建供应端口（kind `special` → 现有联合无 `special`，需扩 `EforgeBuildingDef.kind` 或归 `station`；P2 1.5）。
  - 表 C 新增 2：`ef_relay_x` 息壤中继器、`ef_pole_x` 息壤供电桩（P1）。
  - 现有 `ef_dismantler` 已有（`ef_t_fill`），气体灌装与拆解（赤铜耐压罐灌装、拆解满瓶/满罐 → 空瓶 + 内容液）需看物品表是否有 `*_jar`/`*_can`；`ef_copper_jar` 已存在。
  - 现有 `ef_tank`（`ef_t_dismantle`）、`ef_gas_tank`（`ef_t_gas`）、`ef_udpipe_in2/out2`（`ef_t_wuling3`）已在。
- `recipes.ts`：`EFORGE_RECIPES` 现 117 条（含 `matrix_research`）。**M8 新增配方要点**（已读计划书原文）：
  - 提纯机：赤铜溶液 ×4 → 赫铜溶液 ×1 + 沉积酸 ×1（2s，30/min，✅ endfieldtools）。
  - 反应池/扩容反应池共用表 10（50 kW，2s，30/min）新增：R4 赤铜粉末×1 + 沉积酸×1 → 赤铜溶液×1；R5 赫铜溶液×2 + 蓝铁粉末×1 → 赫铜块×1 + 污水×1；R6 重息壤×1 + 沉积酸×1 → 液化重息壤×1；R9 籽油花×1+清水×1→菜籽油×1（P2）；R10 平薯叶粉末×1+清水×1→饱食饲料×1（P2）；R11 球豆壳粉末×1+清水×1→双效饱食饲料×1（P2）。扩容反应池默认 2 并行、6 入 4 出 ⚠️（现有反应池配方绑定 `ef_reactor`；扩容池是否共享同一批配方、还是独立 `buildingId` 需看 `recipePolicies`/family 与 `getRecipesForBuilding` 逻辑——现有 `ef_reactor` 未在 recipePolicies，按 family chemical 匹配，新设备同 family 可共享，但计划 §8.1 第 3 条说“`ef_reactor` 只做反应池配方、`ef_purifier` 只做提纯配方…”，建议给 `ef_reactor_lg` 显式列出 R1..R8 或 policy，避免审计歧义）。
  - 表 9：固气转化机 息壤气×1 ⇄ 息壤×1（2s ⚠️ 占位）；洪炉 `ef_oven_heavy_xiranite` 已存在（重息壤 = 息壤×2 + 壤晶废液×1，现有 `ef_liquid_xiranite_poly` 即壤晶废液）；拆解机 任意满瓶×1 → 空瓶×1 + 内容液×1（2s ✅，赤铜耐压罐同理）→ 需要把 24 种 `ef_fbottle_*` 逐一拆解（或建一条规则化生成循环，与 24 条灌装对称）；气体灌装（赤铜耐压罐 × 气体 → 满罐，P1）与拆解。
  - 表 3：配件机 赫铜块→赫铜零件（⚠️ 同构）；塑形机 赫铜块×2→赫铜瓶（⚠️ 同构）。
  - 表 6：灌装 6 瓶 × 液体现有 24 条（`ef_fill_${bp}_${lp}`，产物 `ef_fbottle_${bp}_${lp}`）；M8 新液体（赤铜溶液 `ef_liquid_copper`、赫铜溶液 `ef_liquid_copper_enr`、沉积酸 `ef_liquid_acid`、惰性壤晶废液 `ef_liquid_xiranite_lowpoly` 等）→ 扩展满瓶种类（物品表需确认 `ef_fbottle_*` 变体是否齐；验证过 `ef_fbottle_copper_water`、`ef_fbottle_copperenr_water` 已存在；需要 grep 所有 `ef_fbottle_` 确认）。
  - 表 7：赫铜装备原件 = 赫铜零件×10 + 重息壤×10 → 赫铜装备原件（配比 ⚠️；物品 `ef_equip_script_4_4` **不存在**，需决定是否新增物品或复用 `ef_equip_script_4_3`）；赤铜装备原件：现有 `ef_winder_copper` 绑定 `ef_t_wuling2`，但计划 §4.9 把“赤铜装备原件”列在 `ef_t_wuling3` 解锁 → M8 需决定迁移（并把 `ef_t_wuling2` unlocks 同步去掉 `ef_winder_copper`）。
  - 表 5：中容武陵电池 ⚠️ 占位（估 2200 kW 燃料、1.5/min，现有 `ef_wuling_mid_battery` 物品存在；配方 id 可 `ef_pack_wuling_mid_battery`，建筑 `ef_packager`，技术 `ef_t_wuling3`）。
  - 表 2：灰芦麦→面粉 1:2 ⚠️（P2）；蓬茸锦草/荆刺芽针粉末（P2，混天 `ef_powder_03/04` 已存在）。
  - 表 8：武陵 4 作物（灰芦麦/苦叶椒/琼叶参/金石稻）已有采种/种植 8 条；农场 9 作物（平薯/茄果/青菜/脆蔗/球豆/多味菇/青叶莓/籽油花…共 9）并入种植机，副产 平薯→平薯叶、球豆→球豆壳 ⚠️；变种（映火荞花/黯银柑实/蓬茸锦草/荆刺芽针）每 32 次产 1 确定性副产 ⚠️（P2）。
  - 气体产物 P2 占位 / 明晦 / 阵列 / 气体反应炉 / 农场占位配方（放进 placeholder-list 的 `unreachable-pending`）。
- `technologies.ts`：20 节点，7 个 `planned: true` 且无 unlocks：`ef_t_wuling3`、`ef_t_dismantle`、`ef_t_gas`、`ef_t_array`、`ef_t_agri`、`ef_t_module`、`ef_t_outpost`。**M8 要解除计划书中属于本期的 planned 并填 `unlocks`**（`ef_t_wuling3`、`ef_t_gas`、`ef_t_outpost`、`ef_t_module` 一定有；`ef_t_array`/`ef_t_agri` 解锁设备/占位配方后可解除或保持 planned 视“P2 占位”口径；`ef_t_dismantle` 计划书 M8 未明确提，但拆解机/溶液线在 C11 有“气体灌装与拆解” → 决定后记录）。`ef_t_wuling2.unlocks` 含 `ef_tank`（实际 `ef_tank` 科技是 `ef_t_dismantle`）与 `ef_winder_copper`（可能迁移），需同步。
- `region.ts`（content）：36 节点 / 9 采集站 / linkTiers / gate 规则 / 3 据点 / 野采 20 物种 56 点均已在；**`ef_geothermal` 需补注入字段（300）**；沉积酸泉/惰气泉/息壤气泉节点已在（`ef_t_wuling3`/`ef_t_gas` 锁）；地热口 `geo_1/geo_2` 已在；`eco_ink`（`ef_t_array`）、`eco_aroma`（`ef_t_wuling3`）已在。
- `items.ts`：`EFORGE_ITEMS` 244 + `EFORGE_FOOD_ITEMS` 46 + `EFORGE_PENDING_SOURCE_ITEMS` 7 + `EFORGE_MISC_DERIVED_ITEMS` 3 = 300 注册物品（290 主表）。**M8 应尽量不新增物品**；若确需新增（气体灌装满瓶/重建物资/赫铜装备原件等），必须同步 `audit.test.ts` 第 11 条、`sources.md` 统计、`placeholder-list.md`，并在提交信息说明。已确认存在的相关物品：`ef_liquid_copper`、`ef_liquid_copper_enr`、`ef_copper_enr`、`ef_copper_enr2`、`ef_copper_enr_cmpt`、`ef_xiranite_enr_heng`、`ef_copper_enr_bottle`、`ef_liquid_acid`、`ef_gas_inert`、`ef_gas_xiranite`、`ef_gas_acid`、`ef_wuling_mid_battery`、`ef_liquid_xiranite_enr`、`ef_copper_jar`、`ef_liquid_xiranite_lowpoly`。**未找到**：`ef_copper_enr_jar`、`ef_equip_script_4_4`、`ef_precip_acid`（节点 resource 用的 id——注意：`res_acid_1.resource = "ef_precip_acid"`，而物品表里叫 `ef_liquid_acid`；M8 要查这是否是 bug —— `getRegionNode` 资源点 `resource` 需要对应物品 id，采集站产物直接是 `node.resource`，若 `ef_precip_acid` 不存在则是**关键缺陷，必须先查清并修正**（改节点 resource 为 `ef_liquid_acid` 或物品表补 `ef_precip_acid`）。同样检查 `res_inert_*` 的 `ef_inert_gas`、`res_xirang_*` 的 `ef_xirang_gas` 是否存在于物品表（grep 未命中！物品表里是 `ef_gas_inert` 和 `ef_gas_xiranite`）→ **三个气体/酸节点的 resource id 与物品表不一致，这是 M8 必须先修的高优先 bug，会影响 P1 可达性审计**。重建物资相关物品未找到。

### 3.3 读模型 / 界面
- `regionReadModel.ts`：`EforgeRegionExtractorReadout.moduleOn` **仅 isMulti 时写入**（line 553），M8 要对所有 `moduleAllowed` 暴露；`powerLinks` 仅筛 site 链接、`logisticsLinks` 仅 `from.kind === "site"` → base↔base 链接需新增基地级读数 / 全局读数；`EforgeRegionAlertCode` 11 种需扩展（源/目标 gate 缺失、出港缓冲满等）；`getEforgeRegionReadModel` 每步重算全部（性能 §7.2 第 2 条：读模型按 step 记忆化，UI 250 ms 采样）。
- `RegionSitePanel.tsx`（480 行）：电驱模块开关**仅对生物收集器渲染**（line 245 `isCreature && extractor.rule?.moduleAllowed`；line 205 仅 isCreature 分支显示），M8 泛化到 `extractor.rule?.moduleAllowed`；line 473–477 地热提示文案“并网注入在后续里程碑接入” → 更新并接真实注入读数。
- `RegionLinkDialog.tsx`：需读全文确认现状（上轮未读，可能已有“无空闲接入港”分支或为空）；M8 要求“无空闲接入港 → 前往基地建造”路径。
- `BaseSwitcher.tsx`（已读全文，46 行）：已按 `getEforgeBaseSlots()` 渲染 3 槽、未解锁显示锁定原因并只提示；**当 `unlockedBaseSlots` 增到 2/3 时自动可切**，M8 需确认 `onSwitchBase` 在 `EforgeHud`/`RegionMapView` 中能切到新基地、且新基地可放核心/接入港（`placeBuilding` 对 `verdant`/`prairie` 的辖区判定是否基于 `isEforgeBaseSlotUnlocked`）。
- `GateInspector.tsx`（64 行）：已显示出港绑定 `data-gate-out-binding`、`linkDescription`；覆盖需包含 base↔base。
- `EforgeHud.tsx`、`App.tsx`、`GamePanels`：HUD 入口、面板挂载、检视器。
- 区域图：`RegionMapView`（793 行，§7.2 第 4 条要求单 Canvas2D、底图/网格离屏缓存、视口裁剪、切基地取消 rAF、命中检测先判野采点再线性 36 节点）。

### 3.4 性能基线（§7.1 / §7.2 / §7.3）
- 需要新建 `scripts/bench-eforge.mjs`：Node 直接 import 引擎生成档 A/档 B（先读上游 `performanceFixtures.ts`/`performanceHarness.ts` 尽量复用），分别测 `advanceSimulation(state, 1)` × 600 步、区域 phase 单独计时（预分配累加器）、电力重建/分配、内容注册、存档写读；区域图渲染/冷启动/切换基地用 Playwright 对打包 App 采样（M9 再打 App，M8 可先用 vite dev/preview 或 Playwright 页面）；输出 `perf/eforge-baseline.json`；`perf:gate` 对比阈值；`docs/eforge/perf.md` 记录前后数据；`package.json` 加 `bench:eforge`、`perf:gate`；`check-eforge.mjs` requiredFiles 追加。
- §7.1 阈值（写进 bench，超标失败）：
  - 档 A 单基地（150 生产设备 + 30 气体散布机 + 6 接入港 + 600 带 + 200 管 + 800 在途物品）`advanceSimulation(state,1)` × 600 步：均值 ≤ 25 ms/步、P95 ≤ 40 ms；
  - 档 B 三基地 + 区域（档 A 主基地 + 前哨 ×2 各 40 设备 + 2 gate + 120 带 + 区域 36 节点/56 野采点/200 采集站（≤6 生物收集器）/60 物流干线/40 电力线，其中基地↔基地干线 10 条、地热并网 2 条）：均值 ≤ 35 ms/步、P95 ≤ 55 ms；
  - 区域 phase（`preparePowerDemands` + `runRegionPhase` 单独计时）：合计 ≤ 0.5 ms/步（`preparePowerDemands` ≤ 0.2 ms/步；野采 d 步 ≤ 0.01 ms）；
  - 环境增量开销 ≤ 3 ms/步；电力求解（60 节点/含 ≤40 条区域外送/并网链接）：重建 ≤ 1.5 ms、每步 ≤ 1 ms；内容注册（290 物品/120+ 工业 + 73 混天配方/53 设备/20 科技/36 节点/20 物种 56 野采点）≤ 80 ms；区域图渲染 rAF ≤ 1.5 ms/帧（切基地画布 rAF 暂停）；切换基地 ≤ 150 ms；冷启动 ≤ 3.5 s；新局进入 ≤ 2.5 s；画布帧率 P50 ≥ 55 / P95 ≥ 40 FPS；存档（档 B 写+读）≤ 350 ms、≤ 1.6 MB（`eforge.region` ≤ 64 KB）；内存档 B 稳态 RSS ≤ 500 MB；包体 zip ≤ 140 MB（M9）。
- §7.2 九条设计要点（逐项落地并记录前后数据）：①区域 phase O(节点+链接)、采集站/链接增删时重建排序缓存、野采 56 点单次整数循环零分配、中间量预分配 `Int32Array`/`Float64Array`、干线 `acc` 整数定点；②派生量不落盘、`regionReadModel` 按 step 记忆化、UI 250 ms 采样；③多基地循环只碰已解锁槽位 1–3 个（**现状 engine 仍遍历 `PLANET_LIST`，必改**）、无实体基地 O(1) 跳过、`preparePowerDemands` 只扫 `kind === "power"`；④区域图单 Canvas2D、离屏缓存、视口裁剪、命中检测、切基地取消 rAF；⑤电力连通分量仅变化时重建、每步 O(设备)、外送/并网一次汇总；⑥gate 输出口复用取货口批量拉货、管道与带子共用推进函数；⑦`getVisible*`/`getRecipesForBuilding`/`getTechUnlocks` 按 `rules.generation` 记忆化、区域静态索引 `byId`/`byResource` 模块加载时建只读索引；⑧简报/诊断仅面板打开且版本变化时算；⑨既有热点 + 裁剪（`docs/PERFORMANCE_OPTIMIZATION_PLAN_2026-07.md` §4 清单，只改有证据的）。
- `perf/` 目录可能尚不存在，需创建并在 `scripts/bench-eforge.mjs` 写 `perf/eforge-baseline.json`（确认 .gitignore 是否忽略 perf/；若不忽略则提交基线）。

## 4. 审计与测试要点（M8 需扩写 / 同步）

- `src/eforge/audit.test.ts`：
  - 第 1 条 ID 闭合：新增设备/配方/科技/物品/节点 resource 引用必须存在——**先修 `ef_precip_acid`/`ef_inert_gas`/`ef_xirang_gas` resource id 不一致**（见 §3.2 末尾）。
  - 第 2 条：M8 验收“P1 全部可达；P2 仅剩明晦/阵列/气体反应/农场占位且已登记 → 写入 `placeholder-list.md` 的 `unreachable-pending` 清单”。现审计只断言 P0 可达 → 增加 P1 可达断言（排除 `unreachable-pending` 列表，列表从 placeholder-list 解析或常量导出并双向校验）。
  - 第 3 条：`functional` 白名单（现含 `ef_dismantler`、`ef_geothermal` 等，仅检查 `kind === "machine"`）；新增设备中 `ef_rebuild_port`（非 machine）无需配方；`ef_gas_reactor`/`ef_balance`/`ef_magic1`/`ef_magic2`/`ef_waste` 若 P2 无配方 → 必须进 `functional` 或提供占位配方（计划：P2 占位配方→有配方，可放 placeholder 配方；二选一并注明）。
  - 第 5 条：新增设备/配方/物品的 tier/version/source 合法，`sources.md` 含“M8 追加”与 all versions。
  - 第 7 条：`extractors` 长度 9 不变；第 8 条 20 科技 / 分组 11-6-3 不变。
  - 第 11 条：物品计数 `290/244/46/300` —— **若不新增物品则不变；若新增须同步并说明**。
  - 第 10 条（M6）断言 `ef_t_wuling2.planned === undefined` 且 unlocks 均在声明的建筑/配方/采集站中 → M8 迁移 `ef_winder_copper` / `ef_tank` 时同步该条（或新增 M8 `it`）。
  - 新增 M8 `it`：武陵三期/气体/阵列/农场/电驱/前哨科技去 planned + unlocks 指向声明项；`ef_purifier`/`ef_reactor_lg` 配方归属（只做各自配方）；数据快照计数（物品 290 / 设备 53 口径 / 配方 120+ 工业 + 73 混天 / 科技 20 / 区域节点 36 + 野采点 56 / 物种 20）——**设备 53 口径 = 表 B 25 + 表 C 7 + 表 D 12 + 采集站 9，不含 `ef_research` 与分流器 ×2；现有 36 + M8 新增 11 = 47 ≠ 53 → 需核对口径并把差值来源写在测试注释或 PROGRESS（可能表 B/C 还有少量未建条目，或采集站 9 不在 EFORGE_BUILDINGS 里导致 47+9 采集站中部分与表 B 重叠；请以 §4.7 表 B/C/D 原文逐个对照列清单后定死）**。
- `src/game/eforge/region.test.ts`：
  - 第 4 条扩充：地热并网（`ef_geothermal` 建站 + 电力线 → `preparePowerDemands` 的 `importSupplyKw = min(300, capacityKw)`（地热站启用时）→ 主基地电网 +300 kW；外送优先级 3 先削）。
  - 新增第 6 条：多基地隔离（基地 A 停电不影响基地 B；`unlockedBaseSlots` 解锁 `verdant` 后建第二核心/接入港 → base↔base 物流经两端 gate 搬运精炼中间体 40/min；两端各占空闲 gate；出港缓冲、删除拦截、gate 缺失告警）。
  - 第 7 确定性：600 步哈希写死（若新增固定内容后哈希变，记录具体值）；第 8 守恒；第 9 性能（区域 phase ≤ 0.5 ms/步，保持绿，最好把 600 步克隆方式改成预分配复用避免 JSON 克隆计入外部开销——注意断言门槛）。
- 新演示测试：参考 `src/game/eforge/m4-demo.test.ts`、`m6-demo.test.ts` 建 `m8-demo.test.ts`（一条 `it` 走完卡片演示：武陵三期 → 沉积酸泉建二型耐酸水泵 → 提纯机（赤铜溶液×4→赫铜溶液+沉积酸）→ 赫铜线 → 中容武陵电池；地热并网 +300 kW；前哨基地基地↔基地干线 40/min）。
- 新增测试文件建议：`src/game/eforge/module.test.ts`（电驱模块 UI/依赖/耗电×2/产出×1.5）、`src/game/eforge/multiBase.test.ts` 或并在 `region.test.ts`、`src/game/eforge/powerGeothermal.test.ts` 或并在 `region.test.ts`。
- 界面测试：`src/game/eforge/regionUi.test.tsx`、`ui.test.tsx` 需覆盖 `RegionLinkDialog` 无空闲 gate → “前往基地建造接入港”、`BaseSwitcher` 开放前哨、`RegionSitePanel` 电驱模块泛化与地热并网读数、`GateInspector` 出入港绑定 + base↔base 描述。
- 哈希同步：`fauna.test.ts`（`1c8bdd8d`）、`forage.test.ts`（`8d8336bc`）——M8 如果改开局（如解锁槽位/新订单物品池）或改 `runRegionPhase` 顺序/数值，必然要同步，需在提交信息和 PROGRESS 里说明“同步哈希原因与前后值”。

## 5. 建议实施顺序（可调整，但一次只推进一个子块 + 每步 check:eforge）

1. **数据修复与口径**：修 `ef_precip_acid`/`ef_inert_gas`/`ef_xirang_gas` resource id 不一致；核对设备 53 口径；查清 `RegionLinkDialog.tsx` 现状；决定 `ef_t_outpost` 与 `unlockedBaseSlots` 的绑定策略（科技完成即解锁 vs 等级/商店）并写在 PROGRESS。
2. **武陵三期数据**（`ef_t_wuling3`）：新增 `ef_reactor_lg`、`ef_purifier`；配方（提纯、R4/R5/R6、中容武陵电池、赫铜零件/瓶/装备原件、赤铜装备原件迁移、多口暗管已有、物流干线 Mk.III 已有）；解锁 `ef_t_wuling3` 并填 unlocks；`ef_pump2` 已有。
3. **气体/阵列/农场 P2 占位**（`ef_t_gas`/`ef_t_array`/`ef_t_agri`）：新设备 `ef_conv_sg`、`ef_gas_reactor`、`ef_balance`、`ef_magic1`、`ef_magic2`、`ef_rebuild_port`、`ef_waste`；固气转化配方；占位配方/物品登记 `unreachable-pending`；`ef_t_module`/`ef_t_outpost` 去 planned + unlocks；`ef_relay_x`/`ef_pole_x` + power 规则。
4. **地热并网 + 多基地引擎**：`EforgeExtractorRule.powerInjectionKw`（300）；`preparePowerDemands` 读地热口并网链接 → `importSupplyKw`；`runRegionPhase` 移除 `geothermal continue`、并网供电只依赖链接（地热站启用）；`engine.ts` 只遍历已解锁基地槽位；`RegionLinkDialog` / `BaseSwitcher` / `RegionSitePanel` / `GateInspector` UI；`ef_t_outpost` 解锁槽位。
5. **基地↔基地链接**：`previewRegionLink` / `createRegionLink`（两端 base 各占空闲 gate：`inLinkId`/`outLinkId`，logistics 用 `to`/`from` 两侧 gate；物品玩家手选）、出港缓冲（`entity.inputs`，1 槽 ≤50）、`runRegionPhase` base↔base 搬运（出港缓冲 → 目标入港缓冲，经出港干线取走出港缓冲，P1）、读模型/告警、`getGateRemovalBlockReason`、`describeLink` 修复。
6. **电驱模块**：`ef_t_module` 完成（或 `modules.drive_module`）允许 `setExtractorModule`；`regionReadModel` 对所有 `moduleAllowed` 输出 `moduleOn`；`RegionSitePanel` 泛化开关 UI；需求 ×2、产出 ×1.5 现有逻辑保留验证。
7. **性能**：`scripts/bench-eforge.mjs` + `perf:gate` + `docs/eforge/perf.md` + `package.json` 脚本 + `check-eforge.mjs` requiredFiles；§7.2 按证据逐项优化（先跑基线再改，记录前后数据）。
8. **测试与审计**：`audit.test.ts` 扩写；`region.test.ts` 第 4/6/7/8/9；`m8-demo.test.ts`；UI 测试；哈希同步；`sources.md` / `placeholder-list.md` / `PROGRESS.md` / `.workbuddy/memory/2026-12-24.md` 更新。
9. 收尾：`npm run check:eforge` → `npm run test:upstream:core` → `npm run test:e2e:eforge -- --output=.pw-e2e-out` → `npm run test` 全量；`git status` 检查；提交 `feat(eforge): M8 武陵三期与内容补全`（身份 panxian-AI）；最终回复按规则输出。

## 6. 新对话开场方式（直接复制下面这段发给助手即可）

```
先读 E:\2026-12-23-17-48-12\M8-HANDOFF.md（完整交接），再读 docs/IMPLEMENTATION-PLAN.md 的 M8 卡片与 docs/eforge/PROGRESS.md 末尾 M7 段落。
工作区 E:\2026-12-23-17-48-12，HEAD 95a6a1a，工作区干净。按交接文件 §5 的建议顺序开始实施 M8：
先做「数据修复与口径」子块（修 ef_precip_acid/ef_inert_gas/ef_xirang_gas resource id 不一致、核对设备 53 口径、读 RegionLinkDialog.tsx、定 ef_t_outpost 与 unlockedBaseSlots 绑定策略），
每完成一个子块跑 npm run check:eforge 并把进度追加到 docs/eforge/PROGRESS.md；一次只推进一个子块，不要改上游测试断言（必要的同步要说明），
提交身份 panxian-AI <346913944+panxian-AI@users.noreply.github.com>，最终提交格式 feat(eforge): M8 武陵三期与内容补全。全部完成后按交接文件 §0 的收尾规则输出改动清单、测试结果原文、逐条验收对照与遗留问题。
```

## 7. 已知坑 / 注意事项（M5–M7 踩过的）

- `vitest.config.ts` 必须保持 `pool: "vmThreads"` + `isolate: true`；测试若用 `vi.useFakeTimers` 或 localStorage 记得清理。
- `eforge.core` 模式与 legacy 测试（`test:upstream:core`）互不影响：`isEforgeRules()` 只在 `bootstrapEforgeContent()` 之后为 true；测试间用 `resetEforgeBootstrapForTests()` + `bootstrapEforgeContent()`（`beforeEach`）。
- `check-eforge.mjs` 禁止品牌词（包括注释外任何字符串）；新增文件记得加 `requiredFiles`；`id:` 必须 `ef_` 前缀。
- `createInitialState.ts` 不得引用 legacy id（`iron_ore|copper_ore|"ashen"|"frost"|matrix_lab`）。
- 存档不升版本号（保持 v6 / formatVersion 6）：`normalizeRegionState` 已兼容新字段，但新增顶层字段时需在 `state.ts` 归一化并在 `storage.ts`/`saveFieldContract` 检查是否需要同步（先读 `src/eforge/state.ts` 全文与 `src/game/eforge/state` 相关归一化）。
- 引擎热路径（`engine.ts` 的 `simulateStep`、`power.ts`、`region.ts`）改完要同时看 legacy 上游测试与 eforge 测试；`advanceSimulation(state, seconds)` 在 eforge 下每秒一步（1s/步）。
- 区域 `runRegionPhase` 中采集站/链接按 id 升序；任何遍历/排序变化影响确定性哈希，改完必须重跑 `region.test.ts` 第 7 条、`fauna.test.ts`、`forage.test.ts` 并在 PROGRESS 记录。
- 中文文案是直接硬编码的（提示 / 按钮 / 告警），断言常对精确文案（如 `"主基地没有空闲的接入港。请进入基地，在辖区内建造接入港后再回来绑定。"`、`"未通电：源矿点 A 没有可用电力线或基地电网供电不足。在区域图从基地拉一条电力线到该点。"`）——改文案会破测试，改动前 grep 测试断言。
- `scripts/introspect`/生成脚本：`scripts/gen-items.mts`、`scripts/gen-huntian.mts` 不要手改生成产物；物品/混天配方改动需走脚本或明确说明。
- 打包/桌面（M9）不在本期；`perf:gate` 的渲染/冷启动指标如果依赖打包 App，M8 可先用 `vite preview`/Playwright 测页面指标并在 `perf.md` 说明口径。

## 8. 快速命令

```bash
cd /e/2026-12-23-17-48-12
git status --short && git log --oneline -3
npm run check:eforge
npm run test:upstream:core
npm run test:e2e:eforge -- --output=.pw-e2e-out
# M8 新增后：
npm run bench:eforge
npm run perf:gate
npm run test            # 全量 vitest（时间长，注意 timeout）
```
