import { isEforgeRules } from "../game/eforge/flags";
import { isVisibleBuildingId, isVisibleItemId, isVisibleRecipeId } from "./catalog";
import type {
  BlueprintBeltTemplate,
  BlueprintDefinition,
  BlueprintEntityTemplate,
  BlueprintMirror,
  BlueprintPipeTemplate,
  BlueprintRotation,
} from "../game/types";

/**
 * M5 · C8 系统蓝图分享码（§4.10）：
 *   `EFB1.` + base64url(zstd(JSON 蓝图最小字段)) + 4 字节 CRC32 校验（8 位 hex）。
 * 全程纯 JS（浏览器无 zlib）：zstd Raw/RLE 帧编码 + 自写解码，并以 Node
 * `zlib.zstdDecompressSync` 交叉验证帧格式。导入校验体积（≤256KB）、节点数
 * （≤2048）、ID 合法性、跨模式拒绝（仅 eforge 模式允许）。
 */
export const EFB1_PREFIX = "EFB1.";
export const EFB1_MAX_BYTES = 256 * 1024;
export const EFB1_MAX_ENTITIES = 2048;
export const EFB1_MAX_BELTS = 8192;
export const EFB1_MAX_PIPES = 2048;

/** zstd 帧头：magic `28 b5 2f fd` + FHD `00` + Window_Descriptor `58`。 */
const ZSTD_MAGIC = [0x28, 0xb5, 0x2f, 0xfd] as const;
const ZSTD_FHD = 0x00;
const ZSTD_WINDOW_DESCRIPTOR = 0x58;
const ZSTD_RAW_BLOCK_MAX = 131072;

export interface Efb1Result {
  ok: boolean;
  code?: string;
  blueprint?: BlueprintDefinition;
  reason?: string;
}

interface Efb1Entity {
  key: string;
  buildingId: string;
  dx: number;
  dy: number;
  count?: number;
  recipeId?: string;
  storedItemId?: string;
  energyMode?: string;
  fuelItemId?: string;
}

interface Efb1Belt {
  key: string;
  sourceKey: string;
  targetKey: string;
  itemId: string;
  lanes: number;
  tier: number;
  rateLimitPerMin?: number;
  stackSize?: number;
}

interface Efb1Pipe {
  key: string;
  sourceKey: string;
  targetKey: string;
  itemId: string;
  tier: number;
  rateLimitPerMin?: number;
  tunnel?: boolean;
}

interface Efb1Payload {
  v: 1;
  name: string;
  entities: Efb1Entity[];
  belts?: Efb1Belt[];
  pipes?: Efb1Pipe[];
  rotation?: BlueprintRotation;
  mirror?: BlueprintMirror;
}

/* ────────────────────────── CRC32（4 字节校验） ────────────────────────── */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/* ────────────────────────── base64url（纯 JS） ────────────────────────── */

const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += B64_CHARS[(triple >>> 18) & 63];
    out += B64_CHARS[(triple >>> 12) & 63];
    if (i + 1 < bytes.length) out += B64_CHARS[(triple >>> 6) & 63];
    if (i + 2 < bytes.length) out += B64_CHARS[triple & 63];
  }
  return out;
}

export function base64UrlToBytes(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  const out: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (let i = 0; i < text.length; i++) {
    const value = B64_CHARS.indexOf(text[i]);
    if (value < 0) return null;
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >>> bits) & 0xff);
    }
  }
  if (bits >= 6) return null; // 非法尾部（多余的非零填充位）
  return Uint8Array.from(out);
}

/* ────────────────────────── zstd Raw/RLE 帧（纯 JS） ────────────────────────── */

export function encodeZstdRawFrame(payload: Uint8Array): Uint8Array {
  const parts: number[] = [...ZSTD_MAGIC, ZSTD_FHD, ZSTD_WINDOW_DESCRIPTOR];
  for (let i = 0; i < payload.length; i += ZSTD_RAW_BLOCK_MAX) {
    const chunk = payload.subarray(i, i + ZSTD_RAW_BLOCK_MAX);
    const last = i + ZSTD_RAW_BLOCK_MAX >= payload.length ? 1 : 0;
    const header = last | (0 << 1) | (chunk.length << 3); // type 0 = Raw
    parts.push(header & 0xff, (header >>> 8) & 0xff, (header >>> 16) & 0xff);
    for (let j = 0; j < chunk.length; j++) parts.push(chunk[j]);
  }
  // 空负载也写 1 个 last=1 的 Raw 空块，保证帧合法。
  if (payload.length === 0) parts.push(0x01, 0x00, 0x00);
  return Uint8Array.from(parts);
}

export function decodeZstdRawFrame(frame: Uint8Array): Uint8Array | null {
  if (frame.length < 6 + 3) return null;
  for (let i = 0; i < 4; i++) if (frame[i] !== ZSTD_MAGIC[i]) return null;
  if (frame[4] !== ZSTD_FHD || frame[5] !== ZSTD_WINDOW_DESCRIPTOR) return null;
  const out: number[] = [];
  let offset = 6;
  let last = 0;
  while (!last) {
    if (offset + 3 > frame.length) return null;
    const header = frame[offset] | (frame[offset + 1] << 8) | (frame[offset + 2] << 16);
    offset += 3;
    last = header & 1;
    const blockType = (header >>> 1) & 3;
    const size = (header >>> 3) & 0x1fffff;
    if (blockType === 0) {
      // Raw 块
      if (offset + size > frame.length) return null;
      for (let i = 0; i < size; i++) out.push(frame[offset + i]);
      offset += size;
    } else if (blockType === 1) {
      // RLE 块：单字节重复 size 次
      if (offset + 1 > frame.length) return null;
      const value = frame[offset++];
      for (let i = 0; i < size; i++) out.push(value);
    } else {
      return null; // 不支持 Compressed / Reserved 块
    }
  }
  return Uint8Array.from(out);
}

/* ────────────────────────── 最小字段提取与校验 ────────────────────────── */

function isFiniteInt(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value);
}

function isRotation(value: unknown): value is BlueprintRotation {
  return value === 0 || value === 90 || value === 180 || value === 270;
}

function isMirror(value: unknown): value is BlueprintMirror {
  return value === "none" || value === "horizontal";
}

function toPayload(definition: BlueprintDefinition): Efb1Payload | null {
  if (!definition || !Array.isArray(definition.entities)) return null;
  if (definition.entities.length > EFB1_MAX_ENTITIES) return null;
  if ((definition.belts?.length ?? 0) > EFB1_MAX_BELTS) return null;
  if ((definition.pipes?.length ?? 0) > EFB1_MAX_PIPES) return null;
  const seenKeys = new Set<string>();
  const entities: Efb1Entity[] = [];
  for (const entity of definition.entities) {
    if (!entity?.key || seenKeys.has(entity.key)) return null;
    if (!isVisibleBuildingId(entity.buildingId)) return null;
    if (entity.recipeId !== undefined && !isVisibleRecipeId(entity.recipeId)) return null;
    if (entity.storedItemId !== undefined && !isVisibleItemId(entity.storedItemId)) return null;
    if (entity.fuelItemId !== undefined && !isVisibleItemId(entity.fuelItemId)) return null;
    if (!entity.offset || !isFiniteInt(entity.offset.x) || !isFiniteInt(entity.offset.y)) return null;
    seenKeys.add(entity.key);
    entities.push({
      key: entity.key,
      buildingId: entity.buildingId,
      dx: entity.offset.x,
      dy: entity.offset.y,
      ...(entity.machineCount > 1 ? { count: entity.machineCount } : {}),
      ...(entity.recipeId ? { recipeId: entity.recipeId } : {}),
      ...(entity.storedItemId ? { storedItemId: entity.storedItemId } : {}),
      ...(entity.energyMode ? { energyMode: entity.energyMode } : {}),
      ...(entity.fuelItemId ? { fuelItemId: entity.fuelItemId } : {}),
    });
  }
  // 所有 belt/pipe 的 itemId 与端点 key 必须合法
  const belts: Efb1Belt[] = [];
  for (const belt of definition.belts ?? []) {
    if (!belt?.key || !seenKeys.has(belt.sourceKey) || !seenKeys.has(belt.targetKey)) return null;
    if (!isVisibleItemId(belt.itemId)) return null;
    belts.push({
      key: belt.key,
      sourceKey: belt.sourceKey,
      targetKey: belt.targetKey,
      itemId: belt.itemId,
      lanes: belt.lanes,
      tier: belt.tier,
      ...(belt.rateLimitPerMin !== undefined ? { rateLimitPerMin: belt.rateLimitPerMin } : {}),
      ...(belt.stackSize !== undefined ? { stackSize: belt.stackSize } : {}),
    });
  }
  const pipes: Efb1Pipe[] = [];
  for (const pipe of definition.pipes ?? []) {
    if (!pipe?.key || !seenKeys.has(pipe.sourceKey) || !seenKeys.has(pipe.targetKey)) return null;
    if (!isVisibleItemId(pipe.itemId)) return null;
    pipes.push({
      key: pipe.key,
      sourceKey: pipe.sourceKey,
      targetKey: pipe.targetKey,
      itemId: pipe.itemId,
      tier: pipe.tier,
      ...(pipe.rateLimitPerMin !== undefined ? { rateLimitPerMin: pipe.rateLimitPerMin } : {}),
      ...(pipe.tunnel ? { tunnel: true } : {}),
    });
  }
  return {
    v: 1,
    name: String(definition.name ?? "").slice(0, 32),
    entities,
    ...(belts.length ? { belts } : {}),
    ...(pipes.length ? { pipes } : {}),
    ...(definition.rotation !== undefined ? { rotation: definition.rotation } : {}),
    ...(definition.mirror !== undefined ? { mirror: definition.mirror } : {}),
  };
}

function fromPayload(payload: Efb1Payload): BlueprintDefinition | null {
  if (!payload || payload.v !== 1 || typeof payload.name !== "string") return null;
  if (!Array.isArray(payload.entities) || payload.entities.length > EFB1_MAX_ENTITIES) return null;
  if (payload.belts !== undefined && (!Array.isArray(payload.belts) || payload.belts.length > EFB1_MAX_BELTS)) return null;
  if (payload.pipes !== undefined && (!Array.isArray(payload.pipes) || payload.pipes.length > EFB1_MAX_PIPES)) return null;
  if (payload.rotation !== undefined && !isRotation(payload.rotation)) return null;
  if (payload.mirror !== undefined && !isMirror(payload.mirror)) return null;
  const keys = new Set<string>();
  const entities: BlueprintEntityTemplate[] = [];
  for (const item of payload.entities) {
    if (!item || typeof item.key !== "string" || !item.key || keys.has(item.key)) return null;
    if (!isVisibleBuildingId(item.buildingId)) return null;
    if (item.recipeId !== undefined && !isVisibleRecipeId(item.recipeId)) return null;
    if (item.storedItemId !== undefined && !isVisibleItemId(item.storedItemId)) return null;
    if (item.fuelItemId !== undefined && !isVisibleItemId(item.fuelItemId)) return null;
    if (item.energyMode !== undefined && item.energyMode !== "auto" && item.energyMode !== "charge" && item.energyMode !== "discharge") return null;
    if (item.count !== undefined && (!isFiniteInt(item.count) || item.count < 1 || item.count > 100)) return null;
    if (!isFiniteInt(item.dx) || !isFiniteInt(item.dy)) return null;
    keys.add(item.key);
    entities.push({
      key: item.key,
      buildingId: item.buildingId as BlueprintEntityTemplate["buildingId"],
      offset: { x: item.dx, y: item.dy },
      machineCount: item.count ?? 1,
      ...(item.recipeId ? { recipeId: item.recipeId as BlueprintEntityTemplate["recipeId"] } : {}),
      ...(item.storedItemId ? { storedItemId: item.storedItemId as BlueprintEntityTemplate["storedItemId"] } : {}),
      ...(item.energyMode ? { energyMode: item.energyMode } : {}),
      ...(item.fuelItemId ? { fuelItemId: item.fuelItemId as BlueprintEntityTemplate["fuelItemId"] } : {}),
    });
  }
  const belts: BlueprintBeltTemplate[] = [];
  for (const belt of payload.belts ?? []) {
    if (!belt || typeof belt.key !== "string" || !keys.has(belt.sourceKey) || !keys.has(belt.targetKey)) return null;
    if (!isVisibleItemId(belt.itemId) || !isFiniteInt(belt.lanes) || belt.lanes < 1 || !isFiniteInt(belt.tier)) return null;
    belts.push({
      key: belt.key,
      sourceKey: belt.sourceKey,
      targetKey: belt.targetKey,
      itemId: belt.itemId as BlueprintBeltTemplate["itemId"],
      lanes: belt.lanes,
      tier: belt.tier as BlueprintBeltTemplate["tier"],
      sorterTier: 1,
      priority: 1,
      ...(belt.rateLimitPerMin !== undefined ? { rateLimitPerMin: belt.rateLimitPerMin } : {}),
      ...(belt.stackSize !== undefined ? { stackSize: belt.stackSize as BlueprintBeltTemplate["stackSize"] } : {}),
    });
  }
  const pipes: BlueprintPipeTemplate[] = [];
  for (const pipe of payload.pipes ?? []) {
    if (!pipe || typeof pipe.key !== "string" || !keys.has(pipe.sourceKey) || !keys.has(pipe.targetKey)) return null;
    if (!isVisibleItemId(pipe.itemId) || !isFiniteInt(pipe.tier)) return null;
    pipes.push({
      key: pipe.key,
      sourceKey: pipe.sourceKey,
      targetKey: pipe.targetKey,
      itemId: pipe.itemId as BlueprintPipeTemplate["itemId"],
      tier: pipe.tier,
      priority: 1,
      ...(pipe.rateLimitPerMin !== undefined ? { rateLimitPerMin: pipe.rateLimitPerMin } : {}),
      ...(pipe.tunnel ? { tunnel: true } : {}),
    });
  }
  return {
    id: "", // 由导入方分配新 id
    name: payload.name.slice(0, 32),
    entities,
    belts,
    ...(pipes.length ? { pipes } : {}),
    ...(payload.rotation !== undefined ? { rotation: payload.rotation } : {}),
    ...(payload.mirror !== undefined ? { mirror: payload.mirror } : {}),
  };
}

/* ────────────────────────── 对外 API ────────────────────────── */

/** 生成 `EFB1.` 分享码；非 eforge 模式或含非法 ID / 超限时拒绝。 */
export function encodeBlueprintShareCode(definition: BlueprintDefinition): Efb1Result {
  if (!isEforgeRules()) return { ok: false, reason: "分享码仅适用于集成工造模式" };
  const payload = toPayload(definition);
  if (!payload) return { ok: false, reason: "蓝图包含非法内容或超出节点/连线上限" };
  const json = new TextEncoder().encode(JSON.stringify(payload));
  if (json.length > EFB1_MAX_BYTES) return { ok: false, reason: "蓝图内容超过 256 KB 上限" };
  const frame = encodeZstdRawFrame(json);
  if (frame.length > EFB1_MAX_BYTES) return { ok: false, reason: "分享码压缩数据超过 256 KB 上限" };
  const checksum = crc32(frame).toString(16).padStart(8, "0");
  const code = `${EFB1_PREFIX}${bytesToBase64Url(frame)}-${checksum}`;
  if (code.length > EFB1_MAX_BYTES) return { ok: false, reason: "分享码超过 256 KB 上限" };
  return { ok: true, code };
}

/** 解析 `EFB1.` 分享码；校验前缀、体积、校验和、zstd 帧、JSON、节点数与 ID 合法性。 */
export function decodeBlueprintShareCode(raw: string): Efb1Result {
  if (!isEforgeRules()) return { ok: false, reason: "分享码仅适用于集成工造模式" };
  if (typeof raw !== "string" || !raw.startsWith(EFB1_PREFIX)) return { ok: false, reason: "不是有效的 EFB1. 分享码" };
  if (raw.length > EFB1_MAX_BYTES) return { ok: false, reason: "分享码超过 256 KB 上限" };
  const body = raw.slice(EFB1_PREFIX.length);
  const dash = body.lastIndexOf("-");
  if (dash < 0) return { ok: false, reason: "分享码缺少校验位" };
  const encoded = body.slice(0, dash);
  const checksum = body.slice(dash + 1);
  if (!/^[0-9a-f]{8}$/.test(checksum)) return { ok: false, reason: "分享码校验位格式错误" };
  const frame = base64UrlToBytes(encoded);
  if (!frame || frame.length === 0 || frame.length > EFB1_MAX_BYTES) return { ok: false, reason: "分享码编码无效" };
  if (crc32(frame).toString(16).padStart(8, "0") !== checksum) return { ok: false, reason: "分享码校验失败：内容已损坏" };
  const json = decodeZstdRawFrame(frame);
  if (!json || json.length > EFB1_MAX_BYTES) return { ok: false, reason: "分享码压缩帧无效" };
  let payload: Efb1Payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(json)) as Efb1Payload;
  } catch {
    return { ok: false, reason: "分享码 JSON 解析失败" };
  }
  const blueprint = fromPayload(payload);
  if (!blueprint) return { ok: false, reason: "分享码包含非法 ID、超限节点或无效连线" };
  return { ok: true, blueprint };
}
