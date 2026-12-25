/**
 * Cloudflare Pages Functions 入口：/api/* → 复用 worker/leaderboard 的排行榜处理器。
 *
 * 站点与接口同源（https://<project>.pages.dev/api/leaderboard），
 * 前端无需配置 VITE_LEADERBOARD_URL，也不依赖在中国大陆被 DNS 污染的 *.workers.dev。
 * KV 绑定名 LEADERBOARD_KV，在 Pages 项目的 Settings → Bindings 或 API 的 deployment_configs 里配置。
 */
import { handleFetch } from "../../worker/leaderboard/index.mjs";

export const onRequest = (context) => handleFetch(context.request, context.env);
