import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resetEforgeBootstrapForTests } from "../../eforge/index";
import { getEforgeBaseSlotByPlanetId, getEforgeRules, isEforgeBaseSlot, isEforgeRules } from "./flags";

describe("eforge flags（legacy 模式）", () => {
  beforeEach(() => {
    resetEforgeBootstrapForTests();
  });

  afterEach(() => {
    resetEforgeBootstrapForTests();
  });

  it("未 bootstrap 时 isEforgeRules() 为 false，eforge 规则为空", () => {
    expect(isEforgeRules()).toBe(false);
    expect(getEforgeRules()).toBeUndefined();
    expect(isEforgeBaseSlot("home")).toBe(false);
    expect(getEforgeBaseSlotByPlanetId("home")).toBeUndefined();
  });
});
