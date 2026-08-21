import type { Manifest } from "./schema.js";

export const DEFAULT_MANIFEST: Manifest = {
  version: 1,
  pipeline: ["planner", "worker", "reviewer"],
  roles: {
    planner: {
      agent: "codex",
      model: "auto",
      effort: "medium",
      permissions: {
        allow_bash: false,
        allow_file_write: false,
        allow_network: false,
      },
    },
    worker: {
      agent: "claude",
      model: "auto",
      effort: "high",
      permissions: {
        allow_bash: true,
        allow_file_write: true,
        allow_network: false,
      },
    },
    reviewer: {
      agent: "codex",
      model: "auto",
      effort: "high",
      permissions: {
        allow_bash: false,
        allow_file_write: false,
        allow_network: false,
      },
    },
  },
  review: {
    on_reject: "worker",
    max_iterations: 3,
  },
  context: {
    pass_git_diff: true,
    pass_test_output: true,
    pass_previous_artifacts: true,
  },
};
