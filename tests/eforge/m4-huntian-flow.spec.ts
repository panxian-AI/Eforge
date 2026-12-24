import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * M4 验收追加（P1-B 混天合成器）演示：
 * 区域图牙兽群栖地 → 生物收集器 + 电力线 + 兽肉干线 → 兽肉入基地接入港；
 * 区域图野采点采 灰芦麦 ×2（托盘预置 6 → 共 8）；
 * 基地混天合成器选「谷地馅饼」（灰芦麦 ×8 + 兽肉 ×4）→ 投料 → 2s/批 产出 → 拾取入核心仓库。
 * 同时在检视器断言配方分组下拉（药品 / 食品 / 简易粉末）与缺料提示（指向聚集区 / 野采点）。
 */

const REGION_TILE = 64;
const REGION_WORLD_TILES = { width: 128, height: 80 };
const SAVE_KEY = "dsp-idle-network.save.v1";
const SAVE_FIXTURE = fs.readFileSync(new URL("./fixtures/m4-huntian-save.json", import.meta.url), "utf8");

async function regionNodePoint(page: Page, tileX: number, tileY: number): Promise<{ x: number; y: number }> {
  const canvas = page.locator('[data-eforge-region-canvas="true"]');
  const box = await canvas.boundingBox();
  if (!box) throw new Error("区域图画布不可见");
  const worldWidth = REGION_WORLD_TILES.width * REGION_TILE;
  const worldHeight = REGION_WORLD_TILES.height * REGION_TILE;
  const fit = Math.min(box.width / worldWidth, box.height / worldHeight) * 0.94;
  const offsetX = (box.width - worldWidth * fit) / 2;
  const offsetY = (box.height - worldHeight * fit) / 2;
  return {
    x: box.x + offsetX + tileX * REGION_TILE * fit,
    y: box.y + offsetY + tileY * REGION_TILE * fit,
  };
}

async function startWithM4Save(page: Page): Promise<string[]> {
  await page.addInitScript(({ saveKey, save }) => {
    window.localStorage.setItem("dsp-idle-network.release-notes.seen.v1", "2026-12-07-v1.3.19");
    window.localStorage.setItem("dsp-idle-network.onboarding.v1", "dismissed");
    window.localStorage.setItem(saveKey, save);
  }, { saveKey: SAVE_KEY, save: SAVE_FIXTURE });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/");
  await expect(page.locator(".start-menu")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /继续游戏|开始游戏/ }).first().click();
  // 夹具存档 savedAt 早于当前时间 → 离线结算弹窗：放弃离线收益并二次确认。
  const skipOffline = page.getByRole("button", { name: /放弃离线收益/ });
  // 夹具 savedAt 固定在过去，离线结算弹窗必然出现（加载 + 离线时长评估可能需要十几秒）。
  if (await skipOffline.waitFor({ state: "visible", timeout: 30_000 }).then(() => true).catch(() => false)) {
    await skipOffline.click();
    // 二次确认弹窗：offlineSkipConfirmed 已置位 → 按钮直接是「再次确认：收益为 0」；
    // 点击后游戏在后台完成载入并弹出「结算报告」，需再点「确认结算」关闭。
    await page.getByRole("button", { name: /再次确认：收益为 0|保守跳过本次收益/ }).click({ timeout: 10_000 });
    await page.getByRole("button", { name: /确认结算/ }).click({ timeout: 90_000 });
  }
  await expect(page.locator('[data-eforge-hud="true"]')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".workspace-loading")).toHaveCount(0, { timeout: 60_000 });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(400);
  return pageErrors;
}

test("M4 演示：牙兽群栖地兽肉 + 野采灰芦麦 ×2 → 混天合成器做 谷地馅饼（灰芦麦 ×8 + 兽肉 ×4）", async ({ page }) => {
  test.setTimeout(300_000);
  const pageErrors = await startWithM4Save(page);

  // 1. 主基地：协议核心 + 接入港 + 混天合成器
  const pane = page.locator(".react-flow__pane");
  async function placeOnCanvas(title: string, x: number, y: number) {
    await page.getByTitle(title).first().click();
    await pane.click({ position: { x, y } });
    await page.waitForTimeout(200);
  }
  await placeOnCanvas("部署协议核心", 300, 200);
  await placeOnCanvas("部署接入港", 620, 200);
  await placeOnCanvas("部署混天合成器", 420, 420);
  await expect(page.locator(".react-flow__node")).toHaveCount(3);

  // 2. 选中混天合成器 → 配方下拉只列 misc：分组下拉 药品 / 食品 / 简易粉末，选「谷地馅饼」
  const huntianNode = page.locator(".react-flow__node").filter({ hasText: /混天/ }).first();
  await huntianNode.locator(".factory-node__header").click();
  await expect(huntianNode.locator(".node-inline-select")).toBeVisible();
  await huntianNode.locator(".catalog-picker-trigger").click();
  const recipeDialog = page.getByRole("dialog", { name: "配方选择面板" });
  await expect(recipeDialog).toBeVisible();
  const groupSelect = recipeDialog.locator('select[aria-label="筛选混天配方分组"]');
  await expect(groupSelect).toBeVisible();
  expect(await groupSelect.locator("option").allTextContents()).toEqual(["全部分组", "药品", "食品", "简易粉末"]);
  await expect(recipeDialog.locator(".recipe-catalog-grid > button").first()).toContainText("简易制作 · 2s/批");
  await groupSelect.selectOption("食品");
  await recipeDialog.locator(".recipe-catalog-grid > button").filter({ hasText: "谷地馅饼" }).first().click();
  await expect(recipeDialog).toHaveCount(0);
  await expect(huntianNode).toContainText("谷地馅饼");

  // 3. 缺料提示（检视器）：灰芦麦 → 野采点 / 采种线；兽肉 → 牙兽群栖地生物收集器
  const hints = page.locator('[data-eforge-recipe-hints="true"]');
  await expect(hints).toBeVisible();
  await expect(hints.locator('[data-hint-code="missing_plant_forage"]')).toContainText("缺 灰芦麦：区域图有 3 处野采点已成熟，或建采种 + 种植线量产");
  await expect(hints.locator('[data-hint-code="missing_fauna_drop"]')).toContainText("缺 兽肉：在区域图「牙兽群栖地」建生物收集器，并拉一条 兽肉 干线");

  // 4. 区域图：牙兽群栖地 → 生物收集器 + 电力线 + 兽肉物流干线
  await page.locator('[data-eforge-open-region="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toBeVisible();
  await page.waitForTimeout(300);
  const fangPoint = await regionNodePoint(page, 10, 58);
  await page.mouse.click(fangPoint.x, fangPoint.y);
  await expect(page.locator('[data-region-site-panel="true"][data-region-node-id="eco_fang"]')).toBeVisible();
  await page.locator('[data-extractor-build="ef_bio_collector"]').click();
  await expect(page.locator('[data-extractor-status]')).toBeVisible();
  await page.locator('[data-link-new-power="true"]').click();
  const powerDialog = page.locator('[data-region-link-dialog="true"][data-link-kind="power"]');
  await expect(powerDialog).toBeVisible();
  await powerDialog.locator('[data-link-confirm="true"]').click();
  await expect(powerDialog).toHaveCount(0);
  await page.locator('[data-link-new-logistics="true"]').click();
  const logisticsDialog = page.locator('[data-region-link-dialog="true"][data-link-kind="logistics"]');
  await expect(logisticsDialog).toBeVisible();
  await expect(logisticsDialog.locator('[data-link-item-select]')).toHaveValue("ef_drop_dog_1");
  await logisticsDialog.locator('[data-link-confirm="true"]').click();
  await expect(logisticsDialog).toHaveCount(0);
  await expect(page.locator('[data-extractor-status]')).toHaveAttribute("data-extractor-status", "running", { timeout: 15_000 });

  // 5. 野采点采 灰芦麦 ×2：点 forage_30 (97,36) → toast + 托盘 6 → 8
  const grainPoint = await regionNodePoint(page, 97, 36);
  await page.mouse.click(grainPoint.x, grainPoint.y);
  await expect(page.locator('[data-region-toast="true"]')).toContainText("采集 灰芦麦 ×2 → 主基地仓库");
  await expect(page.locator('[data-region-forage-toggle="true"]')).toHaveText("野采 55/56");
  await page.screenshot({ path: "test-results/eforge-m4-huntian-region.png" });

  // 6. 回基地：等接入港缓冲涨到 ≥4 兽肉（20 格循环前 12 格为兽肉，每 5 秒 1 件）
  await page.locator('[data-region-close="true"]').click();
  await expect(page.locator('[data-eforge-region-view="true"]')).toHaveCount(0);
  const gateNode = page.locator(".react-flow__node").filter({ hasText: "接入港" });
  await gateNode.locator(".factory-node__header").click();
  const gateInspector = page.locator('[data-eforge-gate-inspector="true"]');
  await expect(gateInspector.locator('[data-gate-binding="true"]')).toContainText("入港干线：牙兽群栖地 → 主基地（物流 · 生物聚集区 · 兽肉）");
  await expect(gateInspector.locator('[data-gate-buffer-item="ef_drop_dog_1"]')).toContainText(/兽肉 ×[4-9]\d*\/50/, { timeout: 60_000 });

  // 7. 托盘 8 灰芦麦 投入混天合成器：点托盘行拿取 → 点输入槽「投入灰芦麦」
  await page.locator('button.tray-row[title="拿取灰芦麦"]').click();
  await expect(page.locator(".cargo-slot")).toContainText("灰芦麦");
  // 节点拿到手持物后才会点亮 accepts-cargo 并显示「投入」标题（画面快照可能比 HUD 晚一拍）
  await expect(huntianNode.locator(".factory-node--accepts-cargo")).toHaveCount(1);
  await huntianNode.locator('.node-slot[title="投入灰芦麦"]').click();
  await expect(page.locator(".cargo-slot")).toContainText("空载");
  // 灰芦麦 已入机内缓冲 → 重选混天合成器看检视器：植物缺料提示消失，兽肉缺料提示仍在
  await huntianNode.locator(".factory-node__header").click();
  await expect(page.locator('[data-eforge-recipe-hints="true"] [data-hint-code="missing_plant_forage"]')).toHaveCount(0);
  await expect(page.locator('[data-eforge-recipe-hints="true"] [data-hint-code="missing_fauna_drop"]')).toHaveCount(1);

  // 8. 接入港取兽肉（输出槽）→ 投入混天合成器
  await gateNode.locator('.node-slot[title="拿取兽肉"]').click();
  await expect(page.locator(".cargo-slot")).toContainText("兽肉");
  // 等节点数据拿到新手持物（compatible 后点击才会投料）
  await expect(huntianNode.locator(".factory-node--accepts-cargo")).toHaveCount(1);
  await huntianNode.locator('.node-slot[title="投入兽肉"]').click();
  await expect(page.locator(".cargo-slot")).toContainText("空载");
  await huntianNode.locator(".factory-node__header").click();
  await expect(page.locator('[data-eforge-recipe-hints="true"]')).toHaveCount(0);

  // 9. 生产 谷地馅饼（2s/批）→ 拾取产物放入物资托盘（核心仓库）
  const pieOutput = huntianNode.locator('.node-slot[title="拿取谷地馅饼"]');
  await expect(pieOutput).toBeEnabled({ timeout: 20_000 });
  await pieOutput.click();
  await expect(page.locator(".cargo-slot")).toContainText("谷地馅饼");
  await page.locator(".cargo-slot").click();
  await expect(page.locator(".cargo-slot")).toContainText("空载");
  await page.getByLabel("管理当前行星物资").click();
  const trayDialog = page.getByRole("dialog", { name: "管理当前行星物资托盘" });
  await expect(trayDialog).toBeVisible();
  const pieRow = trayDialog.locator(".tray-management__list button").filter({ hasText: "谷地馅饼" });
  await expect(pieRow).toHaveCount(1);
  await page.screenshot({ path: "test-results/eforge-m4-huntian-pie.png" });

  expect(pageErrors).toEqual([]);
});
