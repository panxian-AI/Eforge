import { expect, test, type Page } from "@playwright/test";

/**
 * M3 追加验收（P1-C 野采点 / P1-A 生物聚集区）：
 * ① W8：区域图点发光的 荞花 野采点 → toast + 主基地仓库 +2 荞花 + 顶栏 野采 55/56 →
 *   再点同一点打开 ForagePanel 看到该点「再生中」倒计时。
 * ② F10：区域图牙兽群栖地建生物收集器 → 电力线 → 兽肉 / 刺鼻干肉两条干线 →
 *   回基地看到两个接入港分别收到两类野获；回区域图停用电力线 → 收集器未通电，恢复后复工。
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

async function startNewGame(page: Page): Promise<string[]> {
  await page.addInitScript(() => {
    window.localStorage.setItem("dsp-idle-network.release-notes.seen.v1", "2026-12-07-v1.3.19");
    window.localStorage.setItem("dsp-idle-network.onboarding.v1", "dismissed");
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/");
  await expect(page.locator(".start-menu")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /开始游戏/ }).first().click();
  await expect(page.locator('[data-eforge-hud="true"]')).toBeVisible({ timeout: 30_000 });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(400);
  return pageErrors;
}

test("M3 追加 W8：区域图点荞花野采点 → 主基地仓库 +2 → 顶栏 野采 55/56 → ForagePanel 倒计时", async ({ page }) => {
  const pageErrors = await startNewGame(page);

  // 1. 打开区域图：默认 56/56 可采、26 处已成熟告警
  await page.locator('[data-eforge-open-region="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toBeVisible();
  const forageToggle = page.locator('[data-region-forage-toggle="true"]');
  await expect(forageToggle).toHaveText("野采 56/56");
  await expect(page.locator('[data-region-alert="forage_ready"]')).toContainText("野采点有 26 处已成熟，可在区域图采集。");
  await page.waitForTimeout(300);

  // 2. 点发光的 荞花 野采点 forage_03 (5, 55)：立即入主基地仓库 +2，进入再生倒计时
  const spotPoint = await regionNodePoint(page, 5, 55);
  await page.mouse.click(spotPoint.x, spotPoint.y);
  await expect(page.locator('[data-region-toast="true"]')).toContainText("采集 荞花 ×2 → 主基地仓库");
  await expect(forageToggle).toHaveText("野采 55/56");
  await expect(page.locator('[data-region-alert="forage_ready"]')).toContainText("野采点有 25 处已成熟，可在区域图采集。");

  // 3. 再点同一处（已在再生中）→ 打开 ForagePanel 并定位到荞花品种，可看到该点倒计时
  await page.mouse.click(spotPoint.x, spotPoint.y);
  const foragePanel = page.locator('[data-forage-panel="true"]');
  await expect(foragePanel).toBeVisible();
  await expect(foragePanel).toContainText("野采点（55/56 可采）");
  await expect(foragePanel.locator('[data-forage-spots="moss"]')).toBeVisible();
  const spot03 = foragePanel.locator('[data-forage-spot="forage_03"]');
  await expect(spot03).toHaveAttribute("data-forage-spot-ready", "false");
  await expect(spot03).toContainText("再生中");
  const regrow = Number(await spot03.getAttribute("data-forage-spot-regrow"));
  expect(regrow).toBeGreaterThan(0);
  expect(regrow).toBeLessThanOrEqual(600);
  await expect(foragePanel.locator('[data-forage-spot="forage_10"]')).toHaveAttribute("data-forage-spot-ready", "true");
  await expect(foragePanel.locator('[data-forage-harvest="forage_10"]')).toBeVisible();
  await expect(foragePanel.locator('[data-forage-totals="true"]')).toContainText("可采 25");
  await expect(foragePanel.locator('[data-forage-totals="true"]')).toContainText("再生中 1");
  await expect(foragePanel).toContainText("下次成熟");
  await page.screenshot({ path: "test-results/eforge-m3-forage-flow.png" });

  // 4. 回基地：主基地仓库（物资托盘）确有 荞花 ×2
  await page.locator('[data-region-close="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toHaveCount(0);
  await page.getByLabel("管理当前行星物资").click();
  const trayDialog = page.getByRole("dialog", { name: "管理当前行星物资托盘" });
  await expect(trayDialog).toBeVisible();
  const mossRow = trayDialog.locator(".tray-management__list button").filter({ hasText: "荞花" });
  await expect(mossRow).toHaveCount(1);
  await expect(mossRow.locator("small")).toHaveText("2");

  expect(pageErrors).toEqual([]);
});

test("M3 追加 F10：牙兽群栖地生物收集器 + 电力线 + 兽肉/刺鼻干肉两条干线 → 接入港两类入库 → 拔电停", async ({ page }) => {
  test.setTimeout(240_000);
  const pageErrors = await startNewGame(page);

  // 1. 主基地：协议核心 + 2 个接入港（两条单物品干线各绑一个接入港）
  const pane = page.locator(".react-flow__pane");
  async function placeOnCanvas(title: string, x: number, y: number) {
    await page.getByTitle(title).first().click();
    await pane.click({ position: { x, y } });
    await page.waitForTimeout(200);
  }
  await placeOnCanvas("部署协议核心", 300, 200);
  await placeOnCanvas("部署接入港", 620, 200);
  await placeOnCanvas("部署接入港", 390, 350);
  await expect(page.locator(".react-flow__node")).toHaveCount(3);

  // 2. 区域图 → 点牙兽群栖地 eco_fang (10, 58)
  await page.locator('[data-eforge-open-region="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toBeVisible();
  await page.waitForTimeout(300);
  const fangPoint = await regionNodePoint(page, 10, 58);
  await page.mouse.click(fangPoint.x, fangPoint.y);
  const sitePanel = page.locator('[data-region-site-panel="true"][data-region-node-id="eco_fang"]');
  await expect(sitePanel).toBeVisible();
  await expect(sitePanel).toContainText("牙兽群栖地");
  await expect(sitePanel).toContainText("生物聚集区");
  await expect(sitePanel).toContainText("12 件/分 · 按掉落表比例");

  // 3. 建造生物收集器（1 座/节点、10 kW）
  await page.locator('[data-extractor-build="ef_bio_collector"]').click();
  await expect(page.locator('[data-extractor-status]')).toBeVisible();
  await expect(page.locator('[data-extractor-candidate="ef_bio_collector"]')).toHaveCount(0);

  // 4. 电力线：主基地 → 聚集区
  await page.locator('[data-link-new-power="true"]').click();
  const powerDialog = page.locator('[data-region-link-dialog="true"][data-link-kind="power"]');
  await expect(powerDialog).toBeVisible();
  await expect(powerDialog.locator('[data-link-confirm="true"]')).toBeEnabled();
  await powerDialog.locator('[data-link-confirm="true"]').click();
  await expect(powerDialog).toHaveCount(0);
  await expect(page.locator('[data-region-power-link]')).toHaveCount(1);

  // 5. 物流干线 1：兽肉（ef_drop_dog_1，掉落表首项）→ 空闲接入港
  await page.locator('[data-link-new-logistics="true"]').click();
  let logisticsDialog = page.locator('[data-region-link-dialog="true"][data-link-kind="logistics"]');
  await expect(logisticsDialog).toBeVisible();
  await expect(logisticsDialog.locator('[data-link-item-select]')).toHaveValue("ef_drop_dog_1");
  await expect(logisticsDialog.locator('[data-link-gate]')).toHaveCount(2);
  await expect(logisticsDialog.locator('[data-link-confirm="true"]')).toBeEnabled();
  await logisticsDialog.locator('[data-link-confirm="true"]').click();
  await expect(logisticsDialog).toHaveCount(0);
  await expect(page.locator('[data-region-logistics-link]')).toHaveCount(1);
  await expect(page.locator('[data-region-logistics-link] [data-link-item]')).toHaveAttribute("data-link-item", "ef_drop_dog_1");

  // 6. 物流干线 2：刺鼻干肉（ef_drop_erhound_1）→ 另一个空闲接入港（已绑定项禁用）
  await page.locator('[data-link-new-logistics="true"]').click();
  logisticsDialog = page.locator('[data-region-link-dialog="true"][data-link-kind="logistics"]');
  await expect(logisticsDialog).toBeVisible();
  await logisticsDialog.locator('[data-link-item-select]').selectOption("ef_drop_erhound_1");
  await expect(logisticsDialog.locator('[data-link-gate]')).toHaveCount(2);
  await expect(logisticsDialog.locator('[data-link-gate][disabled]')).toHaveCount(1);
  await expect(logisticsDialog.locator('[data-link-confirm="true"]')).toBeEnabled();
  await logisticsDialog.locator('[data-link-confirm="true"]').click();
  await expect(logisticsDialog).toHaveCount(0);
  await expect(page.locator('[data-region-logistics-link]')).toHaveCount(2);
  await expect(page.locator('[data-region-logistics-link] [data-link-item="ef_drop_erhound_1"]')).toHaveCount(1);

  // 7. 收集器运转：12 件/分满供满电、当前物品随 20 格循环推进
  const extractorStatus = page.locator('[data-extractor-status]');
  await expect(extractorStatus).toHaveAttribute("data-extractor-status", "running", { timeout: 15_000 });
  await expect(extractorStatus).toContainText("运转中");
  const extractorSection = page.locator('[data-extractor-section="true"]');
  await expect(extractorSection).toContainText("供电 100%");
  await expect(extractorSection).toContainText("产出 12.0/12.0 件/分");
  await expect(extractorSection).toContainText("当前物品 兽肉");
  await page.screenshot({ path: "test-results/eforge-m3-fauna-region.png" });

  // 8. 回基地：两个接入港分别绑定兽肉 / 刺鼻干肉干线，并各自收到对应物品入库
  await page.locator('[data-region-close="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toHaveCount(0);
  const gates = page.locator(".react-flow__node").filter({ hasText: "接入港" });
  await expect(gates).toHaveCount(2);
  const inspector = page.locator('[data-eforge-gate-inspector="true"]');
  const binding = inspector.locator('[data-gate-binding="true"]');
  await gates.first().locator(".factory-node__header").click();
  await expect(inspector).toBeVisible();
  await expect(binding).toContainText("入港干线：牙兽群栖地 → 主基地（物流 · 生物聚集区 · ");
  const firstBindingText = (await binding.textContent()) ?? "";
  const firstIsDog = firstBindingText.includes("· 兽肉）");
  const dogGate = firstIsDog ? gates.first() : gates.nth(1);
  const erhoundGate = firstIsDog ? gates.nth(1) : gates.first();

  await dogGate.locator(".factory-node__header").click();
  await expect(binding).toContainText("入港干线：牙兽群栖地 → 主基地（物流 · 生物聚集区 · 兽肉）");
  await expect(inspector.locator('[data-gate-buffer-item="ef_drop_dog_1"]')).toContainText(/兽肉 ×\d+\/50/, { timeout: 45_000 });

  await erhoundGate.locator(".factory-node__header").click();
  await expect(binding).toContainText("入港干线：牙兽群栖地 → 主基地（物流 · 生物聚集区 · 刺鼻干肉）");
  // 刺鼻干肉占 20 格循环中第 13–18 格（每格 5 秒），首件约 65 秒后到达第二个接入港。
  await expect(inspector.locator('[data-gate-buffer-item="ef_drop_erhound_1"]')).toContainText(/刺鼻干肉 ×\d+\/50/, { timeout: 120_000 });
  await page.screenshot({ path: "test-results/eforge-m3-fauna-gates.png" });

  // 9. 拔电停：回区域图停用电力线 → 收集器「未通电」并给出告警；恢复后复工
  await page.locator('[data-eforge-open-region="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toBeVisible();
  await page.waitForTimeout(300);
  await page.mouse.click(fangPoint.x, fangPoint.y);
  await expect(page.locator('[data-region-site-panel="true"][data-region-node-id="eco_fang"]')).toBeVisible();
  await expect(page.locator('[data-extractor-status]')).toHaveAttribute("data-extractor-status", "running");
  const powerToggle = page.locator('[data-region-power-link] [data-link-toggle="true"]');
  await expect(powerToggle).toHaveText("停用");
  await powerToggle.click();
  await expect(page.locator('[data-extractor-status]')).toHaveAttribute("data-extractor-status", "no_power", { timeout: 10_000 });
  await expect(page.locator('[data-extractor-status]')).toContainText("未通电");
  await expect(page.locator('[data-region-alert="extractor_no_power"]')).toContainText("未通电：牙兽群栖地 没有可用电力线或基地电网供电不足。");
  await expect(powerToggle).toHaveText("启用");
  await page.screenshot({ path: "test-results/eforge-m3-fauna-nopower.png" });
  await powerToggle.click();
  await expect(page.locator('[data-extractor-status]')).toHaveAttribute("data-extractor-status", "running", { timeout: 10_000 });

  expect(pageErrors).toEqual([]);
});
