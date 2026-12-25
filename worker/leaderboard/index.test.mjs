import test from "node:test";
import assert from "node:assert/strict";
import { handleFetch, MAX_ENTRIES, MAX_SCORE, RATE_LIMIT_PER_MINUTE } from "./index.mjs";

function createKv() {
  const store = new Map();
  return {
    store,
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async put(key, value) {
      store.set(key, String(value));
    },
  };
}

function makeEnv(kv = createKv()) {
  return { LEADERBOARD_KV: kv, ALLOWED_ORIGIN: "https://eforge.example" };
}

let ipSeq = 0;
function post(body, init = {}) {
  ipSeq += 1;
  const headers = {
    "content-type": "application/json",
    "cf-connecting-ip": init.ip ?? `10.0.0.${ipSeq % 250}`,
    ...(init.headers ?? {}),
  };
  return new Request("https://lb.example/api/leaderboard", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("OPTIONS 预检返回 204 与 CORS 头", async () => {
  const response = await handleFetch(new Request("https://lb.example/api/leaderboard", { method: "OPTIONS" }), makeEnv());
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://eforge.example");
  assert.match(response.headers.get("access-control-allow-methods"), /POST/);
});

test("健康检查与空榜单", async () => {
  const env = makeEnv();
  const health = await handleFetch(new Request("https://lb.example/api/health"), env);
  assert.equal(health.status, 200);
  const healthJson = await health.json();
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.service, "eforge-leaderboard");

  const list = await handleFetch(new Request("https://lb.example/api/leaderboard"), env);
  assert.equal(list.status, 200);
  const listJson = await list.json();
  assert.deepEqual(listJson.entries, []);
  assert.equal(listJson.total, 0);
  assert.equal(listJson.updatedAt, null);
});

test("提交成绩：上榜、个人最佳、单设备只占一条", async () => {
  const env = makeEnv();
  const first = await handleFetch(post({ nickname: "工造学徒", score: 1200, clientId: "dev-a", formula: 1 }), env);
  assert.equal(first.status, 200);
  const firstJson = await first.json();
  assert.equal(firstJson.ok, true);
  assert.equal(firstJson.improved, true);
  assert.equal(firstJson.rank, 1);
  assert.equal(firstJson.best, 1200);
  assert.equal(firstJson.entries.length, 1);
  assert.equal(firstJson.entries[0].you, true);
  assert.equal(firstJson.entries[0].nickname, "工造学徒");
  assert.equal(firstJson.entries[0].score, 1200);
  assert.equal("clientId" in firstJson.entries[0], false);

  // 同设备更低分：不改榜单
  const lower = await handleFetch(post({ nickname: "工造学徒", score: 900, clientId: "dev-a", formula: 1 }), env);
  const lowerJson = await lower.json();
  assert.equal(lowerJson.improved, false);
  assert.equal(lowerJson.best, 1200);
  assert.equal(lowerJson.entries[0].score, 1200);
  assert.equal(lowerJson.entries.length, 1);

  // 同设备更高分：覆盖旧分
  const higher = await handleFetch(post({ nickname: "工造学徒", score: 2400, clientId: "dev-a", formula: 1 }), env);
  const higherJson = await higher.json();
  assert.equal(higherJson.improved, true);
  assert.equal(higherJson.best, 2400);
  assert.equal(higherJson.entries.length, 1);
  assert.equal(higherJson.entries[0].score, 2400);

  // 另一台设备插到第一
  const other = await handleFetch(post({ nickname: "二期主管", score: 5000, clientId: "dev-b" }), env);
  const otherJson = await other.json();
  assert.equal(otherJson.rank, 1);
  assert.equal(otherJson.entries.length, 2);
  assert.deepEqual(otherJson.entries.map((entry) => [entry.rank, entry.nickname, entry.score]), [
    [1, "二期主管", 5000],
    [2, "工造学徒", 2400],
  ]);
  assert.equal(otherJson.entries[0].you, true);
  assert.equal(otherJson.entries[1].you, undefined);

  // 查询时带 clientId 命中自己
  const list = await handleFetch(new Request("https://lb.example/api/leaderboard?clientId=dev-a"), env);
  const listJson = await list.json();
  assert.equal(listJson.total, 2);
  assert.equal(listJson.entries[0].you, undefined);
  assert.equal(listJson.entries[1].you, true);
});

test("同分先达成者在前", async () => {
  const env = makeEnv();
  await handleFetch(post({ nickname: "甲", score: 777, clientId: "dev-1" }), env);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await handleFetch(post({ nickname: "乙", score: 777, clientId: "dev-2" }), env);
  const list = await handleFetch(new Request("https://lb.example/api/leaderboard"), env);
  const listJson = await list.json();
  assert.deepEqual(listJson.entries.map((entry) => entry.nickname), ["甲", "乙"]);
});

test("昵称校验：空、超长、控制字符被拒，按码点计 16 字可通过", async () => {
  const env = makeEnv();
  for (const nickname of ["", "   ", "a".repeat(17), "bad\u0000name", "line\nbreak", 42, null]) {
    const response = await handleFetch(post({ nickname, score: 10, clientId: "dev-x" }), env);
    assert.equal(response.status, 400, `nickname=${JSON.stringify(nickname)}`);
    const body = await response.json();
    assert.equal(body.ok, false);
    assert.equal(typeof body.error, "string");
  }
  // 16 个字符整（按码点，不是 UTF-16 长度）可以通过
  const ok = await handleFetch(post({ nickname: "一二三四五六七八九十甲乙丙丁戊己", score: 10, clientId: "dev-y" }), env);
  assert.equal(ok.status, 200);
});

test("分数校验：负数、小数、字符串、超上限、NaN 全部拒绝", async () => {
  const env = makeEnv();
  for (const score of [-1, 1.5, "100", null, undefined, MAX_SCORE + 1, Number.MAX_SAFE_INTEGER]) {
    const response = await handleFetch(post({ nickname: "测试员", score, clientId: "dev-s" }), env);
    assert.equal(response.status, 400, `score=${String(score)}`);
    const body = await response.json();
    assert.equal(body.ok, false);
  }
  const boundary = await handleFetch(post({ nickname: "测试员", score: MAX_SCORE, clientId: "dev-s" }), env);
  assert.equal(boundary.status, 200);
  const zero = await handleFetch(post({ nickname: "零分", score: 0, clientId: "dev-z" }), env);
  assert.equal(zero.status, 200);
});

test("计分口径不匹配与非法请求体", async () => {
  const env = makeEnv();
  const stale = await handleFetch(post({ nickname: "老版本", score: 10, clientId: "dev-f", formula: 0 }), env);
  assert.equal(stale.status, 400);
  assert.match((await stale.json()).error, /计分口径/);

  const notJson = await handleFetch(post("{oops"), env);
  assert.equal(notJson.status, 400);

  const arrayBody = await handleFetch(post("[1,2,3]"), env);
  assert.equal(arrayBody.status, 400);

  const oversized = await handleFetch(post({ nickname: "超长", score: 1, clientId: "dev-o", pad: "x".repeat(5000) }), env);
  assert.equal(oversized.status, 413);
});

test("限流：同 IP 超过每分钟上限返回 429", async () => {
  const env = makeEnv();
  const ip = "203.0.113.9";
  for (let index = 0; index < RATE_LIMIT_PER_MINUTE; index += 1) {
    const response = await handleFetch(post({ nickname: `限流${index}`, score: index + 1, clientId: `dev-r${index}` }, { ip }), env);
    assert.equal(response.status, 200);
  }
  const limited = await handleFetch(post({ nickname: "再来一次", score: 99, clientId: "dev-r-over" }, { ip }), env);
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).ok, false);
  // 其他 IP 不受影响
  const otherIp = await handleFetch(post({ nickname: "别人", score: 99, clientId: "dev-r-other" }, { ip: "203.0.113.10" }), env);
  assert.equal(otherIp.status, 200);
});

test("榜单只保留前 MAX_ENTRIES 名，limit 参数生效", async () => {
  const env = makeEnv();
  const total = MAX_ENTRIES + 15;
  for (let index = 0; index < total; index += 1) {
    const response = await handleFetch(post({ nickname: `玩家${index}`, score: index, clientId: `dev-${index}` }, { ip: `198.51.100.${index % 200}` }), env);
    assert.equal(response.status, 200);
  }
  const list = await handleFetch(new Request("https://lb.example/api/leaderboard?limit=500"), env);
  const listJson = await list.json();
  assert.equal(listJson.entries.length, MAX_ENTRIES);
  assert.equal(listJson.total, MAX_ENTRIES);
  assert.equal(listJson.entries[0].score, total - 1);
  assert.equal(listJson.entries[MAX_ENTRIES - 1].score, total - MAX_ENTRIES);

  const limited = await handleFetch(new Request("https://lb.example/api/leaderboard?limit=3"), env);
  const limitedJson = await limited.json();
  assert.equal(limitedJson.entries.length, 3);
  assert.deepEqual(limitedJson.entries.map((entry) => entry.rank), [1, 2, 3]);
  // 被挤出前 200 的提交返回 rank:null，也不进榜
  assert.equal(limitedJson.total, MAX_ENTRIES);
});

test("KV 数据损坏时按空榜处理；未配置 KV 时返回 503；未知路由 404；方法 405", async () => {
  const kv = createKv();
  kv.store.set("eforge:leaderboard:v1", "{not json");
  const env = makeEnv(kv);
  const list = await handleFetch(new Request("https://lb.example/api/leaderboard"), env);
  assert.equal((await list.json()).entries.length, 0);

  const noKv = await handleFetch(new Request("https://lb.example/api/leaderboard"), {});
  assert.equal(noKv.status, 503);

  const missing = await handleFetch(new Request("https://lb.example/nope"), env);
  assert.equal(missing.status, 404);

  const method = await handleFetch(new Request("https://lb.example/api/leaderboard", { method: "DELETE" }), env);
  assert.equal(method.status, 405);

  const optionsPost = await handleFetch(new Request("https://lb.example/api/leaderboard", { method: "OPTIONS" }), {});
  assert.equal(optionsPost.headers.get("access-control-allow-origin"), "*");
});
