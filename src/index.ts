export { loadManifest, validateManifest } from "./manifest/loader.js";
export { ManifestSchema } from "./manifest/schema.js";
export type { Manifest, RoleConfig, ReviewConfig } from "./manifest/schema.js";
export { createAdapter, getAdapter } from "./adapters/registry.js";
export type { AgentAdapter, DetectResult, AuthResult, ModelDiscoveryResult, AdapterCapabilities, ExecuteRequest, ExecuteResult, Verdict } from "./adapters/base.js";
export { Orchestrator } from "./core/orchestrator.js";
export type { OrchestratorOptions, PipelineResult, StageResult } from "./core/orchestrator.js";
