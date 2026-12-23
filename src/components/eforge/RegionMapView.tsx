import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from "react";
import type { GameState, PlanetId } from "../../game/types";
import { ITEMS } from "../../game/content";
import { getEforgeRegionRules, getRegionNodes } from "../../game/eforge/region";
import { getEforgeRegionReadModel, type EforgeRegionNodeReadout } from "../../game/eforge/regionReadModel";
import { BaseSwitcher } from "./BaseSwitcher";
import { RegionLinkDialog } from "./RegionLinkDialog";
import { RegionSitePanel } from "./RegionSitePanel";

export interface RegionMapViewProps {
  state: GameState;
  onClose: () => void;
  onEnterBase: (planetId: PlanetId) => void;
  onCommit: (updater: (current: GameState) => GameState) => boolean | void;
  onNotice?: (message: string) => void;
}

const TILE = 64;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2;

const RESOURCE_COLORS: Record<string, string> = {
  ef_originium_ore: "#e0a84e",
  ef_amethyst_ore: "#b07fd6",
  ef_blueiron_ore: "#6f9fd8",
  ef_copper_ore: "#c97a4a",
  ef_water: "#5fb6e8",
  ef_precip_acid: "#9ad15a",
  ef_inert_gas: "#a7b6c8",
  ef_xirang_gas: "#d8b86a",
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function nodeColor(readout: EforgeRegionNodeReadout): string {
  const { node } = readout;
  if (node.type === "base") return "#5fd0c0";
  if (node.type === "outpost") return "#c9a85f";
  if (node.type === "geothermal") return "#e07a4f";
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

/**
 * 区域图（C10 一期，§4.2.8）：Canvas2D 单画布绘制有限二维平面（128×80 格）、
 * 节点状态环与链接曲线；右侧面板负责采集站/链接/基地操作。
 */
export function RegionMapView({ state, onClose, onEnterBase, onCommit, onNotice }: RegionMapViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readModel = useMemo(() => getEforgeRegionReadModel(state), [state]);
  const nodes = useMemo(() => getRegionNodes(), []);
  const rules = getEforgeRegionRules();
  const widthTiles = rules?.widthTiles ?? 128;
  const heightTiles = rules?.heightTiles ?? 80;
  const worldWidth = widthTiles * TILE;
  const worldHeight = heightTiles * TILE;
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [view, setView] = useState({ zoom: 1, panX: 0, panY: 0 });
  const [linkDialog, setLinkDialog] = useState<{ kind: "logistics" | "power"; siteId: string } | null>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; panX: number; panY: number; moved: boolean } | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const readModelRef = useRef(readModel);
  readModelRef.current = readModel;
  const selectedRef = useRef(selectedNodeId);
  selectedRef.current = selectedNodeId;

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (linkDialog) setLinkDialog(null);
      else onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [linkDialog, onClose]);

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

      // 节点
      for (const readout of currentModel.nodes) {
        const { node } = readout;
        const point = screenOf(node.x, node.y);
        const radius = node.type === "base" ? 13 : node.type === "outpost" ? 10 : 8;
        ctx.save();
        ctx.globalAlpha = readout.unlocked ? 1 : 0.45;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius + 4, 0, Math.PI * 2);
        ctx.strokeStyle = nodeRingColor(readout);
        ctx.lineWidth = selectedRef.current === node.id ? 3.5 : 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = nodeColor(readout);
        ctx.fill();
        ctx.fillStyle = "#0b1716";
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const glyph = node.type === "base" ? "核" : node.type === "outpost" ? "据" : node.type === "geothermal" ? "热" : (node.name.slice(0, 1) || "点");
        ctx.fillText(glyph, point.x, point.y + 0.5);
        ctx.globalAlpha = readout.unlocked ? 0.92 : 0.6;
        ctx.fillStyle = "#d8efea";
        ctx.font = "11px sans-serif";
        ctx.textBaseline = "top";
        ctx.fillText(node.name, point.x, point.y + radius + 6);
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
  }, [nodes, state, widthTiles, heightTiles, worldWidth, worldHeight]);

  const selectedReadout = selectedNodeId ? readModel.nodes.find((entry) => entry.node.id === selectedNodeId) : undefined;
  const selectedBase = selectedReadout?.node.type === "base"
    ? readModel.bases.find((base) => base.slot === selectedReadout.node.slot)
    : undefined;

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, panX: view.panX, panY: view.panY, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved) setView((current) => ({ ...current, panX: drag.panX + dx, panY: drag.panY + dy }));
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.pointerId !== event.pointerId || drag.moved) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const canvasWidth = Math.max(1, rect.width || canvas.clientWidth || 0);
    const canvasHeight = Math.max(1, rect.height || canvas.clientHeight || 0);
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    let bestId: string | null = null;
    let bestDistance = 24;
    for (const node of nodes) {
      const point = toScreen(node.x * TILE, node.y * TILE, canvasWidth, canvasHeight, view);
      const distance = Math.hypot(point.x - localX, point.y - localY);
      if (distance <= bestDistance) {
        bestDistance = distance;
        bestId = node.id;
      }
    }
    if (bestId) setSelectedNodeId(bestId);
  };

  const handleWheel = (event: ReactWheelEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    setView((current) => ({ ...current, zoom: clamp(current.zoom * (event.deltaY < 0 ? 1.12 : 0.89), ZOOM_MIN, ZOOM_MAX) }));
  };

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

  return (
    <div
      className="eforge-region-view"
      data-eforge-region-view="true"
      style={{ position: "fixed", inset: 0, zIndex: 60, background: "#0a1211", color: "#d8efea", display: "flex", flexDirection: "column" }}
    >
      <header style={headerStyle} data-eforge-region-header="true">
        <strong style={{ fontSize: 14, color: "#8fd6c8" }}>区域图</strong>
        <small style={{ opacity: 0.7 }}>有限二维平面 · {widthTiles}×{heightTiles} 格</small>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button type="button" data-region-tab="region" aria-pressed="true" style={{ padding: "3px 10px", borderRadius: 6, border: "1px solid rgba(120,200,190,0.55)", background: "rgba(90,180,165,0.45)", color: "#eaf7f4", fontSize: 12 }}>区域图</button>
          <BaseSwitcher
            state={state}
            onSwitch={(planetId) => onEnterBase(planetId)}
            onLockedClick={(_planetId, reason) => onNotice?.(reason)}
          />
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
            onWheel={handleWheel}
          />
          <div data-eforge-region-legend="true" style={{ position: "absolute", left: 12, bottom: 12, display: "flex", gap: 10, flexWrap: "wrap", fontSize: 11, background: "rgba(12,20,19,0.8)", border: "1px solid rgba(120,200,190,0.25)", borderRadius: 8, padding: "5px 8px" }}>
            <span><i style={{ display: "inline-block", width: 10, height: 3, background: "#58c9a0", marginRight: 4 }} />物流干线</span>
            <span><i style={{ display: "inline-block", width: 10, height: 3, background: "#e6c65a", marginRight: 4 }} />电力线</span>
            <span>缩放 {Math.round(view.zoom * 100)}%（0.5–2×）</span>
            <span>拖拽平移 · 点击节点查看详情</span>
          </div>
          {readModel.alerts.length > 0 ? (
            <div data-eforge-region-alerts="true" style={{ position: "absolute", left: 12, top: 12, display: "flex", flexDirection: "column", gap: 4, maxWidth: 420, fontSize: 11 }}>
              {readModel.alerts.slice(0, 6).map((alert, index) => (
                <div
                  key={`${alert.code}:${alert.linkId ?? alert.siteId ?? alert.gateId ?? index}`}
                  data-region-alert={alert.code}
                  style={{
                    background: "rgba(30, 22, 12, 0.9)",
                    border: `1px solid ${alert.severity === "error" ? "rgba(240,122,106,0.6)" : "rgba(240,179,90,0.5)"}`,
                    borderRadius: 6,
                    padding: "4px 8px",
                    color: alert.severity === "error" ? "#f7b0a4" : "#f3d19a",
                  }}
                >
                  {alert.message}
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <aside style={{ width: 370, borderLeft: "1px solid rgba(120, 200, 190, 0.3)", background: "rgba(12, 20, 19, 0.92)", overflowY: "auto" }}>
          {selectedReadout ? (
            <RegionSitePanel
              state={state}
              readout={selectedReadout}
              baseReadout={selectedBase}
              onCommit={onCommit}
              onNotice={onNotice}
              onEnterBase={onEnterBase}
              onOpenLink={(request) => setLinkDialog(request)}
            />
          ) : (
            <div data-region-hint="true" style={{ padding: 14, fontSize: 12, opacity: 0.8, lineHeight: 1.7 }}>
              点击区域图上的节点查看详情：
              <br />· 资源点：建造采集站、拉电力线、建物流干线到基地接入港
              <br />· 基地节点：查看空闲接入港并进入基地画布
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
          onClose={() => setLinkDialog(null)}
          onCommit={onCommit}
          onNotice={onNotice}
          onEnterBase={onEnterBase}
        />
      ) : null}
    </div>
  );
}
