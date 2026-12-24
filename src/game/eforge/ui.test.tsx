import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { BaseSwitcher } from "../../components/eforge/BaseSwitcher";
import { EforgeHud } from "../../components/eforge/EforgeHud";
import { EforgeZoneLayer } from "../../components/eforge/EforgeZoneLayer";
import { EforgeEnvironmentLayer } from "../../components/eforge/EforgeEnvironmentLayer";
import { RecipeCatalogPicker } from "../../components/CatalogPicker";
import { placeBuilding, setEntityRecipe } from "../engine";
import { getRecipe, getRecipesForBuilding } from "../content";
import { formatEnvironmentMissing, getEnvironmentRules, recipeEnvironmentBadge } from "./environment";
import type { BuildingId, GameState, RecipeId, TechId } from "../types";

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

function setInputs(state: GameState, entityId: string, inputs: Record<string, number>): GameState {
  return {
    ...state,
    entities: state.entities.map((entity) => entity.id === entityId ? { ...entity, inputs: { ...inputs } as GameState["entities"][number]["inputs"] } : entity),
  };
}

describe("M2 · 基地画布 UI 接线（BaseSwitcher / EforgeHud / EforgeZoneLayer）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("BaseSwitcher：三个基地槽位，主基地激活，前哨槽位锁定并提示“未解锁：需前哨基地”", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    const markup = renderToStaticMarkup(<BaseSwitcher state={state} onSwitch={() => {}} />);
    expect(markup).toContain('data-eforge-base-switcher="true"');
    expect(markup).toContain('data-base-slot="home"');
    expect(markup).toContain('data-base-slot="verdant"');
    expect(markup).toContain('data-base-slot="prairie"');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain("主基地");
    expect(markup).toContain("前哨一号");
    expect(markup).toContain("前哨二号");
    expect((markup.match(/data-base-locked="true"/g) ?? [])).toHaveLength(2);
    expect((markup.match(/data-base-locked="false"/g) ?? [])).toHaveLength(1);
    expect(markup).toContain('title="未解锁：需前哨基地"');
    expect(markup).toContain("未解锁：需前哨基地");

    // 解锁前哨一号后，该槽位不再锁定
    state = { ...state, eforge: { ...state.eforge!, region: { ...state.eforge!.region, unlockedBaseSlots: 2 } } };
    const unlockedMarkup = renderToStaticMarkup(<BaseSwitcher state={state} onSwitch={() => {}} />);
    expect((unlockedMarkup.match(/data-base-locked="true"/g) ?? [])).toHaveLength(1);
    expect((unlockedMarkup.match(/data-base-locked="false"/g) ?? [])).toHaveLength(2);
  });

  it("EforgeHud：电网读数（张数/发电/需求/供电%）与选中设备读数/开关按钮", () => {
    let state = withTech(createEforgeInitialState(), "ef_t_parts");
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_parts", 300, 0, 20); // 400 kW 需求 vs 200 kW 发电 → 50%
    const core = state.entities.find((entity) => String(entity.buildingId) === "ef_core")!;
    const parts = state.entities.find((entity) => String(entity.buildingId) === "ef_parts")!;
    state = setInputs(state, parts.id, { ef_amethyst_fiber: 100 });

    const hud = renderToStaticMarkup(<EforgeHud state={state} onSwitchBase={() => {}} />);
    expect(hud).toContain('data-eforge-hud="true"');
    expect(hud).toContain('data-eforge-power-readout="true"');
    expect(hud).toContain('data-power-factor="50"');
    expect(hud).toContain("<strong>200.0</strong> kW");
    expect(hud).toContain("<strong>400.0</strong> kW");
    expect(hud).toContain("供电 <strong>50%</strong>");
    expect(hud).toContain('data-eforge-base-switcher="true"');

    const selectedMachine = renderToStaticMarkup(
      <EforgeHud state={state} onSwitchBase={() => {}} selectedEntityId={parts.id} onToggleEntity={() => {}} />,
    );
    expect(selectedMachine).toContain('data-eforge-selected-readout="true"');
    expect(selectedMachine).toContain("配件机");
    expect(selectedMachine).toContain("供电 50%");
    expect(selectedMachine).toContain("优先级 2");
    expect(selectedMachine).toContain('data-eforge-entity-toggle="true"');
    expect(selectedMachine).toContain("关闭设备");

    const disabledState: GameState = {
      ...state,
      entities: state.entities.map((entity) => entity.id === parts.id ? { ...entity, eforgeEnabled: false } : entity),
    };
    const selectedDisabled = renderToStaticMarkup(
      <EforgeHud state={disabledState} onSwitchBase={() => {}} selectedEntityId={parts.id} onToggleEntity={() => {}} />,
    );
    expect(selectedDisabled).toContain("开启设备");
    expect(selectedDisabled).toContain('data-power-factor="100"');

    const selectedNode = renderToStaticMarkup(
      <EforgeHud state={state} onSwitchBase={() => {}} selectedEntityId={core.id} onToggleEntity={() => {}} />,
    );
    expect(selectedNode).toContain("协议核心");
    expect(selectedNode).toContain("电力节点 · 出力 200 kW");
    expect(selectedNode).not.toContain('data-eforge-entity-toggle="true"');
  });

  it("EforgeZoneLayer：按核心坐标绘制 70×70 格辖区框；无核心时不渲染", () => {
    const empty = renderToStaticMarkup(<EforgeZoneLayer state={{ entities: [] }} planetId="home" />);
    expect(empty).toBe("");

    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_smelter", 300, 0);
    const core = state.entities.find((entity) => String(entity.buildingId) === "ef_core")!;
    const markup = renderToStaticMarkup(<EforgeZoneLayer state={state} planetId="home" />);
    expect(markup).toContain('data-eforge-zone-layer="true"');
    expect(markup).toContain(`data-eforge-zone-core="${core.id}"`);
    expect(markup).toContain("集成核心区域 · 70×70 格");
    expect(markup).toContain("left:-2240px");
    expect(markup).toContain("top:-2240px");
    expect(markup).toContain("width:4480px");
    expect(markup).toContain("height:4480px");
    // 其它基地槽位没有辖区
    expect(renderToStaticMarkup(<EforgeZoneLayer state={state} planetId="verdant" />)).toBe("");
  });

  it("EforgeEnvironmentLayer + EforgeHud：环境层开关、活跃散布机覆盖圆、环境不足告警与红色角标", () => {
    let state = withTech(createEforgeInitialState(), "ef_t_wuling1", "ef_t_wuling2");
    state = place(state, "ef_core", 0, 0);
    state = place(state, "ef_gas_spreader", 200, 0);
    const spreader = state.entities.find((entity) => String(entity.buildingId) === "ef_gas_spreader")!;
    state = setEntityRecipe(state, spreader.id, "ef_spread_acid" as never);
    state = setInputs(state, spreader.id, { ef_gas_acid: 20 });
    state = place(state, "ef_smelter", 400, 0);
    const smelter = state.entities.find((entity) => String(entity.buildingId) === "ef_smelter")!;
    state = setEntityRecipe(state, smelter.id, "ef_smelt_burnt_copper" as never);

    // 有酸气输入的散布机视为活跃 → 覆盖圆 + 酸气 +1 标签；熔炉在覆盖内 → 无环境不足告警
    const active = renderToStaticMarkup(<EforgeEnvironmentLayer state={state} planetId="home" visible />);
    expect(active).toContain('data-eforge-environment-layer="true"');
    expect(active).toContain(`data-eforge-env-emitter="${spreader.id}"`);
    expect(active).toContain('data-active="true"');
    expect(active).toContain("酸气氛围 +1");
    expect(active).not.toContain('data-eforge-env-insufficient');
    const hudOk = renderToStaticMarkup(
      <EforgeHud state={state} onSwitchBase={() => {}} onToggleEnvironmentLayer={() => {}} environmentLayerOpen />,
    );
    expect(hudOk).toContain('data-eforge-toggle-environment-layer="true"');
    expect(hudOk).not.toContain('data-eforge-environment-alert');

    // 散布机断供 → 气氛失效 → 熔炉环境不足告警 + 红色角标
    const cut = setInputs(state, spreader.id, { ef_gas_acid: 0 });
    const inactive = renderToStaticMarkup(<EforgeEnvironmentLayer state={cut} planetId="home" visible />);
    expect(inactive).toContain('data-active="false"');
    expect(inactive).toContain(`data-eforge-env-insufficient="${smelter.id}"`);
    const hudWarn = renderToStaticMarkup(
      <EforgeHud state={cut} onSwitchBase={() => {}} onToggleEnvironmentLayer={() => {}} environmentLayerOpen />,
    );
    expect(hudWarn).toContain('data-eforge-environment-alert="1"');
    expect(hudWarn).toContain("环境不足 · 1 台");
    expect(hudWarn).toContain("需要 酸气氛围 ≥1，当前 0");
    // 开关关闭时不渲染覆盖层
    expect(renderToStaticMarkup(<EforgeEnvironmentLayer state={cut} planetId="home" visible={false} />)).toBe("");
  });

  it("配方徽标与提示文案：环境需求配方显示「需 酸气氛围 ≥1」，缺失明细为「需要 酸气氛围 ≥1，当前 0」", () => {
    const burned = getRecipe("ef_smelt_burnt_copper" as RecipeId)!;
    expect(recipeEnvironmentBadge(burned)).toBe("需 酸气氛围 ≥1");
    expect(recipeEnvironmentBadge(getRecipe("ef_oven_xiranite" as RecipeId)!)).toBeUndefined();
    const names: Record<string, string> = {};
    for (const factor of getEnvironmentRules()!.factors) names[factor.id] = factor.name;
    expect(formatEnvironmentMissing([{ factor: "acid", need: 1, have: 0 }], names)).toBe("需要 酸气氛围 ≥1，当前 0");
    const markup = renderToStaticMarkup(
      <RecipeCatalogPicker
        value={"ef_smelt_burnt_copper" as RecipeId}
        recipes={getRecipesForBuilding("ef_smelter" as BuildingId)}
        onChange={() => {}}
      />,
    );
    expect(markup).toContain('data-recipe-environment-badge="true"');
    expect(markup).toContain("需 酸气氛围 ≥1");
  });
});
