# 补丁 P1 · 生物聚集区 + 混天合成器 + 零散野采点（v1.1）

> **适用文档**：`docs/IMPLEMENTATION-PLAN.md` **v0.4**（本补丁全部内容已内联到主计划对应位置，见 §4 Δ 表；当前执行到 **M3**）；随附 `docs/RECIPES.md` + `docs/data/recipes.json` + `docs/data/simple_recipes_food.json`
> **优先级**：本补丁与主计划冲突时以本补丁为准；补丁未覆盖的部分按主计划执行。主计划 v0.4 已内联本补丁，两者内容一致；若发现不一致，以本补丁为准并在 `PROGRESS.md` 记录
> **三项特性**：
> - **P1-A 生物聚集区（区域图）+ 生物收集器** → 追加进 **M3**（区域图一期同批交付）
> - **P1-B 混天合成器（基地画布）+ 杂项配方域（73 条）** → 追加进 **M4**（合成一期同批交付）
> - **P1-C 零散植物野采点（区域图，56 处 / 20 物种）** → 追加进 **M3**
> **数据口径**：`⚠️` = 占位/待校对（调数值只改 `content/*.ts` 的数据，不改机制）；`✅` = 已由 wiki 原文或 `docs/RECIPES.md` 核实

**v1.1 变更记录（相对 v1.0，2026-12-23）**：

| 项 | v1.0 | v1.1 |
| --- | --- | --- |
| 特性 | P1-A + P1-B | P1-A + P1-B + **P1-C 零散植物野采点**（§3，M3） |
| 混天 misc 配方 | 17 条 `simpleRecipes` + 11 条兽肉页食品 = 28 | **73 条** = 药剂 / 杂项 17（`simpleRecipes`）+ 食品 50（`simpleFoodRecipes`）+ 简易粉末 6（`simplePowderRecipes`）；来源：warfarin.wiki 90 个消耗品 / 战术物品页的「简易制作」表全量抓取（`docs/data/simple_recipes_food.json`，`docs/RECIPES.md` §3.21.1 / §3.21.2） |
| 第 19 类「混天制品」 | 食品 11 项（临时 id） | **食品 50 项**（新 46 + 复用第 15 类 4：柑实罐头 / 优质柑实罐头 / 荞愈胶囊 / 优质荞愈胶囊，沿用既有 itemId）；id 规则 `ef_food_` + 产物 wiki slug 去 `item_` |
| 第 20 类「野采原生植物」 | — | **6 项**：新笋、健谈的蘑菇、柔嫩苔藓、清波竹铃、虫角嫩枝、异彩菌块 |
| 物品总数 | 249+ | **290**（213 + 25 + 46 + 6；17 类 → 20 类） |
| 不纳入动物白名单 | 18 项 | **13 项**（新笋 / 虫角嫩枝 / 柔嫩苔藓 / 异彩菌块 / 清波竹铃 5 项改走 P1-C 野采点；剩 5 项植物 / 菌类 + 8 项人形 / 构装） |
| 配方可达性 | 28 条 | 73 条 misc 中：25 条仅需 P0/P1 来源；12 条需 P2 聚集区物品（异香石系 / 小墨团 / 降劫雨露 / 影兽衔石）；**13 条含 7 项待补来源原料**（P2 敌怪 / 精英掉落；`PENDING_SOURCE_INPUTS` + `placeholder-list.md`） |
| 区域图 | 30 节点（+6 生物聚集区） | 36 节点 + **56 处野采点（不计入节点数）** + **20 个野采物种**（`FORAGE_SPECIES` / `FORAGE_SPOTS`） |
| 存档 | `RegionExtractorState` 增 `buffers?` / `slotIndex?` | 再增 `EforgeRegionState.forage?`（v48，均不升版本号） |
| 主计划 | 仅列 Δ 表 | **已内联进 `IMPLEMENTATION-PLAN.md` v0.4 原位置**（本文件仍为规范源与验收用例来源） |
| 审计 | 4 条 | 4 组（A1 野获白名单 / A2 混天 73 条 + 科技 20 / A3 物品表 290 / A4 野采点） |

---

## 0. 变更速览

| # | 变更 | 位置 | 数值变化 |
| --- | --- | --- | --- |
| 1 | 区域图新增节点类型 `creature`（生物聚集区） | `content/region.ts` | 节点 30 → **36**（4 个 M3 可用 + 2 个 P2 灰态） |
| 2 | 新增区域设备 `ef_bio_collector`（生物收集器） | §4.7 表 A | 区域采集设备 8 → **9** |
| 3 | 新增基地设备 `ef_huntian`（混天合成器） | §4.7 表 B | 基地生产设备 24 → **25**；设备合计 51 → **53** |
| 4 | 新增科技节点 `ef_t_huntian`（混天合成） | §4.9 | 科技 19 → **20**（基础 10 → **11**） |
| 5 | 物品表新增第 **18** 类「生物野获」（25 项）、第 **19** 类「混天制品」（食品 50 项：新 46 + 复用第 15 类 4）、第 **20** 类「野采原生植物」（6 项） | §4.6 | 213 → **290**（17 类 → 20 类） |
| 6 | 配方域 `domain: "industry" \| "misc"`；`misc` 只允许 `ef_huntian` 使用 | `recipes.ts` | misc 配方 **73 条** = 药剂 / 杂项 17（`ef_simple_01..17`）+ 食品 50（`ef_food_*`）+ 简易粉末 6（`ef_powder_01..06`） |
| 7 | 区域采集站存档增量字段：`buffers`（多物品缓冲）、`slotIndex`（循环槽位） | v48 `eforge.region.extractors[]` | 仅可选字段，旧档兼容，不升版本号 |
| 8 | 掉落比例机制：**确定性循环槽位表**（不掷骰子），`slots` 合计 20、5s/槽 → 满供满电 12 件/分 | `region.ts` | 比例 = `slots / 20`，存档只存 `slotIndex` |
| 9 | 区域图新增 **56 处零散植物野采点**（手动采集、整数倒计时、不欠账、进收纳基地核心仓库）；**不是节点** | §3（主计划 §4.2.10） | 20 物种 × 56 点；`EforgeRegionState.forage?`（v48，可选）；每步 +O(56) 整数比较 |
| 10 | 简易制作全量抓取：90 个消耗品 / 战术物品页 → 食品 50 + 简易粉末 6（+ 既有药剂 / 杂项 17） | `docs/RECIPES.md` §3.21、`docs/data/recipes.json`、`docs/data/simple_recipes_food.json` | 第 19 类新物品 46；第 20 类新物品 6；物品合计 **290** |
| 11 | 审计新增 4 组断言（A1 野获白名单 / A2 混天 73 条 + 科技 20 节点 / A3 物品表 290 / A4 野采点） | `audit.test.ts` | 见 §7.3 |

**硬约束（整份补丁通用）**：
1. **无随机数**：任何产出、掉落、比例都不许用 `Math.random()`、时间种子或帧时序；同一输入状态 600 步哈希必须一致。
2. **植物不进生物聚集区**：植物/菌类走「采种机 + 种植机」（主计划 §4.7 表 8）与「零散植物野采点」（§3）；生物聚集区只收**动物**（23 项野获 + 野外小虫 2 项）。
3. **机制与数据分离**：所有比例、坐标、成本、耗时都进 `content/*.ts` 数据表并带 `source` 标注；不得把数值写死在逻辑里。
4. **不引用 `docs/data` 于运行时**：`docs/data/recipes.json` 只是数据源，由构建期脚本生成 `src/eforge/content/huntian.ts`；运行时不得读文件。
5. **野采点不是节点（§3）**：不得加入 `RegionNode` 数组、不得计入节点数 36、不得建站 / 建链 / 通电 / 连物流干线；手动采集不进离线结算。

---

## 1. P1-A 生物聚集区（M3）

### 1.1 设计意图

- 区域图上新增一种节点：**生物聚集区**（野生动物栖息地）。玩家在聚集区上建**生物收集器**，它按该聚集区的**掉落表**持续产出**动物类掉落物**（兽肉、虫肉、脏器、皮毛、油脂……），由**物流干线**运回基地的接入港——与矿点/泉点/地热口完全同一套机制。
- 只做**动物**：植物、菌类、人形敌人、构装体、建筑残骸类掉落一律不进（植物靠采种 + 种植与 §3 的零散野采点；其余物品不在本作范围）。
- 掉落"**按游戏比例**"= 每个聚集区有一张 `table: { itemId, slots }[]`，`Σslots = 20`；收集器每 5 秒产出**一格**，按 `slotIndex` 依次取表内物品并循环。长期产出比例 = `slots / 20`（精确、可验证），无需随机表。
- 生物聚集区也是**嵌合点**：产出 → 区域图物流干线 → 基地 `ef_gate` 入港缓冲 → 基地产线（混天合成器/灌装机等）。

### 1.2 区域图节点（+6 → 36 个节点）

坐标示例全部 `⚠️` 调优；必须落在 128×80 内、与既有节点间距 ≥ 8 格。

| 节点 id | 名称 | 生态 `eco` | 坐标示例 | 解锁 | 阶段 |
| --- | --- | --- | --- | --- | --- |
| `eco_fang` | 牙兽群栖地 | 兽群 `fang` | (16, 58) | 初始 | M3 |
| `eco_swarm` | 虫鸣湿地 | 虫群 `swarm` | (52, 72) | 初始 | M3 |
| `eco_shoal` | 浅湾水栖群落 | 水栖 `shoal` | (110, 48) | 初始 | M3 |
| `eco_herd` | 山麓角兽群 | 大兽群 `herd` | (78, 44) | 初始 | M3 |
| `eco_ink` | 墨影兽群 | 墨兽 `ink` | (68, 6) | `ef_t_array` | P2 预留（M3 灰态“未开发”） |
| `eco_aroma` | 异香兽群 | 异香兽 `aroma` | (120, 24) | `ef_t_wuling3` | P2 预留（M3 灰态“未开发”） |

节点字段（并入现有 `RegionNode` 联合类型）：

```ts
| { id: string; type: "creature"; x: number; y: number; requiredTechId?: string; nameKey: string }
```

节点本身只负责地图显示与点击；该节点的**掉落表 / 生态 / 周期**查 `CREATURE_ZONES[node.id]`（§7.1 样例）。

> 节点数：主计划 30 + 6 = **36**；§3 的 56 处野采点**不是节点**、不计入该数。

### 1.3 动物类掉落白名单（`FAUNA_DROPS`，23 项）

- itemId 规则：`ef_` + wiki slug 去掉 `item_` 前缀（如 `item_drop_dog_1` → `ef_drop_dog_1`），保留 `wikiSlug` 供追溯。
- `tier`：M3 四区产出 → `P1`；`ink`/`aroma` 两区 → `P2`。`version` 按 creature 家族估填（谷地 `base` / 武陵 `1.1`，`⚠️` 待核）。

| itemId | 名称 | wiki slug | 归属区 | 来源 |
| --- | --- | --- | --- | --- |
| `ef_drop_dog_1` | 兽肉 | `item_drop_dog_1` | `eco_fang` | ✅ 物品页原文“击败野生牙兽、碾骨撕裂牙兽的掉落物” |
| `ef_drop_erhound_1` | 刺鼻干肉 | `item_drop_erhound_1` | `eco_fang` | derived ⚠️ |
| `ef_drop_firebat_1` | 异色油脂 | `item_drop_firebat_1` | `eco_fang` | derived ⚠️ |
| `ef_drop_slimeml_1` | 虫肉 | `item_drop_slimeml_1` | `eco_swarm` | derived ⚠️ |
| `ef_drop_hsfly_1` | 水灯虫的灯坠 | `item_drop_hsfly_1` | `eco_swarm` | derived ⚠️ |
| `ef_drop_hscrane_1` | 竹林虫蛹 | `item_drop_hscrane_1` | `eco_swarm` | derived ⚠️ |
| `ef_drop_wgslime_1` | 坚韧的水 | `item_drop_wgslime_1` | `eco_shoal` | derived ⚠️ |
| `ef_drop_wgthorns_1` | 天然气泡水 | `item_drop_wgthorns_1` | `eco_shoal` | derived ⚠️ |
| `ef_drop_wgshoal_1` | 甜腻黑水 | `item_drop_wgshoal_1` | `eco_shoal` | derived ⚠️ |
| `ef_drop_wgabyss_1` | 速成陈酿 | `item_drop_wgabyss_1` | `eco_shoal` | derived ⚠️ |
| `ef_drop_hshog_1` | 球刺兽的肝脏 | `item_drop_hshog_1` | `eco_herd` | derived ⚠️ |
| `ef_drop_hstiger_1` | 彪兽的长绒 | `item_drop_hstiger_1` | `eco_herd` | derived ⚠️ |
| `ef_drop_hsbear_1` | 咆兽的辫束 | `item_drop_hsbear_1` | `eco_herd` | derived ⚠️ |
| `ef_drop_jzogre_1` | 尾尖金甲 | `item_drop_jzogre_1` | `eco_herd` | derived ⚠️ |
| `ef_drop_mimicw_1` | 虬兽的须 | `item_drop_mimicw_1` | `eco_herd` | derived ⚠️ |
| `ef_drop_sandb_1` | 大斧角 | `item_drop_sandb_1` | `eco_herd` | derived ⚠️ |
| `ef_drop_inkbiter_1` | 小墨团 | `item_drop_inkbiter_1` | `eco_ink` | derived ⚠️（P2） |
| `ef_drop_inklion_1` | 敕律玉球 | `item_drop_inklion_1` | `eco_ink` | derived ⚠️（P2） |
| `ef_drop_inkkirin_1` | 降劫雨露 | `item_drop_inkkirin_1` | `eco_ink` | derived ⚠️（P2） |
| `ef_drop_klcreatures_1` | 影兽衔石 | `item_drop_klcreatures_1` | `eco_ink` | derived ⚠️（P2） |
| `ef_drop_agmelee_1` | 坚硬异香石 | `item_drop_agmelee_1` | `eco_aroma` | derived ⚠️（P2） |
| `ef_drop_agrange_1` | 高能异香石 | `item_drop_agrange_1` | `eco_aroma` | derived ⚠️（P2） |
| `ef_drop_agfly_1` | 中空异香石 | `item_drop_agfly_1` | `eco_aroma` | derived ⚠️（P2） |

**野外小虫（非掉落物，2 项，归入第 18 类一起）**：`ef_bug_glow` 萤壳虫（`item_plant_tundra_insect_1`）、`ef_bug_scorch` 灼壳虫（`item_plant_tundra_insect_2`）。它们是 `RECIPES.md` §3.21.1 刻术/附术瓶的原料（“野外采集虫子”），由 **虫鸣湿地** 的收集器一并采集，使 17 条简易制作配方全部可达。

**不纳入（`item_drop_*` 其余 13 项，审计时必须不在任何掉落表中，也不在野采表里）**：
- 植物 / 菌类、且不属于 §3 野采的 5 项：草籽干粉、苦涩麦粉、百年陈皮、菌王之尘、残影露滴（多为 P2 敌怪 / 精英掉落，待补来源）
- 人形 / 构装 / 残骸类 8 项（不做）：崩碎斧刃、浸雾大弩、破城者拳甲、破阵刀碎片、导能肖像石、天然晶城锭、回响尘埃、软骨碎屑

> v1.1 变化：v1.0 的 18 项中，**新笋**（`ef_drop_hsmob_1`）、**虫角嫩枝**（`ef_drop_slwood_1`）、**柔嫩苔藓**（`ef_drop_babyents_1`）、**异彩菌块**（`ef_drop_mushro_1`）、**清波竹铃**（`ef_drop_hsmino_1`）5 项改由 §3 野采点产出（物品 id 仍按 `ef_drop_*` 规则，不进生物聚集区）；不纳入清单 18 → **13** 项。

> 校对规则：M3 期间用 warfarin.wiki 敌人页核对 23 项的来源；若某项实为植物/人形敌人掉落 → 从白名单移出、从对应 `table` 删槽并重算 `slots`（保持合计 20）；**不得**把植物类加回来。已核实：兽肉 = 野生牙兽；百年陈皮 = 山犼兽（动物，但归 P2 待补）；新笋 = 莫留财 / 穿林箭；虫角嫩枝 = 虫体树傀；苦涩麦粉 = 碾骨先锋；异彩菌块 = 碾菇破城者 / 碾菇先锋。

### 1.4 四个 M3 聚集区的掉落表（`CREATURE_ZONES[*].table`）

`slots` 合计 **20**；比例 = `slots / 20`；满供满电（`supplyFactor = 1`、周期 5s/槽）= **12 件/分**，单项 /min = `12 × slots / 20`。**全部 `source: "placeholder"`（除兽肉已核实来源）**，比例按"主掉落 60% / 次 30% / 稀 10%"的占位结构填充，校对后只改 `slots`。

**`eco_fang` 牙兽群栖地**（12 件/分）

| 物品 | slots | 比例 | 期望 /min |
| --- | --- | --- | --- |
| 兽肉 `ef_drop_dog_1` | 12 | 60% | 7.2 |
| 刺鼻干肉 `ef_drop_erhound_1` | 6 | 30% | 3.6 |
| 异色油脂 `ef_drop_firebat_1` | 2 | 10% | 1.2 |

**`eco_swarm` 虫鸣湿地**（12 件/分）

| 物品 | slots | 比例 | 期望 /min |
| --- | --- | --- | --- |
| 虫肉 `ef_drop_slimeml_1` | 11 | 55% | 6.6 |
| 水灯虫的灯坠 `ef_drop_hsfly_1` | 4 | 20% | 2.4 |
| 竹林虫蛹 `ef_drop_hscrane_1` | 3 | 15% | 1.8 |
| 萤壳虫 `ef_bug_glow` | 1 | 5% | 0.6 |
| 灼壳虫 `ef_bug_scorch` | 1 | 5% | 0.6 |

**`eco_shoal` 浅湾水栖群落**（12 件/分）

| 物品 | slots | 比例 | 期望 /min |
| --- | --- | --- | --- |
| 坚韧的水 `ef_drop_wgslime_1` | 10 | 50% | 6.0 |
| 天然气泡水 `ef_drop_wgthorns_1` | 5 | 25% | 3.0 |
| 甜腻黑水 `ef_drop_wgshoal_1` | 3 | 15% | 1.8 |
| 速成陈酿 `ef_drop_wgabyss_1` | 2 | 10% | 1.2 |

**`eco_herd` 山麓角兽群**（12 件/分）

| 物品 | slots | 比例 | 期望 /min |
| --- | --- | --- | --- |
| 球刺兽的肝脏 `ef_drop_hshog_1` | 6 | 30% | 3.6 |
| 彪兽的长绒 `ef_drop_hstiger_1` | 5 | 25% | 3.0 |
| 咆兽的辫束 `ef_drop_hsbear_1` | 4 | 20% | 2.4 |
| 大斧角 `ef_drop_sandb_1` | 3 | 15% | 1.8 |
| 尾尖金甲 `ef_drop_jzogre_1` | 1 | 5% | 0.6 |
| 虬兽的须 `ef_drop_mimicw_1` | 1 | 5% | 0.6 |

（P2 预留区 `eco_ink` / `eco_aroma` 的表可先按等分占位写好，M3 只显示灰态、不可建站。）

**槽位顺序**：表按书写顺序展开成 20 格循环（上表即顺序），`slotIndex` 从 0 开始，走完 19 回到 0。

### 1.5 新机器：生物收集器 `ef_bio_collector`

| 项 | 规格 |
| --- | --- |
| ID / 名称 | `ef_bio_collector` 生物收集器 |
| 类型 | 区域采集站（与 `ef_miner`/`ef_pump` 同一套 `RegionExtractorState`，不占基地画布实体） |
| 适配 | 仅 `type: "creature"` 节点；每节点 1 座 |
| 耗电 | 10 kW ⚠️ |
| 周期 | `baseCycleSeconds = 5` 秒 / 槽位（满供满电 12 件/分） |
| 电驱模块 | 允许 `moduleOn`：进度速率 ×1.5、耗电 ×2 |
| 解锁 | `ef_t_basic` |
| 成本 | `ef_iron_part ×8 + ef_amethyst_part ×8` ⚠️（出资基地核心仓库扣料） |
| 缓冲 | **每物品独立** `buffers[itemId] ∈ [0, 50]` |
| 状态 | `enabled`、`progress`（0..5）、`slotIndex`（0..19） |
| 供电 | 同采集站：需至少一条电力线连到该点，`factor = 该点 supplyFactor`（无电 → `no_power`） |

**每步产出（`runRegionPhase` 的 a 步内，按采集站 id 升序）**：

```
for ext of extractorsSortedById:
  if !ext.enabled:                 reason = "disabled"; continue
  factor = supplyFactor(ext.site)  // 由外送电力线按比例分配，无电力线则 0
  if factor <= 0:                  reason = "no_power"; continue
  if noOutboundLogisticsLink(site): reason = "no_link"; continue   // 同采集站口径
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
```

- **顺序阻塞**：槽位指到的物品缓冲满 → 整台停机（`buffer_full`），不跳过该槽；玩家运走该物品后立即恢复，比例不被破坏。
- 与普通采集站共用的部分（出资基地、拆除返还、启用开关、换设备）全部沿用 §4.2.2；拆除时 `buffers` 内物品按件返还出资基地核心仓库（保留比例不浪费）。
- 禁止随机：不得实现成"按概率抽物品"。

### 1.6 物流干线适配（§4.2.3 的补充）

- 起点为 `creature` 节点时，`RegionLinkDialog` 的"物品"下拉 = 该聚集区 `table` 的物品列表（带名称、当前 buffer `n/50`、期望 /min），每物品可各建一条干线（仍**单物品**，Mk.I 120/min 足够）。
- 搬运：`move = min(floor(acc), buffers[itemId] ?? 0, gate 入港剩余)`；`acc` 定点规则不变（§4.2.3）。
- 挂起条件补充：某物品 `buffers[itemId] = 50` 且无该物品干线 → 该槽位所在处停机，读模型给出 `buffer_full` 与提示（§1.8）。

### 1.7 存档（v48 `eforge.region.extractors[]` 增量）

```ts
interface RegionExtractorState {
  siteId: string; buildingId: BuildingId; enabled: boolean; progress: number;
  buffer: number;                        // 既有：单物品采集站（矿/泉/气/地热）
  buffers?: Record<string, number>;      // 新增：生物收集器（key = itemId，0..50；生物收集器恒令 buffer = 0）
  slotIndex?: number;                    // 新增：生物收集器当前槽位 0..19（缺省 0）
  moduleOn?: boolean;
}
```

- **不升版本号**：新字段可选。读旧档时 `slotIndex ?? 0`、`buffers ?? {}`；`buffer` 对生物收集器恒为 0。
- 不落盘（派生）：掉落比例、每分钟速率、利用率、`supplyFactor`、停机理原因串（只存状态，不存原因文本）。

### 1.8 读模型与告警（`regionReadModel.ts` / `briefing.ts`）

- 每个聚集区读数：`{ collector?: { buildingId, stallReason, slotIndex, progress }, expectedRate: Record<itemId, number> /* 12 × slots/20 × moduleFactor × supplyFactor */, buffers: Record<itemId, number>, directMax: Record<itemId, number> }`。
- 新增提示（`Hint[]`，文案见 §7.2）：
  - `缺料·动物掉落`：当混天/其他配方缺动物掉落时，指向该物品的归属聚集区与"建生物收集器/拉该物品干线"。
  - `生物收集器堵塞`：`{zone}` 的 `{item}` 已满 50/50。
  - `生物收集器无干线`：建好收集器但没有以该节点为起点的物流干线。
  - `区域未开发`：点击灰态聚集区显示所需工业计划。
- 简报"区域页"新增分组「生物聚集区」：每区收集器状态、供电%、产出 /min、各物品缓冲条。

### 1.9 界面

- **`RegionMapView`**：聚集区节点用爪印图标 + 生态色（`fang` 褐、`swarm` 黄绿、`shoal` 蓝、`herd` 灰绿）；锁定节点灰色 + 锁标；状态环同采集站（正常/缺电/缓冲满/无链接/停用）；hover 浮出掉落表摘要。
- **`RegionSitePanel`（creature 模式）**：标题 + 生态 + 描述；掉落表（图标、名称、比例 %、期望 /min、缓冲 `n/50` 条、当前槽位高亮）；收集器状态区（状态 / 供电% / 当前物品 / 进度条）；按钮：建站 / 更换设备 / 拆除 / 启用开关；下方"以此区为起点的干线"列表 + 「建物流干线」（预设物品下拉）。
- **建站面板**：生物聚集区只列 `ef_bio_collector`（适配过滤），显示"12 件/分 · 按掉落表比例"、耗电 10 kW、成本。
- **`GateInspector`**：不改逻辑；干线详情标注来源类型"生物聚集区"。

### 1.10 验收与测试（`region.test.ts` 扩展 + 新增 `fauna.test.ts`）

| # | 用例 | 断言 |
| --- | --- | --- |
| F1 | 比例（确定性） | 满供满电跑 20×N 槽（如 600 步 = 120 槽 → 6 圈）：各物品计数 == `slots × 6`，**误差 0**；前 20 槽顺序与 `table` 展开完全一致 |
| F2 | 供电 | `supplyFactor = 0.5` → 120 步产出 6 槽且比例不变；无电力线 → 不产出，`reason = no_power` |
| F3 | 回压 | 不建干线：一直产到某槽位对应物品达 50 → 停在该槽（`slotIndex` 不变、`progress` 顶在 5、`reason = buffer_full`）；建该物品干线拉走 1 件 → 下一步恢复并产出 1 件，无跳槽、无丢进度 |
| F4 | 单物品 | 只建"兽肉"干线：只有 `buffers[兽肉]` 被搬走，其它物品 buffer 只增不减；gate 满 → 干线停 |
| F5 | 确定性与存档 | 2 座生物收集器 + 3 条干线的脚本 600 步哈希写死；存档 roundtrip 60 步哈希一致；旧档（无 `buffers`/`slotIndex`）载入后行为等同新档 |
| F6 | 守恒 | Σ`buffers` + gate 缓冲 + 基地库存 == 初始 + Σ产出 − 消耗（含拆除返还） |
| F7 | 扣料/返还 | 建站从出资基地仓库原子扣料（缺料不改状态）；拆除返还成本与 `buffers` 内物品 |
| F8 | 审计（§7.3 A1） | 每区 `table` 项 ∈ `ZONE_ITEM_IDS`（23 野获 + 2 小虫）；与"不纳入 13 项"不相交；每区 `Σslots == 20` 且 ≥ 2 项；节点坐标在 128×80 内、与既有节点间距 ≥ 8 格；每区 `source` 存在；`ef_bio_collector` 引用存在 |
| F9 | 性能 | §7.1 区域预算不变：36 节点 / ≤6 收集器 / 200 采集站下区域 phase ≤ 0.5 ms/步 |
| F10 | E2E | M3 演示脚本追加：区域图 → 牙兽群栖地建生物收集器 → 建电力线 → 建"兽肉""刺鼻干肉"两条干线到主基地 gate → 回基地看到 gate 两类物品交替入库；拔电停、堵满提示堵塞 |

---

## 2. P1-B 混天合成器（M4）

### 2.1 定位与边界

- **混天合成器**把游戏里"没有设施、只有物品页「简易制作」"的配方变成**机器生产**：药剂 / 杂项 17 条（武陵药剂线 12 + 刻术/附术/意乱 5，`simpleRecipes`）、食品 / 饮品 50 条（`simpleFoodRecipes`）、简易粉末 6 条（`simplePowderRecipes`），合计 **73 条**（`docs/RECIPES.md` §3.21.1 / §3.21.2）。
- 它是**杂项配方域 `misc`** 的唯一生产设备；**不替代**任何集成工业设备（封装机/灌装机/反应池/洪炉等仍按主计划）。
- 配方数据**只能**来自随附的 `docs/data/recipes.json`（`simpleRecipes` 17 + `simpleFoodRecipes` 50 + `simplePowderRecipes` 6；食品 / 粉末抽取版 `docs/data/simple_recipes_food.json`）；由构建脚本生成，不许手抄。

### 2.2 配方域 `domain`

```ts
type RecipeDomain = "industry" | "misc";           // 缺省 "industry"
interface RecipeDef { /* 既有字段… */ domain?: RecipeDomain; }
```

- 机器 `recipePolicies` 增加 `domain` 约束：
  - `ef_huntian` → 仅 `domain === "misc"`；
  - 其他全部机器与机器族 → 仅 `domain ?? "industry"`（再叠加各自白名单）。
- 混天配方 id（**73 条 = 17 + 50 + 6**）：
  - 药剂 / 杂项 17 条：`ef_simple_01` … `ef_simple_17` ↔ `simpleRecipes[k].id = wf_simple_##`；
  - 食品 / 饮品 50 条：`ef_food_*` ↔ `simpleFoodRecipes[k].id = wf_food_##`，产物 `itemId = "ef_food_" + wikiSlug 去掉 "item_"`（如 `item_corp1_animal_1` → `ef_food_corp1_animal_1` 谷地馅饼）；
  - 简易粉末 6 条：`ef_powder_01` … `ef_powder_06` ↔ `simplePowderRecipes[k].id = wf_powder_##`，产物沿用既有粉末 itemId（`ef_` + slug 去 `item_`）；
  - 生成脚本保留 `wikiId` 字段（= JSON 的 `id`，如 `wf_food_12`）供反查。
- **耗时**：三类配方 `seconds === null` → 统一取 **2 秒 / 批**（`⚠️` 可覆盖）；速率 = `qty × 60 / 2`（如 `紫晶质瓶×5` → 2.5/秒 = 150/min 的消耗口径按上游机器公式）。
- 产出/输入数量按 wiki 表原值。

### 2.3 设备 `ef_huntian` 混天合成器

| 项 | 规格 |
| --- | --- |
| ID / 名称 | `ef_huntian` 混天合成器 |
| 分类 | 基地画布 · 生产设备（§4.7 表 B） |
| 占地 | 3×3 格（参考 `ef_gate`） |
| 耗电 | 15 kW ⚠️ |
| 端口 | **4 个通用输入口**（传送带/管道均可接入，kind 不限，按配方校验）+ **1 个输出口** |
| 缓存 | 输入每槽 50、输出 1 槽 50（上游机器同口径） |
| 配方选择 | 仅 `domain === "misc"`（按 药品 / 食品 / 杂项 分组，可搜索） |
| 环境 | 无环境因子需求、不吃环境加成 |
| 科技 | `ef_t_huntian` 混天合成（新增，见 §2.6） |
| 成本 | `ef_iron_part ×10 + ef_crystal_shell ×10` ⚠️（M4 调平） |
| 复用 | 上游 `assembler` family 的生产循环（选配方 → 消耗 → 进度 → 产出） |

- 断电 0 进度、缺料停、输出满停（上游机器同口径）；切换配方时输入缓冲按上游规则保留。默认**不进**核心仓库自动入库（与上游生产设备一致，靠存取口）。

### 2.4 混天配方全表（73 条 = 17 + 50 + 6）

数据来源：`docs/data/recipes.json` 的 `simpleRecipes`（17）、`simpleFoodRecipes`（50）、`simplePowderRecipes`（6）；抽取版 `docs/data/simple_recipes_food.json`（56 行）；文档全表 `docs/RECIPES.md` §3.21.1（17 条）与 §3.21.2（56 条）。配方字符串与数量**以 JSON 为准**（本表是摘要，冲突时以 JSON 为准）。全部 `domain: "misc"`、`seconds: 2`（`⚠️`）。

#### 2.4.1 药剂 / 杂项（17 条，`ef_simple_01..17` ← `simpleRecipes`）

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
| 11 | `ef_simple_11` | 刻术瓶×1 | 紫晶质瓶×1 + 萤壳虫×1 | 萤壳虫 ← 虫鸣湿地（§1.3） |
| 12 | `ef_simple_12` | 刻术铁瓶×1 | 蓝铁瓶×1 + 萤壳虫×2 | 同上 |
| 13 | `ef_simple_13` | 附术瓶×1 | 紫晶质瓶×1 + 灼壳虫×1 | 灼壳虫 ← 虫鸣湿地 |
| 14 | `ef_simple_14` | 附术铁瓶×1 | 蓝铁瓶×1 + 灼壳虫×2 | 同上 |
| 15 | `ef_simple_15` | 意乱药剂×1 | 荞花粉末×2 + 柑实冲剂×2 + 紫晶质瓶×1 |  |
| 16 | `ef_simple_16` | 荞愈药粉×2 | 映火荞花×1 | 自举链：映火荞花（变种）→ 药粉 |
| 17 | `ef_simple_17` | 柑实冲剂×2 | 黯银柑实×1 | 自举链：黯银柑实（变种）→ 冲剂 |

- 药粉 / 冲剂既是中间体也是混天自身产物（#16/#17），上层 #1–#6、#15 依赖它们 → 一台混天合成器不够时放两台。
- 原料：紫晶质瓶 / 蓝铁瓶 / 钢质瓶 ← 塑形机（主计划表 3）；蓬茸锦草粉末 / 荆刺芽针粉末 ← 粉碎机或混天粉末（§2.4.3）/ 种植变种副产；萤壳虫 / 灼壳虫 ← 虫鸣湿地生物收集器（§1.3）；映火荞花 / 黯银柑实 ← 种植变种副产或野采点（§3）。

#### 2.4.2 食品 / 饮品（50 条，`ef_food_*` ← `simpleFoodRecipes`）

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
- 原料名 → itemId 规则同 §1.3（`ef_` + wiki slug 去 `item_`）：兽肉 `ef_drop_dog_1`、虫肉 `ef_drop_slimeml_1`、坚韧的水 `ef_drop_wgslime_1`、新笋 `ef_drop_hsmob_1`、健谈的蘑菇 `ef_plant_grass_spmushroom_1`、虫角嫩枝 `ef_drop_slwood_1` 等；粉末 / 瓶 / 药粉 / 冲剂沿用主计划既有物品。

**可达性分层（50 条食品）**：

| 层 | 条数 | 配方 id | 说明 |
| --- | --- | --- | --- |
| 仅需 P0 / P1 来源 | 25 | `wf_food_07`–`20`、`24`–`28`、`40`、`43`、`46`–`49` | 动物野获 ← 生物聚集区（§1）；新笋 / 健谈的蘑菇 / 虫角嫩枝 ← 野采点（§3）；作物 ← 采种 + 种植或野采；粉末 / 瓶 ← 工业配方或混天自身 |
| 需 P2 聚集区物品 | 12 | `wf_food_01`、`03`、`04`、`21`、`23`、`29`、`30`、`34`、`41`、`42`、`44`、`45` | 异香石系（`ef_drop_agmelee_1` / `ef_drop_agrange_1` / `ef_drop_agfly_1` ← `eco_aroma`）；小墨团 `ef_drop_inkbiter_1`、降劫雨露 `ef_drop_inkkirin_1`、影兽衔石 `ef_drop_klcreatures_1` ← `eco_ink`（两区 P2 灰态） |
| 含待补来源原料 | 13 | `wf_food_02`、`05`、`06`、`22`、`31`、`32`、`33`、`35`、`36`、`37`、`38`、`39`、`50` | 7 项 P2 敌怪 / 精英掉落（`PENDING_SOURCE_INPUTS`，§6 / §7.3）：草籽干粉 `ef_drop_lbmob_1`×5、软骨碎屑 `ef_drop_lbshamman_1`×3、百年陈皮 `ef_drop_jzmonk_1`×2、菌王之尘 `ef_drop_mushbug_1`×2、回响尘埃 `ef_drop_ethillu_1`×1、残影露滴 `ef_drop_klbuds_1`×1、苦涩麦粉 `ef_drop_lbshield_1`×1 → 登记 `placeholder-list.md`，不阻塞 M4 验收 |

#### 2.4.3 简易粉末（6 条，`ef_powder_01..06` ← `simplePowderRecipes`）

| # | 配方 id | 混天配方 id | 产出 | 产物 itemId | 输入 |
| --- | --- | --- | --- | --- | --- |
| 1 | `wf_powder_01` | `ef_powder_01` | 锦草粉末×2 | `ef_plant_grass_powder_1` | 锦草×1 |
| 2 | `wf_powder_02` | `ef_powder_02` | 芽针粉末×2 | `ef_plant_grass_powder_2` | 芽针×1 |
| 3 | `wf_powder_03` | `ef_powder_03` | 蓬茸锦草粉末×2 | `ef_plant_grass_spc_powder_1` | 蓬茸锦草×1 |
| 4 | `wf_powder_04` | `ef_powder_04` | 荆刺芽针粉末×2 | `ef_plant_grass_spc_powder_2` | 荆刺芽针×1 |
| 5 | `wf_powder_05` | `ef_powder_05` | 荞花粉末×2 | `ef_plant_moss_powder_1` | 荞花×1 |
| 6 | `wf_powder_06` | `ef_powder_06` | 柑实粉末×2 | `ef_plant_moss_powder_2` | 柑实×1 |

- `植物×1 → 粉末×2`，与粉碎机（主计划 §4.7 表 2）**同产物、同配比** → 双来源（粉碎机 5 kW / 混天 15 kW，任选）；产物沿用既有粉末物品，不新建 itemId。

### 2.5 物品归属：第 19 类「混天制品」与第 20 类「野采原生植物」

**第 19 类「混天制品」（食品 / 饮品，50 项；新 46 + 复用第 15 类 4）**

- `category: "huntian"`；`tier`：仅需 P1 来源的 25 条 → `P1`；需 P2 聚集区物品的 12 条与含待补原料的 13 条 → `P2`（`⚠️` 可按味道 / 版本再调）；`version`：`base` / `1.1` / `agri`（按命名与版本推断 `⚠️`）；`source: "verified"`（配方来自 wiki 物品页原文）。
- 物品 id：`ef_food_` + 产物 wiki slug 去掉 `item_`；生成脚本从 `simpleFoodRecipes[].itemId` 直取，不手写。
- **复用第 15 类的 4 项**（沿用既有 itemId，不新建）：柑实罐头 `ef_food_bottled_food_1`、优质柑实罐头 `ef_food_bottled_food_2`、荞愈胶囊 `ef_food_bottled_rec_hp_1`、优质荞愈胶囊 `ef_food_bottled_rec_hp_2`。
- **v1.0 的 11 条临时 id（`ef_food_wuling_fried_rice` 等）作废**，一律按上述 wiki slug 规则。

**第 20 类「野采原生植物」（6 项）**：新笋 `ef_drop_hsmob_1`、健谈的蘑菇 `ef_plant_grass_spmushroom_1`、柔嫩苔藓 `ef_drop_babyents_1`、清波竹铃 `ef_drop_hsmino_1`、虫角嫩枝 `ef_drop_slwood_1`、异彩菌块 `ef_drop_mushro_1`（`category: "forage"`，物种 / 点位 / 来源见 §3.2）。谷地 6 作物、武陵 4 作物与 4 种变种沿用主计划 §4.6 第 3 / 5 类既有物品，不新建。

**没有「简易制作」表的 17 个物品页**（只走封装机 / 灌装机，或不做）：精选柑实罐头、锦草软饮 / 优质锦草软饮、芽针针剂 / 优质芽针针剂、精选荞愈胶囊、工业爆炸物；10 种餐馆饮品（大碗碎茶、瓶装兽奶、玉米汁、瓶装脆蔗汁、梨花香茶、游人酒、瓶装优质兽奶、陈酿葡萄露、潮前龙井、瓶装霞莓饮）。

### 2.6 科技树：+1 节点 → 20 节点（基础 11 / 武陵 6 / 拓展 3）

| ID | 名称 | 前置 | 成本 | 解锁 |
| --- | --- | --- | --- | --- |
| `ef_t_huntian` | 混天合成 | `ef_t_basic` | 基础×8 ⚠️ | 混天合成器 `ef_huntian`；杂项配方域（73 条简易制作：药剂 / 杂项 17 + 食品 50 + 简易粉末 6） |

- 归入"基础工业"组，里程碑 M4 落 `ef_t_basic` 后的第 11 个基础节点；审计的科技树断言改为 20 节点全部从 `ef_t_basic` 可达。

### 2.7 界面与文案

- 建筑列表（基地画布 / 建造栏）新增「混天合成器」。
- 检视器：配方下拉只显示 `domain === "misc"`（药品 / 食品 / 简易粉末 分组 + 搜索）；空配方时提示"混天合成器只生产简易制作类配方（食品 / 药剂 / 杂项）"；配方行标注「简易制作 · 2s/批 ⚠️」。
- 简报物品表新增「混天制品」分组（与工业物品同表但分组显示）。
- 缺料提示：输入为动物掉落的配方，提示文案指向聚集区；输入为野采植物的配方，提示指向野采点或采种 + 种植线（见 §1.8 / §3.6 / §7.2）。

### 2.8 存档

- **无 schema 变更**：混天合成器是普通基地实体（复用上游机器字段，含 `recipeId`）；科技解锁写 `eforge.unlockedTechIds`。

### 2.9 验收与测试（新增 `huntian.test.ts`）

| # | 用例 | 断言 |
| --- | --- | --- |
| H1 | 域隔离 | 精炼炉/组装机/封装机等任何 `industry` 机器都选不到 `misc` 配方；`ef_huntian` 选不到 `industry` 配方 |
| H2 | 73 条逐条 | 选配方 → 按 qty 耗料 → 2s → 按 qty 产出；测试**反查 `docs/data/recipes.json`** 的 `simpleRecipes`（17）、`simpleFoodRecipes`（50）、`simplePowderRecipes`（6）逐项相等（id / 名称 / 输入输出 / qty / itemId 全等，防手抄错） |
| H3 | 可达性审计 | 73 条配方的每个输入 itemId 存在，且来源 ∈ {区域采集站, 种植/采种, 野采点, 生物聚集区, 混天/工业配方} ∪ `PENDING_SOURCE_INPUTS`（7 项 / 13 条，登记 `placeholder-list.md`）；萤壳虫/灼壳虫 ← `eco_swarm`；变种作物 ← 表 8 副产或野采点；药粉/冲剂 ← 混天 #16/#17；新笋 / 健谈的蘑菇 / 虫角嫩枝 ← 野采点（§3）；柑实罐头等 4 项 ← 灌装机或混天 |
| H4 | 确定性 | 单台混天 + 带子供料 600 步哈希写死；存档 roundtrip 一致 |
| H5 | 停机 | 断电 0 进度；缺料停；输出满停；清障后恢复 |
| H6 | 科技 | `ef_t_huntian` 成本物品可达 → 可研 → 解锁后建筑列表出现 `ef_huntian` |
| H7 | 审计（§7.3 A2） | `huntianRecipes.length === 73`；`ef_simple_01..17` / `ef_food_*` / `ef_powder_01..06` 数量/名称/输入输出/数量 == JSON；`misc` 配方只被 `ef_huntian` 的 policies 允许；科技 20 节点 |

---

## 3. P1-C 零散植物野采点（M3）

### 3.1 设计意图与边界

- 区域图除 36 个节点外，还散布 **56 处「零散植物野采点」**（静态数据 `FORAGE_SPOTS`）：每处 1 株植物，**不是节点**——不建站、不耗电、不连电力线 / 物流干线、不占 `RegionNode` 数组，只在 `RegionMapView` 上画成小图标。
- **手动采集**：点击已成熟的野采点（或 `ForagePanel` 的「采集 / 全部采集」）→ 立即获得该品种 `yield` 件植物，直接进入**收纳基地**（默认主基地 `home`，可在区域图顶栏切换，仅限已解锁基地槽位）的核心仓库；该点随即进入 `respawnSteps` 步的再生倒计时（整数步），归零后重新可采。
- **与种植的关系**：植物主产线仍是「采种机 + 种植机」（主计划表 8）。野采点是**前期补充**与**稀缺变种的少量来源**——M3 阶段（还没有科技树 / 种植线）就能靠点击拿到 荞花 / 柑实 / 砂叶 / 酮化灌木 / 锦草 / 芽针 / 柔嫩苔藓；武陵科技（`ef_t_wuling1`）后可采 灰芦麦 / 苦叶椒 / 琼叶参 / 金石稻 与 新笋 / 健谈的蘑菇 / 清波竹铃 / 虫角嫩枝 / 异彩菌块；`ef_t_plant` 后可偶遇 4 种变种。**野采不替代种植**，也不产出粉末（粉末走粉碎机或混天 §2.4.3）。
- **为什么不做成机器**：用户要的是"零散"与"供采集"；手动点击即可，零电力 / 零链接 / 零进度计算，区域 phase 只多一个 56 次的整数倒计时（预算不变）。
- **明确不做**：自动采集器 / 采集无人机、随机刷新、按时间种子刷新、采集队列、消耗体力或道具。

### 3.2 物种表 `FORAGE_SPECIES`（20 种）

itemId 规则沿用本补丁：`ef_` + wiki slug 去掉 `item_`。谷地 6 + 武陵 4 作物与 4 变种沿用主计划 §4.6 第 3 / 5 类既有物品；其余 6 项为**新增第 20 类「野采原生植物」**（§2.5 / §7.3）。`yield`（每次采集件数）与 `respawnSteps`（再生步数，1 步 = 1 模拟秒）全部 `⚠️` 占位，调数值只改本表。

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

### 3.3 点阵表 `FORAGE_SPOTS`（56 处）

- 静态数组，元素 `{ id, species, x, y }`；`id = forage_01 .. forage_56`（固定、稳定，作为 `forage` 存档字典的 key）。坐标**示例** `⚠️`，落在 128×80 内（本表 x ∈ [4,123]，y ∈ [5,76]），野采点两两欧氏间距 ≥ 4.5 格、与主计划 / §1.2 的已知示例节点间距 ≥ 7 格。
- **硬约束**：野采点不是节点——不得加入 `RegionNode` 数组、不得计入节点数（36）、不得允许建站 / 建链 / 通电；`RegionMapView` 的命中检测先判野采点再判节点（点击落在野采点半径内时优先采野采点）。实际节点坐标以实施时 `content/region.ts` 为准；若与野采点冲突（间距 < 4 格），只微调**野采点**坐标并在提交信息记录，不改节点。
- 数量：valley 6 种 × 4 = 24；wuling 4 种 × 3 = 12；wild 6 种 × 2 = 12；variant 4 种 × 2 = 8。

| 组 | 点位 `id species (x, y)` |
| --- | --- |
| valley（24） | `forage_01 ketone (4,70)`；`forage_02 ketone (5,43)`；`forage_03 moss (5,55)`；`forage_04 grass2 (6,74)`；`forage_05 sandleaf (8,26)`；`forage_06 grass2 (9,66)`；`forage_07 sandleaf (12,45)`；`forage_08 sandleaf (12,70)`；`forage_09 grass1 (16,25)`；`forage_10 moss (17,67)`；`forage_11 ketone (21,74)`；`forage_12 grass1 (24,67)`；`forage_13 citrus (25,26)`；`forage_14 sandleaf (28,57)`；`forage_15 moss (32,62)`；`forage_16 moss (32,70)`；`forage_17 grass2 (37,69)`；`forage_18 citrus (41,25)`；`forage_19 grass1 (41,51)`；`forage_20 ketone (50,63)`；`forage_21 citrus (57,54)`；`forage_22 citrus (58,59)`；`forage_23 grass1 (60,29)`；`forage_24 grass2 (60,70)` |
| wuling（12） | `forage_25 sp3 (72,29)`；`forage_26 sp4 (83,37)`；`forage_27 sp2 (87,23)`；`forage_28 sp4 (88,33)`；`forage_29 sp2 (93,43)`；`forage_30 sp1 (97,36)`；`forage_31 sp1 (100,44)`；`forage_32 sp1 (105,5)`；`forage_33 sp4 (107,40)`；`forage_34 sp3 (112,8)`；`forage_35 sp3 (116,32)`；`forage_36 sp2 (120,39)` |
| wild（12） | `forage_37 moss_y (65,56)`；`forage_38 twig (66,67)`；`forage_39 moss_y (71,67)`；`forage_40 mushroom (78,72)`；`forage_41 fungus (82,61)`；`forage_42 bamboo (90,59)`；`forage_43 fungus (94,55)`；`forage_44 twig (94,69)`；`forage_45 bambell (99,53)`；`forage_46 bamboo (105,61)`；`forage_47 mushroom (119,52)`；`forage_48 bambell (122,69)` |
| variant（8） | `forage_49 var_grass1 (13,9)`；`forage_50 var_grass2 (19,8)`；`forage_51 var_moss (30,22)`；`forage_52 var_grass1 (31,8)`；`forage_53 var_grass2 (111,13)`；`forage_54 var_citrus (118,16)`；`forage_55 var_moss (119,7)`；`forage_56 var_citrus (123,17)` |

（实施时按上表原样录入 `content/region.ts`，不要用随机或程序生成。）

### 3.4 状态与每步结算

```ts
// v48 eforge.region 增量（可选字段，旧档兼容，不升版本号）
interface ForageSpotState { regrow: number }             // 剩余再生步数（只存 > 0 的点；0 即就绪、删除该 key）
interface EforgeRegionState { /* 既有… */ forage?: Record<string, ForageSpotState> }
```

- 初始 / 旧档：`forage ?? {}`（视为全部就绪）。
- 每步（`runRegionPhase` 内新增 **d 步**，在 c 汇总之前）：按 `FORAGE_SPOTS` 顺序遍历 56 个点，若 `forage[id]` 存在：`regrow -= 1`，减到 0 即 `delete forage[id]`（**不欠账**：就绪后不累计"多次成熟"，每点最多存 1 次可采）。
- 复杂度 O(56) 次整数比较 / 步（实测可忽略；区域 phase 预算 ≤ 0.5 ms/步不变）。
- 不落盘（派生）：`ready`、`regrowTotal`、比例、按品种计数。

### 3.5 采集动作（`eforge/region.ts` 导出）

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

### 3.6 读模型与告警（`regionReadModel.ts` / `briefing.ts`）

- `forage` 读数：`{ spots: { spotId, species, itemId, x, y, unlocked, ready, regrow, regrowTotal, ratio }[], bySpecies: { speciesId, itemId, name, total, ready, nextRegrow }[], totals: { total, ready, regrowing, locked } }`。
- 简报「区域页」新增一行：`野采点：{ready}/{total} 可采（下次成熟 {mm:ss}）`；区域图顶栏按钮「野采 {ready}/{total}」。
- 新增提示（`Hint[]`，文案见 §7.2）：
  - `野采可收`：`ready > 0` 时在简报给出可采数量（非阻塞）。
  - `缺料·植物`：当混天（§2.4）或工业配方缺某个植物原料且该原料是 `FORAGE_SPECIES` 的产物 → 提示「去区域图采集 {plant}（{n} 处已成熟），或建采种 + 种植线」。
  - `野采未解锁`：点击灰态野采点时面板显示所需工业计划。

### 3.7 界面与交互

- **`RegionMapView`**：
  - 野采点画成小图标（约 10 px 圆底 + 品种首字 / 叶形 glyph；按 `group` 配色：valley 绿、wuling 金、wild 青、variant 紫）；就绪 = 亮色 + 轻微呼吸高亮（仅区域视图激活时渲染）；再生中 = 灰 + 环形进度（`1 - regrow / regrowTotal`）；未解锁 = 灰 + 小锁。
  - 悬停 tooltip：`荞花 · 点击采集 ×2` / `荞花 · 再生中 07:30` / `灰芦麦 · 需工业计划「武陵工业·一期」`。
  - **单击就绪点** = 立即采集（收纳基地 = 顶栏所选，默认主基地）→ toast `采集 荞花 ×2 → 主基地仓库`，该点立刻变为环形倒计时；失败（仓库满）toast 原因。**单击未就绪 / 未解锁点** = 打开 `ForagePanel` 定位到该品种。
  - 顶栏：`[区域图] [基地：主基地 ▾] [收纳：主基地 ▾] [野采 12/56] [M]`；点「野采」按钮打开 `ForagePanel`。
  - 渲染预算：野采点只在区域视图 rAF 内绘制（与节点同一 Canvas2D），切到基地画布暂停；不新开 Canvas、不新增每帧 React 渲染。
- **`ForagePanel`**（右侧面板，新组件 `src/components/eforge/ForagePanel.tsx`）：按 `group` 分组列出 20 种；每个品种行：图标、名称、`ready/total`、`每次 ×yield`、`再生 mm:ss`；展开列出该品种点位（就绪 / 倒计时，可逐个点「采集」）；底部「全部采集（→ 收纳基地）」按钮。所有就绪点都能在此找到（解决小点难点的问题）。
- **`RegionSitePanel`** 不变（野采点不是节点，不进入节点面板）。
- 快捷键：无新增（`M` 仍切区域图）。

### 3.8 存档

- v48 `eforge.region.forage?: Record<string, { regrow: number }>`（可选；旧档读为 `{}`）；不升版本号。
- 不落盘：点位 / 物种 / 科技表（静态）、`ready`、进度比例、计数。
- 存档 roundtrip 必须保留 `regrow` 的精确整数值；离线结算 / 连续运行一致（d 步只依赖 `forage` 与步数）。

### 3.9 验收与测试（新增 `forage.test.ts`）

| # | 用例 | 断言 |
| --- | --- | --- |
| W1 | 采集成功 | 就绪点 `harvestForageSpot` → 收纳基地核心仓库 +`yield` 件；`forage[id].regrow === respawnSteps`；返回 `{ok:true,…}` |
| W2 | 校验顺序与原子性 | `unknown_spot` / `locked`（未解锁科技，含 `ef_t_wuling1`、`ef_t_plant`）/ `not_ready`（再生中再点）/ `base_locked`（`baseSlot:"verdant"` 而 `unlockedBaseSlots=1`）/ `warehouse_full`（用测试钩子把托盘填满）：均不改任何状态、不扣不加 |
| W3 | 再生 | 采后跑 `respawnSteps-1` 步仍 `not_ready`；第 `respawnSteps` 步后就绪；再多跑 100 步不会变成"可采多次"（不欠账：`forage` 无该 key） |
| W4 | 全部采集 | 初始 56 点全就绪 → `harvestAllReadyForage` 收 56 次，顺序 == `FORAGE_SPOTS` 升序；立刻再调一次 `harvested.length === 0`；中途托盘满时失败项进 `skipped` 且状态不变 |
| W5 | 收纳基地 | `unlockedBaseSlots = 2` 时 `baseSlot:"verdant"` → 物品进 verdant 托盘、不进 home 托盘 |
| W6 | 确定性与存档 | 脚本（采集 8 个点 → 跑 123 步 → 全部采集 → 跑 300 步）600 步哈希写死；存档 roundtrip 后 `forage` 相同、再跑 60 步哈希一致；旧档（无 `forage` 字段）载入后全部就绪、行为 == 新档 |
| W7 | 审计（§7.3 A4） | 56 点 / 20 物种 / 坐标范围与间距 / 科技 id 存在 / itemId 存在 / 新物品第 20 类 6 项 |
| W8 | E2E + 性能 | M3 演示追加：区域图点一个发光的 荞花 野采点 → toast 出现、主基地仓库 +2 荞花、该点变倒计时环、顶栏 `野采 55/56`；区域 phase 预算不变（≤ 0.5 ms/步） |

---

## 4. 对主计划的修改清单（Δ 表）

**v1.1 状态：下表全部改动已内联进 `docs/IMPLEMENTATION-PLAN.md` v0.4 的对应位置**（本表保留为对照清单；若主计划与补丁不一致，以本补丁为准并在 `docs/eforge/PROGRESS.md` 记录）。

| 主计划位置 | 改动 |
| --- | --- |
| 文档头（§0 前） | 已改为「开工索引」：主计划 v0.4（内联 P1-A / P1-B / P1-C）+ 本补丁（v1.1）+ `RECIPES.md` / `data/recipes.json` / `data/simple_recipes_food.json` + 当前里程碑 M3 + 可粘贴开工语 |
| §0 支柱表 / D13 | 物品：213 → **290**；D13 改为"动物掉落由区域图生物聚集区产出；植物 / 菌类由 采种 + 种植 与 区域图零散野采点 产出；人形 / 构装与 P2 敌怪掉落不做" |
| §1.3 矩阵 | #22 区域图 → 加"生物聚集区 + 生物收集器 + 零散植物野采点"；新增 **#36 混天合成器（杂项合成）** |
| §1.4 非目标 | "采集掉落"改为"人形 / 构装类掉落、P2 敌怪 / 精英掉落（待补）" |
| §3.3 文件清单 | + `content/huntian.ts`（生成）、`eforge/huntian.ts`（域约束，可选）、`ForagePanel.tsx`、`fauna.test.ts`、`huntian.test.ts`、`forage.test.ts` |
| §3.5 嵌合点表 | ① 基地节点不变；③ 区域采集站 → 含生物聚集区；④ 仓库账户：建生物收集器从出资基地扣料；野采点产出直接入**收纳基地**核心仓库（不经接入港） |
| §4.2.1 节点表 | + 生物聚集区 ×6（§1.2）；节点总数 30 → 36；另注：野采点 56 处**不计入节点**（§3.3） |
| §4.2.2 采集站表 | + `ef_bio_collector`（§1.5）；采集站机制补"多物品缓冲"分支 |
| §4.2.3 干线 | 起点可为生物聚集区，物品下拉来自掉落表（§1.6） |
| §4.2.6 顺序 | a 步改为"采集站与生物收集器（按 id 升序）"；c 之后加 **d. 野采点再生倒计时**（§3.4） |
| §4.2.7 存档 | `RegionExtractorState` 增 `buffers?`、`slotIndex?`（§1.7）；`EforgeRegionState` 增 `forage?`（§3.8） |
| §4.2.8 界面 | 聚集区面板 / 图标 / 建站 / 建链 / 告警（§1.8–1.9）；野采点绘制 + 顶栏「收纳基地」「野采 n/m」+ `ForagePanel`（§3.7） |
| §4.2.9 验收 | + F1–F10（§1.10）+ W1–W8（§3.9） |
| §4.2.10（新增小节） | **零散植物野采点（P1-C）**：§3 全文内联（设计边界、物种表、点阵表、状态与 d 步、采集动作、读模型、界面、存档、W1–W8） |
| §4.13 偏差 | + 生物掉落「20 格循环槽位表」、植物野采点、混天合成器 三行 |
| §4.6 物品表 | + 第 18 类「生物野获」25 项（§1.3）+ 第 19 类「混天制品」食品 50 项（新 46 + 复用第 15 类 4，§2.5）+ 第 20 类「野采原生植物」6 项（§3.2）；合计 290 |
| §4.7 表 A | + 生物收集器（8 → 9 种） |
| §4.7 表 B | + 混天合成器（24 → 25 种）；设备 51 → 53 |
| §4.7 配方表 | + 「混天 / 杂项配方域」小节：**73 条**（药剂 / 杂项 17 + 食品 50 + 简易粉末 6），引 `RECIPES.md` §3.21 与 `simpleRecipes` / `simpleFoodRecipes` / `simplePowderRecipes` |
| §4.9 科技树 | 19 → 20 节点；`ef_t_huntian`（基础 11） |
| §5 C 表 | C10 描述加"生物聚集区 / 生物收集器 / 零散野采点"；新增 **C12 混天合成（杂项配方域）**，里程碑 M4 |
| §7 性能 | 内容注册 ~290 物品 / 200+ 配方 / 53 设备 / 20 科技；区域档 B 节点 30 → 36（+ 56 野采点，仅 O(56) 整数比较 / 步） |
| §8 审计 | + §7.3 四条（A1–A4） |
| §9 里程碑 | M3 追加 §5 的 P1-A + P1-C 任务；M4 追加 P1-B 任务 |
| §10 风险 | + 生物掉落比例无官方数值（占位）；野采产量 / 再生为自定（⚠️）；13 条食品含 P2 待补原料（已登记） |
| 附录 A/B/C/D/E | 类型（§7.1）、数据样例（§7.1）、文案（§7.2）、交接提示词加 PATCH-01 v1.1 段落、来源加"物品页简易制作表 / 敌人页" |

---

## 5. 里程碑挂载

### M3（区域图一期）追加任务 — 估计 +1～1.5 天（P1-A 约 +0.5～1 天，P1-C 约 +0.5 天）

**P1-A**
1. `content/region.ts`：`CREATURE_ZONES`（4 可用 + 2 锁定）、`FAUNA_DROPS`、`WILD_CRITTERS`、`ZONE_ITEM_IDS`；节点数组 +6。
2. `content/items.ts`：第 18 类「生物野获」25 项（23 野获 + 萤壳虫 / 灼壳虫）。
3. `eforge/region.ts`：采集站循环分支（`buffers` / `slotIndex` / 顺序阻塞）；建站 / 换站 / 拆除含返还 `buffers`；成本校验复用。
4. `regionReadModel.ts`：聚集区读数 + 4 条提示。
5. 组件：`RegionSitePanel` creature 模式、`RegionMapView` 图标 / 生态色 / 锁定态、`RegionLinkDialog` 物品下拉、建站面板适配过滤。
6. 存档兼容 + `fauna.test.ts`（F1–F10）+ 审计 A1 + 性能复核。

**P1-C**
1. `content/region.ts`：`FORAGE_SPECIES`（20）、`FORAGE_SPOTS`（56，按 §3.3 原样录入）；不改 `RegionNode` 与节点数。
2. `content/items.ts`：第 20 类「野采原生植物」6 项（新笋、健谈的蘑菇、柔嫩苔藓、清波竹铃、虫角嫩枝、异彩菌块）；谷地 / 武陵作物与变种复用既有物品 id。
3. `eforge/region.ts`：`EforgeRegionState.forage?`；`runRegionPhase` 加 d 步倒计时；`harvestForageSpot` / `harvestAllReadyForage`；action `REGION_HARVEST_FORAGE` / `REGION_HARVEST_ALL_FORAGE`。
4. `regionReadModel.ts`：`forage` 读数 + 「野采可收 / 缺料·植物」提示；`briefing.ts` 区域页一行。
5. 组件：`RegionMapView` 野采点绘制 / 命中 / tooltip / 顶栏「收纳基地」与「野采 n/m」；`ForagePanel.tsx`。
6. 存档兼容（无 `forage` 旧档）+ `forage.test.ts`（W1–W8）+ 审计 A4。

**M3 验收追加**：§1.10 全表 + §3.9 全表；演示脚本追加：①「牙兽群栖地建生物收集器 → 拉兽肉 / 刺鼻干肉两条干线 → gate 交替收两类 → 回基地看入库」；②「区域图点发光的 荞花 野采点 → 主基地仓库 +2 荞花 → 顶栏 野采 55/56 → 打开 ForagePanel 看到该点倒计时」。
**若 M3 已封版**：以 `patch-01a` 分支合入；初始状态无收集器、无 `forage` 字段 → 不影响既有 600 步哈希；但节点快照（+6）/ 物品表 / 审计 / 文档需更新。

### M4（合成一期）追加任务 — 估计 +0.5～1 天

1. 生成脚本（`scripts/gen-huntian.mts` 或并入现有内容生成）：读 `docs/data/recipes.json` → `src/eforge/content/huntian.ts`：`simpleRecipes` → `ef_simple_01..17`；`simpleFoodRecipes` → `ef_food_*`（产物 itemId 取条目的 `itemId`）；`simplePowderRecipes` → `ef_powder_01..06`；`seconds: 2`；全部 `domain: "misc"`；保留 `wikiId` 反查。
2. `items.ts`：第 19 类「混天制品」食品 50 项（新 46 + 复用第 15 类 4：柑实罐头 / 优质柑实罐头 / 荞愈胶囊 / 优质荞愈胶囊，复用既有 itemId，不新建）。
3. `buildings.ts`：`ef_huntian`；`recipes.ts`：`domain` 约束 + `recipePolicies`；`technologies.ts`：`ef_t_huntian`。
4. 机器逻辑：复用 `assembler` family（通用输入口 4 + 输出 1）。
5. 界面：配方下拉筛选 / 分组（药品 / 食品 / 简易粉末）、简报分组、缺料提示指向聚集区 / 野采点。
6. `huntian.test.ts`（H1–H7）+ 审计 A2 / A3。

**M4 验收追加**：H1–H7 全绿；演示："区域图牙兽群栖地 → 兽肉进基地 + 野采点采 灰芦麦 ×2 → 混天合成器做 谷地馅饼（灰芦麦 ×8 + 兽肉 ×4）"；审计 P0/P1/P2 闭合（食品 / 粉末标 P2；13 条含待补原料的食品登记 `placeholder-list.md`）。

---

## 6. 待校对与开放项

| 项 | 现状 | 处理 |
| --- | --- | --- |
| 各物种**精确掉落概率** | 游戏未公开；当前 `slots` 是占位（60/30/10 结构） | 用 warfarin.wiki 敌人页 / 实测替换 `slots`（保持合计 20），机制不变；M3 内完成一次 |
| 23 项野获的**动物归属** | 仅兽肉 ✅；其余由 slug / 命名推断。已核实：百年陈皮 = 山犼兽掉落（动物，但归 P2 待补）；新笋 = 莫留财 / 穿林箭掉落、虫角嫩枝 = 虫体树傀掉落（v1.1 起按 P1-C 改野采，不再进生物聚集区）；苦涩麦粉 = 碾骨先锋、异彩菌块 = 碾菇破城者 / 碾菇先锋 | 校对时移出非动物项并重算 slots；P2 敌怪 / 精英掉落（百年陈皮、菌王之尘、残影露滴 等）需要时按槽位补进 `eco_ink` / `eco_aroma` |
| 生物收集器 周期 / 耗电 / 成本 | 5s/槽、10 kW、铁制零件×8 + 紫晶零件×8 全 `⚠️` | M3 可玩性自测后调 `content/region.ts` 数值 |
| 混天合成器 占地 / 耗电 / 成本 / 端口 | 3×3、15 kW、4 进 1 出、铁制零件×10 + 晶体外壳×10 全 `⚠️` | M4 调平 |
| 混天配方耗时 | 简易制作无耗时 → 统一 2s/批 `⚠️` | 数据字段可覆盖 |
| 食品配方扩充 | **v1.1 已完成**：90 个消耗品 / 战术物品页 → 食品 50 + 简易粉末 6（`docs/data/simple_recipes_food.json`；`recipes.json` 的 `simpleFoodRecipes` / `simplePowderRecipes`）；17 页无简易制作表（10 种餐馆饮品、锦草软饮 / 芽针针剂及优质 / 精选版、工业爆炸物） | 13 条食品含 7 项待补来源原料（草籽干粉、软骨碎屑、百年陈皮、回响尘埃、菌王之尘、残影露滴、苦涩麦粉，均为 P2 敌怪 / 精英掉落）→ 登记 `placeholder-list.md`；P2 补来源后转 verified |
| 野采点 坐标 / 数量 / 物种归属 | 56 点坐标、20 物种的 `group` / 解锁科技 / 版本 全部示例 `⚠️`（按命名与主计划作物表推断） | M3 自测后调 `FORAGE_SPOTS` / `FORAGE_SPECIES`；若与节点冲突只改野采点坐标 |
| 野采 yield / respawnSteps | 2 件 / 600–900 步（10–15 min）、变种 1 件 / 1800 步，全 `⚠️` | 按"野采是补充、不替代种植"调平：单点日均 ≤ 同期采种 + 种植产能的 20% 即可 |
| 新物品 id（第 20 类 6 项）与作物 id | 规则 `ef_` + slug 去 `item_`；主计划第 3 / 5 类未逐项写 id | 实施时按同一规则生成；若主计划已定义则以主计划为准（`wikiSlug` 字段保留追溯） |

---

## 7. 附录

### 7.1 类型定义与数据样例（合并进附录 A）

```ts
// ---------- content/region.ts ----------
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

// P1-C：零散植物野采点（静态数据，不进存档；不是 RegionNode）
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

// ---------- eforge/region.ts（新增字段） ----------
interface RegionExtractorState {
  siteId: string; buildingId: BuildingId; enabled: boolean; progress: number;
  buffer: number;
  buffers?: Record<string, number>;
  slotIndex?: number;
  moduleOn?: boolean;
}
interface ForageSpotState { regrow: number }                   // 剩余再生步数；> 0 才存
interface EforgeRegionState { /* 既有… */ forage?: Record<string, ForageSpotState>; }

// ---------- content/recipes.ts（新增） ----------
type RecipeDomain = "industry" | "misc";
interface RecipeDef { /* 既有… */ domain?: RecipeDomain; wikiId?: string; }   // misc 专属
interface RecipePolicy { /* 既有… */ domain?: RecipeDomain; }                  // 缺省 "industry"
```

```ts
// content/region.ts 样例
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
```

### 7.2 文案（i18n key）

| key | 中文 |
| --- | --- |
| `region.node.creature.fang` 等 | 牙兽群栖地 / 虫鸣湿地 / 浅湾水栖群落 / 山麓角兽群 / 墨影兽群 / 异香兽群 |
| `region.creature.desc.fang` | 野生牙兽的栖息地；建生物收集器可按游戏掉落比例收集兽肉等野获 |
| `region.panel.fauna.drops` | 掉落表（每 5 秒取 1 格，走完 20 格循环） |
| `region.panel.fauna.buffer` | 缓冲 {n}/50 |
| `region.hint.faunaBufferFull` | 生物收集器堵塞：{zone} 的 {item} 已满 50/50 —— 建一条 {item} 干线，或把已有干线升档 |
| `region.hint.faunaNoLink` | 生物收集器已建好，但没有物流干线：从该聚集区拉一条干线到基地接入港 |
| `region.hint.faunaLocked` | 该生物聚集区尚未开发：需工业计划「{tech}」 |
| `region.hint.missingFaunaDrop` | 缺 {item}：在区域图「{zone}」建生物收集器，并拉一条 {item} 干线 |
| `briefing.region.fauna` | 生物聚集区：{n} 座收集器运行中，合计 {rate}/min |
| `build.ef_bio_collector.desc` | 放在生物聚集区；每 5 秒按掉落表产出一件动物野获 |
| `build.ef_huntian.desc` | 生产简易制作类配方（食品 / 药剂 / 杂项）；不接受集成工业配方 |
| `machine.huntian.recipeEmpty` | 混天合成器只生产简易制作类配方（食品 / 药剂 / 杂项） |
| `machine.huntian.recipeTag` | 简易制作 · 2s/批 |
| `region.forage.tip.ready` | {plant} · 点击采集 ×{n} |
| `region.forage.tip.regrow` | {plant} · 再生中 {mm:ss} |
| `region.forage.tip.locked` | {plant} · 需工业计划「{tech}」 |
| `region.forage.toast` | 采集 {plant} ×{n} → {base}仓库 |
| `region.forage.toast.full` | {base}仓库已满，无法入库：{plant} |
| `region.forage.panel.title` | 野采点（{ready}/{total} 可采） |
| `region.forage.panel.harvest` | 采集（→ {base}） |
| `region.forage.panel.harvestAll` | 全部采集（→ {base}） |
| `region.forage.group.valley` / `.wuling` / `.wild` / `.variant` | 谷地野采 / 武陵野采 / 野外原生 / 稀有变种 |
| `region.forage.header` | 野采 {ready}/{total} |
| `region.forage.base` | 收纳：{base} |
| `region.hint.forageReady` | 野采点有 {n} 处已成熟，可在区域图采集 |
| `region.hint.missingPlantForage` | 缺 {plant}：区域图有 {n} 处野采点已成熟，或建采种 + 种植线量产 |
| `briefing.region.forage` | 野采点：{ready}/{total} 可采（下次成熟 {mm:ss}） |

### 7.3 审计断言增补（`audit.test.ts`）

```ts
// A1 野获白名单与聚集区
assert(CREATURE_ZONES 每区 table 的每个 itemId ∈ ZONE_ITEM_IDS);
assert(ZONE_ITEM_IDS = FAUNA_DROPS(23) ∪ {ef_bug_glow, ef_bug_scorch});
assert(ZONE_ITEM_IDS ⋂ NON_FAUNA_DROPS(13 项) = ∅);   // 草籽干粉、苦涩麦粉、百年陈皮、菌王之尘、残影露滴 + 8 项人形/构装
assert(每区 Σslots === 20 && table.length >= 2 && slotIndex 展开长度 === 20);
assert(所有 creature 节点坐标 ∈ [0,128)×[0,80) 且与其它节点间距 ≥ 8 格);
assert(每区 source/version/tier 字段齐全；locked 区 requiredTechId 存在);
assert(buildings 有 ef_bio_collector 且 requiredTechId 存在);

// A2 混天配方（73 条 = 17 + 50 + 6）
assert(huntianRecipes.length === 73);
assert(ef_simple_01..17 逐条 name/inputs/outputs/qty === recipesJson.simpleRecipes);
assert(ef_food_* 逐条 === recipesJson.simpleFoodRecipes（含 outputs[0] 的 itemId / wikiSlug 规则）);
assert(ef_powder_01..06 逐条 === recipesJson.simplePowderRecipes);
assert(每条 misc 配方 domain === "misc" 且仅 ef_huntian 的 policy.domain 允许 "misc");
assert(每条 misc 配方输入 itemId 存在且来源 ∈ {region, plant, forage, fauna, recipe} ∪ PENDING_SOURCE_INPUTS);
assert(PENDING_SOURCE_INPUTS.length === 7 && 含它们的配方 === 13 条且全部登记 placeholder-list.md);
assert(technologies.length === 20 && 全部可达自 ef_t_basic);

// A3 物品表
assert(items 含 第 18 类 25 项、第 19 类 50 项、第 20 类 6 项；总数 === 290);
assert(第 19 类中 4 项（柑实罐头 / 优质柑实罐头 / 荞愈胶囊 / 优质荞愈胶囊）复用第 15 类 itemId，不重复建 id);
assert(第 18 类 itemId 以 ef_drop_ / ef_bug_ 开头；第 20 类 6 项 id 与既有 213 项不冲突);

// A4 野采点（P1-C）
assert(FORAGE_SPECIES 条目 === 20 且 id 唯一；每项 itemId ∈ items、respawnSteps > 0、yield ≥ 1、
       requiredTechId ∈ technologies ∪ {undefined});
assert(FORAGE_SPOTS.length === 56 && id 依次为 forage_01..forage_56 且唯一);
assert(每个 spot.species ∈ FORAGE_SPECIES；x ∈ [0,128)、y ∈ [0,80)；野采点两两距离 ≥ 4；与 RegionNode 距离 ≥ 4);
assert(各组物种 / 点位数：valley 6/24、wuling 4/12、wild 6/12、variant 4/8);
assert(FORAGE_SPOTS 产出的 itemId 集合 ⋂ ZONE_ITEM_IDS = ∅);
assert(存档校验：forage 的每个 key ∈ FORAGE_SPOTS 且 regrow > 0);
```

```ts
// 待补来源输入（仅食品配方引用；P2；见 §6）
const PENDING_SOURCE_INPUTS = [
  "ef_drop_lbmob_1",     // 草籽干粉
  "ef_drop_lbshamman_1", // 软骨碎屑
  "ef_drop_ethillu_1",   // 回响尘埃
  "ef_drop_jzmonk_1",    // 百年陈皮（山犼兽掉落）
  "ef_drop_mushbug_1",   // 菌王之尘
  "ef_drop_klbuds_1",    // 残影露滴
  "ef_drop_lbshield_1",  // 苦涩麦粉
] as const;
```

### 7.4 给 AI 的开工提示词（可粘贴）

```
你正在实施《集成工造 Eforge》，按 docs/IMPLEMENTATION-PLAN.md v0.4 执行，当前在 M3。
先读 docs/IMPLEMENTATION-PLAN.md 头部的「开工索引」，再读补丁 docs/PATCH-01.md（v1.1，与主计划冲突以补丁为准）；
配方数据读 docs/RECIPES.md 与 docs/data/recipes.json（含 simpleRecipes / simpleFoodRecipes / simplePowderRecipes）、docs/data/simple_recipes_food.json。

本次（M3）做两块：
1) P1-A（补丁 §1）：区域图 +4 可用 / +2 锁定「生物聚集区」节点（总数 30 → 36），新增区域设备 `ef_bio_collector` 生物收集器；
   掉落 = 20 格循环槽位表（table: {itemId, slots}[]，5s/槽，满供满电 12 件/分），按 slotIndex 依次产出，禁止随机；
   每物品独立缓冲 50（buffers）、顺序阻塞（buffer_full）；单物品物流干线从聚集区 buffer 取货；
   存档在 RegionExtractorState 加可选 buffers/slotIndex（不升版本号）；只收动物类野获（23 项 + 萤壳虫/灼壳虫），植物不进生物聚集区；
   测试按补丁 §1.10 的 F1–F10 与 §7.3 A1。
2) P1-C（补丁 §3）：区域图散布 56 个「零散植物野采点」（FORAGE_SPOTS，静态数据、不是节点、不计入节点数、不建站不连电力/干线）；
   20 个物种 FORAGE_SPECIES 带 yield / respawnSteps / requiredTechId；点击就绪点或 ForagePanel「采集 / 全部采集」→
   物品直接进收纳基地（默认 home，可选已解锁基地）核心仓库 → forage[spotId] = { regrow: respawnSteps }；
   runRegionPhase 加 d 步：每步 regrow-1，到 0 删除（不欠账）；失败原因 unknown_spot / locked / not_ready / base_locked / warehouse_full 均不改状态；
   新增第 20 类物品 6 项；测试按补丁 §3.9 的 W1–W8 与 §7.3 A4。

下一里程碑 M4（先不要动手，但接口与数据要预留）：P1-B 混天合成器 `ef_huntian`（3×3、15 kW、4 通用输入 + 1 输出、科技 `ef_t_huntian`）
+ 配方域 domain:"misc"（只有 ef_huntian 能用）+ 73 条 misc 配方（ef_simple_01..17、ef_food_*、ef_powder_01..06；由脚本从 docs/data/recipes.json 生成，不得手抄；统一 2s/批）
+ 第 19 类食品 50 项（新 46 + 复用第 15 类 4）。

硬约束：确定性（同状态 600 步哈希一致，禁 Math.random / 帧时序）；机制与数据分离（数值全在 content/*.ts 且带 source/tier/version）；
不运行时读 docs/data；不改 legacy 路径；基地画布无限、辖区局部；基地 = PlanetId 的 home/verdant/prairie。
```
