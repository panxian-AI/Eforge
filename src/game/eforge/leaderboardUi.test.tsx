import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LeaderboardPanel } from "../../components/eforge/LeaderboardPanel";
import { EforgeHud } from "../../components/eforge/EforgeHud";
import type { GameState } from "../types";

/** 面板与 HUD 只读 totalProduced / research / eforge，这里给最小可用状态即可（不触发引擎初始化）。 */
function minimalState(): GameState {
  return {
    activePlanetId: "home",
    entities: [],
    totalProduced: { ef_a: 12, ef_b: 8 },
    research: { selectedTechId: null, pausedTechId: null, queuedTechIds: [], progressByTech: {}, completedTechIds: ["t1"] as never },
    eforge: {
      region: { unlockedBaseSlots: 1, extractors: {}, links: [] },
      regionLevel: 1,
      buildValue: 30,
      tokens: 5,
      orders: [],
      orderRefreshAtTick: 0,
      shopPurchases: {},
      claimedBlueprintIds: [],
      modules: {},
    },
  } as unknown as GameState;
}

describe("M9 在线站 · 排行榜面板与 HUD 入口", () => {
  it("LeaderboardPanel：展示本机综合分与分项、昵称输入、提交/刷新按钮", () => {
    const html = renderToStaticMarkup(<LeaderboardPanel state={minimalState()} onClose={() => {}} />);
    expect(html).toContain('data-eforge-leaderboard="true"');
    // 12 + 8 产出 + 1 科技×500 + 建设 30 + 等级×2000 = 2550
    expect(html).toContain('data-leaderboard-score="2550"');
    expect(html).toContain('data-leaderboard-total="true">2,550<');
    expect(html).toContain("累计产出 20");
    expect(html).toContain("科技 500（1 项）");
    expect(html).toContain("地区建设 30");
    expect(html).toContain("地区等级 2,000（Lv.1）");
    expect(html).toContain('data-leaderboard-nickname="true"');
    expect(html).toContain('maxLength="16"');
    expect(html).toContain('data-leaderboard-submit="true"');
    expect(html).toContain('data-leaderboard-refresh="true"');
    expect(html).toContain("本机计分");
    expect(html).toContain("所有计算都在你的浏览器里完成");
  });

  it("EforgeHud：传入 onOpenLeaderboard 才渲染「排行」入口，不传时保持原样", () => {
    const withEntry = renderToStaticMarkup(<EforgeHud state={minimalState()} onSwitchBase={() => {}} onOpenLeaderboard={() => {}} />);
    expect(withEntry).toContain('data-eforge-open-leaderboard="true"');
    expect(withEntry).toContain(">排行<");
    const withoutEntry = renderToStaticMarkup(<EforgeHud state={minimalState()} onSwitchBase={() => {}} />);
    expect(withoutEntry).not.toContain("data-eforge-open-leaderboard");
  });
});
