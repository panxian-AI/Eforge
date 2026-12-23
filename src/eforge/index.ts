import { validateContentPack } from "../game/mods";
import {
  applyContentPackRegistry,
  createContentPackRegistry,
  registerContentPack,
  setBuiltinContentPackRegistryProvider,
  type ContentPackActivationReport,
  type ContentPackRegistry,
} from "../game/contentPacks";
import { buildEforgeManifest, EFORGE_PACK_ID, EFORGE_PACK_VERSION } from "./manifest";

export { EFORGE_PACK_ID, EFORGE_PACK_VERSION } from "./manifest";

let eforgeRegistry: ContentPackRegistry | null = null;
let activationReport: ContentPackActivationReport | null = null;

/** 构造（并缓存）只含内置包 eforge.core 的注册表。纯函数式构建，主线程与各 worker 得到同一指纹。 */
export function getEforgeRegistry(): ContentPackRegistry {
  if (eforgeRegistry) return eforgeRegistry;
  const validation = validateContentPack(buildEforgeManifest());
  if (!validation.valid || !validation.manifest) {
    throw new Error(`eforge.core 内容包校验失败：${validation.issues.filter((issue) => issue.severity === "error").map((issue) => `${issue.path} ${issue.message}`).join("；")}`);
  }
  const registered = registerContentPack(createContentPackRegistry(), validation, true);
  if (!registered.enabled) throw new Error(`eforge.core 内容包无法启用：${registered.reason ?? "未知原因"}`);
  eforgeRegistry = registered.registry;
  return eforgeRegistry;
}

/**
 * 应用入口与全部 worker 入口各调用一次：注册内置内容包 eforge.core（formatVersion 6，exclusive），
 * 把运行时目录切换为「只含 Eforge 内容」。调用后 isEforgeRules() 恒为 true。
 * 幂等；失败会抛错（宁可启动失败也不让 legacy 内容泄漏给玩家）。
 */
export function bootstrapEforgeContent(): ContentPackActivationReport {
  if (activationReport) return activationReport;
  const registry = getEforgeRegistry();
  setBuiltinContentPackRegistryProvider(() => registry);
  const report = applyContentPackRegistry(registry);
  if (!report.catalogValid || report.blockedPackIds.length > 0) {
    setBuiltinContentPackRegistryProvider(null);
    throw new Error(`eforge.core 激活失败：${report.issues.join("；") || report.blockedPackIds.join("、")}`);
  }
  activationReport = report;
  return report;
}

export function isEforgeBootstrapped(): boolean {
  return activationReport !== null;
}

/** 仅供测试：撤销 bootstrap（恢复 legacy 运行时目录与 localStorage 注册表）。 */
export function resetEforgeBootstrapForTests(): void {
  if (!activationReport) return;
  setBuiltinContentPackRegistryProvider(null);
  eforgeRegistry = null;
  activationReport = null;
  applyContentPackRegistry(createContentPackRegistry());
}
