# 集成工造 Eforge · 占位清单（首版，M4）

本文件由 §8.1 第 5 条与第 10 条要求维护，分「待校对数值 / 待校对配方 / 整条占位」三节，并登记 A2 要求的 7 项 `PENDING_SOURCE_INPUTS` 与 13 条含待补原料的食品。

## 1. 待校对数值

- 混天合成器 `ef_huntian`：3×3、15 kW、4 通用输入 + 1 输出、输入/输出每槽 50、成本 `ef_iron_part ×10 + ef_crystal_shell ×10`，全部 ⚠️。
- 混天 73 条 misc 配方统一 `2s/批` ⚠️（原作「简易制作」无耗时/无设施，属本作原创归档）。
- 生物收集器 `ef_bio_collector`：5s/槽、10 kW、成本 `ef_iron_part ×8 + ef_amethyst_part ×8`、掉落 `slots` 表，全部 ⚠️。
- 野采点 56 处坐标、20 物种 `yield`（2 或 1）与 `respawnSteps`（600–1800 步）⚠️。
- 全部设备 `costs`、物流干线档位容量（120/240/480）与成本、电力线档位（100/300/600 kW）、接入港缓冲（4 槽 ×50）、`ef_geothermal` 300 kW、次级核心数值、环境半径 10 格与叠加上限 3、链接在途延迟仅 UI 估算。
- 科技树 20 节点成本（3 档研究数据）、研发站生产配比（6s/8s/10s）、研究数据 3 种物品 —— 本作原创占位（用于替代终末地「工业点数」）。
- 研发站「研究模式」配方 `matrix_research`（3s/批，沿用上游科研流程按选中科技 `costs` 消耗研究数据）—— 耗时占位。
- **M5 新增 13 台物流设备**（`source: "placeholder"`，数值 ⚠️）：`ef_splitter` / `ef_pipe_splitter` 分流器、`ef_loader` / `ef_unloader` 仓库存货口/取货口、`ef_protocol_box` 协议储存箱、`ef_tank` / `ef_gas_tank` 储液罐/储气罐、`ef_udpipe_in` / `ef_udpipe_out` / `ef_udpipe_in2` / `ef_udpipe_out2` 暗管入口/出口/多口、`ef_bus_src` / `ef_bus_seg` 存取线源桩/基段；管道基础 120/min、限流档 6..60（步长 6）、暗管 ≤300 格、仓储口 30/min、贴靠 2 格、源桩 1 座/基地均见 `manifest.ts` `EFORGE_LOGISTICS_RULES`。
- **M6 气体散布机 `ef_gas_spreader`**（`source: "placeholder"`，10 kW 耗电 ⚠️、3×3）：配方 `ef_spread_acid`（酸气×1 → ∅，10s，6/min）；环境半径 10 格（640px）、strength 1、因子 `acid` max 3 见 `manifest.ts` `EFORGE_ENVIRONMENT_RULES`。
- **M6 S12 灼铜块 `ef_smelt_burnt_copper`**（`source: "placeholder"`，4s，配比 ⚠️）：赤铜块×1 + 酸气×1 → 灼铜块×1，`environment: { acid: 1 }`（环境叠加验证用例，灼铜线属 P2）。
- **M6 赤铜零件 / 赤铜瓶 / 赤铜装备原件**（`ef_parts_copper` / `ef_shape_copper_bottle` / `ef_winder_copper`，`derived`）：配比按表 3 / 表 7 同构推算 ⚠️。
- **M7 据点 / 地区建设**（`src/eforge/content/outpost.ts`，全部 `source: "placeholder"`）：订单槽 3、刷新 20 分钟；地区等级门槛 0 / 10 / 40 / 100 / 200 累计建设值；基地槽位 1/2/3/3/3；订单量倍率 1/1.5/2/3/4；订单奖励单位券价 P0=1 / P1=2 / P2=3 券每件、建设值 = 券 ×0.8、订单量 4..10 起（含哈希余数）。
- **M7 调度商店 4 货架**（`placeholder`）：电驱模块 30 券（L1，限 1）、研究数据·基础 ×5 20 券（L1）、铁零件补给 ×10 12 券（L1）、前哨基地基座 80 券（L2，限 1）。

## 2. 待校对配方

- 武陵一期后 `⚠️` 反应与凝胶配方（S11/S12、重息壤比例、武陵药剂线、武陵电池、赤铜/赫铜装备原件配比）。
- M6 接入的 `ef_spread_acid`（酸气散布，10s/次 = 6/min，节拍/耗电 ⚠️）与 `ef_smelt_burnt_copper`（S12 灼铜块，4s 与配比 ⚠️）；`ef_conv_precip_to_acid` / `ef_conv_acid_to_precip`（沉积酸⇄酸气，2s ⚠️）已按 1.2 表接入，待 M8 统一校对。
- 气体 / 明晦 / 阵列全部配方（P2，M8 集中校对）。
- 表 6 灌装机武陵药剂线（锦草软饮 / 芽针针剂 / 锭剂 / 冲剂 / 凉茶 / 喷剂 / 药粉）同构占位，待 M8 按社区 wiki 逐条校对。
- 表 8 种植「副产变种」自定规则（映火荞花、黯银柑实、蓬茸锦草、荆刺芽针为配方自举链，M8 校对）。

## 3. 整条占位

- `ef_research_basic` / `ef_research_advanced` / `ef_research_precision`：研究数据 3 档（本作原创）。
- `ef_muck_xiranite_1..3` 膨地啪系列、`ef_gas_*` 气体产物、`ef_copper_ming` / `ef_copper_hui` 明晦系、`ef_copper_bright` 辉铜系、`ef_filter_core` / `ef_copper_xiranite_*` 元件组件（`source: "placeholder"`，P2 整条占位）。
- `ef_bottled_insec1_1` / `ef_bottled_insec2_1` / `ef_bottled_moss_1_2_1` 等刻术 / 附术 / 意乱药剂（`source: "placeholder"`）。

## 4. PENDING_SOURCE_INPUTS（A2 登记，7 项 P2 敌怪 / 精英掉落）

以下 7 项仅作 13 条 misc 食品配方的输入占位，不进 290 主表、不进生物聚集区掉落表，P2 补来源后转 `verified`：

| itemId | 名称 | 来源（待补） |
| --- | --- | --- |
| `ef_drop_lbmob_1` | 草籽干粉 | P2 敌怪 / 精英掉落 |
| `ef_drop_lbshamman_1` | 软骨碎屑 | P2 敌怪 / 精英掉落 |
| `ef_drop_jzmonk_1` | 百年陈皮 | P2 敌怪 / 精英掉落 |
| `ef_drop_mushbug_1` | 菌王之尘 | P2 敌怪 / 精英掉落 |
| `ef_drop_ethillu_1` | 回响尘埃 | P2 敌怪 / 精英掉落 |
| `ef_drop_klbuds_1` | 残影露滴 | P2 敌怪 / 精英掉落 |
| `ef_drop_lbshield_1` | 苦涩麦粉 | P2 敌怪 / 精英掉落 |

含上述任一项输入的 **13 条食品配方**（`docs/data/recipes.json` 的 `simpleFoodRecipes` 序号）：`wf_food_02`、`wf_food_05`、`wf_food_06`、`wf_food_22`、`wf_food_31`、`wf_food_32`、`wf_food_33`、`wf_food_35`、`wf_food_36`、`wf_food_37`、`wf_food_38`、`wf_food_39`、`wf_food_50`（对应 `ef_food_02/05/06/22/31/32/33/35/36/37/38/39/50`，均 `tier: "P2"`，**不阻塞 M4 验收**）。

## 5. 口径偏差说明（M4）

§4.6 第 15 类「药剂 / 成品」25 项清单未列 §4.7 表 12 的 17 条 misc 配方所引用的 3 个物品：`ef_bottled_insec1_2`（刻术铁瓶）、`ef_bottled_insec2_2`（附术铁瓶）、`ef_plant_moss_spc_powder_2`（柑实冲剂）。为满足审计 A2「每条 misc 配方输入 itemId 存在」，将其作为 `EFORGE_MISC_DERIVED_ITEMS` 单独注册（不计入 290 主表，与 `PENDING_SOURCE_ITEMS` 同处理方式）。
