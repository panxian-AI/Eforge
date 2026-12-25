/**
 * M8 · 已声明未可达物品清单（`unreachable-pending`）。
 *
 * 用途：`src/eforge/audit.test.ts` 第 13 条把「闭包可达性实测结果」与本清单双向比对，
 * 任一侧增删都会失败，防止新增数据时悄悄把某条链改成不可达（或把占位补上了却忘了销账）。
 *
 * 口径（M8 修遗留后实测，物品总数 300）：
 * - P1 恰 1 项：`ef_wuling_high_battery`（输入衡息壤属 1.5 明晦线）。
 * - P2 恰 45 项，分四组：农场 1 / 阵列明晦气体 24 / 非生物野获 7 / 混天食品 13。
 *   农场线 28 项中的 27 项已通过「据点商店种子补给」补上外部初始来源而闭合，仅剩
 *   `ef_ingredient_130spice`（一百三十香，配方未公开）。
 *
 * 维护约定：补上来源后从本清单删掉对应 id，并同步 `docs/eforge/placeholder-list.md` §7.4；
 * 两者不一致时审计会报错。
 */

/** P1：本期无法闭合（依赖 1.5 明晦线真实配比）。 */
export const EFORGE_UNREACHABLE_PENDING_P1 = ["ef_wuling_high_battery"] as const;

/**
 * P2 · 农场线 1 项：一百三十香（配方未公开）。
 *
 * 原 28 项里 9 种作物/种子 + 4 副产 + 5 中间体 + 2 饲料已在 M8 修遗留中闭合——
 * 补法是在据点商店加 9 条不限次的种子补给（`shop_seed_*`）作为外部初始来源，
 * 使「买种子 → 种植 → 采种得双倍种子」自增殖成立，整条农场线打开。
 */
export const EFORGE_UNREACHABLE_PENDING_P2_FARM = ["ef_ingredient_130spice"] as const;

/** P2 · 1.5 阵列 / 明晦 / 气体产物 24 项（不含已在 P1 计数的 `ef_wuling_high_battery`）。 */
export const EFORGE_UNREACHABLE_PENDING_P2_ARRAY = [
  "ef_copper_ming",
  "ef_copper_hui",
  "ef_copper_enr_heng",
  "ef_copper_bright",
  "ef_copper_xiranite_ming",
  "ef_copper_xiranite_hui",
  "ef_copper_bright_cube",
  "ef_copper_enr2_cmpt",
  "ef_copper_ming_cmpt",
  "ef_copper_hui_cmpt",
  "ef_copper_bright_cmpt",
  "ef_xiranite_enr_heng",
  "ef_xiranite_lowpoly",
  "ef_muck_xiranite_1",
  "ef_muck_xiranite_2",
  "ef_muck_xiranite_3",
  "ef_gas_copper_enr",
  "ef_gas_copper_enr2",
  "ef_gas_copper_enr_heng",
  "ef_gas_xiranite_enr_heng",
  "ef_gas_copper_bright_turbid",
  "ef_gas_copper_bright_clear",
  "ef_filter_core",
  "ef_equip_script_4_3",
] as const;

/** P2 · 非生物野获 7 项（`EFORGE_NON_FAUNA_DROP_IDS`，无产出配方也无野采点）。 */
export const EFORGE_UNREACHABLE_PENDING_P2_DROP = [
  "ef_drop_ethillu_1",
  "ef_drop_jzmonk_1",
  "ef_drop_klbuds_1",
  "ef_drop_lbmob_1",
  "ef_drop_lbshamman_1",
  "ef_drop_lbshield_1",
  "ef_drop_mushbug_1",
] as const;

/** P2 · 混天食品 13 项（输入依赖上面 7 项非生物掉落）。 */
export const EFORGE_UNREACHABLE_PENDING_P2_FOOD = [
  "ef_food_agmelee_1_moss_1_lbmob_1_1",
  "ef_food_agrange_1_lbshamman_bottled_1",
  "ef_food_agrange_1_moss_2_lbmob_1_1",
  "ef_food_ethillu_1_wgslime_1_wgthorns_1_1",
  "ef_food_jzmonk_1_hsmob_1_1",
  "ef_food_jzmonk_1_mushbug_spmushroom1_1",
  "ef_food_klbuds_1_hsfly_1_1",
  "ef_food_lbmob_1_dog_1_moss_1_1",
  "ef_food_lbmob_1_lbshamman_1_sp_1_1",
  "ef_food_lbmob_1_moss_2_bottled_1",
  "ef_food_lbshamman_1_agmelee_1_1",
  "ef_food_lbshield_1_slimeml_1_dog_1_1",
  "ef_food_wgthorns_1_mushbug_spmushroom1_1",
] as const;

/** P2 全部（45 项），按组顺序拼接。 */
export const EFORGE_UNREACHABLE_PENDING_P2 = [
  ...EFORGE_UNREACHABLE_PENDING_P2_FARM,
  ...EFORGE_UNREACHABLE_PENDING_P2_ARRAY,
  ...EFORGE_UNREACHABLE_PENDING_P2_DROP,
  ...EFORGE_UNREACHABLE_PENDING_P2_FOOD,
] as const;

/** P1 + P2 全集（46 项）。 */
export const EFORGE_UNREACHABLE_PENDING_ALL = [
  ...EFORGE_UNREACHABLE_PENDING_P1,
  ...EFORGE_UNREACHABLE_PENDING_P2,
] as const;
