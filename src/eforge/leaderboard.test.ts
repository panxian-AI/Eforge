/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LEADERBOARD_CLIENT_ID_STORAGE_KEY,
  LEADERBOARD_NICKNAME_STORAGE_KEY,
  fetchLeaderboard,
  getLeaderboardBaseUrl,
  getLeaderboardEndpoint,
  normalizeLeaderboardNickname,
  normalizeLeaderboardSnapshot,
  readOrCreateClientId,
  readStoredNickname,
  submitLeaderboardScore,
  writeStoredNickname,
} from "./leaderboard";

const originalFetch = globalThis.fetch;

function mockFetch(handler: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => handler(String(input), init));
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("Eforge 在线排行榜客户端（本机计分，只同步昵称 + 综合分）", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.stubGlobal("fetch", originalFetch);
    vi.unstubAllEnvs();
  });

  it("昵称规范化：NFKC、去控制字符、折叠空白、按码点截断到 16", () => {
    expect(normalizeLeaderboardNickname("  工造   学徒  ")).toBe("工造 学徒");
    expect(normalizeLeaderboardNickname("bad\u0000name\nnext")).toBe("bad name next");
    expect(normalizeLeaderboardNickname("ＡＢＣ")).toBe("ABC");
    expect(normalizeLeaderboardNickname("一二三四五六七八九十甲乙丙丁戊己庚")).toBe("一二三四五六七八九十甲乙丙丁戊己");
    expect(Array.from(normalizeLeaderboardNickname("🚀".repeat(20))).length).toBe(16);
    expect(normalizeLeaderboardNickname("   ")).toBe("");
    expect(normalizeLeaderboardNickname(undefined as unknown as string)).toBe("");
  });

  it("接口地址：默认同源 /api/leaderboard；配置 VITE_LEADERBOARD_URL 后用配置值", () => {
    expect(getLeaderboardBaseUrl()).toBe("");
    expect(getLeaderboardEndpoint()).toBe("/api/leaderboard");
    vi.stubEnv("VITE_LEADERBOARD_URL", "https://eforge-leaderboard.example.workers.dev/");
    expect(getLeaderboardBaseUrl()).toBe("https://eforge-leaderboard.example.workers.dev");
    expect(getLeaderboardEndpoint()).toBe("https://eforge-leaderboard.example.workers.dev/api/leaderboard");
  });

  it("昵称与匿名客户端 id 存 localStorage：读取带规范化、隐私模式不抛错", () => {
    writeStoredNickname("  二期 主管 ");
    expect(window.localStorage.getItem(LEADERBOARD_NICKNAME_STORAGE_KEY)).toBe("二期 主管");
    expect(readStoredNickname()).toBe("二期 主管");

    const first = readOrCreateClientId();
    expect(first.length).toBeGreaterThan(4);
    expect(first.length).toBeLessThanOrEqual(64);
    expect(readOrCreateClientId()).toBe(first);
    expect(window.localStorage.getItem(LEADERBOARD_CLIENT_ID_STORAGE_KEY)).toBe(first);

    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readStoredNickname()).toBe("");
    expect(() => writeStoredNickname("x")).not.toThrow();
    expect(readOrCreateClientId().length).toBeGreaterThan(4);
    getItem.mockRestore();
    setItem.mockRestore();
  });

  it("快照归一化：脏数据不抛错、重排名次、保留 you 标记", () => {
    expect(normalizeLeaderboardSnapshot(null)).toEqual({ entries: [], total: 0, updatedAt: null });
    expect(normalizeLeaderboardSnapshot({ entries: "oops" })).toEqual({ entries: [], total: 0, updatedAt: null });
    const snapshot = normalizeLeaderboardSnapshot({
      entries: [
        { rank: 9, nickname: "甲", score: 100.9, submittedAt: 5 },
        { nickname: "坏条目", score: "many" },
        { nickname: "乙", score: 300, you: true },
      ],
      total: 2,
      updatedAt: 1700000000000,
    });
    expect(snapshot.entries).toEqual([
      { rank: 1, nickname: "甲", score: 100, submittedAt: 5 },
      { rank: 2, nickname: "乙", score: 300, submittedAt: 0, you: true },
    ]);
    expect(snapshot.total).toBe(2);
    expect(snapshot.updatedAt).toBe(1700000000000);
  });

  it("fetchLeaderboard：带 limit / clientId 请求；服务端报错时抛可读错误", async () => {
    let seenUrl = "";
    mockFetch((url) => {
      seenUrl = url;
      return new Response(JSON.stringify({
        entries: [{ rank: 1, nickname: "冠军", score: 9000, submittedAt: 1 }],
        total: 1,
        updatedAt: 123,
      }), { status: 200, headers: { "content-type": "application/json" } });
    });
    const snapshot = await fetchLeaderboard({ limit: 999, clientId: "dev-a" });
    expect(seenUrl).toBe("/api/leaderboard?limit=200&clientId=dev-a");
    expect(snapshot.entries[0].nickname).toBe("冠军");
    expect(snapshot.total).toBe(1);

    mockFetch(() => new Response(JSON.stringify({ ok: false, error: "排行榜存储未配置" }), { status: 503 }));
    await expect(fetchLeaderboard()).rejects.toThrow("排行榜存储未配置");

    mockFetch(() => new Response("<html>oops</html>", { status: 502 }));
    await expect(fetchLeaderboard()).rejects.toThrow("排行榜服务返回 502");

    mockFetch(() => Promise.reject(new TypeError("Failed to fetch")));
    await expect(fetchLeaderboard()).rejects.toThrow("Failed to fetch");
  });

  it("submitLeaderboardScore：只提交昵称 + 分数 + 匿名 id；空昵称不发请求", async () => {
    const fetchSpy = mockFetch(() => new Response("{}", { status: 200 }));
    const empty = await submitLeaderboardScore({ nickname: "   ", score: 100, clientId: "dev-a" });
    expect(empty.ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    const invalidScore = await submitLeaderboardScore({ nickname: "学徒", score: Number.NaN, clientId: "dev-a" });
    expect(invalidScore.ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();

    let sentBody: Record<string, unknown> = {};
    let sentInit: RequestInit | undefined;
    mockFetch((_url, init) => {
      sentInit = init;
      sentBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response(JSON.stringify({
        ok: true,
        improved: true,
        rank: 1,
        best: 4200,
        total: 1,
        entries: [{ rank: 1, nickname: "学徒", score: 4200, submittedAt: 1, you: true }],
      }), { status: 200 });
    });
    const outcome = await submitLeaderboardScore({ nickname: "  学徒 ", score: 4200, clientId: "dev-a" });
    expect(sentInit?.method).toBe("POST");
    expect(sentBody).toEqual({ nickname: "学徒", score: 4200, clientId: "dev-a", formula: 1 });
    expect(Object.keys(sentBody).sort()).toEqual(["clientId", "formula", "nickname", "score"]);
    expect(outcome).toEqual({
      ok: true,
      improved: true,
      rank: 1,
      best: 4200,
      total: 1,
      entries: [{ rank: 1, nickname: "学徒", score: 4200, submittedAt: 1, you: true }],
    });

    mockFetch(() => new Response(JSON.stringify({ ok: false, error: "提交太频繁了，请一分钟后再试" }), { status: 429 }));
    expect(await submitLeaderboardScore({ nickname: "学徒", score: 1, clientId: "dev-a" })).toEqual({
      ok: false,
      error: "提交太频繁了，请一分钟后再试",
    });
  });
});
