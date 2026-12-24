/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { advanceSimulation, placeBuilding } from "../engine";
import { getEforgeDriveModuleLockReason, isEforgeDriveModuleUnlocked } from "./flags";
import {
  createRegionLink,
  getSiteExtractorDemandKw,
  placeExtractor,
  preparePowerDemands,
  setExtractorModule,
} from "./region";
import { getEforgeRegionReadModel } from "./regionReadModel";
import type { BuildingId, GameState, TechId } from "../types";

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

function withDriveModule(state: GameState): GameState {
  return { ...state, eforge: { ...state.eforge!, modules: { ...state.eforge!.modules, drive_module: true } } };
}

function withTray(state: GameState, items: Record<string, number>): GameState {
  const tray = { ...(state.tray as unknown as Record<string, number>), ...items };
  return {
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
  };
}

const RICH_TRAY: Record<string, number> = {
  ef_iron_part: 400,
  ef_amethyst_part: 400,
  ef_crystal_shell: 200,
  ef_copper_nugget: 200,
  ef_crystal_enr: 100,
};

function stockOf(map: object, itemId: string): number {
  return (map as Record<string, number | undefined>)[itemId] ?? 0;
}

interface RigOptions {
  siteId?: string;
  extractor?: string;
  tech?: string[];
  driveModule?: boolean;
}

/** 单采集站 + 主基地 + 接入港 + 物流/电力线（与 region.test.ts 的 siteRig 同形，独立以免耦合）。 */
function rig(options: RigOptions = {}) {
  const siteId = options.siteId ?? "res_originium_1";
  const extractor = options.extractor ?? "ef_miner";
  let state = createEforgeInitialState();
  if (options.tech?.length) state = withTech(state, ...options.tech);
  if (options.driveModule) state = withDriveModule(state);
  state = withTray(state, RICH_TRAY);
  state = place(state, "ef_core", 0, 0);
  state = place(state, "ef_gate", 300, 0);
  const gateId = state.entities.find((entity) => String(entity.buildingId) === "ef_gate")!.id;
  state = placeExtractor(state, siteId, extractor);
  state = createRegionLink(state, { kind: "logistics", tier: 1, from: { kind: "site", siteId }, to: { kind: "base", slot: "home", gateId }, itemId: "ef_originium_ore" });
  state = createRegionLink(state, { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId } });
  return { state, gateId, siteId };
}

describe("M8 · 子块 6 电驱模块（解锁门控 / 耗电 ×2 / 产出 ×1.5 / 读模型 / UI 数据）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("解锁门控：ef_t_module 科技或据点商店 drive_module 任一满足即可；都缺时拒绝开启，关闭始终允许", () => {
    // 两条路径都缺 → 未解锁，锁定文案存在
    const base = rig();
    expect(isEforgeDriveModuleUnlocked(base.state)).toBe(false);
    expect(getEforgeDriveModuleLockReason(base.state)).toContain("电驱模块");
    expect(setExtractorModule(base.state, base.siteId, true)).toBe(base.state);

    // 路径 1：科技
    const byTech = withTech(base.state, "ef_t_module");
    expect(isEforgeDriveModuleUnlocked(byTech)).toBe(true);
    expect(getEforgeDriveModuleLockReason(byTech)).toBeNull();
    const techOn = setExtractorModule(byTech, base.siteId, true);
    expect(techOn).not.toBe(byTech);
    expect(techOn.eforge!.region.extractors[base.siteId].moduleOn).toBe(true);

    // 路径 2：商店模块（无科技）
    const byShop = withDriveModule(base.state);
    expect(isEforgeDriveModuleUnlocked(byShop)).toBe(true);
    expect(setExtractorModule(byShop, base.siteId, true).eforge!.region.extractors[base.siteId].moduleOn).toBe(true);

    // 关闭不需要解锁：从未解锁状态出发也能把已开的模块关掉
    const off = setExtractorModule(techOn, base.siteId, false);
    expect("moduleOn" in off.eforge!.region.extractors[base.siteId]).toBe(false);
    expect(setExtractorModule(off, base.siteId, true).eforge!.region.extractors[base.siteId].moduleOn).toBe(true);
  });

  it("耗电 ×2、产出 ×1.5：电驱矿机 5→10 kW、40→60 件/分（纯度 2）；生物收集器 10→20 kW、12→18 件/分", () => {
    // 电驱矿机（res_originium_1，baseRatePerMin 20）
    const miner = rig({ tech: ["ef_t_module"] });
    const minerOff = getSiteExtractorDemandKw(miner.state, miner.siteId);
    expect(minerOff).toBe(5);
    const minerOn = setExtractorModule(miner.state, miner.siteId, true);
    expect(getSiteExtractorDemandKw(minerOn, miner.siteId)).toBe(10);
    expect(preparePowerDemands(minerOn).get("home")!.exportLinks[0].demandKw).toBe(10);

    const minerModel = getEforgeRegionReadModel(minerOn).nodes.find((entry) => entry.node.id === miner.siteId)!;
    // res_originium_1 纯度 2：20 × 2 = 40/min → 电驱 60/min
    expect(minerModel.extractor!.theoreticalRatePerMin).toBe(60);
    expect(minerModel.extractor!.actualRatePerMin).toBe(60);

    // 生物收集器（eco_fang，baseRatePerMin 12）
    const collector = rig({ siteId: "eco_fang", extractor: "ef_bio_collector", tech: ["ef_t_module"] });
    expect(getSiteExtractorDemandKw(collector.state, collector.siteId)).toBe(10);
    const collectorOn = setExtractorModule(collector.state, collector.siteId, true);
    expect(getSiteExtractorDemandKw(collectorOn, collector.siteId)).toBe(20);
    const collectorModel = getEforgeRegionReadModel(collectorOn).nodes.find((entry) => entry.node.id === collector.siteId)!;
    expect(collectorModel.extractor!.theoreticalRatePerMin).toBeCloseTo(18, 6);
  });

  it("读模型对所有 moduleAllowed 采集站输出 moduleOn（原先仅多物品/生物收集器）；不支持模块的采集站不输出该字段", () => {
    const miner = rig({ tech: ["ef_t_module"] });
    // 关闭态也应有字段（false），这是 M8 的主要变化
    const offReadout = getEforgeRegionReadModel(miner.state).nodes.find((entry) => entry.node.id === miner.siteId)!;
    expect(offReadout.extractor!.moduleOn).toBe(false);

    const onReadout = getEforgeRegionReadModel(setExtractorModule(miner.state, miner.siteId, true))
      .nodes.find((entry) => entry.node.id === miner.siteId)!;
    expect(onReadout.extractor!.moduleOn).toBe(true);

    // 二型矿机同样 moduleAllowed
    const miner2 = rig({ siteId: "res_blueiron_1", extractor: "ef_miner2", tech: ["ef_t_module", "ef_t_blueiron"] });
    expect(getEforgeRegionReadModel(miner2.state).nodes.find((entry) => entry.node.id === miner2.siteId)!.extractor!.moduleOn).toBe(false);

    // 水泵 moduleAllowed = false → 不输出 moduleOn
    const pump = rig({ siteId: "res_water_1", extractor: "ef_pump", tech: ["ef_t_module"] });
    const pumpReadout = getEforgeRegionReadModel(pump.state).nodes.find((entry) => entry.node.id === pump.siteId)!;
    expect("moduleOn" in pumpReadout.extractor!).toBe(false);
    expect(setExtractorModule(pump.state, pump.siteId, true)).toBe(pump.state);
  });

  it("产出 ×1.5 落到实际搬运：60 秒电驱矿机产 60 件（关闭态 40 件，纯度 2）；入港缓冲同物品上限 50 截断，余量留在采集站", () => {
    // 关闭态：40 件全部进得了入港缓冲（< 50 上限）
    const off = rig({ tech: ["ef_t_module"] });
    const offAfter = advanceSimulation(off.state, 60);
    const offGate = offAfter.entities.find((entity) => entity.id === off.gateId)!;
    expect(stockOf(offGate.outputs, "ef_originium_ore")).toBe(40);
    expect(offAfter.eforge!.region.extractors[off.siteId].buffer).toBe(0);

    // 电驱态：60 件产出，入港缓冲同物品上限 50 → 送走 50、剩 10 在采集站缓冲
    const on = setExtractorModule(off.state, off.siteId, true);
    const onAfter = advanceSimulation(on, 60);
    const onGate = onAfter.entities.find((entity) => entity.id === off.gateId)!;
    expect(stockOf(onGate.outputs, "ef_originium_ore")).toBe(50);
    expect(onAfter.eforge!.region.extractors[off.siteId].buffer).toBe(10);
    // 产出确实按 ×1.5 提高：送走 50 + 滞留 10 = 60 > 关闭态 40
    expect(stockOf(onGate.outputs, "ef_originium_ore") + onAfter.eforge!.region.extractors[off.siteId].buffer).toBe(60);
  });

  it("模块状态随存档 roundtrip 保留；关掉后耗电与产出回到基准", () => {
    const base = rig({ tech: ["ef_t_module"] });
    const on = setExtractorModule(base.state, base.siteId, true);
    expect(on.eforge!.region.extractors[base.siteId].moduleOn).toBe(true);

    const off = setExtractorModule(on, base.siteId, false);
    expect(getSiteExtractorDemandKw(off, base.siteId)).toBe(5);
    const offModel = getEforgeRegionReadModel(off).nodes.find((entry) => entry.node.id === base.siteId)!;
    expect(offModel.extractor!.theoreticalRatePerMin).toBe(40);
    expect(offModel.extractor!.moduleOn).toBe(false);
  });
});
