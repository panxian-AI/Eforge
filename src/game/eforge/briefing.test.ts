import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { placeBuilding } from "../engine";
import type { ProductionHistorySample } from "../types";
import type { BuildingId, FactoryEntity, GameState, TechId } from "../types";
import {
  buildEforgeBriefing,
  collectEforgeHints,
  getBriefingWindowLabel,
  hintsForEntity,
  hintsForRecipe,
} from "./briefing";
import { getEforgeRegionRules, createRegionLink, placeExtractor, type RegionLinkRequest } from "./region";

/**
 * M7 · C7 工业简报与智能提示（§4.11）验收：
 * - 六种提示逐条出现：缺料 / 缺电 / 堵塞 / 缺环境 / 采集站未通电 / 干线已满（另含未接入电网 / 接入港缓冲满 / 无空闲接入港）；
 * - 提示 message 关键片段与「最上游缺口」「在区域图从主基地拉一条电力线」「升级到 Mk.II 或再建一条」；
 * - hintsForEntity / hintsForRecipe 过滤；
 * - 区域页数字与手工计算一致（采集站 产出 / 供电比例 / 缓冲 / 停机原因；物流干线 容量 vs 实际 / 利用率 / 回压；电力线 外送需求 vs 实际供应）；
 * - 总览物品表（理论 / 实际 / 消耗 / 净 / 趋势；带生产历史样本时按窗口均值）与电网卡片、设备表缺口；
 * - 非 eforge 模式返回空提示。
 */

/* ────────────────────────── 夹具 ────────────────────────── */

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function place(state: GameState, buildingId: string, x: number, y: number, count = 1): GameState {
  return placeBuilding(withStock(state, buildingId, count), buildingId as BuildingId, { x, y }, count);
}

function withTech(state: GameState, ...techIds: string[]): GameState {
  return {
    ...state,
    research: { ...state.research, completedTechIds: [...new Set([...state.research.completedTechIds, ...(techIds as TechId[])])] },
  };
}

function withTray(state: GameState, items: Record<string, number>): GameState {
  const tray = { ...(state.tray as unknown as Record<string, number>), ...items };
  return {
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
  };
}

function entityByBuilding(state: GameState, buildingId: string, nth = 0): FactoryEntity {
  return state.entities.filter((entity) => String(entity.buildingId) === buildingId)[nth];
}

function patchInputs(state: GameState, entityId: string, patch: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId
      ? { ...entity, inputs: { ...entity.inputs, ...patch } as FactoryEntity["inputs"] }
      : entity),
  };
}

function patchOutputs(state: GameState, entityId: string, patch: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId
      ? { ...entity, outputs: { ...entity.outputs, ...patch } as FactoryEntity["outputs"] }
      : entity),
  };
}

function patchExtractorBuffer(state: GameState, siteId: string, buffer: number): GameState {
  const region = state.eforge?.region;
  if (!region) return state;
  return {
    ...state,
    eforge: {
      ...state.eforge!,
      region: {
        ...region,
        extractors: {
          ...region.extractors,
          [siteId]: { ...region.extractors[siteId], buffer },
        },
      },
    },
  };
}

function patchRecipe(state: GameState, entityId: string, recipeId: string): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId
      ? { ...entity, recipeId: recipeId as FactoryEntity["recipeId"], progress: 0, inputs: {}, outputs: {} }
      : entity),
  };
}

const RICH_TRAY = { ef_iron_part: 200, ef_amethyst_part: 200, ef_crystal_shell: 100 };

function logisticsRequest(siteId: string, gateId: string, tier: 1 | 2 | 3 = 1, itemId?: string): RegionLinkRequest {
  const node = getEforgeRegionRules()!.nodes.find((entry) => entry.id === siteId)!;
  return {
    kind: "logistics",
    tier,
    from: { kind: "site", siteId },
    to: { kind: "base", slot: "home", gateId },
    itemId: itemId ?? node.resource,
  };
}

function powerRequest(siteId: string, tier: 1 | 2 | 3 = 1): RegionLinkRequest {
  return { kind: "power", tier, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId } };
}

interface SiteRigOptions {
  siteId?: string;
  extractor?: string;
  power?: boolean;
  logistics?: boolean;
  tier?: 1 | 2 | 3;
  tech?: string[];
  tray?: Record<string, number>;
}

/** 主基地核心 + 接入港 + 资源点采集站（默认源矿点 A 电驱矿机 + 物流干线 Mk.I + 电力线 Mk.I）。 */
function siteRig(options: SiteRigOptions = {}) {
  const siteId = options.siteId ?? "res_originium_1";
  const extractor = options.extractor ?? "ef_miner";
  let state = createEforgeInitialState();
  if (options.tech?.length) state = withTech(state, ...options.tech);
  state = withTray(state, { ...RICH_TRAY, ...options.tray });
  state = place(state, "ef_core", 0, 0);
  state = place(state, "ef_gate", 300, 0);
  const gateId = entityByBuilding(state, "ef_gate").id;
  state = placeExtractor(state, siteId, extractor);
  if (options.logistics !== false) state = createRegionLink(state, logisticsRequest(siteId, gateId, options.tier ?? 1));
  if (options.power !== false) state = createRegionLink(state, powerRequest(siteId));
  return { state, gateId, siteId };
}

describe("M7 · C7 工业简报与智能提示（§4.11）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  afterEach(() => {
    resetEforgeBootstrapForTests();
  });

  /* ────────────────────────── 提示：六种逐条出现 ────────────────────────── */

  it("缺料：精炼炉蓝铁块无输入 → 提示含最上游缺口（区域图「蓝铁矿点 A」建采集站）", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    const smelter = entityByBuilding(state, "ef_smelter");
    state = patchRecipe(state, smelter.id, "ef_smelt_blueiron_ingot");

    const hints = collectEforgeHints(state);
    const missing = hints.filter((hint) => hint.code === "missing_input");
    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({
      code: "missing_input",
      severity: "warning",
      title: "缺料",
      planetId: "home",
      entityId: smelter.id,
      recipeId: "ef_smelt_blueiron_ingot",
      recipeIds: ["ef_smelt_blueiron_ingot"],
      itemId: "ef_blueiron_ore",
    });
    expect(missing[0].message).toBe(
      "缺料：精炼炉「蓝铁块」 缺少 蓝铁矿（需要 1，现有 0）；最上游缺口：区域图「蓝铁矿点 A」可建采集站，用物流干线运回基地接入港。",
    );
    // 配方面板 / 检视器过滤
    expect(hintsForRecipe(state, "ef_smelt_blueiron_ingot")).toEqual(missing);
    expect(hintsForRecipe(state, "ef_smelt_crystal_shell")).toEqual([]);
    expect(hintsForEntity(state, smelter.id)).toEqual(missing);
    expect(hintsForEntity(state, "entity_nope")).toEqual([]);
  });

  it("堵塞：精炼炉输出缓存 20/20 满 → 提示含下游未取走 / 下游已满", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    const smelter = entityByBuilding(state, "ef_smelter");
    state = patchRecipe(state, smelter.id, "ef_smelt_blueiron_ingot");
    state = patchInputs(state, smelter.id, { ef_blueiron_ore: 20 });
    state = patchOutputs(state, smelter.id, { ef_blueiron_ingot: 20 });

    const hints = collectEforgeHints(state);
    const blocked = hints.filter((hint) => hint.code === "blocked_output");
    expect(blocked).toHaveLength(1);
    expect(blocked[0]).toMatchObject({
      code: "blocked_output",
      title: "堵塞",
      entityId: smelter.id,
      recipeId: "ef_smelt_blueiron_ingot",
      itemId: "ef_blueiron_ingot",
    });
    expect(blocked[0].message).toBe(
      "堵塞：精炼炉「蓝铁块」 的 蓝铁块 输出缓存已满（20/20）；下游传送带/管道未取走，或下游设备已满。",
    );
    // 堵塞时不再报缺料
    expect(hints.some((hint) => hint.code === "missing_input")).toBe(false);
  });

  it("缺环境：灼铜块（酸气氛围）无散布机 → 提示含「需要 酸气氛围 ≥1，当前 0」", () => {
    let state = withTech(createEforgeInitialState(), "ef_t_wuling2");
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    const smelter = entityByBuilding(state, "ef_smelter");
    state = patchRecipe(state, smelter.id, "ef_smelt_burnt_copper");
    state = patchInputs(state, smelter.id, { ef_copper_nugget: 10, ef_gas_acid: 10 });

    const hints = collectEforgeHints(state);
    const env = hints.filter((hint) => hint.code === "missing_environment");
    expect(env).toHaveLength(1);
    expect(env[0]).toMatchObject({
      code: "missing_environment",
      title: "缺环境",
      entityId: smelter.id,
      recipeId: "ef_smelt_burnt_copper",
      factor: "acid",
    });
    expect(env[0].message).toBe(
      "缺环境：精炼炉「灼铜块（酸气氛围）」 需要 酸气氛围 ≥1，当前 0；把设备移入气体散布机覆盖范围，或检查散布机供电与酸气供应。",
    );
    expect(env[0].message).not.toContain("需要 需要");
    expect(hintsForRecipe(state, "ef_smelt_burnt_copper")).toEqual(env);
    expect(hintsForEntity(state, smelter.id)).toEqual(env);
  });

  it("缺电：200 kW 发电 vs 205 kW 需求 → 提示含「电网供电 98%（发电 200 kW / 需求 205 kW）」", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0, 41); // 41 × 5 kW = 205 kW > 200 kW
    const smelter = entityByBuilding(state, "ef_smelter");
    // 有原料的精炼炉才计耗电（machineWantsPower：无输入不计耗电）
    state = patchInputs(state, smelter.id, { ef_blueiron_ore: 20 });

    const hints = collectEforgeHints(state);
    const shortage = hints.filter((hint) => hint.code === "power_shortage");
    expect(shortage).toHaveLength(1);
    expect(shortage[0]).toMatchObject({
      code: "power_shortage",
      title: "缺电",
      planetId: "home",
    });
    expect(shortage[0].entityIds).toEqual([smelter.id]);
    expect(shortage[0].message).toBe(
      "缺电：主基地 电网供电 98%（发电 200 kW / 需求 205 kW）；增建热能池或发电设施，或把次要设备优先级调低。",
    );
    // 缺电由电网级提示覆盖：不再逐个设备报缺料
    expect(hints.some((hint) => hint.code === "missing_input")).toBe(false);
  });

  it("未接入电网：设备在核心覆盖半径外（x=2000）→ 提示含「不在任何电网/辖区内」且 entityIds 指向该设备", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 2000, 0);
    const smelter = entityByBuilding(state, "ef_smelter");
    state = patchInputs(state, smelter.id, { ef_blueiron_ore: 20 });

    const hints = collectEforgeHints(state);
    const notConnected = hints.filter((hint) => hint.code === "not_connected");
    expect(notConnected).toHaveLength(1);
    expect(notConnected[0].code).toBe("not_connected");
    expect(notConnected[0].title).toBe("未接入电网");
    expect(notConnected[0].entityIds).toEqual([smelter.id]);
    expect(notConnected[0].message).toBe(
      "未接入电网：主基地有 1 台设备不在任何电网/辖区内；放置协议核心扩大辖区，或用中继器/供电桩把设备接入电网。",
    );
    // 未接入设备的提示能在该设备检视器里查到
    expect(hintsForEntity(state, smelter.id).map((hint) => hint.code)).toEqual(["not_connected"]);
    // 无缺电（断连设备不计入缺电）
    expect(hints.some((hint) => hint.code === "power_shortage")).toBe(false);
  });

  it("采集站未通电：资源点采集站无电力线 → 提示「未接电力线：在区域图从主基地拉一条电力线」", () => {
    const { state } = siteRig({ power: false });

    const hints = collectEforgeHints(state);
    const noPower = hints.filter((hint) => hint.code === "extractor_no_power");
    expect(noPower).toHaveLength(1);
    expect(noPower[0]).toMatchObject({
      code: "extractor_no_power",
      title: "采集站未通电",
      siteId: "res_originium_1",
    });
    expect(noPower[0].message).toBe(
      "采集站未通电：源矿点 A 未接电力线；在区域图从主基地拉一条电力线到该点。",
    );
    // 区域页读数：无供电比例 → supplyFactor 0、实际 0、停机原因 no_power
    const briefing = buildEforgeBriefing(state);
    expect(briefing.region.extractors[0]).toMatchObject({
      siteId: "res_originium_1",
      status: "no_power",
      statusLabel: "未通电",
      supplyFactor: 0,
      actualRatePerMin: 0,
      theoreticalRatePerMin: 40,
    });
  });

  it("干线已满：物流干线 Mk.I 容量 30 被占满 → 提示「升级到 Mk.II 或再建一条」", () => {
    const { state } = siteRig({ tech: ["ef_t_wuling2"] });
    // 把 link_1 降为 Mk.I 容量 30（模拟窄干线）：改规则只读副本不影响其它测试
    const rules = getEforgeRegionRules()!;
    const original = rules.linkTiers[0].capacity;
    rules.linkTiers[0].capacity = 30;
    try {
      const hints = collectEforgeHints(state);
      const full = hints.filter((hint) => hint.code === "link_full");
      expect(full).toHaveLength(1);
      expect(full[0]).toMatchObject({
        code: "link_full",
        title: "干线已满",
        siteId: "res_originium_1",
        linkId: "link_1",
      });
      expect(full[0].message).toBe(
        "干线已满：源矿点 A → 主基地 物流干线 Mk.I 30/30 件/分已满；升级到 Mk.II 或再建一条。",
      );

      // 区域页读数与手工计算一致：实际 = min(容量 30, 源潜力 40) = 30；利用率 = min(1, 40/30) = 1；受阻 = false（接入港未满）
      const briefing = buildEforgeBriefing(state);
      const logistics = briefing.region.links.find((row) => row.linkId === "link_1")!;
      expect(logistics).toMatchObject({
        kind: "logistics",
        tierName: "物流干线 Mk.I",
        fromName: "源矿点 A",
        toName: "主基地",
        itemId: "ef_originium_ore",
        itemName: "源矿",
        capacity: 30,
        actual: 30,
        utilization: 1,
        blocked: false,
        unit: "件/分",
      });
      // 瓶颈排序：link_1 利用率 1 在 link_2（0.05）之前
      expect(briefing.region.bottlenecks.map((row) => row.linkId)).toEqual(["link_1", "link_2"]);
    } finally {
      rules.linkTiers[0].capacity = original;
    }
  });

  it("接入港缓冲满：接入港源矿 50/50 → 提示 gate_buffer_full + 干线 blocked + 采集站 buffer_full", () => {
    let { state, gateId, siteId } = siteRig();
    state = patchOutputs(state, gateId, { ef_originium_ore: 50 });
    state = patchExtractorBuffer(state, siteId, 50);
    const fullGate = state;

    const hints = collectEforgeHints(fullGate);
    const gateFull = hints.filter((hint) => hint.code === "gate_buffer_full");
    expect(gateFull).toHaveLength(1);
    expect(gateFull[0]).toMatchObject({
      code: "gate_buffer_full",
      title: "接入港缓冲满",
      gateId,
      baseSlot: "home",
    });
    expect(gateFull[0].message).toBe(
      "接入港缓冲已满：主基地的接入港已达上限，物流干线暂停；在基地内接上传送带取走货物，或再加一座接入港。",
    );

    const briefing = buildEforgeBriefing(fullGate);
    const logistics = briefing.region.links.find((row) => row.linkId === "link_1")!;
    expect(logistics).toMatchObject({ actual: 0, utilization: 0.3333, blocked: true });

    // 采集站缓冲 50/50：状态 buffer_full、实际 0
    const extractor = briefing.region.extractors[0];
    expect(extractor).toMatchObject({
      siteId: "res_originium_1",
      status: "buffer_full",
      statusLabel: "缓冲已满",
      buffer: 50,
      bufferCapacity: 50,
      bufferRatio: 1,
      actualRatePerMin: 0,
    });
  });

  it("无空闲接入港：唯一接入港已绑定 → 提示 no_free_gate", () => {
    const { state } = siteRig();

    const hints = collectEforgeHints(state);
    const noFreeGate = hints.filter((hint) => hint.code === "no_free_gate");
    expect(noFreeGate).toHaveLength(1);
    expect(noFreeGate[0]).toMatchObject({ code: "no_free_gate", title: "无空闲接入港", baseSlot: "home" });
    expect(noFreeGate[0].message).toBe(
      "无空闲接入港：主基地 的 1 座接入港都已绑定；进入基地建造新的接入港后再回来绑定。",
    );
  });

  /* ────────────────────────── 区域页数字与手工计算一致 ────────────────────────── */

  it("区域页：采集站 40/40/100%/缓冲 0/50/运转中；物流线 120/40/0.3333；电力线 100/5/0.05/外送需求 5；瓶颈与野采点", () => {
    let { state } = siteRig();
    // 再放一座空闲接入港：唯一已绑定的接入港会触发 no_free_gate 告警
    state = place(state, "ef_gate", 320, 0);
    const briefing = buildEforgeBriefing(state);

    // 采集站：源矿点 A 电驱矿机（纯度 2 × 20/min = 40/min）
    expect(briefing.region.extractors).toEqual([
      {
        siteId: "res_originium_1",
        siteName: "源矿点 A",
        buildingName: "电驱矿机",
        itemName: "源矿",
        theoreticalRatePerMin: 40,
        actualRatePerMin: 40,
        supplyFactor: 1,
        buffer: 0,
        bufferCapacity: 50,
        bufferRatio: 0,
        status: "running",
        statusLabel: "运转中",
      },
    ]);

    // 物流干线 Mk.I：容量 120 / 实际 min(120, 40) = 40 / 利用率 40/120 = 0.3333
    const logistics = briefing.region.links.find((row) => row.kind === "logistics")!;
    expect(logistics).toEqual({
      linkId: "link_1",
      kind: "logistics",
      tierName: "物流干线 Mk.I",
      fromName: "源矿点 A",
      toName: "主基地",
      itemId: "ef_originium_ore",
      itemName: "源矿",
      capacity: 120,
      actual: 40,
      utilization: 0.3333,
      blocked: false,
      unit: "件/分",
    });

    // 电力线 Mk.I：容量 100 kW / 外送需求 = 采集站耗电 5 kW / 实际供应 5 × 1 = 5 / 利用率 5/100 = 0.05
    const power = briefing.region.links.find((row) => row.kind === "power")!;
    expect(power).toEqual({
      linkId: "link_2",
      kind: "power",
      tierName: "电力线 Mk.I",
      fromName: "主基地",
      toName: "源矿点 A",
      capacity: 100,
      actual: 5,
      utilization: 0.05,
      blocked: false,
      unit: "kW",
      demandKw: 5,
    });

    // 瓶颈排序：利用率降序（link_1 0.3333 > link_2 0.05）
    expect(briefing.region.bottlenecks.map((row) => row.linkId)).toEqual(["link_1", "link_2"]);

    // 野采点一行：开局 26/56 可采（无再生点）
    expect(briefing.region.forageLine).toBe("野采点：26/56 可采");

    // 正常场景无 warning/error 告警（野采点成熟是 info 级提示）
    expect(briefing.hints).toEqual([]);
    expect(briefing.region.alerts.filter((alert) => alert.severity !== "info")).toEqual([]);
    expect(briefing.region.alerts.map((alert) => alert.code)).toEqual(["forage_ready"]);
  });

  it("区域页：多资源点 / 多干线时瓶颈按利用率降序、同率按容量降序", () => {
    let { state } = siteRig();
    state = withTech(state, "ef_t_wuling2"); // 物流干线 Mk.II 需要武陵二期科技
    state = withTray(state, { ...RICH_TRAY });
    state = place(state, "ef_gate", 320, 0);
    const secondGate = entityByBuilding(state, "ef_gate", 1).id;
    state = placeExtractor(state, "res_amethyst_1", "ef_miner");
    state = createRegionLink(state, logisticsRequest("res_amethyst_1", secondGate, 2));
    state = createRegionLink(state, powerRequest("res_amethyst_1"));

    const briefing = buildEforgeBriefing(state);
    // 三条干线：源矿 Mk.I 40/120=0.3333、紫晶 Mk.II 40/240=0.1667、紫晶电力 5/100=0.05
    const byId = new Map(briefing.region.links.map((row) => [row.linkId, row]));
    expect(byId.get("link_1")!.utilization).toBe(0.3333);
    expect(byId.get("link_3")!.capacity).toBe(240);
    expect(byId.get("link_3")!.actual).toBe(40);
    expect(byId.get("link_3")!.utilization).toBe(0.1667);
    expect(briefing.region.bottlenecks.map((row) => row.linkId)).toEqual(["link_1", "link_3", "link_2", "link_4"]);
    expect(briefing.region.extractors).toHaveLength(2);
  });

  /* ────────────────────────── 总览：物品表 / 设备表 / 电网卡片 ────────────────────────── */

  it("总览物品表：1 台精炼炉蓝铁块 理论 30 / 实际 30 / 消耗 30 / 净 0 / 趋势 flat；带生产历史样本时按窗口均值（25）与趋势", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    const smelter = entityByBuilding(state, "ef_smelter");
    state = patchRecipe(state, smelter.id, "ef_smelt_blueiron_ingot");
    state = patchInputs(state, smelter.id, { ef_blueiron_ore: 20 });
    state = {
      ...state,
      entities: state.entities.map((entity) => entity.id === smelter.id ? { ...entity, productionRate: 30 } : entity),
    };

    const briefing = buildEforgeBriefing(state);
    const ore = briefing.overview.items.find((row) => row.itemId === "ef_blueiron_ore")!;
    const ingot = briefing.overview.items.find((row) => row.itemId === "ef_blueiron_ingot")!;
    expect(ingot).toMatchObject({
      itemId: "ef_blueiron_ingot",
      name: "蓝铁块",
      theoreticalPerMin: 30,
      actualPerMin: 30,
      consumptionPerMin: 0,
      netPerMin: 30,
      trend: "flat",
      producers: 1,
    });
    expect(ore).toMatchObject({
      itemId: "ef_blueiron_ore",
      name: "蓝铁矿",
      theoreticalPerMin: 0,
      actualPerMin: 0,
      consumptionPerMin: 30,
      netPerMin: -30,
      trend: "flat",
      producers: 0,
    });

    // 生产历史：两个 10s 样本（20 / 30 件/分）→ minute 窗口均值 25；趋势看最近两样本（30 > 20 → up）
    const sample = (elapsedSeconds: number, rate: number, consumption: number): ProductionHistorySample => ({
      elapsedSeconds,
      sampleDurationSeconds: 10,
      productionPerMinute: { ef_blueiron_ingot: rate } as ProductionHistorySample["productionPerMinute"],
      consumptionPerMinute: { ef_blueiron_ore: consumption } as ProductionHistorySample["consumptionPerMinute"],
      inventory: {},
      generationKw: 200,
      demandKw: 5,
    });
    const withHistory: GameState = {
      ...state,
      productionHistory: [sample(10, 20, 20), sample(20, 30, 30)],
    };
    const historyBriefing = buildEforgeBriefing(withHistory, { windowId: "minute" });
    const historyIngot = historyBriefing.overview.items.find((row) => row.itemId === "ef_blueiron_ingot")!;
    const historyOre = historyBriefing.overview.items.find((row) => row.itemId === "ef_blueiron_ore")!;
    expect(historyIngot.actualPerMin).toBe(25);
    expect(historyIngot.trend).toBe("up");
    expect(historyIngot.netPerMin).toBe(25);
    expect(historyOre.consumptionPerMin).toBe(25);
    expect(historyOre.netPerMin).toBe(-25);

    // 下降趋势：最近样本低于前一样本
    const downBriefing = buildEforgeBriefing({ ...state, productionHistory: [sample(10, 30, 30), sample(20, 10, 10)] });
    expect(downBriefing.overview.items.find((row) => row.itemId === "ef_blueiron_ingot")!.trend).toBe("down");

    // 窗口标签
    expect(getBriefingWindowLabel("minute")).toBe("过去 1 分钟");
    expect(getBriefingWindowLabel("ten-minutes")).toBe("过去 10 分钟");
    expect(getBriefingWindowLabel("hour")).toBe("过去 1 小时");
    expect(getBriefingWindowLabel("second" as never)).toBe("过去 1 分钟");
  });

  it("总览设备表：缺口分类（missing_environment / power_shortage / blocked_output / missing_input）与 counts", () => {
    // 缺料设备
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    const smelter = entityByBuilding(state, "ef_smelter");
    state = patchRecipe(state, smelter.id, "ef_smelt_blueiron_ingot");
    let device = buildEforgeBriefing(state).overview.devices.find((row) => row.entityId === smelter.id)!;
    expect(device).toMatchObject({
      buildingId: "ef_smelter",
      buildingName: "精炼炉",
      recipeId: "ef_smelt_blueiron_ingot",
      recipeName: "蓝铁块",
      machineCount: 1,
      statusCode: "missing-input",
      statusTone: "blocked",
      gap: { kind: "missing_input", text: "缺少蓝铁矿" },
    });
    expect(buildEforgeBriefing(state).overview.counts).toEqual({ total: 1, running: 0, warning: 0, blocked: 1, idle: 0 });

    // 堵塞设备
    let blockedState = patchInputs(state, smelter.id, { ef_blueiron_ore: 20 });
    blockedState = patchOutputs(blockedState, smelter.id, { ef_blueiron_ingot: 20 });
    device = buildEforgeBriefing(blockedState).overview.devices.find((row) => row.entityId === smelter.id)!;
    expect(device.statusCode).toBe("output-blocked");
    expect(device.gap).toEqual({ kind: "blocked_output", text: "输出堵塞：蓝铁块" });

    // 缺电设备（41 台 205 kW vs 200 kW → factor 0.9756 → low-power）
    let powerState = place(createEforgeInitialState(), "ef_core", 0, 0);
    powerState = place(powerState, "ef_smelter", 300, 0, 41);
    const big = entityByBuilding(powerState, "ef_smelter");
    powerState = patchInputs(powerState, big.id, { ef_blueiron_ore: 20 });
    device = buildEforgeBriefing(powerState).overview.devices.find((row) => row.entityId === big.id)!;
    expect(device.machineCount).toBe(41);
    expect(device.powerFactor).toBeCloseTo(0.9756, 4);
    expect(device.statusCode).toBe("low-power");
    expect(device.statusTone).toBe("warning");
    expect(device.gap?.kind).toBe("power_shortage");
    expect(device.gap?.text).toContain("供电不足 · 98%");
    expect(buildEforgeBriefing(powerState).overview.counts).toEqual({ total: 1, running: 0, warning: 1, blocked: 0, idle: 0 });

    // 缺环境设备
    let envState = withTech(createEforgeInitialState(), "ef_t_wuling2");
    envState = place(envState, "ef_core", 0, 0);
    envState = place(envState, "ef_smelter", 300, 0);
    const burnt = entityByBuilding(envState, "ef_smelter");
    envState = patchRecipe(envState, burnt.id, "ef_smelt_burnt_copper");
    envState = patchInputs(envState, burnt.id, { ef_copper_nugget: 10, ef_gas_acid: 10 });
    device = buildEforgeBriefing(envState).overview.devices.find((row) => row.entityId === burnt.id)!;
    expect(device.environmentOk).toBe(false);
    expect(device.gap).toEqual({ kind: "missing_environment", text: "需要 酸气氛围 ≥1，当前 0" });
  });

  it("总览电网卡片：200 kW 发电 / 5 kW 需求 / 供电 100%；41 台精炼炉 205 kW 需求 → 实供 200 kW、factor 0.9756", () => {
    const { state } = siteRig();
    const card = buildEforgeBriefing(state).overview.power[0];
    // 区域外送：电力线外送需求 5 kW（采集站），实际供应 5 kW
    expect(card).toMatchObject({
      planetId: "home",
      name: "主基地",
      generationKw: 200,
      demandKw: 5,
      deliveredKw: 5,
      factor: 1,
      networks: 1,
      disconnectedEntities: 0,
      exportDemandKw: 5,
      exportSuppliedKw: 5,
    });
    // 只有主基地解锁：前哨槽位不出现
    expect(buildEforgeBriefing(state).overview.power).toHaveLength(1);

    let heavy = place(createEforgeInitialState(), "ef_core", 0, 0);
    heavy = place(heavy, "ef_smelter", 300, 0, 41);
    const heavySmelter = entityByBuilding(heavy, "ef_smelter");
    heavy = patchInputs(heavy, heavySmelter.id, { ef_blueiron_ore: 20 });
    const heavyCard = buildEforgeBriefing(heavy).overview.power[0];
    expect(heavyCard.generationKw).toBe(200);
    expect(heavyCard.demandKw).toBe(205);
    expect(heavyCard.deliveredKw).toBe(200);
    expect(heavyCard.factor).toBeCloseTo(0.9756, 4);
    expect(heavyCard.exportDemandKw).toBe(0);
    expect(heavyCard.exportSuppliedKw).toBe(0);
  });

  /* ────────────────────────── 非 eforge 模式 ────────────────────────── */

  it("非 eforge 模式：collectEforgeHints 返回空；buildEforgeBriefing 不报错", () => {
    // 先按已 bootstrap 的内容包建好 state，再卸载内容包模拟非 eforge 模式
    const state = createEforgeInitialState();
    resetEforgeBootstrapForTests();
    // 未 bootstrap 内容（isEforgeRules() === false）：提示为空
    expect(collectEforgeHints(state)).toEqual([]);
    expect(hintsForEntity(state, "entity_1")).toEqual([]);
    expect(hintsForRecipe(state, "ef_smelt_blueiron_ingot")).toEqual([]);
    const briefing = buildEforgeBriefing(state);
    expect(briefing.hints).toEqual([]);
    expect(briefing.overview.power).toEqual([]);
    expect(briefing.region.extractors).toEqual([]);
    expect(briefing.region.links).toEqual([]);
    expect(briefing.region.forageLine).toBe("野采点：0/0 可采");
  });
});
