import { describe, it, expect, vi } from "vitest";
import type { Manifest } from "../../src/manifest/schema.js";

// Mock the adapters module
vi.mock("../../src/adapters/registry.js", () => ({
  createAdapter: (id: string) => ({
    id,
    name: id,
    detect: async () => ({ installed: true, version: "1.0.0" }),
    version: async () => "1.0.0",
    authStatus: async () => ({ authenticated: true }),
    discoverModels: async () => ({ status: "unsupported" as const, models: [] }),
    capabilities: async () => ({
      hasNonInteractive: true, hasJsonOutput: true, hasModelFlag: true,
      hasWorkDirFlag: true, hasResume: false, hasSandbox: false,
      hasEffortLevel: false, supportsSchemaOutput: false, supportsStreaming: false,
    }),
    execute: async ({ role }: { role: string }) => ({
      success: true,
      output: role === "reviewer"
        ? '```json\n{"verdict":"APPROVE","summary":"Looks good","issues":[]}\n```'
        : "Implementation complete",
      duration: 100,
    }),
  }),
  listAdapters: () => ["codex", "claude"],
  resetAdapterCache: () => {},
}));

describe("Orchestrator", () => {
  it("should execute a basic pipeline and return completed status", async () => {
    const { Orchestrator } = await import("../../src/core/orchestrator.js");
    const manifest: Manifest = {
      version: 1,
      pipeline: ["planner", "worker", "reviewer"],
      roles: {
        planner: { agent: "codex", model: "auto" },
        worker: { agent: "claude", model: "auto" },
        reviewer: { agent: "codex", model: "auto" },
      },
      review: { on_reject: "worker", max_iterations: 3 },
    };

    const orch = new Orchestrator({
      manifest,
      task: "Fix the login bug",
      dryRun: true,
    });

    const result = await orch.run();
    expect(result.status).toBe("completed");
    expect(result.iterations).toBe(1);
  });

  it("should run in dry-run mode without executing adapters", async () => {
    const { Orchestrator } = await import("../../src/core/orchestrator.js");
    const manifest: Manifest = {
      version: 1,
      pipeline: ["worker", "reviewer"],
      roles: {
        worker: { agent: "claude", model: "auto" },
        reviewer: { agent: "codex", model: "auto" },
      },
      review: { on_reject: "worker", max_iterations: 2 },
    };

    const orch = new Orchestrator({
      manifest,
      task: "Add tests",
      dryRun: true,
    });

    const result = await orch.run();
    expect(result.status).toBe("completed");
    expect(result.stages.length).toBeGreaterThan(0);
    expect(result.stages[0]?.output).toContain("[DRY RUN]");
  });
});
