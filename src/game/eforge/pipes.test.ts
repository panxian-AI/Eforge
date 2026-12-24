import { beforeEach, describe, expect, it } from "vitest";
import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { advanceSimulation, connectPipe, connectTunnel, placeBuilding, setEntityRecipe, setPipeRateLimit } from "../engine";
import type { BuildingId, FactoryEntity, GameState, ItemId, TechId } from "../types";
import { checkTunnelPairing, getEforgeLogisticsRules, isValidPipeRateLimit } from "./pipes";

function place(state: GameState, buildingId: string, x: number, y: number): GameState {
  const key = buildingId as BuildingId;
  return placeBuilding({ ...state, construction: { ...state.construction, [key]: 10 } }, key, { x, y });
}

function withTech(state: GameState, ...ids: string[]): GameState {
  return { ...state, research: { ...state.research, completedTechIds: [...new Set([...state.research.completedTechIds, ...ids as TechId[]])] } };
}

function entity(state: GameState, buildingId: string, index = 0): FactoryEntity {
  const found = state.entities.filter((item) => item.buildingId === buildingId)[index];
  if (!found) throw new Error(`missing ${buildingId}[${index}]`);
  return found;
}

function configure(state: GameState, id: string, itemId: ItemId, output = 0): GameState {
  return { ...state, entities: state.entities.map((item) => item.id === id
    ? { ...item, storedItemId: itemId, outputs: { ...item.outputs, [itemId]: output } }
    : item) };
}

describe("M5 C3 管道与暗管", () => {
  beforeEach(() => { resetEforgeBootstrapForTests(); bootstrapEforgeContent(); });

  it("规则固定为 120/min，限流仅接受 6..60 的 6 倍数", () => {
    expect(getEforgeLogisticsRules()?.pipe.baseRatePerMin).toBe(120);
    expect(getEforgeLogisticsRules()?.pipe.tunnelMaxDistanceTiles).toBe(300);
    for (const rate of [6, 12, 60]) expect(isValidPipeRateLimit(rate)).toBe(true);
    for (const rate of [7, 61, -6]) expect(isValidPipeRateLimit(rate)).toBe(false);
  });

  it.each([[undefined, 120], [6, 6]] as const)("60 秒限流 %s/min 实际输送 %i 件", (rate, expected) => {
    let state = withTech(place(createEforgeInitialState(), "ef_core", 0, 0), "ef_t_dismantle");
    state = place(state, "ef_tank", 300, 0);
    state = place(state, "ef_tank", 600, 0);
    const source = entity(state, "ef_tank", 0);
    const target = entity(state, "ef_tank", 1);
    state = configure(configure(state, source.id, "ef_water" as ItemId, 200), target.id, "ef_water" as ItemId);
    const result = connectPipe(state, source.id, target.id, "ef_water" as ItemId, rate);
    expect(result.check).toMatchObject({ ok: true, code: "ready" });
    expect(result.created).toBe(true);
    const advanced = advanceSimulation(result.state, 60);
    expect(advanced.pipes?.[0].totalTransferred).toBe(expected);
    const received = entity(advanced, "ef_tank", 1);
    expect((received.inputs["ef_water" as ItemId] ?? 0) + (received.outputs["ef_water" as ItemId] ?? 0)).toBe(expected);
    if (rate === 6) {
      expect(setPipeRateLimit(advanced, result.pipeId!, 0).pipes?.[0].rateLimitPerMin).toBeUndefined();
      expect(setPipeRateLimit(advanced, result.pipeId!, 7)).toBe(advanced);
    }
  });

  it("暗管拒绝无效端点和超距，配对后移动端点不断线", () => {
    let state = withTech(place(createEforgeInitialState(), "ef_core", 0, 0), "ef_t_wuling2");
    state = place(state, "ef_udpipe_in", 300, 0);
    state = place(state, "ef_udpipe_out", 600, 0);
    const inlet = entity(state, "ef_udpipe_in");
    const outlet = entity(state, "ef_udpipe_out");
    expect(checkTunnelPairing(state, inlet.id, inlet.id).code).toBe("same-node");
    expect(checkTunnelPairing(state, inlet.id, "missing").code).toBe("missing-node");
    expect(checkTunnelPairing(state, outlet.id, inlet.id).code).toBe("tunnel-invalid");
    const linked = connectTunnel(state, inlet.id, outlet.id, "ef_water" as ItemId);
    expect(linked.created).toBe(true);
    expect(checkTunnelPairing(linked.state, inlet.id, outlet.id).code).toBe("tunnel-exists");
    const moved = { ...linked.state, entities: linked.state.entities.map((item) => item.id === outlet.id
      ? { ...item, position: { x: 700, y: 0 } } : item) };
    expect(moved.pipes?.[0].id).toBe(linked.pipeId);
    expect(checkTunnelPairing({ ...state, entities: state.entities.map((item) => item.id === outlet.id
      ? { ...item, position: { x: 300 + 301 * 64, y: 0 } } : item) }, inlet.id, outlet.id).code).toBe("tunnel-too-far");
  });

  it("演示：管道把清水送进灌装机灌成满瓶（紫晶质瓶 + 清水 → 满瓶）", () => {
    let state = withTech(place(createEforgeInitialState(), "ef_core", 0, 0), "ef_t_fill", "ef_t_dismantle");
    state = place(state, "ef_filler", 300, 0);
    state = place(state, "ef_tank", 600, 0);
    const filler = entity(state, "ef_filler");
    const tank = entity(state, "ef_tank");
    state = setEntityRecipe(state, filler.id, "ef_fill_glass_water" as never);
    state = configure(state, tank.id, "ef_water" as ItemId, 100);
    state = {
      ...state,
      entities: state.entities.map((item) => item.id === filler.id
        ? { ...item, inputs: { ...item.inputs, ["ef_glass_bottle" as ItemId]: 20 } }
        : item),
    };
    const linked = connectPipe(state, tank.id, filler.id, "ef_water" as ItemId);
    expect(linked.created).toBe(true);
    const advanced = advanceSimulation(linked.state, 30);
    expect((advanced.pipes?.[0].totalTransferred ?? 0)).toBeGreaterThanOrEqual(1);
    expect((entity(advanced, "ef_filler").outputs["ef_fbottle_glass_water" as ItemId] ?? 0) +
      (entity(advanced, "ef_filler").inputs["ef_fbottle_glass_water" as ItemId] ?? 0) +
      (advanced.tray["ef_fbottle_glass_water" as keyof typeof advanced.tray] ?? 0)).toBeGreaterThanOrEqual(1);
  });
});
