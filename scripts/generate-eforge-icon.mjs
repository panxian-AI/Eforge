#!/usr/bin/env node
// 《集成工造 Eforge》桌面图标生成器（M9 · 计划书 §6「新图标 build/icon.png（自绘）」）。
//
// 完全自绘：不读取任何外部素材、不依赖字体与图形库（只用 pngjs 写 PNG），
// 因此可在任意机器上确定性重建（同一份代码 → 同一份字节）。
//
// 造型语义：
// - 深色圆角底板 = 集成工造的「工坊底板」；
// - 六边形环 + 六个顶点节点 = 「集成」：六个生产模块由物流/电力干线互联（M3–M8 的区域图网络）；
// - 中央琥珀色「工」字 = 「工造」本体，也是上游准星造型的替代（不复用上游图标笔画）。
//
// 用法：node scripts/generate-eforge-icon.mjs [输出路径]
import { createRequire } from "node:module";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// pngjs 装在用户级共享目录（E:\tools\toolkit），项目内不重复安装。
const sharedRequire = createRequire(process.env.EFORGE_TOOLKIT_ROOT
  ? `${process.env.EFORGE_TOOLKIT_ROOT.replace(/\\/g, "/").replace(/\/?$/, "/")}`
  : "E:/tools/toolkit/");
const { PNG } = sharedRequire("pngjs");

const SIZE = 512;
const SUPERSAMPLE = 4; // 4×4 超采样，等效 2048×2048 后再降采样
const HI = SIZE * SUPERSAMPLE;

// 调色板与 src/styles.css 的 --theme-canvas / --accent / 琥珀强调色一致。
const COLOR = {
  backdropTop: [16, 28, 26],
  backdropBottom: [6, 11, 10],
  ring: [101, 203, 177],
  node: [139, 208, 202],
  glyph: [225, 180, 82],
  glyphCore: [244, 214, 140],
};

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

// ---- 几何判定（坐标均为 0..SIZE 的图标坐标系，内部会放大 SUPERSAMPLE 倍）----

function roundedRectContains(px, py, x0, y0, x1, y1, radius) {
  if (px < x0 || px > x1 || py < y0 || py > y1) return false;
  const r = Math.min(radius, (x1 - x0) / 2, (y1 - y0) / 2);
  const cx = Math.min(Math.max(px, x0 + r), x1 - r);
  const cy = Math.min(Math.max(py, y0 + r), y1 - r);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

function hexagonVertices(radius, center = SIZE / 2) {
  const points = [];
  for (let i = 0; i < 6; i += 1) {
    // 顶点朝上（-90°）起始，保证六边形上下对称、左右对称。
    const angle = ((-90 + i * 60) * Math.PI) / 180;
    points.push([center + radius * Math.cos(angle), center + radius * Math.sin(angle)]);
  }
  return points;
}

function polygonContains(px, py, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    const crosses = (yi > py) !== (yj > py);
    if (crosses && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// ---- 图层定义：返回该点的 RGBA 贡献（alpha 0..1）----

const RING_RADIUS = 168;
const RING_WIDTH = 22;
const outerHex = hexagonVertices(RING_RADIUS + RING_WIDTH / 2);
const innerHex = hexagonVertices(RING_RADIUS - RING_WIDTH / 2);

const NODE_RADIUS = 17;
const NODES = hexagonVertices(RING_RADIUS);

// 「工」字：上下两横 + 中间一竖，笔画端点圆角。
const GLYPH = {
  barLeft: 158,
  barRight: 354,
  barHeight: 38,
  topY: 186,
  bottomY: 288,
  stemLeft: 237,
  stemRight: 275,
};

function glyphContains(px, py) {
  const r = GLYPH.barHeight / 2;
  const topBar = roundedRectContains(
    px, py, GLYPH.barLeft, GLYPH.topY, GLYPH.barRight, GLYPH.topY + GLYPH.barHeight, r,
  );
  const bottomBar = roundedRectContains(
    px, py, GLYPH.barLeft, GLYPH.bottomY, GLYPH.barRight, GLYPH.bottomY + GLYPH.barHeight, r,
  );
  const stem = roundedRectContains(
    px, py, GLYPH.stemLeft, GLYPH.topY, GLYPH.stemRight, GLYPH.bottomY + GLYPH.barHeight, r,
  );
  return topBar || bottomBar || stem;
}

function sample(x, y) {
  // 1) 底板：圆角矩形，垂直渐变
  if (!roundedRectContains(x, y, 0, 0, SIZE, SIZE, 96)) return [0, 0, 0, 0];
  const t = Math.min(1, Math.max(0, y / SIZE));
  let rgb = mix(COLOR.backdropTop, COLOR.backdropBottom, t);
  let alpha = 1;

  // 2) 六边形环（外扩/内缩两个同心六边形之间的区域）
  if (polygonContains(x, y, outerHex) && !polygonContains(x, y, innerHex)) {
    rgb = COLOR.ring;
  }

  // 3) 六个顶点节点
  for (const [nx, ny] of NODES) {
    const dx = x - nx;
    const dy = y - ny;
    if (dx * dx + dy * dy <= NODE_RADIUS * NODE_RADIUS) rgb = COLOR.node;
  }

  // 4) 中央「工」字：外圈暖色描边 + 内芯更亮，形成熔炉感
  if (glyphContains(x, y)) {
    const cx = SIZE / 2;
    const cy = (GLYPH.topY + GLYPH.bottomY + GLYPH.barHeight) / 2;
    const distance = Math.hypot(x - cx, y - cy) / 150;
    rgb = mix(COLOR.glyph, COLOR.glyphCore, Math.max(0, 1 - distance) * 0.75);
  }

  return [rgb[0], rgb[1], rgb[2], alpha];
}

function render() {
  const png = new PNG({ width: SIZE, height: SIZE });
  const samples = SUPERSAMPLE * SUPERSAMPLE;
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SUPERSAMPLE; sy += 1) {
        for (let sx = 0; sx < SUPERSAMPLE; sx += 1) {
          const [sr, sg, sb, sa] = sample(
            x + (sx + 0.5) / SUPERSAMPLE,
            y + (sy + 0.5) / SUPERSAMPLE,
          );
          r += sr * sa;
          g += sg * sa;
          b += sb * sa;
          a += sa;
        }
      }
      const index = (y * SIZE + x) << 2;
      if (a === 0) {
        png.data[index] = 0;
        png.data[index + 1] = 0;
        png.data[index + 2] = 0;
        png.data[index + 3] = 0;
      } else {
        // 预乘还原：颜色按 alpha 加权平均，alpha 取覆盖率均值。
        png.data[index] = Math.round(r / a);
        png.data[index + 1] = Math.round(g / a);
        png.data[index + 2] = Math.round(b / a);
        png.data[index + 3] = Math.round((a / samples) * 255);
      }
    }
  }
  return PNG.sync.write(png, { colorType: 6 });
}

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = process.argv[2] ? path.resolve(process.argv[2]) : path.join(repositoryRoot, "build/icon.png");
mkdirSync(path.dirname(output), { recursive: true });
const bytes = render();
writeFileSync(output, bytes);
process.stdout.write(`eforge-icon-ok\t${output}\t${bytes.length}\t${SIZE}x${SIZE}\n`);

// HI 仅用于说明超采样后的等效分辨率，避免被误当成未使用变量。
void HI;
