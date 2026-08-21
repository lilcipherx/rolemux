import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Verdict } from "../adapters/base.js";

export interface StageArtifact {
  role: string;
  agent: string;
  model?: string;
  prompt: string;
  output: string;
  error?: string;
  exitCode?: number;
  duration: number;
  timestamp: string;
  verdict?: Verdict;
  iteration?: number;
}

export interface RunArtifact {
  runId: string;
  task: string;
  manifestPath: string;
  startedAt: string;
  completedAt?: string;
  stages: StageArtifact[];
  status: "running" | "completed" | "failed" | "aborted";
  finalVerdict?: Verdict;
}

export class ArtifactStore {
  private baseDir: string;

  constructor(baseDir: string = ".rolemux/runs") {
    this.baseDir = baseDir;
  }

  createRun(task: string, manifestPath: string): RunArtifact {
    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const runDir = join(this.baseDir, runId);
    mkdirSync(runDir, { recursive: true });

    const artifact: RunArtifact = {
      runId,
      task,
      manifestPath,
      startedAt: new Date().toISOString(),
      stages: [],
      status: "running",
    };

    writeFileSync(join(runDir, "metadata.json"), JSON.stringify(artifact, null, 2));
    return artifact;
  }

  addStage(runId: string, stage: StageArtifact): void {
    const runDir = join(this.baseDir, runId);
    const metaPath = join(runDir, "metadata.json");
    const artifact: RunArtifact = JSON.parse(readFileSync(metaPath, "utf-8"));
    artifact.stages.push(stage);
    writeFileSync(metaPath, JSON.stringify(artifact, null, 2));

    // Write individual stage output
    const stageFile = join(runDir, `${stage.role}-stage-${stage.iteration ?? 0}.md`);
    const content = [
      `# Stage: ${stage.role}`,
      `Agent: ${stage.agent}`,
      `Model: ${stage.model ?? "auto"}`,
      `Duration: ${stage.duration}ms`,
      `Timestamp: ${stage.timestamp}`,
      "",
      "## Prompt",
      "```",
      stage.prompt,
      "```",
      "",
      "## Output",
      stage.output,
      stage.error ? `\n## Error\n${stage.error}` : "",
      stage.verdict
        ? `\n## Verdict\n\`\`\`json\n${JSON.stringify(stage.verdict, null, 2)}\n\`\`\``
        : "",
    ].join("\n");
    writeFileSync(stageFile, content);
  }

  completeRun(
    runId: string,
    status: RunArtifact["status"],
    finalVerdict?: Verdict
  ): void {
    const runDir = join(this.baseDir, runId);
    const metaPath = join(runDir, "metadata.json");
    const artifact: RunArtifact = JSON.parse(readFileSync(metaPath, "utf-8"));
    artifact.completedAt = new Date().toISOString();
    artifact.status = status;
    artifact.finalVerdict = finalVerdict;
    writeFileSync(metaPath, JSON.stringify(artifact, null, 2));
  }

  getRun(runId: string): RunArtifact | null {
    const metaPath = join(this.baseDir, runId, "metadata.json");
    if (!existsSync(metaPath)) return null;
    return JSON.parse(readFileSync(metaPath, "utf-8"));
  }

  listRuns(): string[] {
    const { readdirSync } = require("node:fs") as typeof import("node:fs");
    if (!existsSync(this.baseDir)) return [];
    return readdirSync(this.baseDir).filter((d: string) =>
      existsSync(join(this.baseDir, d, "metadata.json"))
    );
  }
}
