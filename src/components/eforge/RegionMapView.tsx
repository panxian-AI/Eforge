import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from "react";
import type { GameState, PlanetId } from "../../game/types";
import type { RegionBaseSlot } from "../../eforge/types";
import { ITEMS } from "../../game/content";
import {
  getCreatureZone,
  getEforgeRegionRules,
  getRegionNodes,
  harvestForageSpot,
  type HarvestFailReason,
} from "../../game/eforge/region";
import { getEforgeRegionReadModel, type EforgeRegionNodeReadout } from "../../game/eforge/regionReadModel";
import { collectEforgeHints } from "../../game/eforge/briefing";
import { BaseSwitcher } from "./BaseSwitcher";
import { ForagePanel } from "./ForagePanel";
import { RegionLinkDialog } from "./RegionLinkDialog";
import { RegionSitePanel } from "./RegionSitePanel";

export interface RegionMapViewProps {
  state: GameState;
  onClose: () => void;
  onEnterBase: (planetId: PlanetId) => void;
  onCommit: (updater: (current: GameState) => GameState) => boolean | void;
  onNotice?: (message: string) => void;
  /** M7：据点面板入口（据点节点面板 / 顶栏「据点」）。 */
  onOpenOutpost?: () => void;
}

const TILE = 64;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2;
const FORAGE_HIT_RADIUS = 14;
const NODE_HIT_RADIUS = 24;

const RESOURCE_COLORS: Record<string, string> = {
  ef_originium_ore: "#e0a84e",
  ef_amethyst_ore: "#b07fd6",
  ef_blueiron_ore: "#6f9fd8",
  ef_copper_ore: "#c97a4a",
  ef_water: "#5fb6e8",
  ef_liquid_acid: "#9ad15a",
  ef_gas_inert: "#a7b6c8",
  ef_gas_xiranite: "#d8b86a",
};

/** 生物聚集区生态色（§4.2.8）：fang 褐、swarm 黄绿、shoal 蓝、herd 灰绿（ink/aroma 为 P2 预留）。 */
const ECO_COLORS: Record<string, string> = {
  fang: "#a97b58",
  swarm: "#9fb34a",
  shoal: "#5b9fd0",
  herd: "#7f9682",
  ink: "#6b6f8c",
  aroma: "#b08a7a",
};

const ECO_LABELS: Record<string, string> = {
  fang: "兽群",
  swarm: "虫群",
  shoal: "水栖",
  herd: "大兽群",
  ink: "墨兽",
  aroma: "异香兽",
};

/** 野采点分组配色（§4.2.10.7）：valley 绿、wuling 金、wild 青、variant 紫。 */
const FORAGE_GROUP_COLORS: Record<string, string> = {
  valley: "#6fcf8a",
  wuling: "#e4c15a",
  wild: "#57c7c7",
  variant: "#b07fd6",
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function formatDuration(steps: number): string {
  const total = Math.max(0, Math.floor(steps));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function itemName(itemId: string): string {
  return (ITEMS as unknown as Record<string, { name?: string } | undefined>)[itemId]?.name ?? itemId;
}

function nodeColor(readout: EforgeRegionNodeReadout): string {
  const { node } = readout;
  if (node.type === "base") return "#5fd0c0";
  if (node.type === "outpost") return "#c9a85f";
  if (node.type === "geothermal") return "#e07a4f";
  if (node.type === "creature") {
    const eco = getCreatureZone(node.id)?.eco ?? "fang";
    return ECO_COLORS[eco] ?? "#9aa7b0";
  }
  return RESOURCE_COLORS[node.resource ?? ""] ?? "#9aa7b0";
}

function nodeRingColor(readout: EforgeRegionNodeReadout): string {
  if (!readout.unlocked) return "rgba(150, 160, 160, 0.45)";
  if (readout.extractor) {
    switch (readout.extractor.status) {
      case "running": return "#7fe3c8";
      case "no_power": return "#f07a6a";
      case "buffer_full": return "#f0b35a";
      case "disabled": return "#7c8a89";
      default: return "#9fb8c9";
    }
  }
  return "rgba(200, 230, 225, 0.35)";
}

function nodeGlyph(readout: EforgeRegionNodeReadout): string {
  const { node } = readout;
  if (node.type === "base") return "核";
  if (node.type === "outpost") return "据";
  if (node.type === "geothermal") return "热";
  if (node.type === "creature") {
    const eco = getCreatureZone(node.id)?.eco ?? "fang";
    return ECO_LABELS[eco]?.slice(0, 1) ?? "兽";
  }
  return node.name.slice(0, 1) || "点";
}

function harvestFailText(reason: HarvestFailReason, name: string, baseName: string): string {
  switch (reason) {
    case "warehouse_full": return `${baseName}仓库已满，无法入库：${name}`;
    case "base_locked": return `${baseName}尚未解锁，无法入库`;
    case "not_ready": return `${name} 再生中`;
    case "locked": return `${name} 尚未解锁`;
    case "unknown_spot": return "未找到野采点";
    default: return "采集失败";
  }
}

interface HoverTarget {
  kind: "forage" | "node";
  id: string;
  x: number;
  y: number;
}

/**
 * 区域图（C10 一期 + P1-A 生物聚集区 + P1-C 野采点，§4.2.8 / §4.2.10.7）：
 * Canvas2D 单画布绘制有限二维平面（128×80 格）、节点状态环、链接曲线与 56 处野采点；
 * 右侧面板负责采集站/收集器/链接/基地操作，野采点面板由顶栏「野采」按钮或点击未就绪点打开。
 */
export function RegionMapView({ state, onClose, onEnterBase, onCommit, onNotice, onOpenOutpost }: RegionMapViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readModel = useMemo(() => getEforgeRegionReadModel(state), [state]);
  const nodes = useMemo(() => getRegionNodes(), []);
  // M7 · C7：提示角标（节点 / 基地）——按 state 记忆，不在 rAF 每帧重算。
  const hintSiteIds = useMemo(() => {
    const sites = new Set<string>();
    for (const hint of collectEforgeHints(state)) if (hint.siteId) sites.add(hint.siteId);
    return sites;
  }, [state]);
  const hintBaseSlots = useMemo(() => {
    const slots = new Set<string>();
    for (const hint of collectEforgeHints(state)) if (hint.baseSlot) slots.add(hint.baseSlot);
    return slots;
  }, [state]);
  const rules = getEforgeRegionRules();
  const widthTiles = rules?.widthTiles ?? 128;
  const heightTiles = rules?.heightTiles ?? 80;
  const worldWidth = widthTiles * TILE;
  const worldHeight = heightTiles * TILE;
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [view, setView] = useState({ zoom: 1, panX: 0, panY: 0 });
  const [linkDialog, setLinkDialog] = useState<{ kind: "logistics" | "power"; siteId?: string; fromBaseSlot?: RegionBaseSlot } | null>(null);
  const [storageSlot, setStorageSlot] = useState<RegionBaseSlot>("home");
  const [foragePanelOpen, setForagePanelOpen] = useState(false);
  const [forageFocusSpecies, setForageFocusSpecies] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverTarget | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; panX: number; panY: number; moved: boolean } | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const readModelRef = useRef(readModel);
  readModelRef.current = readModel;
  const selectedRef = useRef(selectedNodeId);
  selectedRef.current = selectedNodeId;
  const hoverRef = useRef(hover);
  hoverRef.current = hover;

  const unlockedBaseSlots = readModel.bases.filter((base) => base.unlocked);
  const effectiveStorageSlot: RegionBaseSlot = unlockedBaseSlots.some((base) => base.slot === storageSlot)
    ? storageSlot
    : "home";
  const storageBaseName = readModel.bases.find((base) => base.slot === effectiveStorageSlot)?.name ?? "主基地";
  const forage = readModel.forage;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (linkDialog) setLinkDialog(null);
      else if (foragePanelOpen) {
        setForagePanelOpen(false);
        setForageFocusSpecies(null);
      } else onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [linkDialog, foragePanelOpen, onClose]);

  const toScreen = useCallback((worldX: number, worldY: number, canvasWidth: number, canvasHeight: number, currentView: { zoom: number; panX: number; panY: number }) => {
    const fit = Math.min(canvasWidth / worldWidth, canvasHeight / worldHeight) * 0.94;
    const scale = Math.max(0.01, fit * currentView.zoom);
    const offsetX = (canvasWidth - worldWidth * scale) / 2 + currentView.panX;
    const offsetY = (canvasHeight - worldHeight * scale) / 2 + currentView.panY;
    return { x: offsetX + worldX * scale, y: offsetY + worldY * scale, scale };
  }, [worldWidth, worldHeight]);

  useEffect(() => {
    let raf = 0;
    let active = true;
    const draw = (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const canvasWidth = Math.max(1, Math.floor(rect.width || canvas.clientWidth || 0));
      const canvasHeight = Math.max(1, Math.floor(rect.height || canvas.clientHeight || 0));
      const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
      if (canvas.width !== Math.floor(canvasWidth * dpr) || canvas.height !== Math.floor(canvasHeight * dpr)) {
        canvas.width = Math.floor(canvasWidth * dpr);
        canvas.height = Math.floor(canvasHeight * dpr);
      }
      const ctx = canvas.getContext?.("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const currentView = viewRef.current;
      const currentModel = readModelRef.current;
      const fit = Math.min(canvasWidth / worldWidth, canvasHeight / worldHeight) * 0.94;
      const scale = Math.max(0.01, fit * currentView.zoom);
      const offsetX = (canvasWidth - worldWidth * scale) / 2 + currentView.panX;
      const offsetY = (canvasHeight - worldHeight * scale) / 2 + currentView.panY;
      const screenOf = (tileX: number, tileY: number) => ({ x: offsetX + tileX * TILE * scale, y: offsetY + tileY * TILE * scale });

      // 底图
      const gradient = ctx.createLinearGradient(0, 0, canvasWidth, canvasHeight);
      gradient.addColorStop(0, "#0b1716");
      gradient.addColorStop(1, "#0e1d1b");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
      ctx.strokeStyle = "rgba(120, 200, 190, 0.08)";
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= widthTiles; gx += 8) {
        const a = screenOf(gx, 0);
        const b = screenOf(gx, heightTiles);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      for (let gy = 0; gy <= heightTiles; gy += 8) {
        const a = screenOf(0, gy);
        const b = screenOf(widthTiles, gy);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(120, 200, 190, 0.35)";
      ctx.strokeRect(offsetX, offsetY, worldWidth * scale, worldHeight * scale);

      const nodeById = new Map(nodes.map((node) => [node.id, node]));
      const baseNodeId = (slot: string) => nodes.find((node) => node.type === "base" && node.slot === slot)?.id;
      const endpointPoint = (endpoint: { kind: "site"; siteId: string } | { kind: "base"; slot: string }) => {
        const nodeId = endpoint.kind === "site" ? endpoint.siteId : baseNodeId(endpoint.slot);
        const node = nodeId ? nodeById.get(nodeId) : undefined;
        return node ? screenOf(node.x, node.y) : null;
      };

      // 链接曲线
      for (const link of state.eforge?.region.links ?? []) {
        const from = endpointPoint(link.from);
        const to = endpointPoint(link.to);
        if (!from || !to) continue;
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const length = Math.hypot(dx, dy) || 1;
        const nx = -dy / length;
        const ny = dx / length;
        const bend = Math.min(70, length * 0.14) * (link.kind === "logistics" ? 1 : -1);
        const cx = (from.x + to.x) / 2 + nx * bend;
        const cy = (from.y + to.y) / 2 + ny * bend;
        const isPower = link.kind === "power";
        ctx.save();
        ctx.strokeStyle = !link.enabled ? "rgba(130, 140, 140, 0.5)" : isPower ? "#e6c65a" : "#58c9a0";
        ctx.lineWidth = isPower ? 1.6 : 2.2;
        if (ctx.setLineDash) {
          ctx.setLineDash(isPower ? [5, 5] : [10, 8]);
          ctx.lineDashOffset = -((time / (isPower ? 90 : 60)) % 1000);
        }
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.quadraticCurveTo(cx, cy, to.x, to.y);
        ctx.stroke();
        ctx.restore();
      }

      // 野采点（§4.2.10.7）：10px 圆底 + 品种首字 glyph；就绪亮色呼吸、再生中灰 + 环形进度、未解锁灰 + 小锁
      const hovered = hoverRef.current;
      for (let index = 0; index < currentModel.forage.spots.length; index++) {
        const spot = currentModel.forage.spots[index];
        const point = screenOf(spot.x, spot.y);
        const groupColor = FORAGE_GROUP_COLORS[spot.group] ?? "#9aa7b0";
        const radius = 5.5;
        const pulse = spot.unlocked && spot.ready ? 0.62 + 0.38 * Math.sin(time / 420 + index * 1.7) : 1;
        ctx.save();
        if (spot.unlocked && spot.ready) {
          // 呼吸高亮
          ctx.beginPath();
          ctx.arc(point.x, point.y, radius + 4.5, 0, Math.PI * 2);
          ctx.fillStyle = groupColor;
          ctx.globalAlpha = 0.16 + 0.14 * pulse;
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = !spot.unlocked ? "rgba(120, 132, 132, 0.65)" : spot.ready ? groupColor : "rgba(110, 124, 124, 0.82)";
        ctx.fill();
        if (hovered?.kind === "forage" && hovered.id === spot.spotId) {
          ctx.lineWidth = 2;
          ctx.strokeStyle = "#eaf7f4";
          ctx.stroke();
        }
        if (!spot.unlocked) {
          // 小锁
          ctx.strokeStyle = "rgba(20, 28, 28, 0.9)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(point.x, point.y - 1.2, 2.1, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = "rgba(20, 28, 28, 0.92)";
          ctx.fillRect(point.x - 2.8, point.y - 0.8, 5.6, 4.2);
        } else if (!spot.ready) {
          // 再生环形进度（1 - regrow / regrowTotal）
          ctx.beginPath();
          ctx.arc(point.x, point.y, radius + 2.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(spot.ratio, 0, 1));
          ctx.strokeStyle = groupColor;
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        ctx.globalAlpha = spot.unlocked ? 1 : 0.72;
        ctx.fillStyle = "#0b1716";
        ctx.font = "bold 7px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(spot.name.slice(0, 1), point.x, point.y + 0.4);
        ctx.restore();
      }

      // 节点
      for (const readout of currentModel.nodes) {
        const { node } = readout;
        const point = screenOf(node.x, node.y);
        const radius = node.type === "base" ? 13 : node.type === "outpost" ? 10 : node.type === "creature" ? 9.5 : 8;
        ctx.save();
        ctx.globalAlpha = readout.unlocked ? 1 : 0.45;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = nodeRingColor(readout);
        ctx.lineWidth = selectedRef.current === node.id || (hovered?.kind === "node" && hovered.id === node.id) ? 3.5 : 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = nodeColor(readout);
        ctx.fill();
        ctx.fillStyle = "#0b1716";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(nodeGlyph(readout), point.x, point.y + 0.5);
        ctx.globalAlpha = readout.unlocked ? 0.92 : 0.6;
        ctx.fillStyle = "#d8efea";
        ctx.font = "11px sans-serif";
        ctx.textBaseline = "top";
        ctx.fillText(node.name, point.x, point.y + radius + 6);
        // M7 · C7：智能提示角标（节点有告警 / 基地有接入港提示）
        const hasHint = hintSiteIds.has(node.id) || (node.type === "base" && Boolean(node.slot) && hintBaseSlots.has(String(node.slot)));
        if (hasHint) {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(point.x + radius * 0.78, point.y - radius * 0.78, 6, 0, Math.PI * 2);
          ctx.fillStyle = "#e0a13f";
          ctx.fill();
          ctx.fillStyle = "#1a1206";
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("!", point.x + radius * 0.78, point.y - radius * 0.78 + 0.5);
        }
        ctx.restore();
      }
    };
    const loop = (time: number) => {
      if (!active) return;
      draw(time);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [nodes, state, widthTiles, heightTiles, worldWidth, worldHeight, hintSiteIds, hintBaseSlots]);

  const selectedReadout = selectedNodeId ? readModel.nodes.find((entry) => entry.node.id === selectedNodeId) : undefined;
  const selectedBase = selectedReadout?.node.type === "base"
    ? readModel.bases.find((base) => base.slot === selectedReadout.node.slot)
    : undefined;

  const resolveHit = useCallback((localX: number, localY: number): { kind: "forage" | "node"; id: string } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const canvasWidth = Math.max(1, rect.width || canvas.clientWidth || 0);
    const canvasHeight = Math.max(1, rect.height || canvas.clientHeight || 0);
    // 命中检测先判野采点（§4.2.10.3 硬约束）再判节点
    let bestForage: { id: string; distance: number } | null = null;
    for (const spot of readModelRef.current.forage.spots) {
      const point = toScreen(spot.x * TILE, spot.y * TILE, canvasWidth, canvasHeight, viewRef.current);
      const distance = Math.hypot(point.x - localX, point.y - localY);
      if (distance <= FORAGE_HIT_RADIUS && (!bestForage || distance < bestForage.distance)) {
        bestForage = { id: spot.spotId, distance };
      }
    }
    if (bestForage) return { kind: "forage", id: bestForage.id };
    let bestId: string | null = null;
    let bestDistance = NODE_HIT_RADIUS;
    for (const node of nodes) {
      const point = toScreen(node.x * TILE, node.y * TILE, canvasWidth, canvasHeight, viewRef.current);
      const distance = Math.hypot(point.x - localX, point.y - localY);
      if (distance <= bestDistance) {
        bestDistance = distance;
        bestId = node.id;
      }
    }
    return bestId ? { kind: "node", id: bestId } : null;
  }, [nodes, toScreen]);

  const harvestSpot = useCallback((spotId: string) => {
    const spot = readModelRef.current.forage.spots.find((entry) => entry.spotId === spotId);
    if (!spot) return;
    if (!spot.unlocked) {
      onNotice?.(spot.lockReason ?? `${spot.name} 尚未解锁`);
      return;
    }
    const result = harvestForageSpot(state, spotId, effectiveStorageSlot);
    if (!result.ok) {
      const message = harvestFailText(result.reason, spot.name, storageBaseName);
      setToast(message);
      onNotice?.(message);
      return;
    }
    const accepted = onCommit(() => result.state);
    if (accepted === false) {
      setToast("操作未生效：条件或材料不足");
      onNotice?.("操作未生效：条件或材料不足");
      return;
    }
    const baseName = readModelRef.current.bases.find((base) => base.slot === result.baseSlot)?.name ?? storageBaseName;
    setToast(`采集 ${spot.name} ×${result.qty} → ${baseName}仓库`);
    onNotice?.(`采集 ${spot.name} ×${result.qty} → ${baseName}仓库`);
  }, [effectiveStorageSlot, onCommit, onNotice, state, storageBaseName]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, panX: view.panX, panY: view.panY, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (drag && drag.pointerId === event.pointerId) {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved && Math.hypot(dx, dy) > 5) {
        drag.moved = true;
        setHover(null);
      }
      if (drag.moved) {
        setView((current) => ({ ...current, panX: drag.panX + dx, panY: drag.panY + dy }));
        return;
      }
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    const hit = resolveHit(localX, localY);
    const current = hoverRef.current;
    if (!hit) {
      if (current) setHover(null);
      return;
    }
    // 仅当目标变化时更新 React 状态（不每帧 setState）
    if (!current || current.kind !== hit.kind || current.id !== hit.id) {
      setHover({ kind: hit.kind, id: hit.id, x: localX + 12, y: localY + 12 });
    }
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.pointerId !== event.pointerId || drag.moved) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    const hit = resolveHit(localX, localY);
    if (!hit) return;
    if (hit.kind === "forage") {
      const spot = readModelRef.current.forage.spots.find((entry) => entry.spotId === hit.id);
      if (!spot) return;
      if (spot.unlocked && spot.ready) {
        harvestSpot(spot.spotId);
      } else {
        // 单击未就绪 / 未解锁点 = 打开 ForagePanel 定位到该品种（不改变任何状态）
        setSelectedNodeId(null);
        setForageFocusSpecies(spot.species);
        setForagePanelOpen(true);
      }
      return;
    }
    setSelectedNodeId(hit.id);
    setForagePanelOpen(false);
    setForageFocusSpecies(null);
  };

  const handlePointerLeave = () => setHover(null);

  const handleWheel = (event: ReactWheelEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    setHover(null);
    setView((current) => ({ ...current, zoom: clamp(current.zoom * (event.deltaY < 0 ? 1.12 : 0.89), ZOOM_MIN, ZOOM_MAX) }));
  };

  const tooltipText = (() => {
    if (!hover) return null;
    if (hover.kind === "forage") {
      const spot = forage.spots.find((entry) => entry.spotId === hover.id);
      if (!spot) return null;
      if (!spot.unlocked) return `${spot.name} · ${spot.lockReason ?? "尚未解锁"}`;
      if (!spot.ready) return `${spot.name} · 再生中 ${formatDuration(spot.regrow)}`;
      return `${spot.name} · 点击采集 ×${spot.yieldQty}`;
    }
    const readout = readModel.nodes.find((entry) => entry.node.id === hover.id);
    if (!readout || readout.node.type !== "creature") return null;
    const lines = [`${readout.node.name} · 生物聚集区${readout.unlocked ? "" : ` · ${readout.lockReason ?? "未开发"}`}`];
    const creature = readout.creature;
    if (creature) {
      for (const entry of creature.table) {
        lines.push(`${entry.name} ${Math.round(entry.ratio * 100)}% · ${entry.expectedRatePerMin.toFixed(1)}/min · 缓冲 ${entry.buffer}/${entry.bufferCapacity}${entry.isCurrentSlot ? " ← 当前槽位" : ""}`);
      }
    } else {
      const zone = getCreatureZone(readout.node.id);
      for (const entry of zone?.table ?? []) {
        lines.push(`${itemName(entry.itemId)} ${Math.round(entry.slots / 20 * 100)}%`);
      }
    }
    return lines.join("\n");
  })();

  const headerStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "8px 12px",
    borderBottom: "1px solid rgba(120, 200, 190, 0.3)",
    background: "rgba(12, 20, 19, 0.96)",
    fontSize: 12,
    color: "#d8efea",
  };

  const sortedAlerts = readModel.alerts
    .slice()
    .sort((a, b) => (a.severity === "info" ? 1 : 0) - (b.severity === "info" ? 1 : 0));

  return (
    <div
      className="eforge-region-view"
      data-eforge-region-view="true"
      style={{ position: "fixed", inset: 0, zIndex: 60, background: "#0a1211", color: "#d8efea", display: "flex", flexDirection: "column" }}
    >
      <header style={headerStyle} data-eforge-region-header="true">
        <strong style={{ fontSize: 14, color: "#8fd6c8" }}>区域图</strong>
        <small style={{ opacity: 0.7 }}>有限二维平面 · {widthTiles}×{heightTiles} 格</small>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <button type="button" data-region-tab="region" aria-pressed="true" style={{ padding: "3px 10px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.55)", background: "rgba(90,180,165,0.45)", color: "#eaf7f4", fontSize: 12 }}>区域图</button>
          <BaseSwitcher
            state={state}
            onSwitch={(planetId) => onEnterBase(planetId)}
            onLockedClick={(_planetId, reason) => onNotice?.(reason)}
          />
          <label data-region-storage="true" style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span>收纳：</span>
            <select
              data-region-storage-select="true"
              value={effectiveStorageSlot}
              onChange={(event) => setStorageSlot(event.target.value as RegionBaseSlot)}
              style={{ padding: "2px 6px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.45)", background: "rgba(30,52,48,0.9)", color: "#eaf7f4", fontSize: 12 }}
            >
              {unlockedBaseSlots.map((base) => (
                <option key={base.slot} value={base.slot}>{base.name}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            data-region-forage-toggle="true"
            aria-pressed={foragePanelOpen}
            onClick={() => {
              setForageFocusSpecies(null);
              setForagePanelOpen((open) => !open);
            }}
            style={{
              padding: "3px 10px",
              borderRadius: 6,
              border: "1px solid rgba(120,200,190,0.5)",
              background: foragePanelOpen ? "rgba(90,180,165,0.5)" : "rgba(60,130,120,0.3)",
              color: "#eaf7f4",
              cursor: "pointer",
              fontSize: 12,
            }}
          >
            野采 {forage.totals.ready}/{forage.totals.total}
          </button>
          {onOpenOutpost ? (
            <button
              type="button"
              data-region-outpost-open="true"
              onClick={onOpenOutpost}
              style={{ padding: "3px 10px", borderRadius: 6, border: "1px solid rgba(222, 190, 110, 0.5)", background: "rgba(110, 88, 36, 0.35)", color: "#f4e6bf", cursor: "pointer", fontSize: 12 }}
            >
              据点 · 订单
            </button>
          ) : null}
        </div>
        <button
          type="button"
          data-region-close="true"
          onClick={onClose}
          style={{ marginLeft: "auto", padding: "3px 10px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.5)", background: "rgba(60,130,120,0.35)", color: "#eaf7f4", cursor: "pointer", fontSize: 12 }}
        >
          返回基地 (M)
        </button>
      </header>
      <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
        <div style={{ flex: 1, position: "relative", minWidth: 0 }}>
          <canvas
            ref={canvasRef}
            data-eforge-region-canvas="true"
            style={{ width: "100%", height: "100%", display: "block", cursor: "grab" }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerLeave}
            onWheel={handleWheel}
          />
          {tooltipText ? (
            <div
              data-region-tooltip="true"
              style={{
                position: "absolute",
                left: hover!.x,
                top: hover!.y,
                pointerEvents: "none",
                whiteSpace: "pre-line",
                background: "rgba(10, 18, 17, 0.94)",
                border: "1px solid rgba(120, 200, 190, 0.45)",
                borderRadius: 6,
                padding: "5px 8px",
                fontSize: 11,
                color: "#d8efea",
                zIndex: 5,
                maxWidth: 280,
              }}
            >
              {tooltipText}
            </div>
          ) : null}
          {toast ? (
            <div
              data-region-toast="true"
              style={{
                position: "absolute",
                left: "50%",
                bottom: 52,
                transform: "translateX(-50%)",
                background: "rgba(18, 38, 34, 0.96)",
                border: "1px solid rgba(143, 214, 200, 0.6)",
                borderRadius: 8,
                padding: "6px 14px",
                fontSize: 12,
                color: "#eaf7f4",
                pointerEvents: "none",
                zIndex: 6,
              }}
            >
              {toast}
            </div>
          ) : null}
          <div data-eforge-region-legend="true" style={{ position: "absolute", left: 12, bottom: 12, display: "flex", gap: 10, flexWrap: "wrap", fontSize: 11, background: "rgba(12,20,19,0.8)", border: "1px solid rgba(120,200,190,0.25)", borderRadius: 8, padding: "5px 8px" }}>
            <span><i style={{ display: "inline-block", width: 10, height: 3, background: "#58c9a0", marginRight: 4 }} />物流干线</span>
            <span><i style={{ display: "inline-block", width: 10, height: 3, background: "#e6c65a", marginRight: 4 }} />电力线</span>
            <span><i style={{ display: "inline-block", width: 7, height: 7, borderRadius: 4, background: "#6fcf8a", marginRight: 4 }} />野采点（亮=可采）</span>
            <span><i style={{ display: "inline-block", width: 7, height: 7, borderRadius: 4, background: "#a97b58", marginRight: 4 }} />生物聚集区</span>
            <span>缩放 {Math.round(view.zoom * 100)}%（0.5–2×）</span>
            <span>拖拽平移 · 点击节点查看详情 · 点击野采点采集</span>
          </div>
          {sortedAlerts.length > 0 ? (
            <div data-eforge-region-alerts="true" style={{ position: "absolute", left: 12, top: 12, display: "flex", flexDirection: "column", gap: 4, maxWidth: 420, fontSize: 11 }}>
              {sortedAlerts.slice(0, 6).map((alert, index) => (
                <div
                  key={`${alert.code}:${alert.linkId ?? alert.siteId ?? alert.gateId ?? index}`}
                  data-region-alert={alert.code}
                  style={{
                    background: alert.severity === "info" ? "rgba(14, 30, 28, 0.88)" : "rgba(30, 22, 12, 0.9)",
                    border: `1px solid ${alert.severity === "error" ? "rgba(240,122,106,0.6)" : alert.severity === "info" ? "rgba(120,200,190,0.35)" : "rgba(240,179,90,0.5)"}`,
                    borderRadius: 6,
                    padding: "4px 8px",
                    color: alert.severity === "error" ? "#f7b0a4" : alert.severity === "info" ? "#a9ded4" : "#f3d19a",
                  }}
                >
                  {alert.message}
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <aside style={{ width: 370, borderLeft: "1px solid rgba(120, 200, 190, 0.3)", background: "rgba(12, 20, 19, 0.92)", overflowY: "auto" }} data-region-aside="true">
          {foragePanelOpen ? (
            <ForagePanel
              state={state}
              storageSlot={effectiveStorageSlot}
              focusSpecies={forageFocusSpecies}
              onClose={() => {
                setForagePanelOpen(false);
                setForageFocusSpecies(null);
              }}
              onCommit={onCommit}
              onNotice={onNotice}
              onSelectStorage={(slot) => setStorageSlot(slot)}
            />
          ) : selectedReadout ? (
            <RegionSitePanel
              state={state}
              readout={selectedReadout}
              baseReadout={selectedBase}
              onCommit={onCommit}
              onNotice={onNotice}
              onEnterBase={onEnterBase}
              onOpenLink={(request) => setLinkDialog(request)}
              onOpenOutpost={onOpenOutpost}
            />
          ) : (
            <div data-region-hint="true" style={{ padding: 14, fontSize: 12, opacity: 0.8, lineHeight: 1.7 }}>
              点击区域图上的节点查看详情：
              <br />· 资源点：建造采集站、拉电力线、建物流干线到基地接入港
              <br />· 生物聚集区：建造生物收集器，按掉落表产出动物野获（每 5 秒 1 格、20 格循环）
              <br />· 基地节点：查看空闲接入港并进入基地画布
              <br />· 野采点（小圆点）：点击发光的点立即采集到收纳基地仓库；顶栏「野采」打开全部野采点
              <br />· 灰色节点为未开发区域，会显示所需工业计划
            </div>
          )}
        </aside>
      </div>
      {linkDialog ? (
        <RegionLinkDialog
          state={state}
          kind={linkDialog.kind}
          siteId={linkDialog.siteId}
          fromBaseSlot={linkDialog.fromBaseSlot}
          onClose={() => setLinkDialog(null)}
          onCommit={onCommit}
          onNotice={onNotice}
          onEnterBase={onEnterBase}
        />
      ) : null}
    </div>
  );
}
