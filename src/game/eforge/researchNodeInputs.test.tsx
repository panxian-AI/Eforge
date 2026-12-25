// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { NodeProps } from "@xyflow/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@xyflow/react", () => ({
  Handle: ({ id, type, isConnectable, className }: {
    id?: string;
    type: "source" | "target";
    isConnectable?: boolean;
    className?: string;
  }) => <span
    className={className}
    data-factory-handle={id ?? ""}
    data-handle-type={type}
    data-connectable={isConnectable === false ? "false" : "true"}
  />,
  Position: { Left: "left", Right: "right" },
  useUpdateNodeInternals: () => () => undefined,
}));

import { bootstrapEforgeContent, resetEforgeBootstrapForTests } from "../../eforge/index";
import { createEforgeInitialState } from "../../eforge/createInitialState";
import { getAcceptedInputs, placeBuilding, selectTechnology, setEntityRecipe } from "../engine";
import { MachineNode, type FactoryFlowNode, type FactoryNodeData } from "../../components/FactoryNodes";
import type { BuildingId, FactoryEntity, GameState, ItemId, RecipeId, TechId } from "../types";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function withStock(state: GameState, buildingId: string, count: number): GameState {
  const key = buildingId as BuildingId;
  return { ...state, construction: { ...state.construction, [key]: Math.max(state.construction[key] ?? 0, count) } };
}

function place(state: GameState, buildingId: string, x: number, y: number, count = 1): GameState {
  return placeBuilding(withStock(state, buildingId, count), buildingId as BuildingId, { x, y }, count);
}

function callbacks() {
  return {
    onMiningStart: vi.fn(),
    onMiningStop: vi.fn(),
    onPickOutput: vi.fn(),
    onPickInput: vi.fn(),
    onDropCargo: vi.fn(),
    onDropDraggedItem: vi.fn(),
    onInstallMiner: vi.fn(),
    onAddBuilding: vi.fn(),
    onRecipeChange: vi.fn(),
    onFuelChange: vi.fn(),
    onEnergyModeChange: vi.fn(),
    onInteractionLockChange: vi.fn(),
    onStackActivate: vi.fn(),
  };
}

function nodeData(state: GameState, entity: FactoryEntity, overrides: Partial<FactoryNodeData> = {}): FactoryNodeData {
  const spies = callbacks();
  const researchCosts = (() => {
    const techId = state.research.selectedTechId;
    if (!techId) return [];
    const tech = (state as unknown as { research: { selectedTechId: string } }).research.selectedTechId;
    const definition = (globalThis as unknown as { __eforgeTestTechs?: Record<string, { costs: Array<{ itemId: ItemId; amount: number }> }> }).__eforgeTestTechs?.[tech];
    return definition?.costs ?? [];
  })();
  return {
    readOnly: false,
    visualSignature: "v",
    presentationSignature: "p",
    entity,
    cargo: null,
    placement: entity.buildingId ?? null,
    placementCount: 1,
    miningEntityId: null,
    ...spies,
    researchLabel: state.research.selectedTechId ? "封装工艺" : null,
    researchCosts,
    connectedInputItemIds: [],
    inputBeltCounts: {},
    outputBeltCounts: {},
    blackHolePortConnections: {},
    completedTechIds: state.research.completedTechIds as TechId[],
    paused: false,
    powerFactor: 1,
    resourceReserve: null,
    powerDemandMultiplier: 1,
    solarGenerationMultiplier: 1,
    windGenerationMultiplier: 1,
    geothermalGenerationMultiplier: 1,
    activeLogisticsEntityIds: [],
    connectionDraft: null,
    dysonSwarm: state.dysonSwarm,
    dysonSphere: state.dysonSphere,
    timeWarp: state.timeWarp,
    simulationMultiplier: 1,
    status: { code: "running", label: "运行中", tone: "running" },
    outputCapacity: 1000,
    cycleRatePerSecond: 1,
    lod: "full",
    extremeVisuals: false,
    acceptedInputItemIds: getAcceptedInputs(entity, state),
    producedOutputItemIds: [],
    connectionViewportFull: true,
    dynamicEffects: false,
    presentationVisible: true,
    alertActive: false,
    stackHidden: false,
    stackMarker: false,
    stackHalo: false,
    stackCount: 1,
    stackGroupId: null,
    stackMembershipToken: "single",
    stackMemberIds: [entity.id],
    stackAlertCount: 0,
    stackCriticalAlertCount: 0,
    stackGeometryHandlesRequired: true,
    ...overrides,
  };
}

function nodeProps(data: FactoryNodeData): NodeProps<FactoryFlowNode> {
  return {
    id: data.entity.id,
    data,
    type: data.entity.kind,
    dragging: false,
    zIndex: 0,
    selectable: true,
    deletable: false,
    selected: true,
    draggable: true,
    isConnectable: true,
    positionAbsoluteX: 0,
    positionAbsoluteY: 0,
  } as NodeProps<FactoryFlowNode>;
}

describe("Eforge 科研模式节点输入端口（研究数据可接取）", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    resetEforgeBootstrapForTests();
    bootstrapEforgeContent();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => undefined);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.restoreAllMocks();
  });

  function renderNode(data: FactoryNodeData): void {
    act(() => root.render(<MachineNode {...nodeProps(data)} />));
  }

  function inputHandles(): string[] {
    return [...host.querySelectorAll<HTMLElement>('[data-factory-handle^="in:"]')]
      .map((handle) => handle.dataset.factoryHandle ?? "");
  }

  it("研发站「研究模式」显示本包研究数据输入口，且不再出现上游六矩阵", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_research", 300, 0);
    const lab = state.entities.find((entity) => String(entity.buildingId) === "ef_research")!;
    state = setEntityRecipe(state, lab.id, "matrix_research" as RecipeId);
    const entity = state.entities.find((candidate) => candidate.id === lab.id)!;

    // 未选科技：仍显示全部 3 种研究数据输入口（允许预先投料）
    renderNode(nodeData(state, entity));
    expect(inputHandles()).toEqual(expect.arrayContaining([
      "in:ef_research_data_basic",
      "in:ef_research_data_advanced",
      "in:ef_research_data_precision",
    ]));
    expect(inputHandles()).not.toContain("in:electromagnetic_matrix");
    expect(getAcceptedInputs(entity, state)).toEqual(expect.arrayContaining([
      "ef_research_data_basic",
      "ef_research_data_advanced",
      "ef_research_data_precision",
    ]));
  });

  it("选中科技后仅显示当前科技需要的研究数据输入口", () => {
    let state = place(createEforgeInitialState(), "ef_core", 0, 0);
    state = place(state, "ef_research", 300, 0);
    const lab = state.entities.find((entity) => String(entity.buildingId) === "ef_research")!;
    state = setEntityRecipe(state, lab.id, "matrix_research" as RecipeId);
    state = selectTechnology(state, "ef_t_pack" as TechId);
    const entity = state.entities.find((candidate) => candidate.id === lab.id)!;
    const data = nodeData(state, entity, {
      researchCosts: [{ itemId: "ef_research_data_basic" as ItemId, amount: 12 }],
    });
    renderNode(data);
    expect(inputHandles()).toContain("in:ef_research_data_basic");
    expect(inputHandles()).not.toContain("in:ef_research_data_advanced");
  });
});
