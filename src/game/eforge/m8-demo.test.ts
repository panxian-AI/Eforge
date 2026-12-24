import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import {
  advanceSimulation,
  placeBuilding,
  setActivePlanet,
  setEntityRecipe,
} from "../engine";
import {
  allocateEforgePowerLinks,
  createRegionLink,
  previewRegionLink,
  getSiteExtractorDemandKw,
  placeExtractor,
  runRegionPhase,
  type RegionLinkRequest,
} from "./region";
import type { BuildingId, FactoryEntity, GameState, RecipeId, TechId } from "../types";

/**
 * M8 演示脚本（计划书 M8 验收「演示」+ 交接 §4 演示要求）：
 *
 * ① 武陵三期：沉积酸泉建二型耐酸水泵（`ef_pump2`，需 `ef_t_wuling3`）→ 沉积酸
 *    → 反应池 R4（赤铜粉末 + 沉积酸 → 赤铜溶液）→ 提纯机（赤铜溶液×4 → 赫铜溶液 + 沉积酸，自循环）
 *    → 反应池 R5（赫铜溶液×2 + 蓝铁粉末 → 赫铜块 + 污水）→ 配件机（赫铜块 → 赫铜零件）
 *    → 封装机（赫铜零件×10 + 致密源石粉末×15 → 中容武陵电池）。
 * ② 地热并网：地热口建 `ef_geothermal` + 电力线 → `importSupplyKw = min(300, 档位容量)` → 主基地电网 +300 kW。
 * ③ 前哨基地基地↔基地干线：verdant 前哨 → 主基地，精炼中间体 40/min 经两端接入港调拨。
 */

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
    research: {
      ...state.research,
      completedTechIds: [...new Set([...state.research.completedTechIds, ...(techIds as TechId[])])],
    },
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

/** 给指定基地的托盘补料（基地↔基地干线的出资方是源基地，前哨托盘必须自己有料）。 */
function withPlanetTray(state: GameState, planet: keyof GameState["planetTrays"], items: Record<string, number>): GameState {
  const current = (state.planetTrays[planet] ?? {}) as unknown as Record<string, number>;
  const tray = { ...current, ...items };
  return { ...state, planetTrays: { ...state.planetTrays, [planet]: tray as GameState["planetTrays"][keyof GameState["planetTrays"]] } };
}

function withBaseSlots(state: GameState, unlockedBaseSlots: 1 | 2 | 3): GameState {
  return { ...state, eforge: { ...state.eforge!, region: { ...state.eforge!.region, unlockedBaseSlots } } };
}

function stockOf(map: object, itemId: string): number {
  return (map as Record<string, number | undefined>)[itemId] ?? 0;
}

function entityByBuilding(state: GameState, buildingId: string, nth = 0): FactoryEntity {
  return state.entities.filter((entity) => String(entity.buildingId) === buildingId)[nth];
}

function entityById(state: GameState, entityId: string): FactoryEntity {
  return state.entities.find((entity) => entity.id === entityId)!;
}

function patchInputs(state: GameState, entityId: string, patch: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId
      ? { ...entity, inputs: { ...entity.inputs, ...patch } as FactoryEntity["inputs"] }
      : entity),
  };
}

function setGateOutBuffer(state: GameState, gateId: string, patch: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === gateId
      ? { ...entity, inputs: { ...patch } as FactoryEntity["inputs"] }
      : entity),
  };
}

/** 模拟玩家「从设备/接入港取出 → 放进另一台设备输入缓冲」。 */
function transfer(state: GameState, fromId: string, toId: string, itemId: string, amount: number): GameState {
  const from = entityById(state, fromId);
  const moved = Math.min(amount, stockOf(from.outputs, itemId));
  if (moved <= 0) return state;
  let next = {
    ...state,
    entities: state.entities.map((entity) => entity.id === fromId
      ? { ...entity, outputs: { ...entity.outputs, [itemId]: stockOf(entity.outputs, itemId) - moved } as FactoryEntity["outputs"] }
      : entity),
  };
  const to = entityById(next, toId);
  next = patchInputs(next, toId, { [itemId]: stockOf(to.inputs, itemId) + moved });
  return next;
}

/** 大库存托盘：覆盖武陵三期全部中间体，避免演示被上游供料卡住。 */
const RICH_TRAY: Record<string, number> = {
  ef_iron_part: 200,
  ef_amethyst_part: 200,
  ef_copper_powder: 200,
  ef_blueiron_powder: 200,
  ef_originium_enr_powder: 300,
  ef_xiranite_powder: 100,
  ef_crystal_shell: 100,
};

describe("M8 演示：武陵三期赫铜线 + 地热并网 + 前哨基地↔基地干线", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  afterEach(() => {
    resetEforgeBootstrapForTests();
  });

  it("沉积酸泉→二型耐酸水泵→R4 赤铜溶液→提纯（自循环沉积酸）→R5 赫铜块→赫铜零件→中容武陵电池；地热 +300 kW；前哨 40/min 干线", () => {
    let state = withTech(
      createEforgeInitialState(),
      "ef_t_basic",
      "ef_t_wuling1",
      "ef_t_wuling2",
      "ef_t_wuling3",
      "ef_t_power2",
      "ef_t_outpost",
    );
    state = withTray(state, RICH_TRAY);
    state = withBaseSlots(state, 2);

    // ── ① 基地内：反应池 R4 / 提纯机 / 反应池 R5 / 配件机 / 封装机 ──
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_reactor", 400, 0);      // R4 赤铜溶液
    state = place(state, "ef_purifier", 640, 0);     // 提纯：赤铜溶液×4 → 赫铜溶液 + 沉积酸
    state = place(state, "ef_reactor", 880, 0);      // R5 赫铜块 + 污水
    state = place(state, "ef_parts", 1120, 0);       // 赫铜零件
    state = place(state, "ef_packager", 1360, 0);    // 中容武陵电池
    state = place(state, "ef_gate", 300, 420);   // 接沉积酸物流干线
    state = place(state, "ef_gate", 600, 420);   // 专供基地↔基地干线（出港/入港各占一座）

    const r4 = entityByBuilding(state, "ef_reactor", 0);
    const purifier = entityByBuilding(state, "ef_purifier");
    const r5 = entityByBuilding(state, "ef_reactor", 1);
    const parts = entityByBuilding(state, "ef_parts");
    const packager = entityByBuilding(state, "ef_packager");
    const homeGate = entityByBuilding(state, "ef_gate", 0);
    const homeBaseLinkGate = entityByBuilding(state, "ef_gate", 1);

    state = setEntityRecipe(state, r4.id, "ef_react_r4" as RecipeId);
    state = setEntityRecipe(state, purifier.id, "ef_purify_copper" as RecipeId);
    state = setEntityRecipe(state, r5.id, "ef_react_r5" as RecipeId);
    state = setEntityRecipe(state, parts.id, "ef_parts_copper_enr" as RecipeId);
    state = setEntityRecipe(state, packager.id, "ef_pack_wuling_mid_battery" as RecipeId);

    // ── ② 区域：沉积酸泉建二型耐酸水泵（ef_t_wuling3 门槛），物流干线 Mk.I 进主基地接入港 ──
    state = placeExtractor(state, "res_acid_1", "ef_pump2");
    expect(state.eforge!.region.extractors.res_acid_1?.buildingId).toBe("ef_pump2");
    // 二型耐酸水泵 10 kW（与一型同耗电，但基础速率 20/min 且只吃沉积酸）
    expect(getSiteExtractorDemandKw(state, "res_acid_1")).toBe(10);
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId: "res_acid_1" },
      to: { kind: "base", slot: "home", gateId: homeGate.id },
      itemId: "ef_liquid_acid",
    });

    // ── ③ 地热并网：地热口建地热发电站 + 电力线（不占 gate） ──
    state = placeExtractor(state, "geo_1", "ef_geothermal");
    expect(state.eforge!.region.extractors.geo_1?.buildingId).toBe("ef_geothermal");
    expect(getSiteExtractorDemandKw(state, "geo_1")).toBe(0);
    state = createRegionLink(state, {
      kind: "power",
      tier: 2,
      from: { kind: "site", siteId: "geo_1" },
      to: { kind: "base", slot: "home" },
    });

    // 沉积酸泉与地热口各一条电力线：采集站要通电才产出
    state = createRegionLink(state, {
      kind: "power",
      tier: 1,
      from: { kind: "site", siteId: "res_acid_1" },
      to: { kind: "base", slot: "home" },
    });

    // 并网注入 = min(300, Mk.II 档位容量 300) = 300 kW；沉积酸泵的 10 kW 走外送负载（优先级 3）
    const allocation = allocateEforgePowerLinks(state);
    const homeDemand = allocation.demands.get("home")!;
    expect(homeDemand.importSupplyKw).toBe(300);
    expect(homeDemand.exportLinks.map((entry) => entry.demandKw)).toEqual([10]);
    const geoLinkId = state.eforge!.region.links.find((link) => link.kind === "power"
      && link.from.kind === "site" && link.from.siteId === "geo_1")!.id;
    expect(allocation.geothermalLinks.get(geoLinkId)).toEqual({ basePlanetId: "home", capacityKw: 300, injectionKw: 300 });

    // ── ④ 60 秒推进：沉积酸入港 → 手动喂给 R4（演示按批次搬运，模拟玩家/带子） ──
    // 用 advanceSimulation（而非裸 runRegionPhase）：它会先算供电分配再给区域 phase 传 linkFactors，
    // 采集站才有供电比例；裸调用 runRegionPhase 不传 factors 时 supplyFactors 为空、采集站不产出。
    state = advanceSimulation(state, 60);
    expect(stockOf(entityById(state, homeGate.id).outputs, "ef_liquid_acid")).toBeGreaterThan(0);
    // 二型耐酸水泵基础速率 20/min × 纯度 1 = 20/min，60 秒产 20 件（远低于入港缓冲上限 50）
    expect(stockOf(entityById(state, homeGate.id).outputs, "ef_liquid_acid")).toBe(20);

    // 沉积酸 + 赤铜粉末 → R4 赤铜溶液（2s/批，喂 10 批材料）
    state = transfer(state, homeGate.id, r4.id, "ef_liquid_acid", 10);
    state = patchInputs(state, r4.id, { ef_copper_powder: 10 });
    state = advanceSimulation(state, 20);
    expect(stockOf(entityById(state, r4.id).outputs, "ef_liquid_copper")).toBe(10);

    // 提纯：赤铜溶液×4 → 赫铜溶液×1 + 沉积酸×1（2s/批）。8 件溶液 → 2 批
    state = transfer(state, r4.id, purifier.id, "ef_liquid_copper", 8);
    state = advanceSimulation(state, 4);
    expect(stockOf(entityById(state, purifier.id).outputs, "ef_liquid_copper_enr")).toBe(2);
    // 自循环：提纯副产沉积酸回到 R4（演示里直接手动搬回，验证产出存在）
    expect(stockOf(entityById(state, purifier.id).outputs, "ef_liquid_acid")).toBe(2);
    state = transfer(state, purifier.id, r4.id, "ef_liquid_acid", 2);

    // R5：赫铜溶液×2 + 蓝铁粉末×1 → 赫铜块×1 + 污水×1（2s/批）。手上 2 件溶液只够 1 批
    state = transfer(state, purifier.id, r5.id, "ef_liquid_copper_enr", 2);
    state = patchInputs(state, r5.id, { ef_blueiron_powder: 2 });
    state = advanceSimulation(state, 2);
    expect(stockOf(entityById(state, r5.id).outputs, "ef_copper_enr")).toBe(1);
    expect(stockOf(entityById(state, r5.id).outputs, "ef_liquid_sewage")).toBe(1);

    // 赫铜零件：赫铜块×1 → 赫铜零件×1（2s/批）
    state = transfer(state, r5.id, parts.id, "ef_copper_enr", 1);
    state = advanceSimulation(state, 2);
    expect(stockOf(entityById(state, parts.id).outputs, "ef_copper_enr_cmpt")).toBe(1);

    // 中容武陵电池：赫铜零件×10 + 致密源石粉末×15 → 电池×1（10s/批）。
    // 上游赫铜线已逐段验证可产零件；这里把零件补足到 10 件，单独验证电池配方本身（演示不做 10 倍放大采集）。
    state = patchInputs(state, packager.id, { ef_copper_enr_cmpt: 10, ef_originium_enr_powder: 15 });
    state = advanceSimulation(state, 10);
    expect(stockOf(entityById(state, packager.id).outputs, "ef_wuling_mid_battery")).toBe(1);

    // ── ⑤ 前哨基地（verdant）+ 基地↔基地干线 40/min ──
    state = withTray(state, { ef_iron_part: 200, ef_amethyst_part: 200, ef_crystal_shell: 100, ef_core: 2 });
    // 基地↔基地干线由源基地（verdant）出资，前哨托盘要先有自己的材料
    state = withPlanetTray(state, "verdant", { ef_iron_part: 100, ef_amethyst_part: 100, ef_crystal_shell: 100, ef_core: 1 });
    state = setActivePlanet(state, "verdant");
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    const verdantGateId = state.entities.filter((entity) => entity.planetId === "verdant" && String(entity.buildingId) === "ef_gate")[0].id;
    state = setActivePlanet(state, "home");

    const baseBase: RegionLinkRequest = {
      kind: "logistics",
      tier: 1,
      from: { kind: "base", slot: "verdant", gateId: verdantGateId },
      to: { kind: "base", slot: "home", gateId: homeBaseLinkGate.id },
      itemId: "ef_iron_part",
    };
    expect(previewRegionLink(state, baseBase).ok).toBe(true);
    state = createRegionLink(state, baseBase);
    const baseLink = state.eforge!.region.links.find((entry) => entry.from.kind === "base" && entry.to.kind === "base")!;
    expect(baseLink.itemId).toBe("ef_iron_part");

    // 出港缓冲（entity.inputs，1 槽 ≤50）放 200 件，20 秒按 Mk.I 120/min 搬 40 件
    state = setGateOutBuffer(state, verdantGateId, { ef_iron_part: 200 });
    state = setGateOutBuffer(state, homeBaseLinkGate.id, {});
    runRegionPhase(state, 20);
    expect(stockOf(entityById(state, verdantGateId).inputs, "ef_iron_part")).toBe(160);
    // 主基地入港缓冲（outputs）收到 40 件
    expect(stockOf(entityById(state, homeBaseLinkGate.id).outputs, "ef_iron_part")).toBe(40);
  });
});
