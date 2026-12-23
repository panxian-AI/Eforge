import type { EforgeSource, EforgeVersion } from "../types";

export interface EforgeTechDef {
  id: string;
  name: string;
  group: string;
  summary: string;
  tier: number;
  prerequisites: string[];
  costs: { itemId: string; amount: number }[];
  unlocks?: string[];
  version: EforgeVersion;
  source: EforgeSource;
}

/** 工业计划分组（科技页按此折叠）。 */
export const EFORGE_TECH_GROUPS = ["基础工业", "武陵工业", "拓展"] as const;

/** M1：仅初始已完成的「基础工业·一期」。M4 起按 §4.9 扩充到 19 节点。 */
export const EFORGE_TECHNOLOGIES: EforgeTechDef[] = [
  {
    id: "ef_t_basic",
    name: "基础工业·一期",
    group: "基础工业",
    summary: "电驱矿机、精炼炉、粉碎机、传送带、热能池、协议核心、接入港、物流干线 Mk.I、电力线 Mk.I、供电桩、中继器。",
    tier: 0,
    prerequisites: [],
    costs: [],
    version: "base",
    source: "verified",
  },
];
