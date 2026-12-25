import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { MobileWorkspaceHub } from "../../components/mobile/MobileWorkspaceHub";
import { CodexSections, visibleCodexSections } from "../../components/CodexSections";
import { createWebRecipeWorkspaceReadModel } from "../recipeWorkspaceReadModel";
import { FACTORY_READ_MODEL_SCHEMA, type FactoryRunStatusReadModel } from "../factoryReadModels";
import type { GameState } from "../types";

function eforgeState(): GameState {
  return createEforgeInitialState();
}

function runStatus(state: GameState): FactoryRunStatusReadModel {
  return {
    schema: FACTORY_READ_MODEL_SCHEMA,
    source: "web-game-state",
    revision: null,
    activePlanetId: state.activePlanetId,
    paused: false,
  };
}

function readModel(state: GameState) {
  const firstItemId = Object.keys(state.tray).length > 0
    ? (Object.keys(state.tray)[0] as GameState["tray"] extends Record<infer K, number> ? K : never)
    : undefined;
  const selectorItemId = (firstItemId ?? "ef_originium_ore") as typeof firstItemId & string;
  const model = createWebRecipeWorkspaceReadModel(
    state,
    { selectedItemId: selectorItemId as never, itemIds: [selectorItemId as never] },
    "test-fingerprint",
  );
  if (!model) throw new Error("eforge 读模型构建失败");
  return model;
}

describe("M9 · 上游残留裁剪（web + desktop 双形态）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("资料库分类导航在 eforge 下隐藏「星球与资源」「戴森工程」", () => {
    const sections = visibleCodexSections(true);
    expect(sections).not.toContain("planets");
    expect(sections).not.toContain("dyson");
    expect(sections).toContain("items");
    expect(sections).toContain("research");
  });

  it("资料库「戴森工程」与「星球与资源」在 eforge 内容表下不抛错、不渲染上游条目", () => {
    const state = eforgeState();
    const model = readModel(state);
    for (const section of ["planets", "dyson"] as const) {
      const markup = renderToStaticMarkup(
        <CodexSections
          section={section}
          readModel={model}
          selectedBuildingId={"ef_smelter" as never}
          selectedTechId={"ef_t_outpost" as never}
          selectedPlanetId={state.activePlanetId}
          detailOnly={false}
          onSelectBuilding={() => {}}
          onSelectTechnology={() => {}}
          onSelectPlanet={() => {}}
          onSelectItem={() => {}}
        />,
      );
      expect(markup).not.toContain("射线接收");
      expect(markup).not.toContain("临界光子");
    }
  });

  it("移动端工作区 hub 不暴露全星系空间站、星际物流管理、戴森规划与成就", () => {
    const markup = renderToStaticMarkup(
      <MobileWorkspaceHub
        hasConstructionCenter={false}
        onOpenWorkspace={() => {}}
        onOpenOrbitalStation={() => {}}
        onOpenStatistics={() => {}}
        onOpenOperations={() => {}}
        onOpenGalaxy={() => {}}
        onOpenCommandPalette={() => {}}
        onSwitchLegacy={() => {}}
        onRequestExit={() => {}}
        onClose={() => {}}
      />,
    );
    expect(markup).not.toContain("全星系空间站");
    expect(markup).not.toContain("物流管理");
    expect(markup).not.toContain("戴森规划");
    expect(markup).not.toContain("建筑制造中心");
    expect(markup).not.toContain("警报与成就");
    expect(markup).toContain("生产资料库");
    expect(markup).toContain("存档管理");
  });

  it("eforge 规则已激活（门控前置条件）", () => {
    expect(readModel(eforgeState())).toBeTruthy();
    expect(runStatus(eforgeState()).activePlanetId).toBe(eforgeState().activePlanetId);
  });
});
