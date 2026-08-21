import { describe, it, expect } from "vitest";
import { createAdapter, listAdapters, registerAdapter, resetAdapterCache } from "../../src/adapters/registry.js";

describe("Adapter Registry", () => {
  it("should list all built-in adapters", () => {
    const adapters = listAdapters();
    expect(adapters).toContain("codex");
    expect(adapters).toContain("claude");
    expect(adapters).toContain("gemini");
    expect(adapters).toContain("hermes");
  });

  it("should create adapter instances", () => {
    const codex = createAdapter("codex");
    expect(codex.id).toBe("codex");
    expect(codex.name).toBe("OpenAI Codex");
  });

  it("should throw for unknown adapter", () => {
    expect(() => createAdapter("nonexistent")).toThrow("Unknown adapter");
  });

  it("should cache instances", () => {
    resetAdapterCache();
    const a = createAdapter("codex");
    const b = createAdapter("codex");
    expect(a).toBe(b);
  });

  it("should register custom adapters", () => {
    registerAdapter("test-custom", () => ({
      id: "test-custom",
      name: "Test Custom",
      detect: async () => ({ installed: false }),
      version: async () => null,
      authStatus: async () => ({ authenticated: false }),
      discoverModels: async () => ({ status: "unsupported" as const, models: [] }),
      capabilities: async () => ({ hasNonInteractive: false, hasJsonOutput: false, hasModelFlag: false, hasWorkDirFlag: false, hasResume: false, hasSandbox: false, hasEffortLevel: false, supportsSchemaOutput: false, supportsStreaming: false }),
      execute: async () => ({ success: false, output: "", duration: 0 }),
    }));
    expect(listAdapters()).toContain("test-custom");
    const adapter = createAdapter("test-custom");
    expect(adapter.name).toBe("Test Custom");
  });
});
