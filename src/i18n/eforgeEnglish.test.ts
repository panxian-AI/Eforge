import { describe, expect, it, beforeEach } from "vitest";
import { resetEforgeBootstrapForTests, bootstrapEforgeContent } from "../eforge/index";
import { EFORGE_ITEMS, EFORGE_MISC_DERIVED_ITEMS, EFORGE_PENDING_SOURCE_ITEMS } from "../eforge/content/items";
import { EFORGE_BUILDINGS } from "../eforge/content/buildings";
import { EFORGE_TECHNOLOGIES } from "../eforge/content/technologies";
import { EFORGE_EN_DICTIONARIES, registerEforgeEnglish } from "./eforgeEnglish";
import { translateLegacyText } from "./legacyTranslations";

const CJK = /[\u3400-\u9fff]/;

describe("eforge 英文包全量覆盖", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
  });

  it("每个 ef_ 物品 / 建筑 / 科技都有英文名", () => {
    const dict = EFORGE_EN_DICTIONARIES;
    const missing: string[] = [];
    for (const item of [...EFORGE_ITEMS, ...EFORGE_MISC_DERIVED_ITEMS, ...EFORGE_PENDING_SOURCE_ITEMS]) {
      if (!dict.items[item.id]) missing.push(`item:${item.id}(${item.name})`);
    }
    for (const building of EFORGE_BUILDINGS) {
      if (!dict.buildings[building.id]) missing.push(`building:${building.id}(${building.name})`);
    }
    for (const tech of EFORGE_TECHNOLOGIES) {
      if (!dict.technologies[tech.id]) missing.push(`tech:${tech.id}(${tech.name})`);
    }
    expect(missing, `缺少英文名：\n${missing.join("\n")}`).toEqual([]);
  });

  it("每条内容描述都有英文译文", () => {
    const dict = EFORGE_EN_DICTIONARIES;
    const missing: string[] = [];
    for (const entry of [...EFORGE_ITEMS, ...EFORGE_MISC_DERIVED_ITEMS, ...EFORGE_PENDING_SOURCE_ITEMS, ...EFORGE_BUILDINGS]) {
      const description = (entry as { description?: string }).description;
      if (!description) continue;
      if (!CJK.test(description)) continue; // 本来就是英文的不要求译文
      if (!dict.descriptions[description]) missing.push(description);
    }
    expect(missing, `缺少译文：\n${missing.join("\n")}`).toEqual([]);
  });

  it("注册后翻译表能把中文名译成不含中文的英文", () => {
    const dict = EFORGE_EN_DICTIONARIES;
    const missing = registerEforgeEnglish();
    expect(missing).toBe(0);

    const samples = [
      EFORGE_ITEMS[0].name,
      EFORGE_BUILDINGS[0].name,
      EFORGE_TECHNOLOGIES[0].name,
      "集成工造",
      "未解锁 · 需前哨基地",
    ];
    for (const source of samples) {
      const translated = translateLegacyText(source, "en");
      expect(translated, `「${source}」未被翻译`).not.toBe(source);
      expect(CJK.test(translated), `「${source}」→「${translated}」仍含中文`).toBe(false);
    }
    // 反向确认词典本身没有漏项字符
    for (const [source, target] of Object.entries(dict.items)) {
      expect(CJK.test(target), `${source} 的译文含中文：${target}`).toBe(false);
    }
  });

  it("中文模式下译文不生效（不污染原文）", () => {
    registerEforgeEnglish();
    const source = EFORGE_ITEMS[0].name;
    expect(translateLegacyText(source, "zh-CN")).toBe(source);
  });
});
