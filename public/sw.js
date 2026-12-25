const CACHE_NAMESPACE = "dsp-idle-pwa-v2";
const LEGACY_SHELL_PREFIX = "dsp-idle-shell-";
const STATUS_MESSAGE_TYPE = "DSP_PWA_STATUS";
const VERSION_FALLBACK_HEADER = "X-DSP-PWA-Fallback";
const VERSION_STATUS_HEADER = "X-DSP-PWA-Status";

const workerUrl = new URL(self.location.href);
const BUILD_ID = sanitizeToken(workerUrl.searchParams.get("v") || "development");
const ROUTE_BASE = normalizeRouteBase(
  workerUrl.searchParams.get("base") || new URL(self.registration.scope).pathname,
);
const ROUTE_KEY = normalizeRouteKey(workerUrl.searchParams.get("route"), ROUTE_BASE);
const ROUTE_KIND = ROUTE_KEY === "root" ? "root" : ROUTE_KEY === "previous" ? "previous" : "canary";
// 远端资源源（M9-CDN 拆分）：外壳（index.html / sw.js / 版本）留在 Cloudflare Pages，
// 体积大的 hashed 资源（assets/*）由 GitHub Pages 提供。为空 = 全部同源（原行为）。
const ASSET_SOURCE = normalizeAssetSource(workerUrl.searchParams.get("src"));
const REMOTE_ASSET_CONCURRENCY = 6;
const REMOTE_ASSET_RETRIES = 3;
let remoteAssetProgress = {
  type: "DSP_ASSET_PROGRESS",
  phase: "idle",
  buildId: BUILD_ID,
  completed: 0,
  total: 0,
  bytes: 0,
  totalBytes: 0,
  current: null,
  message: "",
};
let remoteAssetTask = null;
// 新建 worker 在 install/activate 期间不启动远端同步（等 activateShell 收尾再启动）；
// 已被激活后重启的 worker（二次访问）顶层状态直接就是 activated，消息可立即触发同步。
let remoteAssetSyncReady = self.serviceWorker?.state === "activated";

const SHELL_CACHE_PREFIX = `${CACHE_NAMESPACE}::shell::${ROUTE_KEY}::`;
const SHELL_CACHE_NAME = `${SHELL_CACHE_PREFIX}${BUILD_ID}`;
const VERSION_CACHE_NAME = `${CACHE_NAMESPACE}::version::${ROUTE_KEY}`;
const META_CACHE_NAME = `${CACHE_NAMESPACE}::meta::${ROUTE_KEY}`;
const CACHE_MARKER_URL = new URL(`__dsp_idle_pwa_cache_marker__/${encodeURIComponent(ROUTE_KEY)}`, self.location.origin).href;
const META_RECORD_URL = new URL(`__dsp_idle_pwa_cache_state__/${encodeURIComponent(ROUTE_KEY)}`, self.location.origin).href;
const INDEX_URL = new URL("index.html", new URL(ROUTE_BASE, self.location.origin)).href;
const VERSION_URL = new URL("version.json", new URL(ROUTE_BASE, self.location.origin)).href;
const MANIFEST_CACHE_URL = new URL("__dsp_asset_manifest__", new URL(ROUTE_BASE, self.location.origin)).href;
const ASSET_BASE_PATH = new URL("assets/", new URL(ROUTE_BASE, self.location.origin)).pathname;
const APP_SHELL = [
  new URL(ROUTE_BASE, self.location.origin).href,
  INDEX_URL,
  new URL("manifest.webmanifest", new URL(ROUTE_BASE, self.location.origin)).href,
  new URL("icon.svg", new URL(ROUTE_BASE, self.location.origin)).href,
];
const MAX_DISCOVERED_SHELL_ASSETS = 512;

let registrySnapshot = null;
let lastRuntimeStatus = null;

function sanitizeToken(value) {
  return String(value).replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 160) || "development";
}

function normalizeRouteBase(value) {
  try {
    const url = new URL(value || "/", self.location.origin);
    if (url.origin !== self.location.origin) return "/";
    const pathname = url.pathname.replace(/\/{2,}/g, "/");
    return pathname.endsWith("/") ? pathname : `${pathname}/`;
  } catch {
    return "/";
  }
}

function normalizeRouteKey(value, basePath) {
  if (value) return sanitizeToken(value);
  if (basePath === "/") return "root";
  if (/^\/canary\/previous\/?$/i.test(basePath)) return "previous";
  const canary = basePath.match(/^\/canary\/([^/]+)\//i);
  if (canary) return `canary-${sanitizeToken(canary[1])}`;
  return `path-${sanitizeToken(basePath.replace(/^\/+|\/+$/g, "").replace(/\//g, "_"))}`;
}

/** 远端资源源根地址（仅接受绝对 http(s) URL，去尾斜杠）；非法值回退为空（全同源）。 */
function normalizeAssetSource(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return url.href.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

function assetManifestUrl() {
  return `${ASSET_SOURCE}/assets-manifest.json`;
}

function assetSourceUrl(relativePath) {
  return `${ASSET_SOURCE}/${String(relativePath).replace(/^\/+/, "")}`;
}

/** 把资源清单（{ buildId, files: { "assets/x.js": 123 } }）收敛成 { paths, sizes }；buildId 不匹配时返回 null。 */
function parseAssetManifest(payload, expectedBuildId) {
  if (!payload || typeof payload !== "object") return null;
  const buildId = typeof payload.buildId === "string" ? payload.buildId : "";
  // BUILD_ID 经过 sanitizeToken（例如 "+" 会被替换成 "_"），比对时两边用同一规则归一化。
  if (expectedBuildId && buildId && sanitizeToken(buildId) !== sanitizeToken(expectedBuildId)) return null;
  const files = payload.files && typeof payload.files === "object" ? payload.files : null;
  if (!files) return null;
  const paths = Object.keys(files).filter((path) => typeof path === "string" && path.startsWith("assets/"));
  if (paths.length === 0) return null;
  const sizes = {};
  for (const path of paths) {
    const size = Number(files[path]);
    sizes[path] = Number.isFinite(size) && size > 0 ? size : 0;
  }
  return { paths, sizes };
}

function isOwnedCache(cacheName) {
  return cacheName.startsWith(`${CACHE_NAMESPACE}::`)
    || /^dsp-idle-shell-(?:development|\d)/.test(cacheName);
}

function isLegacyRootShell(cacheName) {
  return ROUTE_KIND === "root"
    && cacheName.startsWith(LEGACY_SHELL_PREFIX)
    && isOwnedCache(cacheName);
}

function isRouteShellCache(cacheName) {
  return cacheName.startsWith(SHELL_CACHE_PREFIX) || isLegacyRootShell(cacheName);
}

function requestBelongsToRoute(pathname) {
  if (ROUTE_KIND === "root") return !pathname.startsWith("/canary/");
  return pathname.startsWith(ROUTE_BASE);
}

function isHashedShellAsset(pathname) {
  if (!pathname.startsWith(ASSET_BASE_PATH)) return false;
  const fileName = pathname.slice(pathname.lastIndexOf("/") + 1);
  return /-[A-Za-z0-9_-]{6,}\.[A-Za-z0-9]+$/.test(fileName);
}

function resolveShellAssetUrl(reference, ownerUrl) {
  const normalized = String(reference).trim();
  if (normalized.startsWith("assets/")) {
    return new URL(normalized, new URL(ROUTE_BASE, self.location.origin));
  }
  return new URL(normalized, ownerUrl);
}

function discoverShellAssetUrls(source, ownerUrl) {
  const references = new Set();
  const patterns = [
    /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi,
    /["'`]([^"'`\s]+\.(?:js|css|woff2?|png|svg|webp|ico|wasm)(?:\?[^"'`\s]*)?)["'`]/gi,
    /url\(\s*["']?([^"')\s]+)["']?\s*\)/gi,
  ];
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match = null;
    while ((match = pattern.exec(source))) {
      try {
        const url = resolveShellAssetUrl(match[1], ownerUrl);
        if (
          url.origin === self.location.origin
          && requestBelongsToRoute(url.pathname)
          && isHashedShellAsset(url.pathname)
          && !url.pathname.startsWith("/api/")
          && url.pathname !== new URL(self.location.href).pathname
          && url.pathname !== new URL(VERSION_URL).pathname
        ) references.add(url.href);
      } catch {
        // Ignore malformed and non-URL strings in generated JavaScript/CSS.
      }
    }
  }
  return references;
}

function shouldDiscoverNestedAssets(url) {
  return /\.(?:html?|js|css)(?:$|\?)/i.test(url);
}

async function precacheDiscoveredShellAssets(cache) {
  const indexResponse = await cache.match(INDEX_URL);
  if (!indexResponse) throw new Error("Installed shell is missing index.html");
  const queue = [...discoverShellAssetUrls(await indexResponse.clone().text(), INDEX_URL)];
  const visited = new Set(APP_SHELL);

  while (queue.length > 0) {
    if (visited.size > MAX_DISCOVERED_SHELL_ASSETS) throw new Error("Installed shell asset graph exceeds its safe limit");
    const url = queue.shift();
    if (!url || visited.has(url)) continue;
    visited.add(url);
    const response = await fetch(new Request(url, { cache: "reload", credentials: "same-origin" }));
    if (!response.ok) throw new Error(`Unable to install shell asset (${response.status})`);
    await cache.put(url, response.clone());
    if (shouldDiscoverNestedAssets(url)) {
      const nested = discoverShellAssetUrls(await response.text(), url);
      nested.forEach((candidate) => {
        if (!visited.has(candidate)) queue.push(candidate);
      });
    }
  }
}

async function readRegistry() {
  if (registrySnapshot) return registrySnapshot;
  try {
    const cache = await caches.open(META_CACHE_NAME);
    const response = await cache.match(META_RECORD_URL);
    if (!response) return null;
    const candidate = await response.json();
    if (!candidate || typeof candidate !== "object") return null;
    const current = typeof candidate.current === "string" && isRouteShellCache(candidate.current)
      ? candidate.current
      : null;
    const previous = typeof candidate.previous === "string" && isRouteShellCache(candidate.previous)
      ? candidate.previous
      : null;
    registrySnapshot = { current, previous };
    return registrySnapshot;
  } catch {
    return null;
  }
}

async function writeRegistry(current, previous) {
  const next = { current, previous, buildId: BUILD_ID, routeKey: ROUTE_KEY };
  const cache = await caches.open(META_CACHE_NAME);
  await cache.put(META_RECORD_URL, new Response(JSON.stringify(next), {
    headers: { "Content-Type": "application/json" },
  }));
  registrySnapshot = { current, previous };
}

async function hasCompletedMarker(cacheName) {
  try {
    const cache = await caches.open(cacheName);
    // Legacy workers did not write completion markers. Their install used an
    // atomic addAll for the fixed shell, so index.html is the compatibility
    // proof that distinguishes an active/installed cache from an empty cache
    // left behind by an interrupted legacy install.
    if (isLegacyRootShell(cacheName)) {
      return Boolean(await cache.match(INDEX_URL, { ignoreVary: true }));
    }
    const response = await cache.match(CACHE_MARKER_URL);
    if (!response) return false;
    const marker = await response.json();
    return marker?.cacheName === cacheName && marker?.routeKey === ROUTE_KEY;
  } catch {
    return false;
  }
}

async function findPreviousStableCache(cacheNames, registry) {
  if (
    registry?.current
    && registry.current !== SHELL_CACHE_NAME
    && cacheNames.includes(registry.current)
    && await hasCompletedMarker(registry.current)
  ) {
    return registry.current;
  }
  if (
    registry?.current === SHELL_CACHE_NAME
    && registry.previous
    && cacheNames.includes(registry.previous)
    && await hasCompletedMarker(registry.previous)
  ) {
    return registry.previous;
  }

  const legacy = cacheNames.filter((cacheName) => isLegacyRootShell(cacheName));
  for (let index = legacy.length - 1; index >= 0; index -= 1) {
    if (await hasCompletedMarker(legacy[index])) return legacy[index];
  }

  const candidates = cacheNames.filter((cacheName) => cacheName !== SHELL_CACHE_NAME && cacheName.startsWith(SHELL_CACHE_PREFIX));
  for (let index = candidates.length - 1; index >= 0; index -= 1) {
    if (await hasCompletedMarker(candidates[index])) return candidates[index];
  }
  return null;
}

async function installShell() {
  const cacheExisted = (await caches.keys()).includes(SHELL_CACHE_NAME);
  if (cacheExisted && await hasCompletedMarker(SHELL_CACHE_NAME)) return;
  if (cacheExisted) await caches.delete(SHELL_CACHE_NAME);
  try {
    const cache = await caches.open(SHELL_CACHE_NAME);
    const requests = APP_SHELL.map((url) => new Request(url, { cache: "reload", credentials: "same-origin" }));
    await cache.addAll(requests);
    if (!ASSET_SOURCE) {
      // 全同源模式：保持上游行为，安装时预缓存整个资源图。
      await precacheDiscoveredShellAssets(cache);
    }
    // 远端资源源模式：外壳已装好，hashed 资源在激活后按清单从 GitHub Pages 并发下载，
    // 下载过程通过 DSP_ASSET_PROGRESS 广播给首次加载可视化界面（不阻塞 SW 安装）。
    await cache.put(CACHE_MARKER_URL, new Response(JSON.stringify({
      buildId: BUILD_ID,
      cacheName: SHELL_CACHE_NAME,
      routeKey: ROUTE_KEY,
    }), { headers: { "Content-Type": "application/json" } }));
    // A successful shell install may prime the version fallback, but version
    // metadata is deliberately non-critical and can never fail the install.
    try {
      const response = await fetch(VERSION_URL, { cache: "no-store", credentials: "same-origin" });
      if (await versionResponseIsValid(response)) {
        const versionCache = await caches.open(VERSION_CACHE_NAME);
        await versionCache.put(VERSION_URL, response.clone());
      }
    } catch {
      // The current active worker remains usable when version metadata is
      // temporarily unavailable during a candidate install.
    }
  } catch (error) {
    // A candidate install must never mutate or remove the currently active
    // shell. Build IDs are immutable, so a newly-created failed candidate can
    // be removed safely while the previous worker remains authoritative.
    await caches.delete(SHELL_CACHE_NAME).catch(() => false);
    throw error;
  }
}

async function activateShell() {
  const cacheNames = await caches.keys();
  const registry = await readRegistry();
  const previous = await findPreviousStableCache(cacheNames, registry);

  // Publish the new stable/previous pair before deleting older caches. If the
  // metadata write fails (for example because storage is full), activation
  // fails and the old active worker and shell continue to serve the app.
  await writeRegistry(SHELL_CACHE_NAME, previous);

  const retained = new Set([SHELL_CACHE_NAME, previous, META_CACHE_NAME, VERSION_CACHE_NAME].filter(Boolean));
  const deletions = cacheNames
    .filter((cacheName) => isOwnedCache(cacheName) && isRouteShellCache(cacheName) && !retained.has(cacheName))
    .map((cacheName) => caches.delete(cacheName).catch(() => false));
  await Promise.all(deletions);
  await self.clients.claim();
  remoteAssetSyncReady = true;
  if (ASSET_SOURCE) startRemoteAssetSync();
}

async function matchCache(cacheName, request) {
  if (!cacheName) return null;
  try {
    const cache = await caches.open(cacheName);
    // The same immutable asset can be installed by a worker request without
    // an Origin header and later requested by a module loader with one. Some
    // static servers emit `Vary: Origin`; matching that response literally
    // makes a present same-origin cache entry look absent while offline.
    // Cache names and request routing are already origin/route isolated, so
    // ignoring Vary here cannot cross application, API or origin boundaries.
    return await cache.match(request, { ignoreVary: true }) || null;
  } catch {
    return null;
  }
}

async function shellCacheOrder() {
  const registry = await readRegistry();
  const ordered = [SHELL_CACHE_NAME, registry?.current, registry?.previous];
  return [...new Set(ordered.filter((cacheName) => typeof cacheName === "string" && isRouteShellCache(cacheName)))];
}

async function matchShell(request) {
  const cacheNames = await shellCacheOrder();
  for (let index = 0; index < cacheNames.length; index += 1) {
    const response = await matchCache(cacheNames[index], request);
    if (response) return { response, stableFallback: index > 0 || cacheNames[index] !== SHELL_CACHE_NAME };
  }
  return { response: null, stableFallback: false };
}

async function cacheCurrentShell(request, response) {
  if (!response?.ok) return;
  const url = new URL(typeof request === "string" ? request : request.url);
  if (!isHashedShellAsset(url.pathname)) return;
  try {
    const cache = await caches.open(SHELL_CACHE_NAME);
    await cache.put(request, response);
  } catch {
    // Runtime caching is best-effort. The install-time shell remains intact.
  }
}

/** 远端资源源下载的资源在放入缓存前重写 Content-Type，避免浏览器按 HTML 解析 JS/CSS。 */
function remoteAssetContentType(relativePath, fallback) {
  if (relativePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (relativePath.endsWith(".js") || relativePath.endsWith(".mjs")) return "text/javascript; charset=utf-8";
  if (relativePath.endsWith(".json")) return "application/json; charset=utf-8";
  if (relativePath.endsWith(".svg")) return "image/svg+xml";
  return fallback || "application/octet-stream";
}

async function broadcastStatus(status, details = {}) {
  lastRuntimeStatus = { type: STATUS_MESSAGE_TYPE, status, ...details };
  try {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    clients.forEach((client) => client.postMessage(lastRuntimeStatus));
  } catch {
    // Status reporting must never make an otherwise valid offline response fail.
  }
}

async function fallbackVersionResponse(status) {
  const cached = await matchCache(VERSION_CACHE_NAME, VERSION_URL);
  if (!cached) return null;
  const headers = new Headers(cached.headers);
  headers.set(VERSION_FALLBACK_HEADER, "last-known-version");
  headers.set(VERSION_STATUS_HEADER, status);
  return new Response(await cached.arrayBuffer(), {
    status: cached.status,
    statusText: cached.statusText,
    headers,
  });
}

async function versionResponseIsValid(response) {
  if (!response.ok) return false;
  try {
    const payload = await response.clone().json();
    return Boolean(
      payload
      && typeof payload === "object"
      && typeof payload.buildId === "string"
      && payload.buildId.trim()
      && typeof payload.version === "string"
      && payload.version.trim(),
    );
  } catch {
    return false;
  }
}

async function withVersionStatus(response, status) {
  const headers = new Headers(response.headers);
  headers.set(VERSION_STATUS_HEADER, status);
  return new Response(await response.arrayBuffer(), {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function networkFirstVersion(request) {
  try {
    const response = await fetch(request, { cache: "no-store", credentials: "same-origin" });
    if (await versionResponseIsValid(response)) {
      const cache = await caches.open(VERSION_CACHE_NAME);
      await cache.put(VERSION_URL, response.clone());
      return response;
    }
    const fallback = await fallbackVersionResponse("version-check-failed");
    await broadcastStatus("version-check-failed", { routeKey: ROUTE_KEY, usedLastKnownVersion: Boolean(fallback) });
    return fallback || withVersionStatus(response, "version-check-failed");
  } catch {
    const fallback = await fallbackVersionResponse("network-unavailable");
    await broadcastStatus("network-unavailable", { routeKey: ROUTE_KEY, usedLastKnownVersion: Boolean(fallback) });
    return fallback || Response.error();
  }
}

async function networkFirstNavigation(request) {
  try {
    const response = await fetch(request);
    // The install-time index is an immutable stable checkpoint. An older
    // controlling worker may observe a candidate deployment before that
    // candidate finishes installing; overwriting the active cache here would
    // turn the previous-stable shell into a mixed-version fallback.
    if (response.ok) return response;
    const fallback = await matchShell(INDEX_URL);
    if (!fallback.response) return response;
    await broadcastStatus(fallback.stableFallback ? "stable-fallback" : "network-unavailable", {
      routeKey: ROUTE_KEY,
      previousStable: fallback.stableFallback,
    });
    return fallback.response;
  } catch {
    const fallback = await matchShell(INDEX_URL);
    await broadcastStatus(fallback.stableFallback ? "stable-fallback" : "network-unavailable", {
      routeKey: ROUTE_KEY,
      previousStable: fallback.stableFallback,
    });
    return fallback.response || Response.error();
  }
}

async function cacheFirstAsset(request) {
  const cached = await matchShell(request);
  if (cached.response) return cached.response;
  const url = new URL(request.url);
  const relativePath = url.pathname.replace(ROUTE_BASE, "");
  if (ASSET_SOURCE && relativePath.startsWith("assets/")) {
    // 远端资源源模式：hashed 资源只认 GitHub Pages（Cloudflare 上 /assets/* 会回退成
    // index.html，不能当 JS/CSS 缓存）；取到后写入同源 shell 缓存，二次访问直接命中。
    try {
      const remote = await fetchRemoteAssetWithRetry(assetSourceUrl(relativePath));
      const buffer = await remote.arrayBuffer();
      const headers = new Headers(remote.headers);
      headers.set("content-type", remoteAssetContentType(relativePath, headers.get("content-type")));
      const copy = new Response(buffer, { status: 200, headers });
      void cacheCurrentShell(request, copy.clone());
      return copy;
    } catch {
      return Response.error();
    }
  }
  let sameOriginResponse = null;
  try {
    sameOriginResponse = await fetch(request);
    if (sameOriginResponse.ok) {
      void cacheCurrentShell(request, sameOriginResponse.clone());
      return sameOriginResponse;
    }
  } catch {
    sameOriginResponse = null;
  }
  return sameOriginResponse || Response.error();
}

// ---- M9-CDN 拆分：远端资源源（GitHub Pages）同步 + 首次加载进度广播 ----

async function broadcastAssetProgress(update) {
  remoteAssetProgress = { ...remoteAssetProgress, ...update };
  try {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    clients.forEach((client) => client.postMessage(remoteAssetProgress));
  } catch {
    // 进度上报只是增强；不得影响资源下载。
  }
}

async function fetchRemoteAssetWithRetry(url) {
  let lastError = null;
  for (let attempt = 0; attempt < REMOTE_ASSET_RETRIES; attempt += 1) {
    try {
      const response = await fetch(url, { mode: "cors", credentials: "omit", cache: "no-store" });
      if (response.ok) return response;
      lastError = new Error(`remote asset HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < REMOTE_ASSET_RETRIES - 1) {
      await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
  throw lastError || new Error("remote asset unavailable");
}

/**
 * 从 ASSET_SOURCE 读取 assets-manifest.json，把尚未缓存的 hashed 资源并发下载到同源 shell 缓存。
 * 同源 fetch 命中缓存后直接返回，因此首次加载可视化只需监听进度即可。
 */
async function syncRemoteAssets() {
  if (!ASSET_SOURCE) return;
  const shellCache = await caches.open(SHELL_CACHE_NAME);
  await broadcastAssetProgress({
    phase: "manifest",
    completed: 0,
    total: 0,
    bytes: 0,
    totalBytes: 0,
    current: null,
    message: "正在检查本地资源",
  });
  let manifest = null;
  // 先读本构建已缓存的清单：命中则不发任何网络请求（二次访问秒开）。
  try {
    const cachedManifest = await shellCache.match(MANIFEST_CACHE_URL, { ignoreVary: true });
    if (cachedManifest) {
      manifest = parseAssetManifest(await cachedManifest.json(), BUILD_ID);
    }
  } catch {
    manifest = null;
  }
  if (!manifest) {
    try {
      const response = await fetchRemoteAssetWithRetry(assetManifestUrl());
      const text = await response.text();
      manifest = parseAssetManifest(JSON.parse(text), BUILD_ID);
      if (manifest) {
        await shellCache.put(MANIFEST_CACHE_URL, new Response(text, {
          headers: { "content-type": "application/json; charset=utf-8" },
        }));
      }
    } catch {
      manifest = null;
    }
  }
  if (!manifest) {
    await broadcastAssetProgress({ phase: "failed", message: "资源清单不可用" });
    return;
  }
  const missing = [];
  let plannedBytes = 0;
  for (const relativePath of manifest.paths) {
    const targetUrl = new URL(relativePath, new URL(ROUTE_BASE, self.location.origin)).href;
    const existing = await shellCache.match(targetUrl, { ignoreVary: true });
    if (existing) continue;
    missing.push(relativePath);
    plannedBytes += manifest.sizes[relativePath] || 0;
  }
  if (missing.length === 0) {
    await broadcastAssetProgress({ phase: "done", completed: manifest.paths.length, total: manifest.paths.length, message: "资源已就绪" });
    return;
  }
  await broadcastAssetProgress({
    phase: "downloading",
    completed: 0,
    total: missing.length,
    bytes: 0,
    totalBytes: plannedBytes,
    current: null,
    message: "正在从 GitHub 获取游戏资源",
  });
  let cursor = 0;
  let completed = 0;
  let bytes = 0;
  const totalKnown = plannedBytes;
  let failed = 0;
  const worker = async () => {
    while (cursor < missing.length) {
      const relativePath = missing[cursor];
      cursor += 1;
      const targetUrl = new URL(relativePath, new URL(ROUTE_BASE, self.location.origin)).href;
      try {
        const response = await fetchRemoteAssetWithRetry(assetSourceUrl(relativePath));
        const buffer = await response.arrayBuffer();
        const headers = new Headers(response.headers);
        headers.set("content-type", remoteAssetContentType(relativePath, headers.get("content-type")));
        await shellCache.put(targetUrl, new Response(buffer, { status: 200, headers }));
        completed += 1;
        bytes += buffer.byteLength;
      } catch {
        failed += 1;
      }
      await broadcastAssetProgress({
        phase: "downloading",
        completed,
        total: missing.length,
        bytes,
        totalBytes: totalKnown,
        current: relativePath.replace(/^assets\//, ""),
        message: "正在从 GitHub 获取游戏资源",
      });
    }
  };
  await Promise.all(Array.from({ length: Math.min(REMOTE_ASSET_CONCURRENCY, missing.length) }, () => worker()));
  if (failed > 0) {
    await broadcastAssetProgress({ phase: "failed", completed, total: missing.length, bytes, message: `有 ${failed} 个资源下载失败` });
    return;
  }
  await broadcastAssetProgress({
    phase: "done",
    completed,
    total: missing.length,
    bytes,
    totalBytes: totalKnown,
    current: null,
    message: "资源已就绪",
  });
}

function startRemoteAssetSync() {
  if (!ASSET_SOURCE || !remoteAssetSyncReady || remoteAssetTask) return;
  remoteAssetTask = syncRemoteAssets().catch(() => undefined).finally(() => {
    remoteAssetTask = null;
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(installShell());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(activateShell());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "GET_PWA_STATUS" && lastRuntimeStatus && event.source?.postMessage) {
    event.source.postMessage(lastRuntimeStatus);
  }
  if (event.data?.type === "SYNC_ASSET_SOURCE") startRemoteAssetSync();
  if (event.data?.type === "GET_ASSET_PROGRESS" && event.source?.postMessage) {
    event.source.postMessage(remoteAssetProgress);
  }
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET"
    || url.origin !== self.location.origin
    || url.pathname.startsWith("/api/")
    || !requestBelongsToRoute(url.pathname)
  ) return;

  if (url.pathname === new URL(VERSION_URL).pathname) {
    event.respondWith(networkFirstVersion(event.request));
    return;
  }
  if (event.request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(event.request));
    return;
  }
  event.respondWith(cacheFirstAsset(event.request));
});
