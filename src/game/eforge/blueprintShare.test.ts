import { beforeEach, describe, expect, it } from "vitest";
import { zstdDecompressSync } from "node:zlib";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import {
  advanceSimulation,
  getBatchRemovalBlockReasons,
  placeBlueprint,
  placeBuilding,
  removeBlueprint,
  renameBlueprint,
  selectTechnology,
  setEntityRecipe,
} from "../engine";
import { createRegionLink, placeExtractor, removeRegionLink } from "./region";
import type { BuildingId, FactoryEntity, RecipeId, TechId } from "../types";
import { SYSTEM_BLUEPRINTS, SYSTEM_BLUEPRINT_TECH_ID, grantSystemBlueprintsForTechnology } from "../../eforge/content/systemBlueprints";
import {
  EFB1_MAX_BYTES,
  EFB1_PREFIX,
  base64UrlToBytes,
  decodeBlueprintShareCode,
  decodeZstdRawFrame,
  encodeBlueprintShareCode,
  encodeZstdRawFrame,
} from "../../eforge/blueprintShare";
import type { BlueprintDefinition } from "../types";

function sampleBlueprint(): BlueprintDefinition {
  return {
    id: "blueprint_1",
    name: "基础电池模块",
    revision: 1,
    entities: [
      { key: "node_1", buildingId: "ef_core" as never, offset: { x: 0, y: 0 }, machineCount: 1 },
      { key: "node_2", buildingId: "ef_smelter" as never, offset: { x: 200, y: 0 }, machineCount: 1, recipeId: "ef_smelt_crystal_shell" as BlueprintDefinition["entities"][number]["recipeId"] },
      { key: "node_3", buildingId: "ef_tank" as never, offset: { x: 400, y: 0 }, machineCount: 1, storedItemId: "ef_water" as BlueprintDefinition["entities"][number]["storedItemId"] },
    ],
    belts: [
      { key: "belt_1", sourceKey: "node_1", targetKey: "node_2", itemId: "ef_originium_ore" as never, lanes: 1, tier: 1, sorterTier: 1, priority: 1 },
    ],
    pipes: [
      { key: "pipe_1", sourceKey: "node_2", targetKey: "node_3", itemId: "ef_water" as never, tier: 1, priority: 1, rateLimitPerMin: 6 },
    ],
  };
}

describe("M5 C8 分享码（EFB1.）", () => {
  beforeEach(() => { resetEforgeBootstrapForTests(); bootstrapEforgeContent(); });

  it("往返：实体/配方/配置物品/传送带/管道限流逐字段一致", () => {
    const original = sampleBlueprint();
    const encoded = encodeBlueprintShareCode(original);
    expect(encoded.ok).toBe(true);
    expect(encoded.code?.startsWith(EFB1_PREFIX)).toBe(true);
    const decoded = decodeBlueprintShareCode(encoded.code!);
    expect(decoded.ok).toBe(true);
    expect(decoded.blueprint?.name).toBe("基础电池模块");
    expect(decoded.blueprint?.entities).toEqual(original.entities);
    expect(decoded.blueprint?.belts?.[0]).toMatchObject({ sourceKey: "node_1", targetKey: "node_2", itemId: "ef_originium_ore", lanes: 1 });
    expect(decoded.blueprint?.pipes?.[0]).toMatchObject({ sourceKey: "node_2", targetKey: "node_3", itemId: "ef_water", rateLimitPerMin: 6 });
    expect(decoded.blueprint?.id).toBe("");
  });

  it("帧格式与 Node zlib.zstdDecompressSync 交叉验证", () => {
    const payload = new TextEncoder().encode('{"v":1,"name":"交叉验证","entities":[]}');
    const frame = encodeZstdRawFrame(payload);
    expect(Buffer.from(frame.subarray(0, 4)).toString("hex")).toBe("28b52ffd");
    expect(zstdDecompressSync(Buffer.from(frame)).equals(Buffer.from(payload))).toBe(true);
    expect(decodeZstdRawFrame(frame)).toEqual(payload);
    const encoded = encodeBlueprintShareCode(sampleBlueprint());
    const body = encoded.code!.slice(EFB1_PREFIX.length);
    const dash = body.lastIndexOf("-");
    const frameFromCode = base64UrlToBytes(body.slice(0, dash))!;
    const json = zstdDecompressSync(Buffer.from(frameFromCode));
    expect(JSON.parse(json.toString("utf8")).name).toBe("基础电池模块");
  });

  it("拒绝损坏校验、错误前缀、非法编码与超限", () => {
    const code = encodeBlueprintShareCode(sampleBlueprint()).code!;
    expect(decodeBlueprintShareCode(code.replace(/[0-9a-f]$/, (c) => c === "0" ? "1" : "0")).ok).toBe(false);
    expect(decodeBlueprintShareCode("EFB0." + code.slice(EFB1_PREFIX.length)).ok).toBe(false);
    expect(decodeBlueprintShareCode(EFB1_PREFIX + "!!!!-00000000").ok).toBe(false);
    expect(decodeBlueprintShareCode(EFB1_PREFIX + "a".repeat(EFB1_MAX_BYTES)).ok).toBe(false);
    expect(decodeBlueprintShareCode(code.slice(0, -1)).ok).toBe(false);
  });

  it("拒绝非法 ID 与超节点数", () => {
    const badBuilding: BlueprintDefinition = {
      ...sampleBlueprint(),
      entities: [{ key: "node_1", buildingId: "matrix_lab" as never, offset: { x: 0, y: 0 }, machineCount: 1 }],
    };
    expect(encodeBlueprintShareCode(badBuilding).ok).toBe(false);
    const badItem: BlueprintDefinition = {
      ...sampleBlueprint(),
      belts: [{ key: "belt_1", sourceKey: "node_1", targetKey: "node_2", itemId: "iron_ore" as never, lanes: 1, tier: 1, sorterTier: 1, priority: 1 }],
    };
    expect(encodeBlueprintShareCode(badItem).ok).toBe(false);
    const many: BlueprintDefinition = {
      ...sampleBlueprint(),
      entities: Array.from({ length: 2049 }, (_, i) => ({ key: `n_${i}`, buildingId: "ef_core" as never, offset: { x: i, y: 0 }, machineCount: 1 })),
    };
    expect(encodeBlueprintShareCode(many).ok).toBe(false);
  });

  it("系统蓝图 2 张：随 ef_t_logistics 赠送且幂等，均可生成往返分享码", () => {
    expect(SYSTEM_BLUEPRINTS.map((entry) => entry.name)).toEqual([
      "系统·基础电池模块",
      "系统·接入港卸货模块",
    ]);
    expect(SYSTEM_BLUEPRINTS.every((entry) => entry.system === true)).toBe(true);
    const state = createEforgeInitialState();
    expect(state.blueprints.length).toBe(0);
    grantSystemBlueprintsForTechnology(state, "ef_t_basic");
    expect(state.blueprints.length).toBe(0);
    grantSystemBlueprintsForTechnology(state, SYSTEM_BLUEPRINT_TECH_ID);
    expect(state.blueprints.map((entry) => entry.id)).toEqual(SYSTEM_BLUEPRINTS.map((entry) => entry.id));
    expect(state.eforge?.claimedBlueprintIds).toEqual(SYSTEM_BLUEPRINTS.map((entry) => entry.id));
    grantSystemBlueprintsForTechnology(state, SYSTEM_BLUEPRINT_TECH_ID);
    expect(state.blueprints.length).toBe(2);
    // 系统蓝图不可改名、不可删除
    const sysId = SYSTEM_BLUEPRINTS[0].id;
    expect(renameBlueprint(state, sysId, "改名")).toBe(state);
    expect(removeBlueprint(state, sysId)).toBe(state);
    // 玩家自建蓝图仍可改名/删除
    const custom = { ...sampleBlueprint(), id: "blueprint_custom", system: false };
    const withCustom = { ...state, blueprints: [...state.blueprints, custom] };
    expect(renameBlueprint(withCustom, "blueprint_custom", "我的蓝图").blueprints.find((b) => b.id === "blueprint_custom")?.name).toBe("我的蓝图");
    expect(removeBlueprint(withCustom, "blueprint_custom").blueprints.some((b) => b.id === "blueprint_custom")).toBe(false);
    for (const blueprint of SYSTEM_BLUEPRINTS) {
      const encoded = encodeBlueprintShareCode(blueprint);
      expect(encoded.ok).toBe(true);
      expect(decodeBlueprintShareCode(encoded.code!).blueprint?.name).toBe(blueprint.name);
      expect(decodeBlueprintShareCode(encoded.code!).blueprint?.entities.length).toBe(blueprint.entities.length);
    }
  });

  it("研究完成 ef_t_logistics 时自动赠送系统蓝图并写入 claimedBlueprintIds", () => {
    const stocked = (s: ReturnType<typeof createEforgeInitialState>, id: string, n: number) => ({
      ...s,
      construction: { ...s.construction, [id as BuildingId]: Math.max(s.construction[id as BuildingId] ?? 0, n) },
    });
    let state = placeBuilding(stocked(createEforgeInitialState(), "ef_core", 1), "ef_core" as BuildingId, { x: 0, y: 0 });
    state = placeBuilding(stocked(state, "ef_research", 1), "ef_research" as BuildingId, { x: 300, y: 0 });
    const lab = state.entities.find((entity) => String(entity.buildingId) === "ef_research")!;
    state = setEntityRecipe(state, lab.id, "matrix_research" as RecipeId);
    state = selectTechnology(state, SYSTEM_BLUEPRINT_TECH_ID as TechId);
    state = {
      ...state,
      entities: state.entities.map((entity) => entity.id === lab.id
        ? { ...entity, inputs: { ...entity.inputs, ef_research_data_basic: 20 } }
        : entity),
    };
    const done = advanceSimulation(state, 40);
    expect(done.research.completedTechIds).toContain(SYSTEM_BLUEPRINT_TECH_ID);
    expect(done.blueprints.map((entry) => entry.id)).toEqual(SYSTEM_BLUEPRINTS.map((entry) => entry.id));
    expect(done.eforge?.claimedBlueprintIds).toEqual(SYSTEM_BLUEPRINTS.map((entry) => entry.id));
  });

  it("含 gate 的系统蓝图粘贴不绑定链接；绑定后批量删除被拦截并列出链接", () => {
    let state = placeBuilding(createEforgeInitialState(), "ef_core" as BuildingId, { x: 0, y: 0 });
    grantSystemBlueprintsForTechnology(state, SYSTEM_BLUEPRINT_TECH_ID);
    // 备齐施工库存，避免部署计划因缺料返回 null
    const construction = { ...state.construction };
    for (const id of ["ef_gate", "ef_splitter", "ef_loader"] as unknown as BuildingId[]) construction[id] = 5;
    state = { ...state, construction };
    const deployed = placeBlueprint(state, "sys_ef_gate_unload", { x: 100, y: 100 });
    const gate = deployed.entities.find((entity) => String(entity.buildingId) === "ef_gate");
    expect(gate).toBeDefined();
    expect(gate?.inLinkId).toBeUndefined();
    expect(deployed.eforge?.region.links.length).toBe(0);
    expect(deployed.belts.length).toBeGreaterThanOrEqual(2);
    expect(deployed.entities.some((entity) => String(entity.buildingId) === "ef_loader")).toBe(true);

    const gateId = gate!.id;
    state = placeExtractor(deployed, "res_originium_1", "ef_miner");
    state = createRegionLink(state, {
      kind: "logistics",
      tier: 1,
      from: { kind: "site", siteId: "res_originium_1" },
      to: { kind: "base", slot: "home", gateId },
      itemId: "ef_originium_ore" as never,
    });
    const reasons = getBatchRemovalBlockReasons(state, [gateId]);
    expect(reasons.length).toBeGreaterThan(0);
    expect(reasons.join(" ")).toContain("该接入港仍绑定 1 条物流干线");
    expect(reasons.join(" ")).toContain("源矿点 A → 主基地");
    // 解绑后批量删除不再拦截
    const unbound = removeRegionLink(state, "link_1");
    expect(getBatchRemovalBlockReasons(unbound, [gateId])).toEqual([]);
    expect(unbound.entities.some((entity): entity is FactoryEntity => entity.id === gateId)).toBe(true);
  });

  it("M6 系统蓝图：采种循环随 ef_t_plant、酸气供料模块随 ef_t_wuling1 赠送，均可往返分享码并粘贴部署", () => {
    const state = createEforgeInitialState();
    grantSystemBlueprintsForTechnology(state, "ef_t_plant");
    grantSystemBlueprintsForTechnology(state, "ef_t_wuling1");
    const names = state.blueprints.filter((entry) => entry.system).map((entry) => entry.name);
    expect(names).toEqual(["系统·采种循环", "系统·酸气供料模块"]);
    expect(state.eforge?.claimedBlueprintIds).toEqual(expect.arrayContaining(["sys_ef_seed_loop", "sys_ef_acid_supply"]));
    // 幂等
    grantSystemBlueprintsForTechnology(state, "ef_t_plant");
    expect(state.blueprints.filter((entry) => entry.system)).toHaveLength(2);

    // 往返分享码
    for (const blueprint of state.blueprints) {
      const encoded = encodeBlueprintShareCode(blueprint);
      expect(encoded.ok).toBe(true);
      const decoded = decodeBlueprintShareCode(encoded.code!);
      expect(decoded.blueprint?.name).toBe(blueprint.name);
      expect(decoded.blueprint?.pipes?.length ?? 0).toBe(blueprint.pipes?.length ?? 0);
    }

    // 粘贴「酸气供料模块」：4 设备 + 1 带 + 2 管道
    const construction = { ...state.construction };
    for (const id of ["ef_xiran_oven", "ef_reactor", "ef_conv_lg", "ef_gas_spreader", "ef_core"] as unknown as BuildingId[]) construction[id] = 5;
    const withCoreState = placeBuilding({ ...state, construction }, "ef_core" as BuildingId, { x: 0, y: 0 });
    const stocked = { ...withCoreState, construction };
    const deployed = placeBlueprint(stocked, "sys_ef_acid_supply", { x: 64, y: 64 });
    expect(deployed.entities.some((entity) => String(entity.buildingId) === "ef_gas_spreader")).toBe(true);
    expect(deployed.pipes).toHaveLength(2);
    expect(deployed.pipes!.map((pipe) => pipe.itemId)).toEqual(
      expect.arrayContaining(["ef_liquid_xiranite", "ef_gas_acid"]),
    );
  });
});
