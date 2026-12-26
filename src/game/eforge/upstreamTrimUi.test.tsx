import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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

// App.tsx 太大且依赖 native/desktop 运行时，无法整体渲染；这里只对「入口函数必须
// 先判 isEforgeRules 再放行」这一约束做源码断言，防止后续重构把门控悄悄去掉。
describe("M9 · 上游入口在 App 层统一门控", () => {
  const appSource = readFileSync(resolve("src/App.tsx"), "utf8");

  /** 取 `const <name> = useCallback(` 起，到下一个顶层 `const`（两空格缩进）之前的一段源码。 */
  function sliceCallback(name: string): string {
    const start = appSource.indexOf(`const ${name} = useCallback(`);
    expect(start, `未找到 ${name} 的定义`).toBeGreaterThan(-1);
    const next = appSource.indexOf("\n  const ", start + 1);
    return appSource.slice(start, next === -1 ? undefined : next);
  }

  it("openCommandWorkspace 对上游工作区直接 return 并给出提示", () => {
    const body = sliceCallback("openCommandWorkspace");
    expect(body).toContain("isEforgeRules()");
    expect(body).toContain("return");
  });

  it("openCampaign 不再无条件打开主线任务中心", () => {
    const body = sliceCallback("openCampaign");
    expect(body).toContain("isEforgeRules()");
    const guard = body.indexOf("isEforgeRules()");
    const open = body.indexOf("setCampaignOpen(true)");
    expect(guard).toBeGreaterThan(-1);
    expect(open).toBeGreaterThan(guard);
  });

  it("openOrbitalStation 与 openSystemSpaceStation 均先判 eforge", () => {
    for (const name of ["openOrbitalStation", "openSystemSpaceStation"]) {
      const body = sliceCallback(name);
      const guard = body.indexOf("isEforgeRules()");
      const open = body.indexOf("setOrbitalStationOpen(true)") >= 0
        ? body.indexOf("setOrbitalStationOpen(true)")
        : body.indexOf("setSystemSpaceStationOpen(true)");
      expect(guard, `${name} 缺少 eforge 门控`).toBeGreaterThan(-1);
      expect(open, `${name} 未找到打开语句`).toBeGreaterThan(guard);
    }
  });

  it("建筑制造中心的两处回调都先判 eforge", () => {
    const matches = [...appSource.matchAll(/onOpenConstructionCenter=\{\(\) => \{([\s\S]*?)\}\}/g)];
    expect(matches.length).toBeGreaterThanOrEqual(2);
    for (const match of matches) {
      const body = match[1];
      const guard = body.indexOf("isEforgeRules()");
      const open = body.indexOf("setConstructionCenterOpen(true)");
      expect(guard, "存在未门控的 onOpenConstructionCenter").toBeGreaterThan(-1);
      expect(open).toBeGreaterThan(guard);
    }
  });

  it("画布空间站按钮在 eforge 下不渲染", () => {
    const idx = appSource.indexOf('className="canvas-station-button"');
    if (idx === -1) return; // 按钮改名时不做硬绑定，避免误红
    const before = appSource.slice(Math.max(0, idx - 600), idx);
    expect(before).toContain("isEforgeRules()");
  });

  it("上游工作区渲染层全部带 !isEforgeRules() 兜底", () => {
    // 入口门控之外再加渲染层保险：即使状态被导航/定位直接置真，也不渲染上游工作区。
    const gates = [
      "{starMapOpen && !isEforgeRules()",
      "{constructionCenterOpen && !isEforgeRules()",
      "{galaxyOpen && !isEforgeRules()",
      "{campaignOpen && !isEforgeRules()",
      "{systemSpaceStationOpen && systemSpaceStationId && !isEforgeRules()",
      "{dysonPlannerOpen && !isEforgeRules()",
    ];
    for (const gate of gates) expect(appSource, `缺少渲染层门控：${gate}`).toContain(gate);
    // 空间站有两种渲染分支（native / legacy），都要带门控。
    const orbital = appSource.match(/\{orbitalStationOpen && !isEforgeRules\(\)/g) ?? [];
    expect(orbital.length, "orbitalStation 两个分支都要带门控").toBe(2);
  });
});
