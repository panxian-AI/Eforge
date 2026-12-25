/**
 * Eforge 在线排行榜 Worker（Cloudflare Workers + KV）。
 *
 * 职责边界（用户约定「网页只负责同步排行，计算都在本机」）：
 * - 只接收 `{ nickname, score, clientId, formula }`，不接收存档、不接收逐项明细、不跑任何游戏逻辑；
 * - 综合分由玩家浏览器里的 `computeEforgeScore(state)` 算出 —— 服务端无法验证分数真伪，
 *   只做范围 / 类型 / 频率校验，属于「友好榜单」而非竞技反作弊（见 docs/eforge/site.md）；
 * - 每台设备（clientId）只保留个人最佳，同一设备重复提交低分不会改动榜单；
 * - 只保留前 200 名，存入单个 KV 键；KV 为最终一致，低并发下足够，极端并发可能丢一次更新。
 *
 * 路由：
 *   OPTIONS *                → 204（CORS 预检）
 *   GET  /api/health         → 服务探活
 *   GET  /api/leaderboard    → 榜单 { entries, total, updatedAt }
 *   POST /api/leaderboard    → 提交成绩 { ok, improved, rank, best, total, entries }
 */

export const BOARD_KEY = "eforge:leaderboard:v1";
export const RATE_KEY_PREFIX = "eforge:rate:";
export const MAX_ENTRIES = 200;
export const MAX_NICKNAME_LENGTH = 16;
export const MAX_SCORE = 1_000_000_000_000;
export const MAX_CLIENT_ID_LENGTH = 64;
export const MAX_BODY_BYTES = 4096;
export const RATE_LIMIT_PER_MINUTE = 10;
export const FORMULA_VERSION = 1;

function corsHeaders(env) {
  return {
    "access-control-allow-origin": env?.ALLOWED_ORIGIN || "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
  };
}

function json(data, status, env, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      ...corsHeaders(env),
      ...extraHeaders,
    },
  });
}

function fail(message, status, env) {
  return json({ ok: false, error: message }, status, env);
}

/** 昵称规范化：NFKC、控制字符转空格、折叠空白、去首尾空白。超长不截断，由调用方判 400。 */
export function normalizeNickname(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .normalize("NFKC")
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function publicEntry(entry, index, viewerClientId) {
  return {
    rank: index + 1,
    nickname: entry.nickname,
    score: entry.score,
    submittedAt: entry.submittedAt,
    ...(viewerClientId && entry.clientId === viewerClientId ? { you: true } : {}),
  };
}

export async function readBoard(kv) {
  const raw = await kv.get(BOARD_KEY);
  if (!raw) return { entries: [], updatedAt: 0 };
  try {
    const parsed = JSON.parse(raw);
    const entries = Array.isArray(parsed?.entries)
      ? parsed.entries.filter((entry) =>
        entry && typeof entry.nickname === "string" && Number.isFinite(entry.score) && typeof entry.clientId === "string")
      : [];
    entries.sort(compareEntries);
    return { entries: entries.slice(0, MAX_ENTRIES), updatedAt: Number(parsed?.updatedAt) || 0 };
  } catch {
    return { entries: [], updatedAt: 0 };
  }
}

/** 分数从高到低；同分先达成者在前。 */
function compareEntries(a, b) {
  if (b.score !== a.score) return b.score - a.score;
  return (a.submittedAt || 0) - (b.submittedAt || 0);
}

async function handleGet(url, env, request) {
  const kv = env?.LEADERBOARD_KV;
  if (!kv) return fail("排行榜存储未配置", 503, env);
  const requestedLimit = Number.parseInt(url.searchParams.get("limit") ?? "50", 10);
  const limit = Number.isFinite(requestedLimit) ? Math.min(MAX_ENTRIES, Math.max(1, requestedLimit)) : 50;
  const viewerClientId = url.searchParams.get("clientId") || "";
  const board = await readBoard(kv);
  return json({
    entries: board.entries.slice(0, limit).map((entry, index) => publicEntry(entry, index, viewerClientId)),
    total: board.entries.length,
    updatedAt: board.updatedAt || null,
    formula: FORMULA_VERSION,
  }, 200, env);
}

async function handlePost(request, env) {
  const kv = env?.LEADERBOARD_KV;
  if (!kv) return fail("排行榜存储未配置", 503, env);

  const declaredLength = Number.parseInt(request.headers.get("content-length") ?? "0", 10);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return fail("请求体过大", 413, env);
  }

  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const rateKey = `${RATE_KEY_PREFIX}${ip}`;
  const recent = Number.parseInt((await kv.get(rateKey)) ?? "0", 10) || 0;
  if (recent >= RATE_LIMIT_PER_MINUTE) {
    return fail("提交太频繁了，请一分钟后再试", 429, env);
  }

  let payload;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return fail("请求体过大", 413, env);
    payload = JSON.parse(text);
  } catch {
    return fail("请求体不是合法 JSON", 400, env);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return fail("请求体格式不正确", 400, env);
  }

  const formula = payload.formula === undefined ? FORMULA_VERSION : payload.formula;
  if (formula !== FORMULA_VERSION) {
    return fail("计分口径已更新，请刷新页面后再提交", 400, env);
  }

  const nickname = normalizeNickname(payload.nickname);
  const nicknameLength = Array.from(nickname).length;
  if (nicknameLength < 1 || nicknameLength > MAX_NICKNAME_LENGTH) {
    return fail(`昵称需为 1–${MAX_NICKNAME_LENGTH} 个字符`, 400, env);
  }
  if (nickname !== payload.nickname) {
    // 只做规范化，拒绝夹带不可见控制字符的昵称（防止仿冒 / 空白昵称）。
    return fail("昵称包含不可见字符或多余空白，请修改后重试", 400, env);
  }

  const score = payload.score;
  if (typeof score !== "number" || !Number.isInteger(score) || score < 0 || score > MAX_SCORE) {
    return fail("分数无效", 400, env);
  }

  const rawClientId = typeof payload.clientId === "string" ? payload.clientId.trim() : "";
  const clientId = rawClientId && rawClientId.length <= MAX_CLIENT_ID_LENGTH ? rawClientId : `anon:${ip}`;

  await kv.put(rateKey, String(recent + 1), { expirationTtl: 120 });

  const board = await readBoard(kv);
  const now = Date.now();
  const existingIndex = board.entries.findIndex((entry) => entry.clientId === clientId);
  const existing = existingIndex >= 0 ? board.entries[existingIndex] : null;
  const best = existing ? existing.score : -1;

  if (existing && score <= existing.score) {
    return json({
      ok: true,
      improved: false,
      rank: existingIndex + 1,
      best: existing.score,
      total: board.entries.length,
      entries: board.entries.map((entry, index) => publicEntry(entry, index, clientId)),
      formula: FORMULA_VERSION,
    }, 200, env);
  }

  const entries = board.entries.slice();
  if (existing) entries.splice(existingIndex, 1);
  const entry = {
    id: existing?.id ?? crypto.randomUUID(),
    nickname,
    score,
    clientId,
    submittedAt: now,
  };
  entries.push(entry);
  entries.sort(compareEntries);
  const kept = entries.slice(0, MAX_ENTRIES);
  await kv.put(BOARD_KEY, JSON.stringify({ entries: kept, updatedAt: now }));

  const rank = kept.findIndex((item) => item.id === entry.id);
  return json({
    ok: true,
    improved: true,
    rank: rank >= 0 ? rank + 1 : null,
    best: Math.max(score, existing?.score ?? 0),
    total: kept.length,
    entries: kept.map((item, index) => publicEntry(item, index, clientId)),
    formula: FORMULA_VERSION,
  }, 200, env);
}

export async function handleFetch(request, env) {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(env) });
  }
  if (url.pathname === "/api/health" && request.method === "GET") {
    return json({ ok: true, service: "eforge-leaderboard", formula: FORMULA_VERSION }, 200, env);
  }
  if (url.pathname === "/api/leaderboard") {
    if (request.method === "GET") return handleGet(url, env, request);
    if (request.method === "POST") return handlePost(request, env);
    return fail("方法不支持", 405, env);
  }
  return fail("接口不存在", 404, env);
}

export default {
  fetch(request, env) {
    return handleFetch(request, env);
  },
};
