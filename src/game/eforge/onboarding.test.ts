import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { placeBuilding } from "../engine";
import {
  EFORGE_ONBOARDING_STEPS,
  EFORGE_ONBOARDING_STORAGE_KEY,
  dismissEforgeOnboarding,
  getCurrentEforgeOnboardingStep,
  getEforgeOnboardingBaseTarget,
  getEforgeOnboardingProgress,
  isEforgeOnboardingDismissed,
  resetEforgeOnboarding,
} from "./onboarding";
import { createRegionLink, placeExtractor, type RegionLinkRequest } from "./region";
import type { BuildingId, FactoryEntity, GameState, TechId } from "../types";

/**
 * M7 · 6 步开局引导（§9 M7 卡片：含「区域图 → 基地 → 接入港」三步）。
 * - 步骤定义与顺序；每步完成条件按 state 纯派生；
 * - getCurrentEforgeOnboardingStep：非 eforge / 未开局返回 null；
 * - getEforgeOnboardingBaseTarget；
 * - dismiss / reset 仅记 UI 偏好（node 环境安全降级）。
 */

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

function withTech(state: GameState, ...techIds: string[]): GameState {
  return {
    ...state,
    research: { ...state.research, completedTechIds: [...new Set([...state.research.completedTechIds, ...(techIds as TechId[])])] },
  };
}

function withResearchSelected(state: GameState, techId: string): GameState {
  return { ...state, research: { ...state.research, selectedTechId: techId as TechId } };
}

function gateOf(state: GameState): FactoryEntity {
  return state.entities.find((entity) => String(entity.buildingId) === "ef_gate")!;
}

function logisticsRequest(siteId: string, gateId: string): RegionLinkRequest {
  return {
    kind: "logistics",
    tier: 1,
    from: { kind: "site", siteId },
    to: { kind: "base", slot: "home", gateId },
    itemId: "ef_originium_ore",
  };
}

function powerRequest(siteId: string): RegionLinkRequest {
  return { kind: "power", tier: 1, from: { kind: "base", slot: "home" }, to: { kind: "site", siteId } };
}

describe("M7 · 6 步开局引导（onboarding）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
    resetEforgeOnboarding();
  });

  afterEach(() => {
    resetEforgeOnboarding();
    resetEforgeBootstrapForTests();
  });

  it("6 步定义与顺序：基地 → 工业计划 → 基地 → 区域图 → 区域图 → 区域图 → 基地 → 接入港（含 phase）", () => {
    expect(EFORGE_ONBOARDING_STEPS.map((step) => step.id)).toEqual([
      "core",
      "research",
      "gate",
      "extractor",
      "power_link",
      "logistics_link",
    ]);
    expect(EFORGE_ONBOARDING_STEPS.map((step) => step.index)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(EFORGE_ONBOARDING_STEPS.map((step) => step.phase)).toEqual([
      "基地",
      "工业计划",
      "基地",
      "区域图",
      "区域图",
      "区域图 → 基地 → 接入港",
    ]);
    expect(EFORGE_ONBOARDING_STEPS.map((step) => step.action)).toEqual([
      "open_base",
      "open_tech",
      "open_base",
      "open_region",
      "open_region",
      "open_region",
    ]);
    for (const step of EFORGE_ONBOARDING_STEPS) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.detail.length).toBeGreaterThan(0);
      expect(step.actionLabel).toBeTruthy();
      expect(step.shortLabel).toBeTruthy();
    }
    // 第 6 步含「区域图 → 基地 → 接入港」三步
    expect(EFORGE_ONBOARDING_STEPS[5].phase.split(" → ")).toEqual(["区域图", "基地", "接入港"]);
  });

  it("初始状态：6 步均未完成，当前第 1 步「放置协议核心」；逐步完成后推进到第 2/3/4/5/6 步", () => {
    let state = createEforgeInitialState();
    let progress = getEforgeOnboardingProgress(state);
    expect(progress.completedCount).toBe(0);
    expect(progress.total).toBe(6);
    expect(progress.steps.every((step) => !step.complete)).toBe(true);
    expect(getCurrentEforgeOnboardingStep(state)?.id).toBe("core");

    // 1) 放置协议核心
    state = place(state, "ef_core", 0, 0);
    progress = getEforgeOnboardingProgress(state);
    expect(progress.steps[0].complete).toBe(true);
    expect(progress.completedCount).toBe(1);
    expect(progress.current?.id).toBe("research");

    // 2a) 选择研究（selectedTechId）→ 推进到接入港
    state = withResearchSelected(state, "ef_t_basic");
    expect(getEforgeOnboardingProgress(state).current?.id).toBe("gate");

    // 2b) 或研究进度非空也视为已开始
    const initialWithCore = place(createEforgeInitialState(), "ef_core", 0, 0);
    const withProgress: GameState = {
      ...initialWithCore,
      research: { ...initialWithCore.research, progressByTech: { ef_t_parts: 1 } as GameState["research"]["progressByTech"] },
    };
    expect(getEforgeOnboardingProgress(withProgress).steps[1].complete).toBe(true);

    // 3) 建造接入港
    state = withTray(state, { ef_iron_part: 200, ef_amethyst_part: 200, ef_crystal_shell: 100 });
    state = place(state, "ef_gate", 300, 0);
    expect(getEforgeOnboardingProgress(state).current?.id).toBe("extractor");

    // 4) 区域图建采集站
    state = placeExtractor(state, "res_originium_1", "ef_miner");
    expect(getEforgeOnboardingProgress(state).current?.id).toBe("power_link");

    // 5) 拉电力线
    state = createRegionLink(state, powerRequest("res_originium_1"));
    expect(getEforgeOnboardingProgress(state).current?.id).toBe("logistics_link");

    // 6) 物流干线接到接入港
    state = createRegionLink(state, logisticsRequest("res_originium_1", gateOf(state).id));
    progress = getEforgeOnboardingProgress(state);
    expect(progress.completedCount).toBe(6);
    expect(progress.current).toBeNull();
    expect(getCurrentEforgeOnboardingStep(state)).toBeNull();
  });

  it("完成条件细节：初始自带 ef_t_basic 不算研究开始；禁用链接不算完成；物流干线必须指向现存接入港", () => {
    // 初始自带 ef_t_basic 不算已开始研究；解锁第 2 项科技才算
    let state = createEforgeInitialState();
    expect(state.research.completedTechIds).toEqual(["ef_t_basic"]);
    expect(getEforgeOnboardingProgress(state).steps[1].complete).toBe(false);
    expect(getEforgeOnboardingProgress(withTech(state, "ef_t_parts")).steps[1].complete).toBe(true);

    // 未放核心 → 放核心 + 已选研究 + 接入港
    state = place(state, "ef_core", 0, 0);
    state = withResearchSelected(state, "ef_t_basic");
    state = withTray(state, { ef_iron_part: 200, ef_amethyst_part: 200, ef_crystal_shell: 100 });
    state = place(state, "ef_gate", 300, 0);
    state = placeExtractor(state, "res_originium_1", "ef_miner");

    // 先建物流干线再禁用：仍不算 power_link 完成
    state = createRegionLink(state, powerRequest("res_originium_1"));
    state = createRegionLink(state, logisticsRequest("res_originium_1", gateOf(state).id));
    expect(getEforgeOnboardingProgress(state).completedCount).toBe(6);

    // 禁用电力线后 logistics_link 仍完成但 power_link 未完成（禁用不计）
    const region = state.eforge!.region;
    const disabledPower: GameState = {
      ...state,
      eforge: {
        ...state.eforge!,
        region: {
          ...region,
          links: region.links.map((link) => link.kind === "power" ? { ...link, enabled: false } : link),
        },
      },
    };
    const disabledProgress = getEforgeOnboardingProgress(disabledPower);
    expect(disabledProgress.steps[4].complete).toBe(false);
    expect(disabledProgress.current?.id).toBe("power_link");

    // 接入港被拆除 → 物流干线不再指向现存接入港，不算完成
    const gate = gateOf(state);
    const withoutGate: GameState = {
      ...state,
      entities: state.entities.filter((entity) => entity.id !== gate.id),
    };
    expect(getEforgeOnboardingProgress(withoutGate).steps[5].complete).toBe(false);
    // 接入港被拆 → 第 3 步（建造接入港）先回到未完成
    expect(getEforgeOnboardingProgress(withoutGate).current?.id).toBe("gate");
    expect(getEforgeOnboardingProgress(withoutGate).completedCount).toBe(4);
  });

  it("getCurrentEforgeOnboardingStep：非 eforge（未 bootstrap 内容）或未开局（无 eforge 字段）返回 null", () => {
    const state = place(createEforgeInitialState(), "ef_core", 0, 0);
    // 未开局：去掉 eforge 字段
    const legacy: GameState = { ...state, eforge: undefined };
    expect(getCurrentEforgeOnboardingStep(legacy)).toBeNull();
    // 非 eforge 规则：卸载内容包后返回 null
    resetEforgeBootstrapForTests();
    expect(getCurrentEforgeOnboardingStep(state)).toBeNull();
    // 进度派生本身不依赖规则，只读 state
    expect(getEforgeOnboardingProgress(state).current?.id).toBe("research");
  });

  it("getEforgeOnboardingBaseTarget：返回主基地 planetId 与解锁状态", () => {
    const state = createEforgeInitialState();
    const target = getEforgeOnboardingBaseTarget(state);
    expect(target.unlocked).toBe(true);
    expect(typeof target.planetId).toBe("string");
    expect(target.planetId.length).toBeGreaterThan(0);
    // 初始只解锁主基地
    expect(state.eforge!.region.unlockedBaseSlots).toBe(1);
  });

  it("dismiss / reset 只记 UI 偏好：node 环境安全降级，不触摸 state", () => {
    expect(isEforgeOnboardingDismissed()).toBe(false);
    expect(() => dismissEforgeOnboarding()).not.toThrow();
    // node 环境（无 window）下不落盘、不报错
    expect(isEforgeOnboardingDismissed()).toBe(false);
    expect(() => resetEforgeOnboarding()).not.toThrow();
    expect(EFORGE_ONBOARDING_STORAGE_KEY).toBe("eforge.onboarding.v1");

    const state = place(createEforgeInitialState(), "ef_core", 0, 0);
    const before = JSON.stringify(state.eforge);
    dismissEforgeOnboarding();
    expect(JSON.stringify(state.eforge)).toBe(before);
  });
});