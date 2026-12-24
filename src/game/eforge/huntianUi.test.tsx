/** @vitest-environment jsdom */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { EFORGE_HUNTIAN_RECIPES } from "../../eforge/content/huntian";
import { createWebTechnologyWorkspaceReadModel } from "../technologyWorkspaceReadModel";
import { buildMissingFaunaDropHint } from "./regionReadModel";
import { ITEMS } from "../content";
import type { ItemDefinition, RecipeDefinition } from "../types";
import { ItemCatalogPicker, RecipeCatalogPicker } from "../../components/CatalogPicker";
import { TechnologyWorkspace } from "../../components/TechnologyWorkspace";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HUNTIAN_RECIPES = EFORGE_HUNTIAN_RECIPES as unknown as RecipeDefinition[];

describe("M4 · 混天合成器 UI 接线（配方下拉分组 / 空配方提示 / 工业计划分组 / 缺料提示）", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
    document.body.innerHTML = "";
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    document.querySelectorAll(".catalog-picker-backdrop").forEach((element) => element.remove());
    resetEforgeBootstrapForTests();
  });

  it("RecipeCatalogPicker：misc 配方按 药品 / 食品 / 简易粉末 分组筛选，行标「简易制作 · 2s/批」", () => {
    act(() => root.render(<RecipeCatalogPicker value={HUNTIAN_RECIPES[0].id} recipes={HUNTIAN_RECIPES} onChange={() => undefined} />));
    act(() => (host.querySelector(".catalog-picker-trigger") as HTMLButtonElement).click());
    const select = document.querySelector<HTMLSelectElement>('select[aria-label="筛选混天配方分组"]')!;
    expect(select).toBeTruthy();
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual(["全部分组", "药品", "食品", "简易粉末"]);
    expect(document.body.textContent).toContain("简易制作 · 2s/批");
    expect(document.body.textContent).toContain("谷地馅饼");
    expect(document.body.textContent).toContain("小瓶荞复锭剂");

    act(() => {
      select.value = "食品";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(document.body.textContent).toContain("谷地馅饼");
    expect(document.body.textContent).not.toContain("意乱药剂");
    expect(document.querySelectorAll(".recipe-catalog-grid button")).toHaveLength(50);

    const nextSelect = document.querySelector<HTMLSelectElement>('select[aria-label="筛选混天配方分组"]')!;
    act(() => {
      nextSelect.value = "简易粉末";
      nextSelect.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(document.querySelectorAll(".recipe-catalog-grid button")).toHaveLength(6);
    expect(document.body.textContent).toContain("锦草粉末");
  });

  it("RecipeCatalogPicker：无 misc 配方时显示「混天合成器只生产简易制作类配方（食品 / 药剂 / 杂项）」", () => {
    act(() => root.render(<RecipeCatalogPicker value={undefined} recipes={[]} emptyHint="混天合成器只生产简易制作类配方（食品 / 药剂 / 杂项）" onChange={() => undefined} />));
    act(() => (host.querySelector(".catalog-picker-trigger") as HTMLButtonElement).click());
    expect(document.body.textContent).toContain("混天合成器只生产简易制作类配方（食品 / 药剂 / 杂项）");
  });

  it("ItemCatalogPicker：分类筛选包含「混天制品」分组", () => {
    const items = Object.values(ITEMS).filter((item) => item.categoryId === "huntian_food") as ItemDefinition[];
    // 50 项混天食品中 4 项（柑实罐头 / 优质柑实罐头 / 荞愈胶囊 / 优质荞愈胶囊）沿用第 15 类 itemId 与分类。
    expect(items).toHaveLength(46);
    act(() => root.render(<ItemCatalogPicker items={items} onChange={() => undefined} label="混天制品" />));
    act(() => (host.querySelector(".catalog-picker-trigger") as HTMLButtonElement).click());
    const select = document.querySelector<HTMLSelectElement>('select[aria-label="筛选内容分类"]')!;
    expect(Array.from(select.options).map((option) => option.textContent)).toContain("混天制品");
  });

  it("TechnologyWorkspace：20 节点按 基础工业 / 武陵工业 / 拓展 分组，未开放节点标「后续开放」", () => {
    const state = createEforgeInitialState();
    const readModel = createWebTechnologyWorkspaceReadModel(state);
    expect(Object.keys(readModel.eforgeResearchStock ?? {})).toHaveLength(3);
    const markup = renderToStaticMarkup(
      <TechnologyWorkspace
        open
        readModel={readModel}
        onClose={() => undefined}
        onSelect={() => undefined}
        onPauseResearch={() => undefined}
        onCancelResearch={() => undefined}
        onResumeResearch={() => undefined}
        onRemoveQueued={() => undefined}
        onSelectInfiniteResearch={() => undefined}
        onInfiniteResearchAutomation={() => undefined}
        onLayoutChange={() => undefined}
      />,
    );
    expect(markup).toContain("工业计划");
    expect(markup).toContain('data-tech-group="基础工业"');
    expect(markup).toContain('data-tech-group="武陵工业"');
    expect(markup).toContain('data-tech-group="拓展"');
    expect(markup).not.toContain("data-tier=");
    expect((markup.match(/data-tech-id="ef_t_/g) ?? [])).toHaveLength(20);
    // M8：20 个科技节点全部开放可研，“后续开放”标记清零（M4 时 7 个、M6 剩 6 个、M8 收尾 0 个）。
    expect((markup.match(/data-planned="true"/g) ?? [])).toHaveLength(0);
    expect(markup).not.toContain("后续开放");
    // 基础 11 含「混天合成」且可研究；解锁项解析为中文名（ef_huntian → 混天合成器）。
    const huntianMatch = markup.match(/data-tech-id="ef_t_huntian"[\s\S]*?<\/button>/);
    expect(huntianMatch?.[0]).toContain("混天合成");
    expect(huntianMatch?.[0]).toContain("混天合成器");
    expect(huntianMatch?.[0]).not.toContain("后续开放");
    // M6 起武陵二期已开放可研；M8 起武陵三期同样开放可研。
    const wuling2Match = markup.match(/data-tech-id="ef_t_wuling2"[\s\S]*?<\/button>/);
    expect(wuling2Match?.[0]).not.toContain('data-planned="true"');
    expect(wuling2Match?.[0]).not.toContain("后续开放");
    const wuling3Match = markup.match(/data-tech-id="ef_t_wuling3"[\s\S]*?<\/button>/);
    expect(wuling3Match?.[0]).not.toContain('data-planned="true"');
    expect(wuling3Match?.[0]).not.toContain("后续开放");
    // M8：气体工业 / 阵列工业 / 农场 / 电驱 / 前哨同样解除「后续开放」，解锁项正常显示。
    for (const techId of ["ef_t_gas", "ef_t_array", "ef_t_agri", "ef_t_module", "ef_t_outpost"]) {
      const match = markup.match(new RegExp(`data-tech-id="${techId}"[\\s\\S]*?</button>`));
      expect(match?.[0], `${techId} 节点缺失`).toBeDefined();
      expect(match?.[0]).not.toContain('data-planned="true"');
      expect(match?.[0]).not.toContain("后续开放");
    }
    const gasMatch = markup.match(/data-tech-id="ef_t_gas"[\s\S]*?<\/button>/);
    expect(gasMatch?.[0]).toContain("气体收集泵");
    expect(gasMatch?.[0]).toContain("固气转化机");
    // 头部分类库存显示 3 档研究数据（不是 legacy 六矩阵）。
    expect((markup.match(/class="matrix-stock"/g) ?? [])).toHaveLength(3);
    expect(markup).not.toContain("无限等级");
  });

  it("缺料提示：动物掉落指向归属聚集区与生物收集器", () => {
    const state = createEforgeInitialState();
    const hint = buildMissingFaunaDropHint(state, "ef_drop_dog_1")!;
    expect(hint.code).toBe("missing_fauna_drop");
    expect(hint.severity).toBe("info");
    expect(hint.siteId).toBe("eco_fang");
    expect(hint.message).toBe("缺 兽肉：在区域图「牙兽群栖地」建生物收集器，并拉一条 兽肉 干线");
  });
});
