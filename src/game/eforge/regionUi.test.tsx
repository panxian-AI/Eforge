import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { GateInspector } from "../../components/eforge/GateInspector";
import { EforgeHud } from "../../components/eforge/EforgeHud";
import { RegionLinkDialog } from "../../components/eforge/RegionLinkDialog";
import { RegionMapView } from "../../components/eforge/RegionMapView";
import { RegionSitePanel } from "../../components/eforge/RegionSitePanel";
import { placeBuilding } from "../engine";
import { getEforgeRegionReadModel, getEforgeRegionNodeReadout } from "./regionReadModel";
import { createRegionLink, placeExtractor } from "./region";
import type { BuildingId, FactoryEntity, GameState } from "../types";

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
    expect(outpostMarkup).toContain("后续里程碑开放");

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
