import type { AgentAdapter } from "./base.js";
import { CodexAdapter } from "./codex.js";
import { ClaudeAdapter } from "./claude.js";
import { GeminiAdapter } from "./gemini.js";
import { HermesAdapter } from "./hermes.js";

const adapterMap = new Map<string, () => AgentAdapter>();

// Register built-in adapters
adapterMap.set("codex", () => new CodexAdapter());
adapterMap.set("claude", () => new ClaudeAdapter());
adapterMap.set("gemini", () => new GeminiAdapter());
adapterMap.set("hermes", () => new HermesAdapter());

const instanceCache = new Map<string, AgentAdapter>();

export function createAdapter(id: string): AgentAdapter {
  const factory = adapterMap.get(id);
  if (!factory) {
    throw new Error(
      `Unknown adapter: "${id}". Available adapters: ${listAdapters().join(", ")}`
    );
  }
  let instance = instanceCache.get(id);
  if (!instance) {
    instance = factory();
    instanceCache.set(id, instance);
  }
  return instance;
}

export function getAdapter(id: string): AgentAdapter | undefined {
  const factory = adapterMap.get(id);
  if (!factory) return undefined;
  let instance = instanceCache.get(id);
  if (!instance) {
    instance = factory();
    instanceCache.set(id, instance);
  }
  return instance;
}

export function listAdapters(): string[] {
  return [...adapterMap.keys()];
}

export function registerAdapter(id: string, factory: () => AgentAdapter): void {
  adapterMap.set(id, factory);
  instanceCache.delete(id);
}

export function resetAdapterCache(): void {
  instanceCache.clear();
}
