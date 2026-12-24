import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { GateInspector } from "../../components/eforge/GateInspector";
import { EforgeHud } from "../../components/eforge/EforgeHud";
import { ForagePanel } from "../../components/eforge/ForagePanel";
import { RegionLinkDialog } from "../../components/eforge/RegionLinkDialog";
import { RegionMapView } from "../../components/eforge/RegionMapView";
import { RegionSitePanel } from "../../components/eforge/RegionSitePanel";
import { placeBuilding, setActivePlanet } from "../engine";
import { getEforgeRegionReadModel, getEforgeRegionNodeReadout } from "./regionReadModel";
import {
  createRegionLink,
  harvestAllReadyForage,
  harvestForageSpot,
  placeExtractor,
  setExtractorModule,
  type HarvestOk,
} from "./region";
import type { BuildingId, FactoryEntity, GameState, TechId } from "../types";

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function place(state: GameState, buildingId: string, x: number, y: number, count = 1): GameState {
  return placeBuilding(withStock(state, buildingId, count), buildingId as BuildingId, { x, y }, count);
}

function withTray(state: GameState, items: Record<string, number>): GameState {
  const tray = { ...(state.tray as unknown as Record<string, number>), ...items };
  return {
    ...state,
    tray: tray as GameState["tray"],
    planetTrays: { ...state.planetTrays, home: { ...tray } as GameState["planetTrays"][keyof GameState["planetTrays"]] },
  };
}

function gateOf(state: GameState): FactoryEntity {
  return state.entities.find((entity) => String(entity.buildingId) === "ef_gate")!;
}

function expectOk(result: ReturnType<typeof harvestForageSpot>): HarvestOk {
  if (!result.ok) throw new Error(`期望采集成功，实际失败：${result.reason}`);
  return result;
}

function withTechs(state: GameState, techs: string[]): GameState {
  return {
    ...state,
    research: {
      ...state.research,
      completedTechIds: [...new Set([...state.research.completedTechIds, ...(techs as TechId[])])],
    },
  };
}

function withBaseSlots(state: GameState, unlockedBaseSlots: 1 | 2 | 3): GameState {
  return {
    ...state,
    eforge: { ...state.eforge!, region: { ...state.eforge!.region, unlockedBaseSlots } },
  };
}

interface CreatureRigOptions {
  extractor?: boolean;
  power?: boolean;
  links?: string[];
  slots?: 1 | 2 | 3;
}

/** 主基地核心 + 接入港 + 牙兽群栖地生物收集器（可选）+ 电力线（可选）+ 物流干线（可选）。 */
function creatureRig(options: CreatureRigOptions = {}): GameState {
  // M8：电驱模块开关需 ef_t_module 或据点商店模块解锁，这里直接给科技，保持既有断言口径。
  let state = withTechs(createEforgeInitialState(), ["ef_t_module"]);
  state = withTray(state, { ef_iron_part: 200, ef_amethyst_part: 200, ef_crystal_shell: 100 });
  state = place(state, "ef_core", 0, 0);
  state = place(state, "ef_gate", 300, 0);
  const gateId = gateOf(state).id;
  if (options.slots !== undefined) state = withBaseSlots(state, options.slots);
  if (options.extractor !== false) {
    state = placeExtractor(state, "eco_fang", "ef_bio_collector");
    if (options.power !== false) {
      state = createRegionLink(state, {
        kind: "power",
        tier: 1,
        from: { kind: "base", slot: "home" },
        to: { kind: "site", siteId: "eco_fang" },
      });
    }
    for (const itemId of options.links ?? []) {
      state = createRegionLink(state, {
        kind: "logistics",
        tier: 1,
        from: { kind: "site", siteId: "eco_fang" },
        to: { kind: "base", slot: "home", gateId },
        itemId,
      });
    }
  }
  return state;
}

/** 主基地核心 + 接入港 + 源矿点 A 电驱矿机 + 物流干线 + 电力线（默认带料）。 */
function rig(options: { rich?: boolean; links?: boolean; gate?: boolean; extractor?: boolean } = {}): GameState {
  let state = createEforgeInitialState();
  if (options.rich !== false) state = withTray(state, { ef_iron_part: 100, ef_amethyst_part: 100, ef_crystal_shell: 100 });
  else state = withTray(state, { ef_iron_part: 0, ef_amethyst_part: 0, ef_crystal_shell: 0 });
  state = place(state, "ef_core", 0, 0);
  if (options.gate !== false) state = place(state, "ef_gate", 300, 0);
  if (options.extractor !== false) state = placeExtractor(state, "res_originium_1", "ef_miner");
  if (options.links !== false && options.gate !== false) {
    const gateId = gateOf(state).id;
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId: "res_originium_1" },
      to: { kind: "base", slot: "home", gateId },
      itemId: "ef_originium_ore",
    });
    state = createRegionLink(state, {
      kind: "power",
      tier: 1,
      from: { kind: "base", slot: "home" },
      to: { kind: "site", siteId: "res_originium_1" },
    });
  }
  return state;
}

describe("M3 · 区域图 UI（RegionSitePanel / RegionLinkDialog / GateInspector / RegionMapView）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("RegionSitePanel：资源点（有采集站/链接）显示状态、缓冲、供电、启停与拆除按钮", () => {
    const state = rig();
    const readout = getEforgeRegionNodeReadout(state, "res_originium_1")!;
    const markup = renderToStaticMarkup(
      <RegionSitePanel state={state} readout={readout} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-region-site-panel="true"');
    expect(markup).toContain('data-region-node-id="res_originium_1"');
    expect(markup).toContain("源矿点 A");
    expect(markup).toContain("纯度 ×2");
    expect(markup).toContain('data-extractor-section="true"');
    expect(markup).toContain('data-extractor-status="running"');
    expect(markup).toContain('data-extractor-buffer="0"');
    expect(markup).toContain("电驱矿机");
    expect(markup).toContain("运转中");
    expect(markup).toContain("缓冲 0/50");
    expect(markup).toContain("供电 100%");
    expect(markup).toContain("产出 40.0/40.0 每分钟");
    expect(markup).toContain('data-extractor-toggle="true"');
    expect(markup).toContain("停用采集站");
    expect(markup).toContain('data-extractor-remove="true"');
    expect(markup).toContain('data-power-links-section="true"');
    expect(markup).toContain('data-link-new-power="true"');
    expect(markup).toContain('data-region-power-link="link_2"');
    expect(markup).toContain("电力线 Mk.I");
    expect(markup).toContain("100 kW");
    expect(markup).toContain('data-logistics-links-section="true"');
    expect(markup).toContain('data-link-new-logistics="true"');
    expect(markup).toContain('data-region-logistics-link="link_1"');
    expect(markup).toContain("物流干线 Mk.I");
    expect(markup).toContain("120/min");
    expect(markup).toContain("运行中");
  });

  it("RegionSitePanel：无采集站时列出候选（含成本/材料不足禁用）；无采集站禁用新建物流干线", () => {
    const rich = rig({ extractor: false, links: false });
    const richReadout = getEforgeRegionNodeReadout(rich, "res_originium_1")!;
    const richMarkup = renderToStaticMarkup(
      <RegionSitePanel state={rich} readout={richReadout} onCommit={() => {}} />,
    );
    expect(richMarkup).toContain('data-extractor-candidate="ef_miner"');
    expect(richMarkup).toContain('data-extractor-candidate="ef_portable_miner"');
    expect(richMarkup).toContain('data-extractor-build="ef_miner"');
    expect(richMarkup).toContain("成本：铁制零件×5");
    expect(richMarkup).toContain("成本：铁制零件×3");
    expect(richMarkup).toContain("20 每分钟 × 纯度");
    expect(richMarkup).not.toContain("材料不足");
    // 无采集站 → 新建物流干线按钮禁用
    expect(richMarkup).toMatch(/data-link-new-logistics="true" disabled=""/);
    expect(richMarkup).toContain("先建造采集站");

    const poor = rig({ rich: false, extractor: false, links: false });
    const poorReadout = getEforgeRegionNodeReadout(poor, "res_originium_1")!;
    const poorMarkup = renderToStaticMarkup(
      <RegionSitePanel state={poor} readout={poorReadout} onCommit={() => {}} />,
    );
    expect(poorMarkup).toMatch(/data-extractor-build="ef_miner" disabled=""/);
    expect(poorMarkup).toContain("材料不足：铁制零件 缺 5");
  });

  it("RegionSitePanel：未解锁节点显示锁定原因；基地节点显示空闲接入港与进入基地按钮；据点/地热口提示", () => {
    const state = rig({ extractor: false, links: false });
    const lockedReadout = getEforgeRegionNodeReadout(state, "res_copper_1")!;
    const lockedMarkup = renderToStaticMarkup(
      <RegionSitePanel state={state} readout={lockedReadout} onCommit={() => {}} />,
    );
    expect(lockedMarkup).toContain('data-region-lock-reason="true"');
    expect(lockedMarkup).toContain("未解锁：需工业计划「武陵工业·二期」");
    expect(lockedMarkup).not.toContain('data-extractor-section="true"');

    const model = getEforgeRegionReadModel(state);
    const baseReadout = model.nodes.find((entry) => entry.node.id === "base_home")!;
    const homeBase = model.bases.find((base) => base.slot === "home")!;
    const baseMarkup = renderToStaticMarkup(
      <RegionSitePanel state={state} readout={baseReadout} baseReadout={homeBase} onCommit={() => {}} />,
    );
    expect(baseMarkup).toContain('data-base-section="true"');
    expect(baseMarkup).toContain('data-free-gates="1"');
    expect(baseMarkup).toContain("空闲接入港 1/1");
    expect(baseMarkup).toContain('data-enter-base="true"');
    expect(baseMarkup).toContain(`data-base-gate="${gateOf(state).id}"`);
    expect(baseMarkup).toContain('data-gate-bound="false"');
    expect(baseMarkup).toContain("空闲");

    // 绑定后：已绑定、空闲 0
    const bound = rig({ extractor: true, links: true });
    const boundModel = getEforgeRegionReadModel(bound);
    const boundBase = boundModel.nodes.find((entry) => entry.node.id === "base_home")!;
    const boundHome = boundModel.bases.find((base) => base.slot === "home")!;
    const boundMarkup = renderToStaticMarkup(
      <RegionSitePanel state={bound} readout={boundBase} baseReadout={boundHome} onCommit={() => {}} />,
    );
    expect(boundMarkup).toContain('data-free-gates="0"');
    expect(boundMarkup).toContain('data-gate-bound="true"');
    expect(boundMarkup).toContain("已绑定");

    const outpostReadout = getEforgeRegionNodeReadout(state, "outpost_valley")!;
    const outpostMarkup = renderToStaticMarkup(
      <RegionSitePanel state={state} readout={outpostReadout} onCommit={() => {}} />,
    );
    expect(outpostMarkup).toContain('data-outpost-section="true"');
    // M7：据点区块由占位文案改为真实读数（地区等级 / 调度券 / 建设值 / 订单槽）+ 打开据点面板入口
    expect(outpostMarkup).toContain("Lv.1 谷地前哨");
    expect(outpostMarkup).toContain("调度券 0");
    expect(outpostMarkup).toContain("订单 3 槽");
    expect(outpostMarkup).toContain('data-outpost-open-panel="true"');
    expect(outpostMarkup).toContain("打开据点面板");

    const geoReadout = getEforgeRegionNodeReadout(state, "geo_1")!;
    const geoMarkup = renderToStaticMarkup(
      <RegionSitePanel state={state} readout={geoReadout} onCommit={() => {}} />,
    );
    expect(geoMarkup).toContain('data-geothermal-note="true"');
    expect(geoMarkup).toContain("地热口");
  });

  it("RegionLinkDialog：物流干线显示档位（Mk.II/III 科技锁）、接入港、容量/距离/成本与确认按钮", () => {
    const state = rig({ extractor: true, links: false });
    const gateId = gateOf(state).id;
    const markup = renderToStaticMarkup(
      <RegionLinkDialog state={state} kind="logistics" siteId="res_originium_1" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-region-link-dialog="true"');
    expect(markup).toContain('data-link-kind="logistics"');
    expect(markup).toContain("新建物流干线 · 源矿点 A");
    expect(markup).toContain('data-link-tier="1"');
    expect(markup).toMatch(/data-link-tier="1" [^>]*>物流干线 Mk\.I · 120/);
    expect(markup).toMatch(/data-link-tier="2" disabled=""/);
    expect(markup).toContain('title="未解锁：需工业计划「武陵工业·二期」"');
    expect(markup).toMatch(/data-link-tier="3" disabled=""/);
    expect(markup).toContain('data-link-gate="' + gateId + '"');
    expect(markup).toContain("接入港 #1（空闲）");
    expect(markup).toContain("容量：120 件/分钟");
    expect(markup).toContain("距离：17.09 格");
    expect(markup).toContain("预计在途 ≈ 1.82 秒");
    expect(markup).toContain('data-link-cost="true"');
    expect(markup).toContain("紫晶零件 ×20");
    expect(markup).toContain("现有 100");
    expect(markup).not.toContain('data-link-reason="true"');
    expect(markup).toMatch(/data-link-confirm="true" [^>]*>确认建立/);
    expect(markup).not.toMatch(/data-link-confirm="true" disabled=""/);
  });

  it("RegionLinkDialog：无空闲接入港 → 引导前往主基地；材料不足 → 原因与禁用确认", () => {
    const noGate = rig({ extractor: true, links: false, gate: false });
    const noGateMarkup = renderToStaticMarkup(
      <RegionLinkDialog state={noGate} kind="logistics" siteId="res_originium_1" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(noGateMarkup).toContain('data-link-no-free-gate="true"');
    expect(noGateMarkup).toContain("主基地没有空闲的接入港");
    expect(noGateMarkup).toContain('data-link-go-base="true"');
    expect(noGateMarkup).toContain("前往主基地");
    expect(noGateMarkup).toContain('data-link-reason="true"');
    expect(noGateMarkup).toContain("请选择基地端的空闲接入港");
    expect(noGateMarkup).toMatch(/data-link-confirm="true" disabled=""/);

    const poor = rig({ rich: false, extractor: true, links: false });
    const poorMarkup = renderToStaticMarkup(
      <RegionLinkDialog state={poor} kind="logistics" siteId="res_originium_1" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(poorMarkup).toContain("紫晶零件 ×20");
    expect(poorMarkup).toContain("缺 20");
    expect(poorMarkup).toContain("材料不足：紫晶零件 缺 20");
    expect(poorMarkup).toMatch(/data-link-confirm="true" disabled=""/);
    // 已绑定的接入港按钮禁用
    const bound = rig({ extractor: true, links: true });
    const boundMarkup = renderToStaticMarkup(
      <RegionLinkDialog state={bound} kind="logistics" siteId="res_originium_1" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(boundMarkup).toContain('data-link-no-free-gate="true"');
  });

  it("RegionLinkDialog：电力线（基地 → 资源点）显示 100 kW 与铁制零件成本", () => {
    const state = rig({ extractor: true, links: false });
    const markup = renderToStaticMarkup(
      <RegionLinkDialog state={state} kind="power" siteId="res_originium_1" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-link-kind="power"');
    expect(markup).toContain("新建电力线 · 源矿点 A");
    expect(markup).toContain("容量：100 kW");
    expect(markup).toContain("铁制零件 ×10");
    expect(markup).not.toContain("data-link-gate=");
    expect(markup).not.toContain('data-link-no-free-gate="true"');
    expect(markup).not.toContain('data-link-reason="true"');
  });

  it("GateInspector：空缓冲显示（空）与未绑定提示；有缓冲与绑定后显示物品/链接描述", () => {
    const state = rig({ extractor: false, links: false });
    const emptyMarkup = renderToStaticMarkup(
      <GateInspector state={state} entity={gateOf(state)} />,
    );
    expect(emptyMarkup).toContain('data-eforge-gate-inspector="true"');
    expect(emptyMarkup).toContain("输出口 <strong>4</strong>");
    expect(emptyMarkup).toContain("输入口 <strong>2</strong>");
    expect(emptyMarkup).toContain("入港缓冲 <strong>0</strong>/4 槽");
    expect(emptyMarkup).toContain("（空）");
    expect(emptyMarkup).toContain("未绑定入港干线");

    const bound = rig({ extractor: true, links: true });
    const gate = gateOf(bound);
    const loaded: FactoryEntity = { ...gate, outputs: { ef_originium_ore: 12, ef_amethyst_ore: 3 } as FactoryEntity["outputs"] };
    const boundState: GameState = { ...bound, entities: bound.entities.map((entity) => entity.id === gate.id ? loaded : entity) };
    const markup = renderToStaticMarkup(
      <GateInspector state={boundState} entity={loaded} />,
    );
    expect(markup).toContain("入港缓冲 <strong>2</strong>/4 槽");
    expect(markup).toContain('data-gate-buffer-item="ef_amethyst_ore"');
    expect(markup).toContain("紫晶矿 ×3/50");
    expect(markup).toContain('data-gate-buffer-item="ef_originium_ore"');
    expect(markup).toContain("源矿 ×12/50");
    expect(markup).toContain("入港干线：源矿点 A → 主基地（物流 · 源矿）");
  });

  it("EforgeHud：选中接入港时渲染 GateInspector；提供区域图入口按钮", () => {
    const state = rig({ extractor: false, links: false });
    const markup = renderToStaticMarkup(
      <EforgeHud
        state={state}
        onSwitchBase={() => {}}
        selectedEntityId={gateOf(state).id}
        onToggleEntity={() => {}}
        onOpenRegion={() => {}}
      />,
    );
    expect(markup).toContain('data-eforge-gate-inspector="true"');
    expect(markup).not.toContain('data-eforge-selected-readout="true"');
    expect(markup).toContain('data-eforge-open-region="true"');
    expect(markup).toContain("区域图 (M)");
    // 未提供 onOpenRegion 时不渲染按钮
    const without = renderToStaticMarkup(<EforgeHud state={state} onSwitchBase={() => {}} />);
    expect(without).not.toContain('data-eforge-open-region="true"');
  });

  it("RegionMapView：SSR 输出顶部栏（128×80 格 / BaseSwitcher / 返回按钮）、画布、图例、提示与告警列表", () => {
    const state = rig({ extractor: true, links: true, rich: true });
    const markup = renderToStaticMarkup(
      <RegionMapView state={state} onClose={() => {}} onEnterBase={() => {}} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-eforge-region-view="true"');
    expect(markup).toContain('data-eforge-region-header="true"');
    expect(markup).toContain("有限二维平面 · 128×80 格");
    expect(markup).toContain('data-region-tab="region"');
    expect(markup).toContain('data-eforge-base-switcher="true"');
    expect(markup).toContain('data-region-close="true"');
    expect(markup).toContain("返回基地 (M)");
    expect(markup).toContain('data-eforge-region-canvas="true"');
    expect(markup).toContain('data-eforge-region-legend="true"');
    expect(markup).toContain("缩放 100%");
    expect(markup).toContain("物流干线");
    expect(markup).toContain("电力线");
    expect(markup).toContain('data-region-hint="true"');
    expect(markup).toContain("点击区域图上的节点查看详情");
    // 该状态电力线供电 100%：不应出现“未通电”告警；但唯一接入港已被绑定，应有“无空闲接入港”告警
    expect(markup).not.toContain('data-region-alert="extractor_no_power"');
    expect(markup).toContain('data-eforge-region-alerts="true"');
    expect(markup).toContain('data-region-alert="no_free_gate"');

    // 拔掉电力线：出现“未通电”告警
    const dark = rig({ extractor: true, links: false });
    const darkMarkup = renderToStaticMarkup(
      <RegionMapView state={dark} onClose={() => {}} onEnterBase={() => {}} onCommit={() => {}} />,
    );
    expect(darkMarkup).toContain('data-eforge-region-alerts="true"');
    expect(darkMarkup).toContain('data-region-alert="extractor_no_power"');
    expect(darkMarkup).toContain("未通电");
  });
});

describe("M3 追加 · 野采点与生物聚集区 UI（ForagePanel / RegionSitePanel / RegionLinkDialog / GateInspector / RegionMapView）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("ForagePanel：按 4 组列出 20 品种与 56 点；顶部计数、全部采集按钮、展开点位、采后倒计时与满仓禁用", () => {
    const state = createEforgeInitialState();
    const markup = renderToStaticMarkup(
      <ForagePanel state={state} onClose={() => {}} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-forage-panel="true"');
    expect(markup).toContain("野采点（56/56 可采）");
    expect(markup).toContain("收纳基地：主基地仓库");
    expect(markup).toContain('data-forage-totals="true"');
    expect(markup).toContain("可采 26");
    expect(markup).toContain("再生中 0");
    expect(markup).toContain("未解锁 30");
    for (const group of ["valley", "wuling", "wild", "variant"]) {
      expect(markup).toContain(`data-forage-group="${group}"`);
    }
    expect(markup).toContain("谷地（24/24）");
    expect(markup).toContain("武陵（12/12）");
    expect(markup).toContain("野外（12/12）");
    expect(markup).toContain("变种（8/8）");
    expect(markup).toContain('data-forage-species="moss"');
    expect(markup).toContain('data-forage-ready="4"');
    expect(markup).toContain('data-forage-total="4"');
    expect(markup).toContain('data-forage-unlocked="true"');
    expect(markup).toContain("每次 ×2");
    expect(markup).toContain("再生 10:00");
    expect(markup).toContain('data-forage-species="sp1"');
    expect(markup).toContain('data-forage-unlocked="false"');
    expect(markup).toContain("需工业计划「武陵工业·一期」");
    expect(markup).toContain("需工业计划「种植技术」");
    expect(markup).toContain('data-forage-close="true"');
    expect(markup).toMatch(/data-forage-harvest-all="true" [^>]*>全部采集（→ 主基地）/);
    expect(markup).not.toMatch(/data-forage-harvest-all="true" disabled=""/);
    // 未展开任何品种：不渲染点位列表
    expect(markup).not.toContain('data-forage-spot="forage_03"');

    // focusSpecies="moss" → 展开荞花 4 个点，可逐个采集（全部就绪）
    const focused = renderToStaticMarkup(
      <ForagePanel state={state} focusSpecies="moss" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(focused).toContain('data-forage-spots="moss"');
    expect(focused).toContain('data-forage-spot="forage_03"');
    expect(focused).toContain('data-forage-spot-ready="true"');
    expect(focused).toContain('data-forage-spot-regrow="0"');
    expect(focused).toContain('data-forage-harvest="forage_03"');
    expect(focused).toContain("采集 ×2");
    // 未解锁品种展开后显示锁定原因、不显示采集按钮
    const lockedFocused = renderToStaticMarkup(
      <ForagePanel state={state} focusSpecies="sp1" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(lockedFocused).toContain('data-forage-spots="sp1"');
    expect(lockedFocused).toContain('data-forage-spot="forage_30"');
    expect(lockedFocused).toContain("需工业计划「武陵工业·一期」");
    expect(lockedFocused).not.toContain('data-forage-harvest="forage_30"');

    // 采掉 forage_03 → 标题 55/56、该点变倒计时（600 步 → 10:00），不再显示采集按钮
    const harvested = expectOk(harvestForageSpot(state, "forage_03"));
    const after = renderToStaticMarkup(
      <ForagePanel state={harvested.state} focusSpecies="moss" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(after).toContain("野采点（55/56 可采）");
    expect(after).toContain("可采 25");
    expect(after).toContain("再生中 1");
    expect(after).toContain("下次成熟 10:00");
    expect(after).toContain('data-forage-spot="forage_03"');
    expect(after).toContain('data-forage-spot-ready="false"');
    expect(after).toContain('data-forage-spot-regrow="600"');
    expect(after).toContain("再生中 10:00");
    expect(after).toContain("下次 10:00");
    expect(after).not.toContain('data-forage-harvest="forage_03"');
    expect(after).toContain('data-forage-harvest="forage_10"'); // 同品种其它点仍可采

    // 全部采完（全科技）→ 0/56 可采、全部采集按钮禁用
    const allState = withTechs(state, ["ef_t_wuling1", "ef_t_plant"]);
    const allDone = harvestAllReadyForage(allState);
    expect(allDone.harvested).toHaveLength(56);
    const doneMarkup = renderToStaticMarkup(
      <ForagePanel state={allDone.state} onClose={() => {}} onCommit={() => {}} />,
    );
    expect(doneMarkup).toContain("野采点（0/56 可采）");
    expect(doneMarkup).toContain("可采 0");
    expect(doneMarkup).toContain("再生中 56");
    expect(doneMarkup).toMatch(/data-forage-harvest-all="true" disabled=""/);

    // 收纳基地：解锁 2 槽 → 可选前哨一号；未解锁时回退为主基地
    const twoSlots = withBaseSlots(state, 2);
    const verdantMarkup = renderToStaticMarkup(
      <ForagePanel state={twoSlots} storageSlot="verdant" onClose={() => {}} onCommit={() => {}} onSelectStorage={() => {}} />,
    );
    expect(verdantMarkup).toContain("收纳基地：前哨一号仓库");
    expect(verdantMarkup).toContain("全部采集（→ 前哨一号）");
    expect(verdantMarkup).toContain("收纳基地可在区域图顶栏切换。");
    const lockedFallback = renderToStaticMarkup(
      <ForagePanel state={state} storageSlot="verdant" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(lockedFallback).toContain("收纳基地：主基地仓库");
    expect(lockedFallback).toContain("全部采集（→ 主基地）");
  });

  it("RegionSitePanel：生物聚集区显示描述、掉落表比例/期望/缓冲、候选收集器；锁定聚集区只显示原因", () => {
    // 未建收集器：掉落表 + 候选生物收集器（可建造）
    const bare = creatureRig({ extractor: false });
    const bareReadout = getEforgeRegionNodeReadout(bare, "eco_fang")!;
    const bareMarkup = renderToStaticMarkup(
      <RegionSitePanel state={bare} readout={bareReadout} onCommit={() => {}} />,
    );
    expect(bareMarkup).toContain('data-region-node-id="eco_fang"');
    expect(bareMarkup).toContain("生物聚集区");
    expect(bareMarkup).toContain("生态：兽群");
    expect(bareMarkup).toContain('data-creature-description="true"');
    expect(bareMarkup).toContain("牙兽与掠食者游荡的谷地栖地");
    expect(bareMarkup).toContain('data-creature-table="true"');
    expect(bareMarkup).toContain("12 件/分 · 按掉落表比例（每 5 秒 1 格、20 格循环）");
    expect(bareMarkup).toContain('data-creature-drop="ef_drop_dog_1"');
    expect(bareMarkup).toContain('data-creature-drop="ef_drop_erhound_1"');
    expect(bareMarkup).toContain('data-creature-drop="ef_drop_firebat_1"');
    expect(bareMarkup).toContain("60%");
    expect(bareMarkup).toContain("30%");
    expect(bareMarkup).toContain("10%");
    expect(bareMarkup).toContain("期望 0.0/min"); // 未建收集器 → 期望速率为 0
    expect(bareMarkup).toContain("缓冲 0/50");
    expect(bareMarkup).toContain('data-drop-current-slot="true"');
    expect(bareMarkup).toContain('data-creature-slot="true"');
    expect(bareMarkup).toContain("尚未建造生物收集器");
    expect(bareMarkup).toContain('data-extractor-candidate="ef_bio_collector"');
    expect(bareMarkup).toContain("12 件/分 · 按掉落表比例 · 10 kW");
    expect(bareMarkup).toContain('data-extractor-build="ef_bio_collector"');
    expect(bareMarkup).toContain("铁制零件×8");
    expect(bareMarkup).toContain("紫晶零件×8");
    expect(bareMarkup).not.toContain("材料不足");

    // 已建收集器 + 电力线 + 兽肉干线
    const built = creatureRig({ links: ["ef_drop_dog_1"] });
    const builtReadout = getEforgeRegionNodeReadout(built, "eco_fang")!;
    const builtMarkup = renderToStaticMarkup(
      <RegionSitePanel state={built} readout={builtReadout} onCommit={() => {}} />,
    );
    expect(builtMarkup).toContain('data-extractor-section="true"');
    expect(builtMarkup).toContain('data-extractor-status="running"');
    expect(builtMarkup).toContain("生物收集器");
    expect(builtMarkup).toContain("运转中");
    expect(builtMarkup).toContain("当前物品 兽肉");
    expect(builtMarkup).toContain("供电 100%");
    expect(builtMarkup).toContain("产出 12.0/12.0 件/分");
    expect(builtMarkup).toContain("模块 关");
    expect(builtMarkup).toContain("掉落表缓冲合计 0/1000");
    expect(builtMarkup).toContain("当前槽位 1/20 · 当前物品 兽肉");
    expect(builtMarkup).toContain("期望 7.2/min");
    expect(builtMarkup).toContain("期望 3.6/min");
    expect(builtMarkup).toContain("期望 1.2/min");
    expect(builtMarkup).toContain('data-creature-buffer-total="0"');
    expect(builtMarkup).toContain('data-extractor-progress="');
    expect(builtMarkup).toContain('data-extractor-toggle="true"');
    expect(builtMarkup).toMatch(/data-extractor-toggle="true"[^>]*>停用收集器/);
    expect(builtMarkup).toContain('data-extractor-replace="true"');
    expect(builtMarkup).toContain('data-extractor-module-toggle="true"');
    expect(builtMarkup).toContain("电驱模块：关");
    expect(builtMarkup).toContain('data-extractor-remove="true"');
    expect(builtMarkup).toContain('data-region-logistics-link="link_2"');
    expect(builtMarkup).toContain('data-link-item="ef_drop_dog_1"');
    expect(builtMarkup).toContain("兽肉");
    expect(builtMarkup).not.toContain('data-extractor-candidate="ef_bio_collector"');

    // 有收集器 + 电力线但无物流干线 → no_link 与提示文案
    const noLink = creatureRig({ links: [] });
    const noLinkReadout = getEforgeRegionNodeReadout(noLink, "eco_fang")!;
    const noLinkMarkup = renderToStaticMarkup(
      <RegionSitePanel state={noLink} readout={noLinkReadout} onCommit={() => {}} />,
    );
    expect(noLinkMarkup).toContain('data-extractor-status="no_link"');
    expect(noLinkMarkup).toContain("未接物流干线");
    expect(noLinkMarkup).toContain("尚未建立物流干线（收集器已建好，但没有物流干线：从该聚集区拉一条干线到基地接入港）。");

    // 锁定聚集区（eco_ink 需阵列工业）：只显示锁定原因，无掉落表 / 采集站区
    const lockedReadout = getEforgeRegionNodeReadout(bare, "eco_ink")!;
    const lockedMarkup = renderToStaticMarkup(
      <RegionSitePanel state={bare} readout={lockedReadout} onCommit={() => {}} />,
    );
    expect(lockedMarkup).toContain('data-region-lock-reason="true"');
    expect(lockedMarkup).toContain("未解锁：需工业计划「阵列工业」");
    expect(lockedMarkup).not.toContain('data-creature-table="true"');
    expect(lockedMarkup).not.toContain('data-extractor-section="true"');
  });

  it("RegionLinkDialog：生物聚集区物流干线提供掉落表物品下拉（带缓冲与期望速率）", () => {
    const state = creatureRig({ links: [] });
    const markup = renderToStaticMarkup(
      <RegionLinkDialog state={state} kind="logistics" siteId="eco_fang" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-region-link-dialog="true"');
    expect(markup).toContain("新建物流干线 · 牙兽群栖地");
    expect(markup).toContain('data-link-item-picker="true"');
    expect(markup).toContain('data-link-item-select="true"');
    expect(markup).toContain("兽肉（缓冲 0/50 · 期望 7.2/min）");
    expect(markup).toContain("刺鼻干肉（缓冲 0/50 · 期望 3.6/min）");
    expect(markup).toContain("异色油脂（缓冲 0/50 · 期望 1.2/min）");
    expect(markup).toContain("容量：120 件/分钟");
    expect(markup).not.toContain('data-link-no-free-gate="true"');
    expect(markup).not.toContain('data-link-reason="true"');
    expect(markup).not.toMatch(/data-link-confirm="true" disabled=""/);

    // 已建兽肉干线后：另一条干线仍可选物品（缓冲合计按该物品）；电力线不出现物品下拉
    const powerMarkup = renderToStaticMarkup(
      <RegionLinkDialog state={state} kind="power" siteId="eco_fang" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(powerMarkup).not.toContain('data-link-item-picker="true"');
    expect(powerMarkup).toContain("新建电力线 · 牙兽群栖地");
  });

  it("GateInspector：生物聚集区物流干线显示「物流 · 生物聚集区 · 物品」", () => {
    const state = creatureRig({ links: ["ef_drop_dog_1"] });
    const gate = gateOf(state);
    const markup = renderToStaticMarkup(<GateInspector state={state} entity={gate} />);
    expect(markup).toContain("入港干线：牙兽群栖地 → 主基地（物流 · 生物聚集区 · 兽肉）");
  });

  it("RegionMapView：顶栏收纳基地下拉（仅已解锁）、野采计数按钮、图例与野采/聚集区告警、提示文案", () => {
    const state = rig({ extractor: true, links: true, rich: true });
    const markup = renderToStaticMarkup(
      <RegionMapView state={state} onClose={() => {}} onEnterBase={() => {}} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-region-storage="true"');
    expect(markup).toContain('data-region-storage-select="true"');
    expect(markup).toContain('<option value="home"');
    expect(markup).toContain(">主基地</option>");
    expect(markup).not.toContain('<option value="verdant"');
    expect(markup).toContain('data-region-forage-toggle="true"');
    expect(markup).toContain("野采 56/56");
    expect(markup).toContain("野采点（亮=可采）");
    expect(markup).toContain("生物聚集区");
    expect(markup).toContain("生物聚集区：建造生物收集器");
    expect(markup).toContain("点击野采点采集");
    expect(markup).toContain('data-region-alert="forage_ready"');
    expect(markup).toContain("野采点有 26 处已成熟，可在区域图采集。");

    // 采掉 1 个荞花点 → 顶栏 55/56，告警 25 处
    const harvested = expectOk(harvestForageSpot(state, "forage_03"));
    const afterMarkup = renderToStaticMarkup(
      <RegionMapView state={harvested.state} onClose={() => {}} onEnterBase={() => {}} onCommit={() => {}} />,
    );
    expect(afterMarkup).toContain("野采 55/56");
    expect(afterMarkup).toContain("野采点有 25 处已成熟，可在区域图采集。");

    // 解锁 2 槽 → 收纳下拉出现前哨一号
    const twoSlots = withBaseSlots(state, 2);
    const twoMarkup = renderToStaticMarkup(
      <RegionMapView state={twoSlots} onClose={() => {}} onEnterBase={() => {}} onCommit={() => {}} />,
    );
    expect(twoMarkup).toContain('<option value="verdant"');
    expect(twoMarkup).toContain(">前哨一号</option>");
    expect(twoMarkup).toContain('<option value="home"');
  });
});

describe("M8 · 地热并网与多基地 UI（RegionSitePanel / RegionLinkDialog / GateInspector / BaseSwitcher）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  function geoRig(linked = true): GameState {
    let state = createEforgeInitialState();
    state = withTray(state, { ef_iron_part: 200, ef_amethyst_part: 200, ef_crystal_shell: 100 });
    state = withTechs(state, ["ef_t_power2"]);
    state = place(state, "ef_core", 0, 0);
    state = placeExtractor(state, "geo_1", "ef_geothermal");
    if (linked) {
      state = createRegionLink(state, {
        kind: "power",
        tier: 2,
        from: { kind: "base", slot: "home" },
        to: { kind: "site", siteId: "geo_1" },
      });
    }
    return state;
  }

  it("RegionSitePanel：地热发电站显示并网注入读数（未接电力线 0/300，并网后 300/300 并网中）", () => {
    const unlinked = geoRig(false);
    const unlinkedReadout = getEforgeRegionNodeReadout(unlinked, "geo_1")!;
    expect(unlinkedReadout.extractor!.status).toBe("idle");
    const unlinkedMarkup = renderToStaticMarkup(
      <RegionSitePanel state={unlinked} readout={unlinkedReadout} onCommit={() => {}} />,
    );
    expect(unlinkedMarkup).toContain('data-geothermal-injection="0"');
    expect(unlinkedMarkup).toContain("并网注入 0/300 kW");
    expect(unlinkedMarkup).toContain("未并网");
    expect(unlinkedMarkup).toContain('data-geothermal-note="true"');

    const linked = geoRig(true);
    const linkedReadout = getEforgeRegionNodeReadout(linked, "geo_1")!;
    expect(linkedReadout.extractor!.status).toBe("grid_tie");
    const linkedMarkup = renderToStaticMarkup(
      <RegionSitePanel state={linked} readout={linkedReadout} onCommit={() => {}} />,
    );
    expect(linkedMarkup).toContain('data-extractor-status="grid_tie"');
    expect(linkedMarkup).toContain("并网中");
    expect(linkedMarkup).toContain('data-geothermal-injection="300"');
    expect(linkedMarkup).toContain("并网注入 300/300 kW");
    expect(linkedMarkup).toContain("已并入基地电网");
    // 电力线读数：并网链接 factor 1
    expect(linkedMarkup).toContain("供电 100%");
  });

  it("RegionLinkDialog：地热口并网提示 + 解锁前哨后可选供电基地（主基地/前哨一号）", () => {
    const state = geoRig(false);
    const markup = renderToStaticMarkup(
      <RegionLinkDialog state={state} kind="power" siteId="geo_1" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-link-geothermal-note="true"');
    expect(markup).toContain("地热口并网");
    expect(markup).toContain("min(300 kW, 档位容量)");
    // 单基地时不出现基地选择器
    expect(markup).not.toContain('data-link-base-picker="true"');

    const two = withBaseSlots(withTechs(state, ["ef_t_power2"]), 2);
    const twoMarkup = renderToStaticMarkup(
      <RegionLinkDialog state={two} kind="power" siteId="geo_1" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(twoMarkup).toContain('data-link-base-picker="true"');
    expect(twoMarkup).toContain('data-link-base-slot="home"');
    expect(twoMarkup).toContain('data-link-base-slot="verdant"');
    expect(twoMarkup).toContain("前哨一号");
  });

  it("GateInspector：基地端链接描述改用基地槽位名（前哨一号）；主基地保持「主基地」", () => {
    let state = withBaseSlots(withTray(createEforgeInitialState(), { ef_iron_part: 200, ef_amethyst_part: 200, ef_crystal_shell: 100 }), 2);
    state = withTechs(state, ["ef_t_power2"]);
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    const gateId = gateOf(state).id;
    state = placeExtractor(state, "res_originium_1", "ef_miner");
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId: "res_originium_1" },
      to: { kind: "base", slot: "home", gateId },
      itemId: "ef_originium_ore",
    });
    const markup = renderToStaticMarkup(<GateInspector state={state} entity={gateOf(state)} />);
    expect(markup).toContain("入港干线：源矿点 A → 主基地（物流 · 源矿）");

    // 切换到前哨一号：放置核心 + 接入港，造基地端链接后描述显示「前哨一号」而不是 base_verdant
    let outpost = setActivePlanet(state, "verdant");
    outpost = place(outpost, "ef_core", 0, 0);
    outpost = place(outpost, "ef_gate", 300, 0);
    outpost = setActivePlanet(outpost, "home");
    // 直接构造一条指向前哨一号的物流链接（占前哨一号的接入港）
    const outpostGate = outpost.entities.find((entity) => entity.planetId === "verdant" && String(entity.buildingId) === "ef_gate")!;
    outpost = {
      ...outpost,
      eforge: {
        ...outpost.eforge!,
        region: {
          ...outpost.eforge!.region,
          links: [
            ...outpost.eforge!.region.links,
            {
              id: "link_99",
              kind: "logistics",
              tier: 1,
              enabled: true,
              from: { kind: "site", siteId: "res_amethyst_1" },
              to: { kind: "base", slot: "verdant", gateId: outpostGate.id },
              itemId: "ef_amethyst_ore",
              acc: 0,
            },
          ],
        },
      },
      entities: outpost.entities.map((entity) => entity.id === outpostGate.id ? { ...entity, inLinkId: "link_99" } : entity),
    };
    const outpostGateLoaded = outpost.entities.find((entity) => entity.id === outpostGate.id)!;
    const outpostMarkup = renderToStaticMarkup(<GateInspector state={outpost} entity={outpostGateLoaded} />);
    expect(outpostMarkup).toContain("入港干线：紫晶矿点 A → 前哨一号（物流 · 紫晶矿）");
    expect(outpostMarkup).not.toContain("base_verdant");
  });
});

describe("M8 · 基地↔基地链接 UI（RegionLinkDialog / RegionSitePanel / GateInspector）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  function twoBaseRig(): { state: GameState; homeGateId: string; verdantGateId: string } {
    let state = withBaseSlots(withTray(createEforgeInitialState(), {
      ef_iron_part: 200, ef_amethyst_part: 200, ef_crystal_shell: 100,
    }), 2);
    state = withTechs(state, ["ef_t_power2"]);
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    const homeGateId = gateOf(state).id;
    state = setActivePlanet(state, "verdant");
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    state = setActivePlanet(state, "home");
    const verdantGateId = state.entities.find((entity) =>
      entity.planetId === "verdant" && String(entity.buildingId) === "ef_gate")!.id;
    return { state, homeGateId, verdantGateId };
  }

  it("RegionLinkDialog（基地↔基地物流）：两端基地/gate/物品选择；无空闲 gate 跳转；确认后绑定两端 gate", () => {
    const { state, homeGateId, verdantGateId } = twoBaseRig();
    const markup = renderToStaticMarkup(
      <RegionLinkDialog state={state} kind="logistics" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-link-mode="base-base"');
    expect(markup).toContain('data-link-source-base="true"');
    expect(markup).toContain('data-link-target-base="true"');
    expect(markup).toContain('data-link-source-slot="home"');
    expect(markup).toContain('data-link-target-slot="verdant"');
    expect(markup).toContain('data-link-item-picker="true"');
    expect(markup).toContain(`data-link-source-gate="${homeGateId}"`);
    expect(markup).toContain(`data-link-target-gate="${verdantGateId}"`);
    expect(markup).toContain("出港缓冲（1 槽 ≤ 50）");
    // 不再是 site↔base 的「基地端接入港」按钮组
    expect(markup).not.toContain('data-link-gate="');

    // 确认建立：两端 gate 绑定（源 outLinkId / 目标 inLinkId）
    const created = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "base", slot: "home", gateId: homeGateId },
      to: { kind: "base", slot: "verdant", gateId: verdantGateId },
      itemId: "ef_iron_part",
    });
    const link = created.eforge!.region.links.find((entry) => entry.from.kind === "base" && entry.to.kind === "base")!;
    expect(created.entities.find((entity) => entity.id === homeGateId)!.outLinkId).toBe(link.id);
    expect(created.entities.find((entity) => entity.id === verdantGateId)!.inLinkId).toBe(link.id);

    // 源基地已无空闲 gate → 显示无空闲 gate 提示与跳转按钮
    const noFree = renderToStaticMarkup(
      <RegionLinkDialog state={created} kind="logistics" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(noFree).toContain('data-link-no-free-gate="true"');
    expect(noFree).toContain('data-link-no-free-gate-side="source"');
    expect(noFree).toContain('data-link-go-base="true"');
    expect(noFree).toContain("前往主基地");
    expect(noFree).toContain("主基地没有空闲的接入港");
  });

  it("RegionLinkDialog（基地↔基地电力）：不占 gate、仅两端基地选择、显示口径说明", () => {
    const { state } = twoBaseRig();
    const markup = renderToStaticMarkup(
      <RegionLinkDialog state={state} kind="power" onClose={() => {}} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-link-mode="base-base"');
    expect(markup).toContain('data-link-base-power-note="true"');
    expect(markup).not.toContain("data-link-item-picker");
    expect(markup).not.toContain("data-link-gate=");
    expect(markup).toContain("基地↔基地电力线不占接入港");
  });

  it("RegionSitePanel：基地节点提供基地间调拨/送电入口与基地间链接读数；GateInspector 显示出港缓冲", () => {
    const { state, homeGateId, verdantGateId } = twoBaseRig();
    let linked = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "base", slot: "home", gateId: homeGateId },
      to: { kind: "base", slot: "verdant", gateId: verdantGateId },
      itemId: "ef_iron_part",
    });
    // 出港缓冲放 40 件精炼中间体
    linked = {
      ...linked,
      entities: linked.entities.map((entity) =>
        entity.id === homeGateId ? { ...entity, inputs: { ...entity.inputs, ef_iron_part: 40 } as FactoryEntity["inputs"] } : entity),
    };
    const homeReadout = getEforgeRegionReadModel(linked).bases.find((base) => base.slot === "home")!;
    const markup = renderToStaticMarkup(
      <RegionSitePanel state={linked} readout={getEforgeRegionNodeReadout(linked, "base_home")!} baseReadout={homeReadout} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-base-open-link="true"');
    expect(markup).toContain("基地间调拨");
    expect(markup).toContain('data-base-open-power-link="true"');
    expect(markup).toContain("向其它基地送电");
    expect(markup).toContain('data-base-links="1"');
    expect(markup).toContain('data-base-link-kind="logistics"');
    expect(markup).toContain('data-gate-out-buffer="' + homeGateId + '"');
    expect(markup).toContain("出港 40 件");

    // GateInspector 显示出港缓冲（1 槽 ≤50）
    const gateMarkup = renderToStaticMarkup(<GateInspector state={linked} entity={linked.entities.find((entity) => entity.id === homeGateId)!} />);
    expect(gateMarkup).toContain('data-gate-out-buffer="true"');
    expect(gateMarkup).toContain('data-gate-out-buffer-summary="true"');
    expect(gateMarkup).toContain("出港干线：");
    expect(gateMarkup).toContain('data-gate-out-buffer-item="ef_iron_part"');
    expect(gateMarkup).toContain("40/50");
  });
});

describe("M8 · 电驱模块 UI（RegionSitePanel 开关泛化到所有 moduleAllowed 采集站）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  /** 源矿点 A 电驱矿机 + 主基地核心/接入港 + 物流/电力线；可选电驱解锁方式。 */
  function minerRig(options: { tech?: boolean; driveModule?: boolean } = {}): GameState {
    let state = createEforgeInitialState();
    if (options.tech) state = withTechs(state, ["ef_t_module"]);
    if (options.driveModule) state = { ...state, eforge: { ...state.eforge!, modules: { ...state.eforge!.modules, drive_module: true } } };
    state = withTray(state, { ef_iron_part: 100, ef_amethyst_part: 100, ef_crystal_shell: 100 });
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_gate", 300, 0);
    const gateId = gateOf(state).id;
    state = placeExtractor(state, "res_originium_1", "ef_miner");
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId: "res_originium_1" },
      to: { kind: "base", slot: "home", gateId },
      itemId: "ef_originium_ore",
    });
    state = createRegionLink(state, { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId: "res_originium_1" } });
    return state;
  }

  it("非生物采集站（电驱矿机）也渲染电驱模块开关与读数行；科技解锁后按钮可用", () => {
    const unlocked = minerRig({ tech: true });
    const readout = getEforgeRegionNodeReadout(unlocked, "res_originium_1")!;
    const markup = renderToStaticMarkup(
      <RegionSitePanel state={unlocked} readout={readout} onCommit={() => {}} />,
    );
    expect(markup).toContain('data-extractor-module-toggle="true"');
    expect(markup).toContain('data-extractor-module-on="false"');
    expect(markup).toContain("电驱模块：关");
    // 读数行也带模块状态（原先仅生物收集器有）
    expect(markup).toContain('data-extractor-module-readout="off"');
    expect(markup).toContain("模块 关");
    // 已解锁 → 无锁定标记、无锁定文案
    expect(markup).not.toContain('data-extractor-module-locked="true"');
    expect(markup).not.toContain('data-extractor-module-lock-reason="true"');
  });

  it("未解锁时按钮禁用并显示锁定原因；据点商店购买 drive_module 也能解锁", () => {
    const locked = minerRig();
    const lockedReadout = getEforgeRegionNodeReadout(locked, "res_originium_1")!;
    const lockedMarkup = renderToStaticMarkup(
      <RegionSitePanel state={locked} readout={lockedReadout} onCommit={() => {}} />,
    );
    expect(lockedMarkup).toContain('data-extractor-module-locked="true"');
    expect(lockedMarkup).toContain('data-extractor-module-lock-reason="true"');
    expect(lockedMarkup).toContain("未解锁：需工业计划「电驱模块」或据点商店购买电驱模块");
    expect(lockedMarkup).toMatch(/data-extractor-module-toggle="true"[^>]*disabled/);

    // 商店模块（无科技）→ 解锁
    const byShop = minerRig({ driveModule: true });
    const shopReadout = getEforgeRegionNodeReadout(byShop, "res_originium_1")!;
    const shopMarkup = renderToStaticMarkup(
      <RegionSitePanel state={byShop} readout={shopReadout} onCommit={() => {}} />,
    );
    expect(shopMarkup).not.toContain('data-extractor-module-locked="true"');
    expect(shopMarkup).not.toContain('data-extractor-module-lock-reason="true"');
  });

  it("开启后读数行显示「模块 开（×1.5）」；不支持模块的采集站（水泵）不渲染开关", () => {
    const on = setExtractorModule(minerRig({ tech: true }), "res_originium_1", true);
    const onReadout = getEforgeRegionNodeReadout(on, "res_originium_1")!;
    const onMarkup = renderToStaticMarkup(
      <RegionSitePanel state={on} readout={onReadout} onCommit={() => {}} />,
    );
    expect(onMarkup).toContain('data-extractor-module-on="true"');
    expect(onMarkup).toContain("电驱模块：开");
    expect(onMarkup).toContain('data-extractor-module-readout="on"');
    expect(onMarkup).toContain("模块 开（×1.5）");

    // 水泵 moduleAllowed = false
    let pumpState = withTechs(createEforgeInitialState(), ["ef_t_module"]);
    pumpState = withTray(pumpState, { ef_iron_part: 200, ef_amethyst_part: 200, ef_crystal_shell: 100 });
    pumpState = place(pumpState, "ef_core", 0, 0);
    pumpState = place(pumpState, "ef_gate", 300, 0);
    pumpState = placeExtractor(pumpState, "res_water_1", "ef_pump");
    const pumpReadout = getEforgeRegionNodeReadout(pumpState, "res_water_1")!;
    const pumpMarkup = renderToStaticMarkup(
      <RegionSitePanel state={pumpState} readout={pumpReadout} onCommit={() => {}} />,
    );
    expect(pumpMarkup).not.toContain('data-extractor-module-toggle="true"');
    expect(pumpMarkup).not.toContain('data-extractor-module-readout=');
  });
});
