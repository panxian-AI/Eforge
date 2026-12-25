/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __BUILD_ID__: string;
declare const __APP_PLATFORM__: "web" | "desktop" | "android";
declare const __RELEASE_CHANNEL__: "stable" | "beta" | "nightly";
/** M9-CDN 拆分：hashed 资源远端源（GitHub Pages）根地址；空 = 全同源。 */
declare const __ASSET_SOURCE__: string;

interface ImportMetaEnv {
  readonly VITE_ANDROID_UPDATE_MANIFEST_URL?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_PUBLIC_APP_ORIGIN?: string;
  /** Eforge 在线排行榜服务根地址（Cloudflare Worker）；空 = 同源 /api/leaderboard。 */
  readonly VITE_LEADERBOARD_URL?: string;
}
