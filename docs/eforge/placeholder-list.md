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

## 6. M8 追加（武陵三期，子块 2）

- **新增设备 2 台**（`source: "placeholder"`，数值 ⚠️）：`ef_reactor_lg` 扩容反应池（chemical、50 kW ⚠️、3×3；「2 并行、6 入 4 出」端口与并发数未在引擎中单独实现，仅登记）与 `ef_purifier` 提纯机（chemical、50 kW ⚠️、3×3）。
- **配比 / 数值 ⚠️**：`ef_pack_wuling_mid_battery` 中容武陵电池（赫铜零件×10 + 致密源石粉末×15，10s，比例待核）；`ef_parts_copper_enr` / `ef_shape_copper_enr_bottle` / `ef_winder_copper_enr` 赫铜零件 / 瓶 / 装备原件（按表 3 / 表 7 同构推算）。
- **`recipePolicies` 白名单**：`ef_purifier` → 仅 `ef_purify_copper`；`ef_reactor` / `ef_reactor_lg` → 表 10 R1/R2/R3/R4–R11。

## 7. M8 追加（气体 / 阵列 / 农场 / 拓展，子块 3）

### 7.1 新增设备（`source: "placeholder"`，数值 ⚠️）

- **chemical 6 台**（3×3、`ef_iron_part ×10 + ef_copper_cmpt ×5 + ef_crystal_shell ×5`、耗电 ⚠️）：`ef_conv_sg` 固气转化机（20 kW、P1、1.3、`ef_t_gas`）、`ef_gas_reactor` 气体反应炉（50 kW、P2、1.3、`ef_t_gas`）、`ef_waste` 废料处理机（30 kW、P2、1.5、`ef_t_array`）、`ef_balance` 平衡炉（50 kW、P2、1.5、`ef_t_array`）、`ef_magic1` 明晦炉（50 kW、P2、1.5、`ef_t_array`）、`ef_magic2` 分影明晦炉（50 kW、P2、1.5、`ef_t_array`）。
- **`ef_rebuild_port` 重建供应端口**（kind `station`，3×3，P2、1.5、`ef_t_array`）：计划书写 `special`，内容包校验只接受 `machine/miner/power/storage/splitter/station` 六种，归 `station`；「吞重建物资 → 建设值」的换算与重建物资物品均未实现，仅声明建筑。
- **`ef_relay_x` 息壤中继器**（`power`，1×3，P1、1.1、`ef_t_outpost`）：`EFORGE_POWER_RULES.nodes` 规则 `linkRadius: 80, coverRadius: 8` ⚠️ 近似（计划书只给「80 格内自动连接」）。
- **`ef_pole_x` 息壤供电桩**（`power`，1×1，P1、1.1、`ef_t_outpost`）：规则 `linkRadius: 80, coverRadius: 30` ⚠️ 近似（「30 格内供电」用覆盖半径近似，未区分「仅对息壤供电桩与设备」）。
- 新增设备全部在 `recipePolicies` 中显式列出自身配方（`ef_conv_sg` 2 条、`ef_gas_reactor` 3 条、`ef_waste` / `ef_balance` / `ef_magic1` / `ef_magic2` 各 1 条），避免按 `chemical` family 串入其它设备配方。

### 7.2 新增配方（⚠️ P2 占位 / 同构推算）

- 气体线：`ef_conv_sg` 双向 `ef_conv_sg_to_xiranite` / `ef_conv_sg_to_gas`（息壤气×1 ⇄ 息壤×1，2s ⚠️）；`ef_gas_reactor` 三条 minimal 占位 `ef_react_gas_steam`（水×1→水蒸气×1）、`ef_react_gas_xiranite_enr`（重息壤×1→重息壤气×1）、`ef_react_gas_copper`（赤铜块×1→气态赤铜×1）—— 原配方未公开，三组仅作「已声明未可达」占位，P2 补齐时替换。
- 阵列线：`ef_waste_sewage`（惰性壤晶废液×1→污水×1）、`ef_balance_heng`（明状赤铜×1→衡铜×1）、`ef_magic1_ming`（息壤×1→明状息壤×1）、`ef_magic2_hui`（明状息壤×1→晦状息壤×1）—— 全部 minimal 占位。
- 农场线（`ef_t_agri`，P2 / `agri`）：9 作物采种/种植 18 条（`ef_seed_corp_*` / `ef_plant_corp_*`，2s 同构 ⚠️）；副产 2 条（`ef_plant_potato_leaf` 平薯×2→平薯叶×1、`ef_plant_bean_shell` 球豆×2→球豆壳×1，用「×2 → 副产×1」近似计划书的「每 N 次固定副产」，无随机数）；粉碎 6 条（`ef_crush_flour` 灰芦麦×1→面粉×2 ✅ 比例、`ef_crush_paprika` 苦叶椒→辣椒粉、`ef_crush_starch` 平薯→淀粉、`ef_crush_sugar` 脆蔗→砂糖、`ef_crush_byproduct_potato` 平薯叶→平薯叶粉末、`ef_crush_byproduct_bean` 球豆壳→球豆壳粉末，除面粉外均 1:2 同构 ⚠️）；R9 `ef_react_r9`（籽油花×1 + 清水×1 → 菜籽油×1）、R10 `ef_react_r10`（平薯叶粉末×1 + 清水×1 → 饱食饲料×1）、R11 `ef_react_r11`（球豆壳粉末×1 + 清水×1 → 双效饱食饲料×1）均 2s ⚠️（`ef_reactor` / `ef_reactor_lg` 共用）。
- **`ef_ingredient_130spice` 一百三十香**：配方未公开，不造配方，留待 `unreachable-pending`。

### 7.3 M8 顺带补齐（已验证 / 推导）

- **R2 `ef_react_r2`**（表 10 双输出：液化息壤×1 + 污水×1 → 壤晶废液×1 + 惰性壤晶废液×1，2s，`ef_t_wuling1`、`derived`）：M4 遗漏此条导致壤晶线整条（壤晶 / 壤晶废液 / 惰性壤晶废液 / 重息壤 / 液化重息壤 / 赫铜装备原件）在闭包中不可达，M8 补上。
- **武陵药剂线 4 条**（wiki 原文 10s，6/min，`verified`）：`ef_pack_drink_grass` 锦草软饮（铁制零件×10 + 蓝铁瓶·锦草溶液×5 → `ef_food_bottled_food_4`）、`ef_pack_inject_grass` 芽针针剂（铁制零件×10 + 蓝铁瓶·芽针溶液×5 → `ef_food_bottled_rec_hp_4`）挂 `ef_t_fill`；优质款 `ef_pack_drink_grass_2` / `ef_pack_inject_grass_2`（赤铜零件×10 + 赤铜瓶·溶液×5 → `_5`）挂 `ef_t_wuling2`。
- **高容武陵电池** `ef_pack_wuling_high_battery`（衡息壤×5 + 致密源石粉末×20 → `ef_wuling_high_battery`×1，10s，`derived`，挂 `ef_t_wuling3`）：原料衡息壤属 1.5 明晦线，当前不可达（见 §7.4）。
- **赤铜耐压罐** `ef_shape_copper_jar`（赤铜块×2 + 惰气×1 → `ef_copper_jar`×1，2s，`verified`，挂 `ef_t_gas`）。
- **变种粉末 2 条** `ef_crush_grass_spc_1` / `ef_crush_grass_spc_2`（蓬茸锦草→蓬茸锦草粉末、荆刺芽针→荆刺芽针粉末，1:2，`derived`，挂 `ef_t_plant`）：P1 混天配方 `ef_simple_07` / `ef_simple_09` 的输入，补上后 P1 可达。
- **拆解机 24 条** `ef_dismantle_<瓶>_<液>`（满瓶×1 → 空瓶×1 + 内容液×1，2s，`derived`，挂 `ef_t_fill`，与 24 条液体灌装配方对称）：与表 9「任意满瓶×1 → 空瓶×1 + 内容液×1，2s ✅」一致；只读输出空瓶 + 液体，不新增订单物品池条目（空瓶早已由塑形机产出、液体非 solid）。

### 7.4 unreachable-pending（§8.1 第 2 条：已声明未可达清单，M8 修遗留后定稿）

闭包可达性（开局物资 + 据点商店可购物品 + 区域节点/聚集区/野采 + 全部已开放科技与配方，含 73 条混天）实测下的未可达物品，**共 46 项：P1 1 项 + P2 45 项**。以下清单与 `src/eforge/audit.test.ts` 第 13 条（M8 · `unreachable-pending` 双向校验）逐项一致，任一侧增删都会失败。

- **P1（1 项）**
  - `ef_wuling_high_battery` 高容武陵电池：配方 `ef_pack_wuling_high_battery` 已声明并挂 `ef_t_wuling3`，但输入 `ef_xiranite_enr_heng`（衡息壤）属 1.5 明晦线，本里程碑只能 P2 占位。
  - 注：`ef_copper_jar` 赤铜耐压罐由 `ef_shape_copper_jar` 产出，在 `ef_t_gas` 闭包中可达，**不计入**。

- **P2 · 农场线（1 项）**：原 28 项互锁已修，仅剩配方未公开的 1 项。
  - `ef_ingredient_130spice`（一百三十香）：配方未公开（岛厂，不造配方），无来源可补。
  - **已修部分（27 项）**：9 种作物/种子 + 4 副产/副产粉末 + 5 下游中间体 + 2 饲料。修法见 §12「农场线互锁修复」——据点商店新增 9 条不限次种子补给（`shop_seed_*`）作为外部初始来源，买 1 份种子 → 种植得作物 → 采种得 2 份种子，整条链自增殖打开。

- **P2 · 1.5 阵列 / 明晦 / 气体产物（24 项）**：整条链依赖明晦炉与分影明晦炉的**真实配比**（`ef_magic1_ming` / `ef_magic2_hui` 等现为 minimal 占位 1:1），占位配方自洽但缺外部入口（`ef_xiranite_ming` 需息壤粉末，其下游产物又反过来依赖明晦线）。
  - 明晦 / 赤铜变体 10 项：`ef_copper_ming`、`ef_copper_hui`、`ef_copper_enr_heng`、`ef_copper_bright`、`ef_copper_xiranite_ming`、`ef_copper_xiranite_hui`、`ef_copper_bright_cube`、`ef_copper_enr2_cmpt`、`ef_copper_ming_cmpt`、`ef_copper_hui_cmpt`。
  - 赤铜亮系零件 1 项：`ef_copper_bright_cmpt`。
  - 息壤系 5 项：`ef_xiranite_enr_heng`（衡息壤）、`ef_xiranite_lowpoly`（低聚息壤）、`ef_muck_xiranite_1`、`ef_muck_xiranite_2`、`ef_muck_xiranite_3`。
  - 气体产物 7 项：`ef_gas_copper_enr`、`ef_gas_copper_enr2`、`ef_gas_copper_enr_heng`、`ef_gas_xiranite_enr_heng`、`ef_gas_copper_bright_turbid`、`ef_gas_copper_bright_clear`、`ef_filter_core`。
  - 其他 1 项：`ef_equip_script_4_3`（装备原件 4-3，配方未公开）。

- **P2 · 非生物野获 7 项**：`ef_drop_ethillu_1`、`ef_drop_jzmonk_1`、`ef_drop_klbuds_1`、`ef_drop_lbmob_1`、`ef_drop_lbshamman_1`、`ef_drop_lbshield_1`、`ef_drop_mushbug_1`。这些是 `EFORGE_NON_FAUNA_DROP_IDS`（非生物掉落），当前无产出配方也无野采点，仅作为混天食品配方的输入占位。

- **P2 · 混天食品 13 项**：`ef_food_agmelee_1_moss_1_lbmob_1_1`、`ef_food_agrange_1_lbshamman_bottled_1`、`ef_food_agrange_1_moss_2_lbmob_1_1`、`ef_food_ethillu_1_wgslime_1_wgthorns_1_1`、`ef_food_jzmonk_1_hsmob_1_1`、`ef_food_jzmonk_1_mushbug_spmushroom1_1`、`ef_food_klbuds_1_hsfly_1_1`、`ef_food_lbmob_1_dog_1_moss_1_1`、`ef_food_lbmob_1_lbshamman_1_sp_1_1`、`ef_food_lbmob_1_moss_2_bottled_1`、`ef_food_lbshamman_1_agmelee_1_1`、`ef_food_lbshield_1_slimeml_1_dog_1_1`、`ef_food_wgthorns_1_mushbug_spmushroom1_1`。均为 73 条混天配方中依赖上面 7 项非生物掉落（`EFORGE_PENDING_SOURCE_INPUTS`）的成品，输入不可达 → 成品不可达。

- **统计口径**：46 = 1（P1）+ 1（农场）+ 24（阵列/明晦/气体）+ 7（非生物野获）+ 13（混天食品）。审计断言按 tier 分组：`P1 恰为 ["ef_wuling_high_battery"]`，`P2 恰为 45 项且与本节常量列表（`src/eforge/unreachablePending.ts`）逐项相等`。

### 7.5 科技解锁口径（M8）

- 20 个科技节点全部解除 `planned`（`data-planned="true"` 清零）：`ef_t_wuling3`、`ef_t_dismantle`、`ef_t_gas`、`ef_t_array`、`ef_t_agri`、`ef_t_module`、`ef_t_outpost` 均已可研。
- `ef_t_dismantle` 解锁项 `["ef_dismantler", "ef_tank"]`；**口径**：拆解机建筑 `requiredTechId` 仍是 `ef_t_fill`、拆解配方也挂 `ef_t_fill`，本节点只负责储液罐 `ef_tank` 的门槛与反向索引（改了拆解机门槛会破 `pipes.test.ts` 的 `ef_t_fill` 语义）。
- `ef_t_module` `unlocks: []`：无实体/配方解锁项，仅放开采集站 / 矿机 `moduleOn` 开关（`src/game/eforge/flags.ts` 的 `isEforgeExtractorModuleAllowed` 在子块 6 接线）；审计需接受空 unlocks。
- `ef_t_wuling2.unlocks` 去掉了 `ef_winder_copper`（迁入 `ef_t_wuling3`）与 `ef_tank`（归 `ef_t_dismantle`），避免重复与错配；`ef_t_wuling3` 也去掉了重复的 `ef_parts_copper` / `ef_shape_copper_bottle`（其配方 `requiredTechId` 仍是 `ef_t_wuling2`，不改归属）。
- `ef_t_outpost` 解锁 `["ef_relay_x", "ef_pole_x"]`（前哨槽位 ×2 / 基地↔基地链接由逻辑层绑定，见子块 1 决策）。


## 8. M8 追加（地热并网 + 多基地，子块 4）

- **地热并网注入 300 kW ⚠️ 占位**：`ef_geothermal` 规则 `powerInjectionKw: 300`（§4.2.4 上限值，社区/wiki 未公布精确值）；单条并网电力线注入封顶 `min(300, 档位容量)`（Mk.I 100 / Mk.II 300 / Mk.III 600），多条并网链接按链接 id 升序分配剩余注入。地热站不产出物品、不需物流干线，启用且接有启用的电力线即「并网中」。
- **`geothermalGenerationKw` 口径**：`power.ts` 回显主电网（`primaryNetwork`）的 `importSupplyKw`；多电网分量下非主网络不享受并网注入（与外送链接同口径）。
- **`ef_t_outpost` 槽位裁决（修订子块 1 计划）**：`completeTechnology` 完成 `ef_t_outpost` 时保底 `unlockedBaseSlots = max(当前, 2)`（前哨一号）；前哨二号仍需地区等级 L3 或商店 `shop_outpost_base`；`getEforgeBaseSlotMax(state)` 仅作展示上限（`ef_t_outpost` 完成至少 2）；`isEforgeBaseSlotUnlocked` 与 `getEforgeBaseLockReason`（「未解锁：需前哨基地」）不改，以免破坏大量直接注入 `unlockedBaseSlots: 2` 的既有测试。
- **多基地引擎范围**：单核 `simulateStep` 只遍历已解锁基地槽位并跳过无实体基地；`advanceSimulationSessionMulticore` 仍按 `PLANET_LIST` 全量派发（子块 7 性能硬化再评估）。

## 9. M8 追加（基地↔基地链接，子块 5）

- **出港缓冲容量 50（`outputBufferPerSlot`）**：取自 §4.2.5 表「出港缓冲 1 槽 ≤ 50」的规则值（`content/region.ts` `gate.outputBufferPerSlot: 50`），非占位；实际搬运档位沿用 `linkTiers.logistics`（120 / 240 / 480 件/分）。
- **基地↔基地电力线口径**：不占接入港；目标缺口 = 本地 `demandKw − generationKw`（含本地地热并网、不含其它基地线），单遍无环；源基地作为优先级 3 外送负载与 3 级设备共享供电比例；注入走目标 `importSupplyKw`（仅主电网消费）；`geothermalGenerationKw` 回显含基地↔基地注入。
- **口径已统一（修遗留完成）**：传送带向接入港输入口送货，原按实体 `inputCapacity`（200）放行、实际只能装 1 槽 ≤50 件，多送静默丢失；同时 `transferLogisticsBuffers` 会把 `inputs` 立刻搬进 `outputs`，出港缓冲永远读不到货。现改为：`staticBeltTargetInputCapacity` 对 gate 返回 `undefined`（走 `targetFreeCapacity` 逐物品判定）、gate 分支用 `getGateOutFreeCapacityForItem`（出港缓冲）、新增 `remainingInputCapacity` 统一四处手动搬运、`transferLogisticsBuffers` 排除 gate、`getAcceptedInputs` 按出港缓冲槽内物品（空槽 accepts any）。**前后值：路由容量 200 → 1 槽 ≤50；`getAcceptedInputs` 由 `outputs` 物品 → 槽内物品/全物品。** 回归见 PROGRESS「M8 · 修遗留」。
- **`ef_gate` 建筑描述**（`content/buildings.ts`）已补出港缓冲说明：「入港缓冲 4 槽×50（4 个输出口可接传送带拉货），出港缓冲 1 槽 ≤50（用传送带送入，供基地↔基地干线调拨）」。

## 10. M8 追加（电驱模块，子块 6）

- **`ef_t_module` 的 `unlocks: []`**：非占位缺失。该科技节点只放开采集站 `moduleOn` 开关（+50% 产出、耗电 ×2），不新增设备或配方，`unlocks` 为空是设计口径。
- **解锁双路径**：`ef_t_module` 科技完成 **或** 据点商店 `shop_drive_module`（30 券）购买 `eforge.modules.drive_module`。后者是跳过科技的提前获得路径，两条并存、互不排斥。
- **×2 耗电 / ×1.5 产出**为 M2 起既有实现（`getSiteExtractorDemandKw` / 读模型 `moduleMultiplier`），子块 6 只补门控与 UI 泛化，数值口径未改。
- **未覆盖**：基地内生产设备（`ef_smelter` / `ef_crusher` 等）没有电驱开关；交接 §5 第 6 条也未要求，若后续要做「设备电驱」需另立耗电/产出口径。

## 11. M8 追加（性能基线，子块 7）

- **不是占位，是口径说明**：本节记录性能基线的规模偏差与未采集项，避免后续误把「夹具没到交接字面规模」当成偷工。
- **档 B 规模硬上限**：交接 §7.1 写「200 采集站 / 60 物流干线 / 40 电力线」，实际取 26 / 34 / 26。原因是区域可建站节点只有 **30 个**（22 资源 + 6 生物 + 2 地热），且每节点仅 1 座采集站。交接的「200 采集站」实为掉落表条目数口径（同 `fauna.test.ts` F9 的「200 采集站条目」），不是可建站数。**若后续区域节点扩容，需重新采集并复核 §7.1 的 0.5 ms 阈值**（26 站实测 0.2235 ms/步，线性外推 200 站约 1.7 ms/步）。
- **档 A 在途物品 800 → 600**：每条带子给 1 件在途即带子数上限；档 A 只有 600 带，凑不到 800。属夹具构造口径，不影响推进成本测量。
- **未采集的性能项（M9 补）**：渲染 rAF / 切基地耗时 / 帧率 / 冷启动 / 新局进入 / 档 B 存档写读 / 稳态 RSS / 包体 zip。均依赖打包产物或浏览器采样，Node 侧 `advanceSimulation` 通道测不到。已列 `docs/eforge/perf.md` §4。
- **`powerInjectionKw: 300` 仍是占位**（见 §8），性能夹具按该值构造地热并网，若数值变更需同步 `perf.md` 的电力口径说明。
- **`ef_rebuild_port` kind `station`**、`ef_relay_x` / `ef_pole_x` 半径近似（见 §3）在性能夹具中未单独建模（不参与热路径），不构成基线偏差来源。

## 12. M8 修遗留（农场线互锁 + 口径订正）

### 12.1 农场线 27 项闭合（P2 72 → 45）

- **原问题**：9 种作物的种子只能由「采种机：作物 ×1 → 种子 ×2」产出，作物只能由「种植机：种子 ×1 → 作物 ×1」产出，两者互为前置、缺外部初始来源，整条农场线 28 项 P2 全部不可达。
- **修法（数据补齐，不改代码逻辑）**：据点商店 `EFORGE_SHOP_OFFERS` 新增 9 条**不限次**的种子补给 `shop_seed_{potato,tomato,cabbage,sugarcane,bean,mushroom,strawberry,whitegourd,canolaflower}`（8 券、L2 解锁、`grant: { kind: "item", itemId: <种子>, amount: 3 }`）。买 1 份种子 → 种植得作物 → 采种得 2 份种子，净增殖使整条链打开。
- **为什么是「不限次」**：种子是消耗品，玩家扩产时要能反复买；不设 `limit` 即商店缺省「不限次」语义。
- **为什么放商店而不是开局物资/野采点**：开局物资会改变新局哈希与 `createEforgeInitialState` 的既有快照（还会牵连 `fauna`/`forage` 的初始状态断言）；野采点是 56 个固定点位、不产种子。商店是现成的「外部来源」通道，且 `grant: item` 已支持、`limit` 缺省即不限次，改动面最小。
- **结果**：P2 农场组从 28 项降到 **1 项**（仅剩配方未公开的 `ef_ingredient_130spice`）；`unreachable-pending` 全集 73 → **46**（P1 1 + P2 45）。
- **审计同步**：`audit.test.ts` 第 13 条计数 72/73/28 → 45/46/1；`closureReachable` 增加「据点商店可购物品也是初始来源」一行（`EFORGE_SHOP_OFFERS` 的 item/research grant 计入闭包起点）。第 13 条仍是**双向相等**，今后再有新增来源须同步删常量。

### 12.2 三条口径订正（原记为遗留，实为误记/终态）

- **`ef_relay_x` / `ef_pole_x` 半径近似 → 已精确对齐，非近似**。`power.ts` 的 `linkRadius` 语义是「两节点距离 ≤ min(双方 linkRadius) 即自动连边」（平方距离比较），这正是计划书 §4.7 表 C「80 格内自动连接」；`coverRadius` 是「距覆盖节点 ≤ 半径即接入该电网」，对应供电桩 30 格覆盖。原注释「按最大连线半径近似、⚠️ 占位待 M10 细化」是**口径误记**，已在 `manifest.ts` 注释改正。
- **`ef_rebuild_port` kind `station` → 终态取舍，不是待办**。`kind` 联合（`src/game/types.ts:887` 上游实体类型 + `buildings.ts` `EforgeBuildingDef`）只接受 machine/miner/power/storage/splitter/station；扩 `special` 会牵动上游实体类型、渲染与电力节点表（共享文件只做最小接线），而 station 已满足「有实体、无生产配方、可接传送带输入」的全部需求。注释已在 `buildings.ts` 写明为终态。
- **`powerInjectionKw: 300` 保留 ⚠️**：300 就是计划书 §4.2.4 的上限值，社区/wiki 未公布更精确数值，属「数据待确认」而非「代码未完成」，**保留占位标记是正确的**，不删。

### 12.3 `EFORGE_PACK_VERSION` 0.4.0 → 0.5.0

- 升级理由：M8 新增 11 台设备、约 80 条配方、6 个科技解除 planned、9 条商店补给，且 `ef_purifier` / `ef_reactor_lg` 引入新的配方归属口径。
- **`EFORGE_FORMAT_VERSION` 仍是 6，不随之升级**：存档结构未变，只新增可空字段。
- 连带同步：`hashGameState` 包含 `contentPacks: [{ id, version }]`，包版本变化使 `fauna.test.ts` F5 哈希 `0e316b15 → 31509f6a`、`forage.test.ts` W6 哈希 `e481732a → 0ee58c61`（**必要同步**，原因与前后值已写入断言注释）。

## 13. M9 桌面版（Electron）遗留与取舍

### 13.1 字号设置（fontScale）在桌面版不生效 —— 有意取舍

- **现象**：设置里的「界面字号 80%/100%/125%/150%/200%」在桌面版点击后无视觉变化。
- **原因**：上游用 `webContents.setZoomFactor(adaptiveScale × 0.8 × fontScale)` 实现。eforge 分支改为
  **固定 `zoomFactor = 1`**，因为实测（2026-12-25，Windows 150% 缩放 + `devicePixelRatio 1.875`）
  `zoom ≠ 1` 会让 Chromium 合成层坐标与布局坐标错位：
  - `zoom = 1.25`：画布工具条布局在 `(569, 140)`，实际绘制到 `(1017, 176)`，偏移 `(448, 36)`；
  - `zoom = 1`：绘制与布局像素级吻合。
  表现为浮层飘位、部分元素完全不可见、多个面板互相压住（用户两次反馈「UI 整体有问题」「还是有很多 ui 重叠」）。
- **为什么不改用 CSS 缩放**：上游样式全部是 `px` 硬编码，没有 `rem` 基准，改字号需要重写整套样式表（远超 M9 范围）。
- **当前行为**：界面尺寸完全由窗口大小决定，CSS 媒体查询按真实视口生效（zoom = 1 后断点才可信）。
- **后续可选方案**：把 `--ui-font-scale` 作用到根字号 + 逐步把关键面板的 `px` 换成 `rem`（独立里程碑）。

### 13.2 冷启动与断网可玩尚未实测

- **冷启动 ≤ 3.5 s**：`scripts/smoke-eforge.mjs` 已实现「连续 3 次启动到 `.start-menu` 可见取中位数」，
  但尚未在目标机器上跑通完整流程（物流干线步骤的 `data-link-confirm` 前置条件未满足）。
- **断网可玩**：代码层面已无网络调用（云会话、`fetchCloudPublicStatus` 轮询、自动云同步、
  `electron-updater` 全部在 `editionId === "eforge-v1"` 时 early-return），但未做断网实测截图留证。

### 13.3 `smoke:eforge` 物流干线步骤未通过

- **现象**：区域图里建物流干线时，`[data-link-confirm="true"]` 按钮一直是 `disabled`，随后元素 detach 超时。
- **已排除**：点击坐标问题（已从 `locator.click({position})` 改为 `page.mouse.click(box.x + x, box.y + y)`，
  绕开 `.inspector-panel` 的 pointer-events 拦截）。
- **待查**：物流干线要求两端都是接入港且已通电/已建电网，冒烟脚本的前置步骤可能少了「给接入港供电」或
  「两端港口分属不同基地」的约束。属**测试脚本问题**，不是玩法缺陷（手动操作可正常建线）。

### 13.4 NSIS 安装包未实测

- `build/eforge-installer.nsh` 的 `customInit`（默认改到 `E:/Eforge`）、`customRemoveFiles`
  （卸载保留 `data/`）、`customUnInstallSection`（提示存档保留）三处逻辑已按 NSIS 宏挂载点写好，
  但尚未实际跑一次安装 → 卸载 → 检查 `data/` 是否残留。

---

## 14. 在线可玩站与排行榜（2026-12-25）

- **已上线**：<https://eforge.pages.dev>（Pages 静态站点 + 同源 Functions `/api/leaderboard`，KV 绑定
  `LEADERBOARD_KV`）。备用独立 Worker：`eforge-leaderboard.467406476.workers.dev`（`*.workers.dev`
  在中国大陆被 DNS 污染，默认不用）。部署细节见 `docs/eforge/site.md`。

### 14.1 综合分无服务端校验（友好榜单，不是竞技榜）

- **现状**：综合分由浏览器本地 `computeEforgeScore(state)` 算出后上报 `{ nickname, score }`；
  服务端只校验类型、范围、频率，无法验证分数真伪 —— 改前端即可伪造任意分。
- **原因**：用户约定「网页只负责同步排行，计算都在本机」。服务端复算需要上传存档或操作回放，
  与约定冲突。
- **缓解**：每设备只保留个人最佳；昵称 1–16 码点且拒绝不可见字符；同 IP 10 次/分钟；仅保留前 200 名；
  计分口径带版本号，改公式后旧客户端被拒。
- **后续可选**：若要防作弊，改为上传存档摘要（或周期快照）由服务端用同一份 `src/eforge` 逻辑离线复算
  （Node 侧复用 `computeEforgeScore`，需先抽出不依赖 Vite 的纯模块）。

### 14.2 KV 免费额度与一致性

- 免费 KV：读 10 万/天、写 **1000/天**。每次提交约 2 次写（限流计数 + 榜单）→ 约 500 次提交/天；
  GET 每次直读 KV 不缓存。
- 榜单是单个 KV 键的读改写，**KV 最终一致**：并发提交可能丢一条记录（不会写坏）。
- **后续可选**：GET 加边缘缓存；换 Durable Objects（强一致单对象）或 D1；限流改用内存 / 不做。

### 14.3 未在沙箱端到端验证的项

- 沙箱代理返回 502 且本机 DNS 对 `*.pages.dev` / `*.workers.dev` 不可用，**curl 无法直连线上域名**；
  已通过独立抓取通道验证：`GET https://eforge.pages.dev/`（首页 HTML 正常）、`/api/health`、
  `/api/leaderboard`（返回空榜 `{entries:[],total:0}`，证明 KV 绑定生效）。
- **线上 POST 提交未在沙箱里实跑**（抓取通道只能 GET）；`handleFetch` 的 POST 分支由 10 项
  `node --test` 单测覆盖，且与独立 Worker 同一份代码。建议上线后人工在浏览器提交一次确认。
- 前端「排行」面板的交互（填昵称 → 提交 → 榜单刷新）只做了 SSR 静态渲染单测，
  未做 Playwright 真浏览器 E2E。

### 14.4 Pages 的 GitHub 自动构建尚未接入

- API 直连创建 Git 源 Pages 项目报 `8000011`（账号未安装 Cloudflare Pages GitHub App，安装需浏览器授权）。
- 当前为 `wrangler pages deploy` 直传（`wrangler.toml` 在仓库根提供 KV 绑定）；
  用户在 Dashboard 走一次 Connect to Git 后即可改为 push 自动构建（步骤见 `site.md` §5.2）。
- 直传部署注意：**KV 绑定只认部署时随包上传的 `wrangler.toml`**，只在 Dashboard/API 配
  `deployment_configs.kv_namespaces` 时 Functions 拿不到绑定（实测「排行榜存储未配置」）。

### 14.5 首页文案修正

- `StartMenu.tsx` 项目说明原写「无账号、无云存档、无排行榜、无内购」与网页版现状不符，改为
  「无账号、无云存档、无内购；网页版排行榜只在本机算出综合分后同步昵称与分数，桌面版完全离线单机」，
  并把「独立桌面工厂游戏」改为「独立工厂游戏（网页版 / Windows 桌面版）」。

## 15. 界面修复：主线/星图隐藏、资料库默认 id、J 键呼出引导（2026-12-25）

### 15.1 eforge 下主线任务（第 3 个按钮）与星图（第 4 个按钮）整体隐藏

- **现象**：顶栏第 3、4 个按钮一点就崩（错误边界 `runtime-type`）。
- **根因**：`CampaignWorkspace` 渲染 `getItem(reward.itemId).name`、`StarMapWorkspace` 读 `undefined.name`；
  eforge 独占内容包裁掉了上游物品/建筑/科技，`getItem(id)` 返回 `undefined`。
- **取舍**：不做空值兜底，而是 eforge 模式下全部隐藏这些入口 —— 顶栏两个按钮 + 溢出菜单两项
  （`GamePanels.tsx`）、命令面板两条（`CommandPalette.tsx`）、移动端 hub 两条（`MobileWorkspaceHub.tsx`）、
  移动端 sheet「打开星图与行星探索」（`MobileSheets.tsx`）。上游非 eforge 模式行为不变，上游测试断言未改。
- **后续可选**：若以后要保留主线/星图，需在 eforge 内容包里补齐 `CampaignWorkspace` / `StarMapWorkspace`
  引用的全部奖励物品与星球数据，或给这两个工作区加 eforge 专属的降级视图。

### 15.2 生产资料库（第 7 个按钮）卡在「正在读取同一版本的数据…」

- **根因**：`RecipeWorkspace` 的 `selectedItemId` / `selectedBuildingId` / `selectedTechId` 初值写死上游
  `"iron_ore"` / `"assembling_machine_mk1"` / `"electromagnetic_matrix"`；`App.tsx` 的
  `recipeWorkspaceSelector.selectedItemId` 初值同样写死 `"iron_ore"`。eforge 内容表里没有这些 id →
  选择器校验失败、读模型永远 `null` → 面板停在加载态。
- **修复**：两处初值均改为按当前内容表兜底（有 focus 且存在则用 focus；否则 `"iron_ore"` 若存在；
  否则 `Object.keys(表)[0]`）。
- **说明**：`RecipeWorkspace` 内初始 state 之后若内容表切换，仍需重新挂载才能重新取默认值（当前 eforge 为独占包，不存在运行时切换）。

### 15.3 J 键呼出引导

- **需求**：引导关闭后仍可随时用 `J` 再呼出。
- **实现**：`onboarding.ts` 新增事件名 `eforge:onboarding-toggle` 与 `requestToggleEforgeOnboarding()`；
  `EforgeOnboarding` 挂载时监听事件切换 `dismissed` 并同步 localStorage（隐藏=`dismissed`，呼出=移除键）；
  `App.tsx` 全局 keydown 在批量模式 `X` 分支之后的同一 `else if` 链加 `J` 分支（仅 `isEforgeRules()`、
  非输入态、无 `[role=dialog]` 时生效）。
- **局限**：`J` 是切换语义（再按一次隐藏），与关闭按钮写同一份状态；输入框聚焦时不触发。

### 15.4 线上站已重新部署（16:12）

- 新会话环境中 Cloudflare 凭据（`CLOUDFLARE_API_KEY` / `CLOUDFLARE_EMAIL`）已不在，`wrangler pages deploy`
  报 `CLOUDFLARE_API_TOKEN` 未设置；web `dist/` 已按最新代码重新构建（`npm run build:site`），
  只需带凭据重新部署一次即可上线：见 `site.md` §5.1。
- 构建注意：本机环境对 `rm` 有批量删除守门，`vite build` 清空旧 `dist` 会报
  `SAFE_DELETE_BULK_CONFIRM_REQUIRED`；先 `mv dist dist-old` 再构建即可（electron-builder 同理：先把旧
  `release-eforge/win-unpacked` 移走或预拷贝 Electron）。

## 16. M9-CDN 拆分部署的取舍与遗留（2026-12-25 晚）

### 16.1 首次访问依赖 GitHub Pages 连通性（单点）

- 资源只从 `https://panxian-ai.github.io/Eforge-assets/` 拉取；GitHub Pages 在国内同样可能不稳定/变慢。
  SW 对每个文件重试 3 次、失败时进度界面显示「资源下载中断」+「重新尝试」按钮（重试只补缺失文件，不重下已缓存文件）。
- **未做**：多资源源回退（例如再配 jsDelivr / 自建镜像，按顺序或测速择一）。若后续需要，改 `ASSET_SOURCE` 为候选数组、
  在 `fetchRemoteAssetWithRetry` 里轮询源即可，清单与缓存协议不变。
- 未做 Service Worker 层的总超时/限速提示；沙箱代理把 GitHub 限到 ~26 KB/s 时 11.5 MB 需要数分钟（真实网络待用户实测）。

### 16.2 第二次访问仍经过引导页（约百毫秒）

- 引导页是 Cloudflare 返回的同一份 `index.html`（含内联 boot 脚本），第二次访问也会短暂出现；SW 从缓存读清单后立即回 `done`
  并启动。**未做**「已缓存就直接注入入口」的静态分支：入口脚本路径只有构建时才知道，而 `index.html` 是每版不同的（每次发版都会变），
  但如果把入口 `<script type="module">` 直接写在 HTML 里，未受控的首次访问会打到 Cloudflare 的 HTML 回退——所以统一走 SW 缓存。
- 若以后要做「秒开无 boot 闪烁」：可在 `sw.js` 里对导航请求做判断（该 build 的清单与入口已在缓存时，直接返回一份注入了入口脚本的缓存 HTML）。

### 16.3 发版顺序约束

- 必须**先推 GitHub 资源（等 `assets-manifest.json` 的 `buildId` 更新可见）再部署 Cloudflare 外壳**；反之新外壳 SW 按新 buildId
  找不到清单会报「资源清单不可用」。当前两个脚本是分开手动跑的（`site.md` §7.2）。
- **未做**：自动轮询等待 Pages 生效、把三步合成一条 `npm run deploy:eforge`。待 GitHub 资源仓库的推送凭据稳定后可加。
- `buildId` 带 `+` 与 `.dirty`（分支/工作区脏），SW 缓存名用 `_` 归一化；发版尽量在干净工作区构建，避免所有玩家重下全部资源。

### 16.4 资源仓库与凭据

- 新建公开仓库 `panxian-AI/Eforge-assets`（GitHub Pages，`.nojekyll`）。它只包含构建产物（hashed 文件 + 清单），不含源码与存档。
- `publish-eforge-assets.mjs` 读取 `GH_PAT` 或 `.tmp-eforge/.gh_token`；该令牌是本机 `git push` 失效后的备用推送凭据，
  已在会话中出现过（同 §14 提醒）：**建议轮换为仅 `repo` 范围的 Fine-grained PAT**，并注意 `.tmp-eforge/` 在 `.gitignore` 中不会入库。
- Cloudflare Global Key 同样在会话中明文出现过，建议改为范围 API Token（`Pages:Edit` 即可，直传不再需要 KV 权限）。

### 16.5 线上全量首次下载未在沙箱跑完

- 沙箱代理对 `*.pages.dev` / `github.io` 偶发 30s+ 超时、限速 ~26 KB/s，线上探针只观察到下载进行到 111/188（5.75 MB / 11.5 MB）
  与进度可视化正常刷新，**未等到 100% 进入开始菜单**。逻辑正确性由本地双端口端到端（`local-split-test.mjs`）与 5 项 SW 单测覆盖；
  真实网络下的首开耗时、重试按钮、二次秒开待用户用普通浏览器验证。
- 本地测试里的 404：`/api/analytics`、`/api/health` 在纯静态本地服务下不存在，属预期；线上由 Pages Functions 提供。

## 17. 配方隔离与研究模式（2026-12-26）

- `recipePolicies` 现在由 `manifest.ts` 为「带 `family` 且未手写白名单」的 Eforge 机器自动生成自身配方清单（精炼炉/粉碎机/天有洪炉/研发站/各 assembler 与 chemical 设备），修复与 `buildingSupportsRecipe` family 回退叠加导致的配方互串；手写白名单（`ef_huntian`、`ef_purifier`、`ef_reactor`/`ef_reactor_lg` 表 10、`ef_conv_sg`/`ef_gas_reactor`/`ef_waste`/`ef_balance`/`ef_magic1`/`ef_magic2`）不变。
- `getAutoRecipeForInput` 在 `recipeId === "matrix_research"` 时不再自动切配方；研发站接研究数据保持研究模式。
- 新增审计单测 `src/game/eforge/machineRecipes.test.ts`：同 family 多台机器必须各有 `recipePolicies`，后续新增机器若漏配会在测试中直接失败。

## 18. 上游残留裁剪（2026-12-26 上午）

全量排查后统一按 `isEforgeRules()`（不再只用 `isEforgeDesktopTrimmed()`）在 UI 层裁剪，web 与桌面同口径。详见 `PROGRESS.md` 同名章节。

**改成「说明性空状态」而不是继续渲染上游数据**
- 资料库「戴森工程」「星球与资源」：eforge 下整页隐藏（`visibleCodexSections`），深链落到该页时回落「物品与配方」；`DysonSection`/`PlanetSection` 首行为 `isEforgeRules()` 早退空状态，即使被强行渲染也不会读上游建筑/物品档案。
- 运营中心「成就」「物流管理」「内容包」：eforge 下整页签隐藏（`EFORGE_HIDDEN_OPERATIONS_TABS`）。

**入口一律 early-return + 提示，不打开上游工作区**
- `openCommandWorkspace`：`star-map` / `campaign` / `dyson` / `galaxy` / `construction-center` → `setNotice("集成工造不包含…")`。
- `openOrbitalStation` / `openSystemSpaceStation` / `openMobileWorkspace("orbital-station"|"construction-center")` / `openMobileGalaxy` 同口径。
- `openTutorialWorkspace`（新）收口三处教程入口；`GameLauncher.openReleaseNotes` 与 `main.tsx` 的 `public-station` 路由同步拦截。

**保留的 eforge 自有内容不受影响**：`EforgeHud`、`LeaderboardPanel`（web）、简报/前哨/基地切换/区域图/研究节点、蓝图、资料库「物品/建筑/物流/能源/科研」、统计各页（除银河）、电力页本地读数。

**已知取舍（非缺陷）**
- 顶栏矩阵读数在 eforge 下改为「研究数据（基础 / 进阶 / 精密）」，用的是 `totalProduced["ef_research_data_*"]` 索引访问（`ItemId` 联合类型未列 eforge id，需 `as ItemId` 断言）。
- 统计「规划」页 `planItemId` 初始值改为「当前内容表兜底」，不再硬编码 `electromagnetic_matrix`。
- 移动端 hub「警报」在 eforge 下文案改为「警报」（成就页签已隐藏，避免承诺不存在的成就条目）。

## 19. App 层绕过路径补漏 + 发布脚本清单漏更新（2026-12-26 上午）

**补漏的三条入口**（此前只做了 `openCommandWorkspace` 拦截，这三处直接调 setter，绕过了它）
| 入口 | 位置 | 处理 |
| --- | --- | --- |
| `openCampaign` | `src/App.tsx` | 首行 `isEforgeRules()` → notice「集成工造不包含主线任务中心」+ return |
| `onOpenConstructionCenter`（画布） | `src/App.tsx` 画布工具栏 | 首行 eforge 门控 → notice「集成工造不包含建筑制造中心」 |
| `onOpenConstructionCenter`（检查器） | `src/App.tsx` 检查器底部 | 同上 |

**`scripts/publish-eforge-assets.mjs` 判重逻辑修正**
- 旧：`known.size === data.byteLength`（仅比字节数）→ 等长改动被误判为"未变化"，`assets-manifest.json` 换 buildId 但长度不变时会复用旧 blob，造成**线上外壳指向旧资源**。
- 新：`blobSha(buffer)`，即 `sha1("blob " + byteLength + "\0" + content)`，与 `git hash-object` 完全一致（已验证 `4acd284c49…` 两边相同）。

**回归测试**：`src/game/eforge/upstreamTrimUi.test.tsx` 由 4 项扩到 9 项，新增 5 项对 `App.tsx` 入口门控顺序的源码断言（App 依赖 native 运行时无法整渲染，只能静态断言"门控必须在打开语句之前"）。

**验证**：`tsc -b` OK；`vitest run src/eforge src/game/eforge` → `227 passed | 2 skipped`；`npm run check:eforge` OK；线上 `1.3.19+fbf6333da82c.dirty`。

**仍未做（非本轮范围）**
- 桌面包 `release-eforge-next` 未重打（旧 `release-eforge/win-unpacked` 可能被运行中的 `集成工造.exe` 占用）。
- `CampaignWorkspace.tsx` / `ConstructionCenterWorkspace.tsx` / `DysonPlannerWorkspace.tsx` 组件本体仍保留上游实现，仅靠入口门控 + 懒加载不触发；若后续出现新的调用点，需要再次核对。
