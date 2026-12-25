# Eforge 在线可玩站（网页版 + 排行榜）

> 约定：**游戏计算全部在玩家浏览器本机完成；网页只负责同步排行榜。**
> 站点只上传 / 下载 `{ 昵称, 综合分 }`，不传存档、不传逐项明细、不传设备指纹。

- 线上地址：<https://eforge.pages.dev>
- 同源接口：`https://eforge.pages.dev/api/leaderboard`（Pages Functions）
- 备用独立 Worker：`https://eforge-leaderboard.467406476.workers.dev`（默认不用，原因见下）

---

## 1. 架构

```
玩家浏览器（本机）                         Cloudflare（免费额度）
┌──────────────────────────────────┐      ┌───────────────────────────────────────┐
│ dist/ 静态 SPA（vite build）      │      │ Pages 项目 eforge                      │
│  · 引擎 / 模拟 / 渲染 / 存档 全本地 │ ───▶ │  · 静态资源（index.html + assets + sw） │
│  · computeEforgeScore(state)      │ GET  │  · Functions：functions/api/[[path]].js │
│    在本地实时算出综合分             │ POST │      └─ 复用 worker/leaderboard/index.mjs│
│  · 「排行」面板（LeaderboardPanel） │ ◀─── │           └─ KV LEADERBOARD_KV         │
└──────────────────────────────────┘ JSON └───────────────────────────────────────┘
```

- **没有服务端游戏逻辑**：Players 的工厂、模拟、存档全在浏览器里（IndexedDB / localStorage）。
  断网时游戏照常可玩，排行榜面板只是显示「暂时连不上」。
- **只有一个读写点**：`functions/api/[[path]].js` 把 `/api/*` 交给 `worker/leaderboard/index.mjs`
  的 `handleFetch(request, env)`，与独立 Worker 共用同一份实现和同一套单测。
- **为什么不默认用 workers.dev**：`*.workers.dev` 在中国大陆被 DNS 污染（本机解析到
  `2a03:2880:f102:183:face:b00c:0:25de` 等无效地址），对玩家不可达；`*.pages.dev` 可直接访问。
  所以排行榜挂在 Pages 同源 `/api/leaderboard` 下，前端默认不配置 `VITE_LEADERBOARD_URL`。

### 代码位置

| 文件 | 作用 |
| --- | --- |
| `src/eforge/score.ts` | 综合分 v1 纯函数 `computeEforgeScore(state)`（只读存档已有字段） |
| `src/eforge/leaderboard.ts` | 前端客户端：昵称规范化、匿名 `clientId`、GET 拉榜 / POST 提交、脏数据收敛 |
| `src/components/eforge/LeaderboardPanel.tsx` | 排行榜抽屉：我的综合分 + 分项、昵称、提交 / 刷新、榜单 |
| `src/components/eforge/EforgeHud.tsx` | HUD「排行」按钮；桌面版由 `isEforgeDesktopTrimmed()` 隐藏（M9 裁剪清单含 `leaderboard`） |
| `src/App.tsx` | 面板挂载与互斥（简报 / 据点 / 排行三选一） |
| `worker/leaderboard/index.mjs` | 排行榜处理器（校验 / 限流 / KV 读写 / CORS），Pages Functions 与独立 Worker 共用 |
| `worker/leaderboard/index.test.mjs` | `node --test` 单测（10 项），已并入 `npm run check:eforge` |
| `worker/leaderboard/wrangler.toml` | 独立 Worker 部署配置（可选） |
| `functions/api/[[path]].js` | Pages Functions 入口，`onRequest → handleFetch` |
| `wrangler.toml`（仓库根） | Pages 直传部署配置：`pages_build_output_dir = "dist"` + KV 绑定 |

---

## 2. 综合分（v1，本机计算）

`computeEforgeScore(state)` 只读 `state.totalProduced`、`state.research.completedTechIds`、
`state.eforge.{buildValue, regionLevel, modules}`，不新增存档字段、不依赖时间/随机数/设备性能
（同一份存档在任何设备上算出的分完全相同）。

```
综合分 = 累计产出件数
       + 已解锁科技数 × 500
       + 地区建设值
       + 地区等级 × 2000
       + 已解锁模块数 × 300
```

- 不计入可花费资源（调度券余额、仓库库存、建设中的建造队列）——避免「买个东西掉分」。
- 各项随进度单调不减；权重定义在 `src/eforge/score.ts` 的 `EFORGE_SCORE_WEIGHTS`。
- 改公式时必须递增 `EFORGE_SCORE_FORMULA_VERSION`（同时改 `worker/leaderboard/index.mjs` 的
  `FORMULA_VERSION`）：旧页面提交会收到 400「计分口径已更新，请刷新页面后再提交」，不会把两套
  口径混进同一张榜。

---

## 3. 接口

基础路径 `${VITE_LEADERBOARD_URL}/api/leaderboard`；`VITE_LEADERBOARD_URL` 为空 = 同源。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | `{ "ok": true, "service": "eforge-leaderboard", "formula": 1 }` |
| `GET` | `/api/leaderboard?limit=50&clientId=<id>` | 榜单：`{ entries, total, updatedAt, formula }`；带 `clientId` 时自己的条目带 `you: true` |
| `POST` | `/api/leaderboard` | 提交：`{ nickname, score, clientId, formula }` |
| `OPTIONS` | `*` | CORS 预检（204） |

提交成功响应：`{ ok: true, improved, rank, best, total, entries, formula }`

- `improved: true`：刷新了该设备个人最佳（或首次上榜），`rank` 为新名次（跌出前 200 时 `null`）。
- `improved: false`：本设备已有更高分，榜单不变，`best` 为原最佳。

错误：`{ ok: false, error }`，状态码 `400`（昵称 / 分数 / 口径 / JSON 非法）、`413`（请求体 > 4 KB）、
`429`（同 IP 超过 10 次/分钟）、`405`、`404`、`503`（KV 未绑定）。

### 校验规则（服务端）

- `nickname`：字符串，NFKC + 去控制字符 + 折叠空白后必须与原文完全一致（防止夹带不可见字符 /
  首尾空格仿冒），按 Unicode 码点计 1–16 个字符。
- `score`：整数，`0 ≤ score ≤ 1e12`。
- `clientId`：字符串 ≤ 64；缺省时退化为 `anon:<IP>`。
- 每设备只保留一条记录（`clientId` 相同则取更高分）。
- 榜单只保留前 `MAX_ENTRIES = 200` 名；同分先达成者在前。
- KV 键：`eforge:leaderboard:v1`（榜单 JSON）、`eforge:rate:<IP>`（限流计数，TTL 120 s）。

---

## 4. 已部署资源（2026-12-25）

| 资源 | 值 |
| --- | --- |
| Cloudflare 账号 | `9be4532e6bc293169db7048a21b0e92f` |
| KV 命名空间 `eforge-leaderboard` | `30458c6e013a49eab515aa4e4e23733d`（绑定名 `LEADERBOARD_KV`） |
| Pages 项目 `eforge` | <https://eforge.pages.dev>（部署 `b362df87`，2026-12-25） |
| Pages Functions | `/api/*` → `worker/leaderboard/index.mjs`（KV 已验证可读） |
| 独立 Worker `eforge-leaderboard` | <https://eforge-leaderboard.467406476.workers.dev>（`/api/*`，备用） |
| Workers 子域 | `467406476` |

> 凭据（Global API Key、GitHub PAT）不写入仓库、不写入 `.git/config`、不写入文档。
> 两者都已在会话中出现过，**建议尽快在 Cloudflare / GitHub 后台轮换**。
> 更推荐改用范围令牌：Cloudflare 建一个只有 `Pages:Edit` + `Workers KV Storage:Edit` + `Workers Scripts:Edit`
> 权限的 API Token；GitHub 用 Fine-grained PAT 限定到 `panxian-AI/Eforge`。

---

## 5. 部署 / 更新流程

### 5.1 直传部署（当前方式）

```bash
# 1. 构建站点（tsc + vite build，不走上游桌面发布门）
npm run build:site

# 2. 上传 dist + Functions（仓库根 wrangler.toml 提供 KV 绑定）
CLOUDFLARE_API_KEY=<Global API Key> CLOUDFLARE_EMAIL=<账号邮箱> \
CLOUDFLARE_ACCOUNT_ID=9be4532e6bc293169db7048a21b0e92f \
npx wrangler pages deploy dist --project-name eforge --branch main --commit-dirty=true
```

- **KV 绑定必须写在仓库根 `wrangler.toml`**：直传部署时以该文件为准；只在 Dashboard / API 的
  `deployment_configs` 里配，直传的 Functions 拿不到绑定（实测报「排行榜存储未配置」）。
- 每次部署会得到 `https://<hash>.eforge.pages.dev` 的预览地址，`--branch main` 时同时更新
  `https://eforge.pages.dev`（别名更新有几十秒延迟）。
- `--commit-dirty=true` 只是允许工作区有未提交改动时部署（CI 里可去掉）。

### 5.2 Git 自动构建（待用户操作一次）

Cloudflare 的 GitHub 导入需要先在浏览器里给账号安装 **Cloudflare Pages GitHub App**（API 直连会报
`8000011 There is an internal issue with your Cloudflare Pages Git installation`）。步骤：

1. Cloudflare Dashboard → **Workers & Pages** → Create → Pages → **Connect to Git** → 选 `panxian-AI/Eforge`。
2. 构建设置：Framework preset `None`；Build command `npm run build:site`；Build output directory `dist`；
   环境变量 `NODE_VERSION=22`、`VITE_APP_PLATFORM=web`（`build:site` 已内置）。
3. 项目 Settings → Functions → **KV namespace bindings**：变量名 `LEADERBOARD_KV` →
   `eforge-leaderboard`（生产 + 预览都加）；Compatibility date 设 `2026-12-01` 左右。
4. 之后 `git push main` 即自动构建发布。Git 构建会自动使用仓库根 `wrangler.toml` 的 `pages_build_output_dir`
   与 KV 绑定。

### 5.3 独立 Worker（可选，不推荐作为主接口）

```bash
npx wrangler deploy --config worker/leaderboard/wrangler.toml
# 然后把前端指过去重建：
VITE_LEADERBOARD_URL=https://eforge-leaderboard.467406476.workers.dev npm run build:site
```

`*.workers.dev` 在中国大陆不可达，只有确定玩家都能直连或走代理时才这样配；同源 Functions 无需任何配置。

### 5.4 本地联调

```bash
npm run build:site
npx wrangler pages dev dist --kv=LEADERBOARD_KV --port 8788
# 浏览器打开 http://127.0.0.1:8788（同源 /api/leaderboard 走本地 KV 模拟）
```

---

## 6. 免费额度与已知限制

- **KV 免费额度**：读 10 万次/天、写 **1000 次/天**、删 1000 次/天。每次提交约 2 次写
  （限流计数 + 榜单更新）→ 约 500 次提交/天；读榜每次都读 KV（GET 不设缓存）。小规模分享够用，
  人多了需要：① 给 GET 加 `Cache-Control` / 边缘缓存；② 换 Durable Objects 或 D1；③ 去掉限流 KV 写。
- **最终一致**：榜单是单个 KV 键的读改写，并发提交可能互相覆盖（丢一条记录，不会写坏）。
- **无服务端分数校验**：分数由浏览器本地计算后上报，服务端只能校验类型与范围 —— 改前端代码即可伪造。
  这是「本机计算」约定的必然结果，定位为**友好榜单**，不是竞技榜。需要防作弊就要把回放/存档摘要上传
  并在服务端复算，与当前约定冲突，暂不做（见 `placeholder-list.md` §14）。
- **无账号体系**：昵称可重名；`clientId` 存在浏览器 `localStorage`，清掉站点数据后视为新设备
  （旧记录仍留在榜上）。
- **桌面版不显示排行入口**：按 M9 裁剪清单（`EFORGE_DESKTOP_TRIMMED_ENTRIES` 含 `leaderboard`），
  Electron 版保持完全离线单机，`isEforgeDesktopTrimmed()` 为 true 时 HUD 不渲染「排行」按钮、
  面板也不挂载。
