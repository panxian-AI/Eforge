import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * M3 验收：§3.5 标准流程（区域图与资源链接一期）。
 *
 * 新局 → 基地放协议核心/接入港/精炼炉 → 区域图点源矿建电驱矿机 →
 * 建电力线（主基地→矿点）→ 建物流干线（矿点→主基地·接入港）→
 * 回基地选「晶体外壳」配方 → 接入港输出口拖带进精炼炉 →
 * 源矿经干线入港、上线、进炉 → 产物拾取放入物资托盘（核心仓库）。
 */

const REGION_TILE = 64;
const REGION_WORLD_TILES = { width: 128, height: 80 };

async function regionNodePoint(page: Page, tileX: number, tileY: number): Promise<{ x: number; y: number }> {
  const canvas = page.locator('[data-eforge-region-canvas="true"]');
  const box = await canvas.boundingBox();
  if (!box) throw new Error("区域图画布不可见");
  const worldWidth = REGION_WORLD_TILES.width * REGION_TILE;
  const worldHeight = REGION_WORLD_TILES.height * REGION_TILE;
  // 初始视图 zoom = 1、pan = 0，与 RegionMapView.toScreen 保持一致。
  const fit = Math.min(box.width / worldWidth, box.height / worldHeight) * 0.94;
  const offsetX = (box.width - worldWidth * fit) / 2;
  const offsetY = (box.height - worldHeight * fit) / 2;
  return {
    x: box.x + offsetX + tileX * REGION_TILE * fit,
    y: box.y + offsetY + tileY * REGION_TILE * fit,
  };
}

async function dragHandleToHandle(page: Page, source: Locator, target: Locator): Promise<void> {
  const from = await source.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("拖带手柄不可见");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
}

test("M3 标准流程：区域图采集站 + 电力线 + 物流干线 → 基地精炼 → 产物入托盘", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("dsp-idle-network.release-notes.seen.v1", "2026-12-07-v1.3.19");
    window.localStorage.setItem("dsp-idle-network.onboarding.v1", "dismissed");
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  // 1. 新局
  await page.goto("/");
  await expect(page.locator(".start-menu")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /开始游戏/ }).first().click();
  await expect(page.locator('[data-eforge-hud="true"]')).toBeVisible({ timeout: 30_000 });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(400);

  // 2. 主基地：协议核心 + 接入港 + 精炼炉
  const pane = page.locator(".react-flow__pane");
  async function placeOnCanvas(title: string, x: number, y: number) {
    await page.getByTitle(title).first().click();
    await pane.click({ position: { x, y } });
    await page.waitForTimeout(200);
  }
  await placeOnCanvas("部署协议核心", 300, 160);
  await placeOnCanvas("部署接入港", 620, 160);
  // 精炼炉放在画布中上部：M4 将建筑扩充到 22 台后底部施工托盘变高，原 (420, 420) 的输入手柄会被托盘遮住。
  await placeOnCanvas("部署精炼炉", 420, 300);
  await expect(page.locator(".react-flow__node")).toHaveCount(3);
  await expect(page.locator('[data-eforge-power-readout="true"]')).toContainText("200.0 kW");

  // 3. 打开区域图，点源矿点 res_originium_1 (24, 34)
  await page.locator('[data-eforge-open-region="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toBeVisible();
  await expect(page.locator('[data-region-hint="true"]')).toBeVisible();
  await expect(page.locator('[data-eforge-region-legend="true"]')).toContainText("缩放 100%");

  const originiumPoint = await regionNodePoint(page, 24, 34);
  await page.mouse.click(originiumPoint.x, originiumPoint.y);
  const sitePanel = page.locator('[data-region-site-panel="true"][data-region-node-id="res_originium_1"]');
  await expect(sitePanel).toBeVisible();
  await expect(sitePanel).toContainText("源矿");

  // 4. 建造电驱矿机
  await page.locator('[data-extractor-build="ef_miner"]').click();
  await expect(page.locator('[data-extractor-status]')).toBeVisible();
  await expect(page.locator('[data-extractor-candidate="ef_miner"]')).toHaveCount(0);

  // 5. 电力线：主基地 → 矿点（外送供电优先级 3）
  await page.locator('[data-link-new-power="true"]').click();
  const powerDialog = page.locator('[data-region-link-dialog="true"][data-link-kind="power"]');
  await expect(powerDialog).toBeVisible();
  await expect(powerDialog.locator('[data-link-confirm="true"]')).toBeEnabled();
  await powerDialog.locator('[data-link-confirm="true"]').click();
  await expect(powerDialog).toHaveCount(0);
  await expect(page.locator('[data-region-power-link]')).toHaveCount(1);
  await expect(page.locator('[data-extractor-buffer]')).toContainText("供电 100%", { timeout: 15_000 });

  // 6. 物流干线：矿点 → 主基地接入港（Mk.I 120/min，单物品）
  await page.locator('[data-link-new-logistics="true"]').click();
  const logisticsDialog = page.locator('[data-region-link-dialog="true"][data-link-kind="logistics"]');
  await expect(logisticsDialog).toBeVisible();
  await expect(logisticsDialog.locator('[data-link-gate]')).toHaveCount(1);
  await expect(logisticsDialog.locator('[data-link-confirm="true"]')).toBeEnabled();
  await logisticsDialog.locator('[data-link-confirm="true"]').click();
  await expect(logisticsDialog).toHaveCount(0);
  await expect(page.locator('[data-region-logistics-link]')).toHaveCount(1);
  await expect(page.locator('[data-region-logistics-link]')).toContainText("运行中");
  await expect(page.locator('[data-extractor-status]')).toHaveAttribute("data-extractor-status", "running", { timeout: 15_000 });

  // 7. 回基地
  await page.locator('[data-region-close="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toHaveCount(0);

  // 8. 精炼炉切换到「晶体外壳」（源矿 → 晶体外壳）
  const smelterNode = page.locator(".react-flow__node").filter({ hasText: "精炼炉" });
  const gateNode = page.locator(".react-flow__node").filter({ hasText: "接入港" });
  await smelterNode.locator(".factory-node__header").click();
  await expect(smelterNode.locator(".node-inline-select")).toBeVisible();
  await smelterNode.locator(".catalog-picker-trigger").click();
  const recipeDialog = page.getByRole("dialog", { name: "配方选择面板" });
  await expect(recipeDialog).toBeVisible();
  await recipeDialog.locator(".recipe-catalog-grid > button").filter({ hasText: "晶体外壳" }).first().click();
  await expect(recipeDialog).toHaveCount(0);
  await expect(smelterNode).toContainText("晶体外壳");

  // 9. 等源矿经物流干线进入接入港缓冲（出现 out:ef_originium_ore 输出手柄）
  const gateOutHandle = gateNode.locator('.factory-handle--output[data-handleid="out:ef_originium_ore"]');
  await expect(gateOutHandle).toBeVisible({ timeout: 30_000 });
  await expect(gateNode).toContainText("源矿");
  const smelterInHandle = smelterNode.locator('.factory-handle--input[data-handleid="in:ef_originium_ore"]');
  await expect(smelterInHandle).toBeVisible();

  // 10. 从接入港输出口拖带进精炼炉输入口
  const edgesBefore = await page.locator(".react-flow__edge").count();
  await dragHandleToHandle(page, gateOutHandle, smelterInHandle);
  await expect.poll(() => page.locator(".react-flow__edge").count(), { timeout: 10_000 }).toBe(edgesBefore + 1);
  await expect(page.locator(".game-notice")).not.toContainText("不是当前输出");

  // 11. 源矿上线进炉 → 产出晶体外壳（输出槽可拿取）
  const shellOutputSlot = smelterNode.locator('.node-slot[title="拿取晶体外壳"]');
  await expect(shellOutputSlot).toBeEnabled({ timeout: 30_000 });

  // 12. 拾取产物并放入物资托盘（核心仓库）
  await shellOutputSlot.click();
  await expect(page.locator(".cargo-slot")).toContainText("晶体外壳");
  await page.locator(".cargo-slot").click();
  await expect(page.locator(".cargo-slot")).toContainText("空载");
  await page.getByLabel("管理当前行星物资").click();
  const trayDialog = page.getByRole("dialog", { name: "管理当前行星物资托盘" });
  await expect(trayDialog).toBeVisible();
  await expect(trayDialog.locator(".tray-management__list")).toContainText("晶体外壳");
  await page.screenshot({ path: "test-results/eforge-m3-region-flow.png" });

  expect(pageErrors).toEqual([]);
});
