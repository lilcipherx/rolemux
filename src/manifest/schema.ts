import { z } from "zod";

export const RoleConfigSchema = z.object({
  agent: z.string().describe("Agent CLI identifier (e.g., codex, claude, gemini, hermes)"),
  model: z.string().default("auto").describe("Model to use. 'auto' lets the agent choose its default."),
  effort: z.enum(["low", "medium", "high"]).optional().describe("Reasoning effort level"),
  timeout: z.number().int().positive().optional().describe("Max seconds for this role"),
  system_prompt: z.string().optional().describe("Additional system prompt for this role"),
  permissions: z
    .object({
      allow_bash: z.boolean().default(false),
      allow_file_write: z.boolean().default(false),
      allow_network: z.boolean().default(false),
    })
    .optional()
    .describe("Permission controls for this role"),
});

export type RoleConfig = z.infer<typeof RoleConfigSchema>;

export const ReviewConfigSchema = z.object({
  on_reject: z.string().describe("Which role receives rejected feedback"),
  max_iterations: z.number().int().positive().default(3).describe("Max review iterations"),
});

export type ReviewConfig = z.infer<typeof ReviewConfigSchema>;

export const ManifestSchema = z.object({
  version: z.literal(1).describe("Manifest schema version"),
  pipeline: z.array(z.string()).min(2).describe("Ordered list of role names to execute"),
  roles: z.record(z.string(), RoleConfigSchema).describe("Role configurations"),
  review: ReviewConfigSchema.optional().describe("Review policy configuration"),
  context: z
    .object({
      pass_git_diff: z.boolean().default(true),
      pass_test_output: z.boolean().default(true),
      pass_previous_artifacts: z.boolean().default(true),
    })
    .optional()
    .describe("Context handoff settings"),
});

export type Manifest = z.infer<typeof ManifestSchema>;

export function validateManifest(data: unknown): Manifest {
  return ManifestSchema.parse(data);
}
