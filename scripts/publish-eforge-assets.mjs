#!/usr/bin/env node
// 把 dist-assets 发布到 GitHub 资源仓库（默认 panxian-AI/Eforge-assets）。
// 走 Git Data API（本机 git 推送凭据可能过期），令牌来自环境变量 GH_PAT 或 .tmp-eforge/.gh_token。
// 用法：node scripts/publish-eforge-assets.mjs [--repo=panxian-AI/Eforge-assets] [--branch=main] [--message=...]
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assetsDir = path.join(root, "dist-assets");
const argValue = (prefix, fallback) => {
  const found = process.argv.slice(2).find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
};
const [owner, repo] = argValue("--repo=", "panxian-AI/Eforge-assets").split("/");
const branch = argValue("--branch=", "main");
const token = process.env.GH_PAT?.trim() || (existsSync(path.join(root, ".tmp-eforge", ".gh_token")) ? readFileSync(path.join(root, ".tmp-eforge", ".gh_token"), "utf8").trim() : "");
if (!token) throw new Error("缺少 GitHub 令牌（GH_PAT 或 .tmp-eforge/.gh_token）");
if (!existsSync(path.join(assetsDir, "assets-manifest.json"))) throw new Error("缺少 dist-assets/assets-manifest.json，请先运行 build-eforge-split.mjs");

const api = `https://api.github.com/repos/${owner}/${repo}`;
const headers = {
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "eforge-assets-publisher",
};

async function call(method, url, body) {
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        method,
        headers: { ...headers, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (response.status < 500 && response.status !== 429) return { status: response.status, data: await response.json().catch(() => null), text: "" };
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  throw lastError || new Error("GitHub API 请求失败");
}

function walk(dir, base = dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, base, out);
    else out.push(path.relative(base, full).replace(/\\/g, "/"));
  }
  return out;
}

const manifest = JSON.parse(readFileSync(path.join(assetsDir, "assets-manifest.json"), "utf8"));
const files = walk(assetsDir).sort();
console.log(`[publish] ${owner}/${repo}@${branch} buildId=${manifest.buildId} files=${files.length}`);

// 用 git blob sha 判断文件是否真的变化。只比字节数会漏掉等长改动
// （例如 assets-manifest.json 换 buildId 时长度恰好不变），导致清单指向旧资源。
function blobSha(buffer) {
  const header = Buffer.from(`blob ${buffer.byteLength}\0`, "utf8");
  return createHash("sha1").update(header).update(buffer).digest("hex");
}

// 远端 head：仓库可能为空
let headSha = null;
let baseTree = null;
const head = await call("GET", `${api}/git/ref/heads/${branch}`);
if (head.status === 200) {
  headSha = head.data.object.sha;
  const commit = await call("GET", `${api}/git/commits/${headSha}`);
  baseTree = commit.data.tree.sha;
} else {
  // 空仓库：先用 contents API 写入 .nojekyll 初始化
  const init = await call("PUT", `${api}/contents/.nojekyll`, {
    message: "chore: init assets repo",
    content: Buffer.from("").toString("base64"),
  });
  if (init.status >= 400 && init.status !== 422) throw new Error(`初始化仓库失败：${init.status}`);
  const again = await call("GET", `${api}/git/ref/heads/${branch}`);
  if (again.status !== 200) throw new Error(`初始化后仍无分支：${again.status}`);
  headSha = again.data.object.sha;
  baseTree = (await call("GET", `${api}/git/commits/${headSha}`)).data.tree.sha;
}

// 远端已有文件与本地一致时跳过上传，减少 API 调用
const existing = new Map();
if (baseTree) {
  const tree = await call("GET", `${api}/git/trees/${baseTree}?recursive=1`);
  for (const entry of tree.data?.tree ?? []) {
    if (entry.type === "blob") existing.set(entry.path, entry);
  }
}

const tree = [];
let uploaded = 0;
let skipped = 0;
for (const relativePath of files) {
  const data = readFileSync(path.join(assetsDir, relativePath));
  const sha = blobSha(data);
  const known = existing.get(relativePath);
  if (known && known.sha === sha) {
    tree.push({ path: relativePath, mode: "100644", type: "blob", sha: known.sha });
    skipped += 1;
    continue;
  }
  const blob = await call("POST", `${api}/git/blobs`, { content: data.toString("base64"), encoding: "base64" });
  if (blob.status >= 400) throw new Error(`上传 blob 失败：${relativePath} (${blob.status})`);
  tree.push({ path: relativePath, mode: "100644", type: "blob", sha: blob.data.sha });
  uploaded += 1;
}
console.log(`[publish] blobs uploaded=${uploaded} reused=${skipped}`);

const newTree = await call("POST", `${api}/git/trees`, baseTree ? { base_tree: baseTree, tree } : { tree });
if (newTree.status >= 400) throw new Error(`创建 tree 失败：${newTree.status}`);
const now = new Date().toISOString();
const ident = { name: "panxian-AI", email: "346913944+panxian-AI@users.noreply.github.com", date: now };
const message = argValue("--message=", `chore(assets): 发布网页资源 ${files.length} 个（buildId ${manifest.buildId}）`);
const commit = await call("POST", `${api}/git/commits`, {
  message,
  tree: newTree.data.sha,
  parents: headSha ? [headSha] : [],
  author: ident,
  committer: ident,
});
if (commit.status >= 400) throw new Error(`创建 commit 失败：${commit.status}`);
if (headSha) {
  const ref = await call("PATCH", `${api}/git/refs/heads/${branch}`, { sha: commit.data.sha, force: false });
  if (ref.status >= 400) throw new Error(`更新分支失败：${ref.status} ${JSON.stringify(ref.data)}`);
} else {
  const ref = await call("POST", `${api}/git/refs`, { ref: `refs/heads/${branch}`, sha: commit.data.sha });
  if (ref.status >= 400) throw new Error(`创建分支失败：${ref.status}`);
}
console.log(`[publish] commit ${commit.data.sha.slice(0, 10)} pushed to ${branch}`);
