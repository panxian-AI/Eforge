import type { GameState, PlanetId } from "../types";

export interface EforgeRegionPowerLinkDemand {
  id: string;
  /** 链接档位容量 kW（外送负载上限）。 */
  capacityKw: number;
  /** 采集站/地热侧本步需要的功率 kW。 */
  demandKw: number;
}

/** 区域图对某基地电网的耦合需求（每步由 preparePowerDemands 汇总一次，不落盘）。 */
export interface EforgeRegionPowerDemand {
  /** 基地→资源点 外送负载（优先级 3 参与基地电网分配）。 */
  exportLinks: EforgeRegionPowerLinkDemand[];
  /** 地热发电站等并网电源注入（kW）。 */
  importSupplyKw: number;
}

/**
 * 基地阶段之前调用一次：汇总区域图对基地电网的外送/并网需求。
 * M2 区域图尚未开放链接与采集站 → 恒返回空表（M3 起按链接档位与采集站需求计算）。
 */
export function preparePowerDemands(_state: GameState): Map<PlanetId, EforgeRegionPowerDemand> {
  return new Map();
}

/**
 * 区域相位：采集站周期、物流干线结算、电力线写回（§4.2 / M3）。
 * M2 为空实现：不修改任何字段（空跑 60 步后 eforge 段逐位不变）。
 */
export function runRegionPhase(_state: GameState, _seconds: number): void {
  // 区域图与资源链接在 M3 实现；此处保持空相位以固定「preparePowerDemands → 各基地 step → runRegionPhase」顺序。
}
