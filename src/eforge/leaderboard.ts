/**
 * Eforge 在线排行榜客户端（web 站用；桌面版按 M9 裁剪清单不渲染入口）。
 *
 * 边界（用户约定「网页只负责同步排行，计算都在本机」）：
 * - 综合分在浏览器里由 `computeEforgeScore(state)` 算出，本模块只负责把
 *   `{ nickname, score }` 送到排行榜服务并取回榜单，不发送存档、不上传逐项明细；
 * - 服务地址来自构建期环境变量 `VITE_LEADERBOARD_URL`（默认空 = 同源 `/api/leaderboard`）；
 * - 所有存储读写（昵称 / 匿名客户端 id）都做异常兜底，隐私模式或 Node 环境下安全降级。
 */

export const LEADERBOARD_NICKNAME_STORAGE_KEY = "eforge.leaderboard.nickname";
export const LEADERBOARD_CLIENT_ID_STORAGE_KEY = "eforge.leaderboard.clientId";
export const LEADERBOARD_NICKNAME_MAX_LENGTH = 16;
export const LEADERBOARD_DEFAULT_LIMIT = 50;

export interface LeaderboardEntry {
  rank: number;
  nickname: string;
  score: number;
  submittedAt: number;
  /** 是否为本机（同一 clientId）提交的条目。 */
  you?: boolean;
}

export interface LeaderboardSnapshot {
  entries: LeaderboardEntry[];
  total: number;
  updatedAt: number | null;
}

export type LeaderboardSubmitOutcome =
  | { ok: true; improved: boolean; rank: number | null; best: number; total: number; entries: LeaderboardEntry[] }
  | { ok: false; error: string };

/** 规范化昵称：NFKC、去控制字符、折叠空白、按码点截断到 16。服务端会再校验一次。 */
export function normalizeLeaderboardNickname(raw: string): string {
  const normalized = String(raw ?? "")
    .normalize("NFKC")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(normalized).slice(0, LEADERBOARD_NICKNAME_MAX_LENGTH).join("").trim();
}

/** 排行榜服务根地址（去尾斜杠；空字符串 = 同源）。 */
export function getLeaderboardBaseUrl(): string {
  const configured = (import.meta.env.VITE_LEADERBOARD_URL ?? "").trim();
  return configured.replace(/\/+$/, "");
}

/** 排行榜接口地址。 */
export function getLeaderboardEndpoint(): string {
  return `${getLeaderboardBaseUrl()}/api/leaderboard`;
}

function storageGet(key: string): string | null {
  try {
    return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): void {
  try {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
  } catch {
    /* 隐私模式 / 配额满：忽略，仅影响下次是否记得昵称 */
  }
}

export function readStoredNickname(): string {
  return normalizeLeaderboardNickname(storageGet(LEADERBOARD_NICKNAME_STORAGE_KEY) ?? "");
}

export function writeStoredNickname(nickname: string): void {
  const normalized = normalizeLeaderboardNickname(nickname);
  if (normalized) storageSet(LEADERBOARD_NICKNAME_STORAGE_KEY, normalized);
}

/** 匿名客户端 id：只用于「同一台设备只保留个人最佳」，不上传任何设备指纹。 */
export function readOrCreateClientId(): string {
  const existing = (storageGet(LEADERBOARD_CLIENT_ID_STORAGE_KEY) ?? "").trim();
  if (existing && existing.length <= 64) return existing;
  let created = "";
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") created = crypto.randomUUID();
  } catch {
    /* 无 crypto：走下面的兜底 */
  }
  if (!created) created = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  storageSet(LEADERBOARD_CLIENT_ID_STORAGE_KEY, created);
  return created;
}

function parseEntry(value: unknown, index: number): LeaderboardEntry | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const nickname = typeof record.nickname === "string" ? record.nickname : "";
  const score = typeof record.score === "number" && Number.isFinite(record.score) ? Math.floor(record.score) : NaN;
  if (!nickname || !Number.isFinite(score)) return null;
  return {
    rank: typeof record.rank === "number" && record.rank > 0 ? Math.floor(record.rank) : index + 1,
    nickname,
    score,
    submittedAt: typeof record.submittedAt === "number" && record.submittedAt > 0 ? record.submittedAt : 0,
    ...(record.you === true ? { you: true } : {}),
  };
}

/** 把任意未知 JSON 收敛成快照（服务端字段缺失 / 脏数据不抛错）。 */
export function normalizeLeaderboardSnapshot(value: unknown): LeaderboardSnapshot {
  if (!value || typeof value !== "object") return { entries: [], total: 0, updatedAt: null };
  const record = value as Record<string, unknown>;
  const rawEntries = Array.isArray(record.entries) ? record.entries : [];
  const entries: LeaderboardEntry[] = [];
  for (const item of rawEntries) {
    const parsed = parseEntry(item, entries.length);
    if (parsed) entries.push(parsed);
  }
  entries.forEach((entry, index) => {
    entry.rank = index + 1;
  });
  const total = typeof record.total === "number" && Number.isFinite(record.total) && record.total >= 0 ? Math.floor(record.total) : entries.length;
  const updatedAt = typeof record.updatedAt === "number" && record.updatedAt > 0 ? record.updatedAt : null;
  return { entries, total, updatedAt };
}

async function requestJson(url: string, init: RequestInit, timeoutMs = 8000): Promise<unknown> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const response = await fetch(url, {
      ...init,
      ...(controller ? { signal: controller.signal } : {}),
      cache: "no-store",
      credentials: "omit",
    });
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const message = payload && typeof payload === "object" && typeof (payload as { error?: unknown }).error === "string"
        ? (payload as { error: string }).error
        : `排行榜服务返回 ${response.status}`;
      throw new Error(message);
    }
    return payload;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error("排行榜请求超时");
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** 拉取榜单（GET）。失败时抛错，由调用方决定如何提示离线。 */
export async function fetchLeaderboard(options?: { limit?: number; clientId?: string }): Promise<LeaderboardSnapshot> {
  const limit = Math.min(200, Math.max(1, Math.floor(options?.limit ?? LEADERBOARD_DEFAULT_LIMIT)));
  const params = new URLSearchParams({ limit: String(limit) });
  if (options?.clientId) params.set("clientId", options.clientId);
  const payload = await requestJson(`${getLeaderboardEndpoint()}?${params.toString()}`, { method: "GET" });
  return normalizeLeaderboardSnapshot(payload);
}

/** 提交成绩（POST）。服务端只接受昵称 + 综合分，且每台设备只保留更高分。 */
export async function submitLeaderboardScore(input: {
  nickname: string;
  score: number;
  clientId: string;
}): Promise<LeaderboardSubmitOutcome> {
  const nickname = normalizeLeaderboardNickname(input.nickname);
  if (!nickname) return { ok: false, error: "请先填写昵称（1–16 个字符）" };
  const score = Math.floor(input.score);
  if (!Number.isFinite(score) || score < 0) return { ok: false, error: "分数无效" };
  try {
    const payload = await requestJson(getLeaderboardEndpoint(), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nickname, score, clientId: input.clientId, formula: 1 }),
    });
    const record = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
    const snapshot = normalizeLeaderboardSnapshot(record);
    return {
      ok: true,
      improved: record.improved === true,
      rank: typeof record.rank === "number" && record.rank > 0 ? Math.floor(record.rank) : null,
      best: typeof record.best === "number" && Number.isFinite(record.best) ? Math.max(0, Math.floor(record.best)) : score,
      total: snapshot.total,
      entries: snapshot.entries,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "提交失败" };
  }
}
