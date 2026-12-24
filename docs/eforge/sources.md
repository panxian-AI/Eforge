# 集成工造 Eforge · 数据来源与版本分布（首版，M4）

本文件由 §8.1 第 5 条要求维护：记录 `eforge.core` 内容包中物品 / 设备 / 配方 / 科技的 `version` 分布与数据来源。

## 1. 数据口径

- **290 主表物品** = 244 项主表（`content/items.ts` 的 `EFORGE_ITEMS`）+ 46 项第 19 类新食品（`content/huntian.ts` 的 `EFORGE_FOOD_ITEMS`）；第 19 类另 4 项复用第 15 类 itemId，不重复建 id。
- **另有 10 项注册物品**（不计入 290 主表）：7 项 `EFORGE_PENDING_SOURCE_ITEMS`（P2 敌怪 / 精英掉落，仅作 misc 配方占位输入）+ 3 项 `EFORGE_MISC_DERIVED_ITEMS`（§4.7 表 12 的 17 条配方引用但 §4.6 第 15 类 25 项清单未列的药剂衍生）。故运行时注册物品共 **300 项**。
- **160 条配方** = 87 条工业配方（`content/recipes.ts`）+ 73 条 misc 混天配方（`content/huntian.ts`，由 `scripts/gen-huntian.mts` 从 `docs/data/recipes.json` 生成，严禁手抄）。
- **1 条科研协议配方** `matrix_research`（`content/recipes.ts` 末尾，绑定研发站 `ef_research`，3s/批占位）：沿用上游按 id 分支的特殊流程，无固定输入输出，按选中科技 `costs` 消耗研究数据推进进度；不计入 160 条内容配方，只允许 `ef_research` 使用（不按 family 泛化）。
- **22 种设备 / 设施**（`content/buildings.ts`，含 M4 追加的 12 台合成设备与 `ef_huntian` / `ef_research`）。
- **20 个科技节点**（`content/technologies.ts`，§4.9：基础工业 11 / 武陵工业 6 / 拓展 3）。

## 2. version 分布（M4 实测）

| 类别 | 总数 | base | 1.1 | 1.2 | 1.3 | 1.5 | agri |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 物品（含 10 项非主表） | 300 | 145 | 55 | 18 | 10 | 24 | 48 |
| 设备 / 设施 | 22 | 22 | 0 | 0 | 0 | 0 | 0 |
| 配方（工业 + 混天） | 160 | 128 | 8 | 2 | 0 | 0 | 22 |
| 科技节点 | 20 | 12 | 3 | 2 | 1 | 1 | 1 |

## 3. source 分布（M4 实测）

| 类别 | verified | derived | placeholder |
| --- | ---: | ---: | ---: |
| 物品（含 10 项非主表） | 133 | 91 | 76 |
| 设备 / 设施 | 17 | 0 | 5 |
| 配方（工业 + 混天） | 151 | 5 | 4 |
| 科技节点 | 1 | 0 | 19 |

## 4. 主要来源

- **公测基础工业（base）**：源矿 / 紫晶矿 / 蓝铁矿、精炼 / 粉碎 / 配件 / 塑形 / 研磨 / 封装 / 灌装 / 装备原件 / 采种 / 种植线、谷地电池、协议核心 / 热能池 / 电网（官方「设备图鉴」与版本更新说明）。
- **1.1 新潮起故渊离**：武陵一期（天有洪炉 / 息壤 / 液化息壤 / 液气转化机）、赤铜矿、生物野获与野外小虫。
- **1.2 春晓时**：重息壤、壤晶、赫铜系、提纯与扩容反应池（部分未公开细节按 `derived` / `placeholder`）。
- **1.3 向渊行**：气体工业（惰气 / 息壤气 / 固气转化 / 气体反应炉）。
- **1.5 穿越甚大蘑境**：明晦 / 阵列系、衡铜 / 辉铜 / 明晦息壤、重建供应端口。
- **agri 农场 / 食品线**：农场 9 作物、面粉 / 淀粉 / 砂糖 / 菜籽油等食品工业中间体、第 19 类混天制品中的 agri 风味项。
- **混天 73 条 misc 配方**：由 `scripts/gen-huntian.mts` 从 `docs/data/recipes.json` 的 `simpleRecipes`(17) / `simpleFoodRecipes`(50) / `simplePowderRecipes`(6) 自动生成，统一 2s/批 ⚠️，逐条保留 `wikiId` 供审计 A2 反查。
- **本作原创占位**：研究数据 3 档、混天合成器、科技成本、全部 `costs` 与链接成本、区域图野采点坐标与再生步数、生物聚集区掉落表 `slots`、13 条含待补原料的食品。

## 5. M5 追加（物流扩展与蓝图，未改上方 M4 实测表）

- 新增 13 台物流设备（`source: "placeholder"`，`docs/eforge/placeholder-list.md` §1 登记）：`ef_splitter` / `ef_pipe_splitter`、`ef_loader` / `ef_unloader`、`ef_protocol_box`、`ef_tank` / `ef_gas_tank`、`ef_udpipe_in` / `ef_udpipe_out` / `ef_udpipe_in2` / `ef_udpipe_out2`、`ef_bus_src` / `ef_bus_seg`。
- 蓝图分享码 `EFB1.`（纯 JS zstd Raw 帧 + base64url + CRC32 4 字节校验）、系统蓝图 2 张（`系统·基础电池模块`、`系统·接入港卸货模块`，随 `ef_t_logistics` 赠送）、批量事务（移动/旋转/复制/删除/收纳，含已绑定接入港删除拦截）。
- 3 条演示由确定性单测覆盖（`pipes.test.ts` 管道灌装、`blueprintShare.test.ts` 接入港卸货模块粘贴、`batch.test.ts` 8 台精炼炉批量复制）；UI 分享码导入导出与管道连线交互顺延后续里程碑。

## 6. M6 追加（合成环境场与武陵二期，未改上方 M4/M5 实测表）

- **C4 环境场规则**（`manifest.ts` `EFORGE_ENVIRONMENT_RULES`）：因子 `acid`（酸气氛围，max 3）；发射器 `ef_gas_spreader` 半径 10 格（640px）strength 1；自然基线 Eforge 全 0（可配数据）。
- **气体散布机 `ef_gas_spreader`**（`source: "placeholder"`，10 kW 耗电 ⚠️）：配方 `ef_spread_acid`（酸气×1 → ∅，10s/次，6/min，官方「维持氛围至少 6/min」= `verified`）。
- **环境约束配方 S12 `ef_smelt_burnt_copper`**：赤铜块×1 + 酸气×1 → 灼铜块×1，4s，`environment: { acid: 1 }`，`source: "placeholder"`（环境叠加验证用例；灼铜线属 P2）。
- **赤铜线 source**：`ef_smelt_copper_nugget`（赤铜矿→赤铜块，精炼炉液体模式）与 `ef_crush_copper_powder`（赤铜矿→赤铜粉末）沿用 M4 `derived`；新增 `ef_parts_copper` / `ef_shape_copper_bottle` / `ef_winder_copper` 赤铜零件 / 瓶 / 装备原件占位配方（`derived`，配比同构 ⚠️）；`ef_conv_precip_to_acid` / `ef_conv_acid_to_precip` 沉积酸⇄酸气（`verified`，1.2）。
- **武陵二期 `ef_t_wuling2`** 解除 `planned`（可研），解锁 `ef_miner_water` / 赤铜线配方 / 暗管 / 储液罐等。
- **M6 系统蓝图**：`系统·采种循环`（随 `ef_t_plant`）、`系统·酸气供料模块`（随 `ef_t_wuling1`）；`系统·武陵赤铜模块` 依赖 1.2 赤铜溶液/提纯线，顺延 M8。

## 7. M7 追加（工业简报 / 据点地区建设 / 开局引导，未改上方 M4–M6 实测表）

- **据点静态配置** `src/eforge/content/outpost.ts`（全部 `source: "placeholder"`）：订单槽 3、刷新 20 分钟（模拟秒 1200）、地区等级 5 级（谷地前哨 0 / 武陵前哨 10 / 集成工业区 40 / 区域工业枢纽 100 / 武陵中枢 200 累计建设值；基地槽位 1/2/3/3/3；订单量倍率 1/1.5/2/3/4）、调度商店 4 货架（电驱模块 30 券 L1 限 1、研究数据·基础 ×5 20 券 L1、铁零件补给 ×10 12 券 L1、前哨基地基座 80 券 L2 限 1）。
- **订单奖励口径**（本作原创占位）：单位券价按物品档位 P0=1 / P1=2 / P2=3 券每件；建设值 = 券 ×0.8；订单量 = `max(2, round(4×倍率)) + 哈希余数(max(1, round(6×倍率)))`；订单生成确定（FNV-1a，种子含 tick / slot / tokens / buildValue / level）。
- **订单物品池**：已解锁（`requiredTechId` 缺省或已完成）的 `ef_` 工业配方固体产物，排除 `domain: "misc"`、气体产物与研究数据；按 itemId 排序。
- **6 步开局引导** `src/game/eforge/onboarding.ts`：步骤与文案为本作原创（对应 §9 M7 卡片「含区域图 → 基地 → 接入港三步」），完成条件纯读 state，无新增数据表。
- **简报窗口**：`minute / ten-minutes / hour` 沿用上游生产统计窗口，实际产出与消耗在生产历史存在时按窗口均值覆盖（与 `productionStatistics` 同口径）。

> 详细待校对项见 `docs/eforge/placeholder-list.md`；官方只公布「新增了什么」，具体数值以社区 wiki 为准并标 `source`。
