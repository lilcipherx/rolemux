import { describe, it, expect } from "vitest";
import { validateManifest, ManifestSchema } from "../../src/manifest/schema.js";

describe("Manifest Schema", () => {
  it("should validate a minimal manifest", () => {
    const m = validateManifest({
      version: 1,
      pipeline: ["planner", "worker", "reviewer"],
      roles: {
        planner: { agent: "codex", model: "auto" },
        worker: { agent: "claude", model: "auto" },
        reviewer: { agent: "codex", model: "auto" },
      },
      review: { on_reject: "worker", max_iterations: 3 },
    });
    expect(m.version).toBe(1);
    expect(m.pipeline).toEqual(["planner", "worker", "reviewer"]);
    expect(m.roles.planner.agent).toBe("codex");
    expect(m.roles.worker.agent).toBe("claude");
    expect(m.roles.reviewer.agent).toBe("codex");
    expect(m.review?.max_iterations).toBe(3);
  });

  it("should reject version != 1", () => {
    expect(() =>
      validateManifest({ version: 2, pipeline: ["a", "b"], roles: {} })
    ).toThrow();
  });

  it("should reject empty pipeline", () => {
    expect(() =>
      validateManifest({ version: 1, pipeline: [], roles: {} })
    ).toThrow();
  });

  it("should require at least 2 pipeline stages", () => {
    expect(() =>
      validateManifest({ version: 1, pipeline: ["only-one"], roles: {} })
    ).toThrow();
  });

  it("should apply defaults for role config", () => {
    const m = validateManifest({
      version: 1,
      pipeline: ["worker", "reviewer"],
      roles: {
        worker: { agent: "codex" },
        reviewer: { agent: "claude" },
      },
    });
    expect(m.roles.worker.model).toBe("auto");
    expect(m.roles.reviewer.model).toBe("auto");
  });

  it("should accept optional fields", () => {
    const m = validateManifest({
      version: 1,
      pipeline: ["worker", "reviewer"],
      roles: {
        worker: {
          agent: "claude",
          model: "opus",
          effort: "high",
          timeout: 600,
          permissions: { allow_bash: true, allow_file_write: true, allow_network: false },
        },
        reviewer: { agent: "codex", model: "auto" },
      },
      context: { pass_git_diff: false, pass_test_output: true, pass_previous_artifacts: true },
    });
    expect(m.roles.worker.effort).toBe("high");
    expect(m.roles.worker.timeout).toBe(600);
    expect(m.context?.pass_git_diff).toBe(false);
  });
});
