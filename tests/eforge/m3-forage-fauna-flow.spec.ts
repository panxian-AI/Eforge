import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * M3 追加验收（P1-C 野采点 / P1-A 生物聚集区）：
 * ① W8：区域图点发光的 荞花 野采点 → toast + 主基地仓库 +2 荞花 + 顶栏 野采 55/56 →
 *   hover 该点显示地图内倒计时 → 再点同一点打开 ForagePanel 看到该点「再生中」倒计时。
 * ② F10：区域图牙兽群栖地建生物收集器 → 电力线 → 兽肉 / 刺鼻干肉两条干线 →
 *   回基地看到两个接入港分别收到两类野获；回区域图开启电驱模块、停用兽肉干线 →
 *   兽肉缓冲涨到 50/50 → 收集器「堵塞」+ 告警；重新启用干线恢复；
 *   停用电力线 → 收集器未通电，恢复后复工。
 */

const SAVE_KEY = "dsp-idle-network.save.v1";
// M8 同步：子块 6 起电驱模块需 `ef_t_module` 科技或据点商店 `drive_module` 解锁后才能开启（交接 §5 第 6 条）。
// F10 后续要「回区域图开电驱模块」，故用一份「新局 + ef_t_module 已完成」的夹具存档启动。
const MODULE_UNLOCKED_SAVE = fs.readFileSync(new URL("./fixtures/m8-module-unlocked-save.json", import.meta.url), "utf8");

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

/** M8 同步：用「新局 + ef_t_module 已完成」的夹具存档继续游戏（电驱模块已解锁）。 */
async function startWithModuleUnlockedSave(page: Page): Promise<string[]> {
  await page.addInitScript(({ saveKey, save }) => {
    window.localStorage.setItem("dsp-idle-network.release-notes.seen.v1", "2026-12-07-v1.3.19");
    window.localStorage.setItem("dsp-idle-network.onboarding.v1", "dismissed");
    window.localStorage.setItem(saveKey, save);
  }, { saveKey: SAVE_KEY, save: MODULE_UNLOCKED_SAVE });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/");
  await expect(page.locator(".start-menu")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /继续游戏|开始游戏/ }).first().click();
  // 夹具 savedAt 固定在基准时刻前：离线结算弹窗出现时跳过（与 m4-huntian-flow.spec.ts 同做法）。
  const skipOffline = page.getByRole("button", { name: /放弃离线收益/ });
  if (await skipOffline.waitFor({ state: "visible", timeout: 15_000 }).then(() => true).catch(() => false)) {
    await skipOffline.click();
    await page.getByRole("button", { name: /再次确认：收益为 0|保守跳过本次收益/ }).click({ timeout: 10_000 });
    await page.getByRole("button", { name: /确认结算/ }).click({ timeout: 90_000 });
  }
  await expect(page.locator('[data-eforge-hud="true"]')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".workspace-loading")).toHaveCount(0, { timeout: 60_000 });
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

  // 2b. 鼠标悬停在该点：地图内提示给出倒计时（Canvas 上的再生环 + 文本倒计时 mm:ss）
  await page.mouse.move(spotPoint.x + 2, spotPoint.y + 2);
  await page.mouse.move(spotPoint.x, spotPoint.y);
  const tooltip = page.locator('[data-region-tooltip="true"]');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText("荞花 · 再生中");
  await expect(tooltip).toContainText(/再生中 \d{2}:\d{2}/);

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

test("M3 追加 F10：牙兽群栖地生物收集器 + 电力线 + 兽肉/刺鼻干肉两条干线 → 接入港两类入库 → 堵满提示堵塞 → 拔电停", async ({ page }) => {
  // 电驱模块 ×1.5 下：刺鼻干肉首件约 43 秒；停用兽肉干线后缓冲 50/50 约 4.5 分钟（20 格循环第 0–11 格为兽肉，每格 3.33 秒）。
  test.setTimeout(600_000);
  const pageErrors = await startWithModuleUnlockedSave(page);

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

  // 9. 回区域图开电驱模块（速度 ×1.5、耗电 ×2）压短堵满等待
  await page.locator('[data-eforge-open-region="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toBeVisible();
  await page.waitForTimeout(300);
  await page.mouse.click(fangPoint.x, fangPoint.y);
  await expect(page.locator('[data-region-site-panel="true"][data-region-node-id="eco_fang"]')).toBeVisible();
  await expect(page.locator('[data-extractor-status]')).toHaveAttribute("data-extractor-status", "running");
  const moduleToggle = page.locator('[data-extractor-module-toggle="true"]');
  await expect(moduleToggle).toHaveText("电驱模块：关");
  await moduleToggle.click();
  await expect(moduleToggle).toHaveText("电驱模块：开");
  await expect(page.locator('[data-extractor-section="true"]')).toContainText("模块 开（×1.5）");
  await expect(page.locator('[data-extractor-section="true"]')).toContainText("供电 100%");
  await expect(page.locator('[data-extractor-status]')).toHaveAttribute("data-extractor-status", "running");

  // 10. 堵满：停用兽肉干线 → 兽肉缓冲涨到 50/50 停在当前槽 → 收集器「堵塞」+ 告警；重新启用后恢复
  const dogRow = page.locator('[data-region-logistics-link]').filter({ has: page.locator('[data-link-item="ef_drop_dog_1"]') });
  await expect(dogRow).toHaveCount(1);
  await dogRow.locator('[data-link-toggle="true"]').click();
  await expect(dogRow.locator('[data-link-toggle="true"]')).toHaveText("启用");
  await expect(page.locator('[data-extractor-status]')).toHaveAttribute("data-extractor-status", "buffer_full", { timeout: 360_000 });
  await expect(page.locator('[data-extractor-status]')).toContainText("堵塞（兽肉 已满 50/50）");
  const dogDrop = page.locator('[data-creature-drop="ef_drop_dog_1"]');
  await expect(dogDrop).toContainText("缓冲 50/50");
  await expect(dogDrop).toHaveAttribute("data-drop-full", "true");
  await expect(dogDrop).toHaveAttribute("data-drop-current-slot", "true");
  await expect(page.locator('[data-region-alert="fauna_buffer_full"]')).toContainText("生物收集器堵塞：牙兽群栖地 的 兽肉 已满 50/50 —— 建一条 兽肉 干线，或把已有干线升档。");
  await expect(page.locator('[data-creature-buffer-total]')).toContainText("当前物品 兽肉");
  await page.screenshot({ path: "test-results/eforge-m3-fauna-buffer-full.png" });
  await dogRow.locator('[data-link-toggle="true"]').click();
  await expect(page.locator('[data-extractor-status]')).toHaveAttribute("data-extractor-status", "running", { timeout: 20_000 });
  await expect(page.locator('[data-region-alert="fauna_buffer_full"]')).toHaveCount(0);

  // 11. 拔电停：停用电力线 → 收集器「未通电」并给出告警；恢复后复工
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
