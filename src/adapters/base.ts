import type { RoleConfig } from "../manifest/schema.js";

// ─── Detection ───────────────────────────────────────────────
export interface DetectResult {
  installed: boolean;
  path?: string;
  version?: string;
}

// ─── Authentication ──────────────────────────────────────────
export interface AuthResult {
  authenticated: boolean;
  method?: string; // e.g. "oauth", "api_key", "chatgpt"
  user?: string;
  error?: string;
}

// ─── Model Discovery ─────────────────────────────────────────
export interface ModelInfo {
  id: string;
  name: string;
  provider?: string;
}

export type ModelDiscoveryStatus =
  | "discovered"      // CLI reported models
  | "configured"      // user specified in config
  | "provider-reported" // default model from provider
  | "unavailable"     // CLI not installed or auth issue
  | "unsupported";    // CLI has no model listing capability

export interface ModelDiscoveryResult {
  status: ModelDiscoveryStatus;
  models: ModelInfo[];
  defaultModel?: string;
  source?: string; // how models were discovered
}

// ─── Capabilities ────────────────────────────────────────────
export interface AdapterCapabilities {
  hasNonInteractive: boolean;
  hasJsonOutput: boolean;
  hasModelFlag: boolean;
  hasWorkDirFlag: boolean;
  hasResume: boolean;
  hasSandbox: boolean;
  hasEffortLevel: boolean;
  supportsSchemaOutput: boolean;
  supportsStreaming: boolean;
}

// ─── Execution ───────────────────────────────────────────────
export interface ExecuteRequest {
  prompt: string;
  role: string;
  model?: string;
  workDir?: string;
  timeout?: number; // ms
  effort?: "low" | "medium" | "high";
  systemPrompt?: string;
  permissions?: {
    allowBash?: boolean;
    allowFileWrite?: boolean;
  };
  previousArtifacts?: string; // artifacts from prior stages
  sessionId?: string; // for resume
}

export interface ExecuteResult {
  success: boolean;
  output: string;
  error?: string;
  exitCode?: number;
  duration: number; // ms
  sessionId?: string; // for resume
  model?: string;
  tokenUsage?: { input: number; output: number };
}

// ─── Review Verdict ──────────────────────────────────────────
export type VerdictType = "APPROVE" | "REQUEST_CHANGES" | "FAIL";

export interface ReviewIssue {
  file?: string;
  line?: number;
  severity: "error" | "warning" | "info";
  message: string;
}

export interface Verdict {
  verdict: VerdictType;
  summary: string;
  issues: ReviewIssue[];
  instructions?: string; // for REQUEST_CHANGES: what to fix
}

// ─── Adapter Interface ───────────────────────────────────────
export interface AgentAdapter {
  id: string;
  name: string;

  detect(): Promise<DetectResult>;
  version(): Promise<string | null>;
  authStatus(): Promise<AuthResult>;
  discoverModels(): Promise<ModelDiscoveryResult>;
  capabilities(): Promise<AdapterCapabilities>;
  execute(request: ExecuteRequest): Promise<ExecuteResult>;
  resume?(sessionId: string, request: ExecuteRequest): Promise<ExecuteResult>;
  cancel?(executionId: string): Promise<void>;
}
