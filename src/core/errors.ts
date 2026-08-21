export class RoleMuxError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "RoleMuxError";
  }
}

export class ManifestError extends RoleMuxError {
  constructor(message: string) {
    super(message, "MANIFEST_ERROR");
    this.name = "ManifestError";
  }
}

export class AdapterError extends RoleMuxError {
  constructor(
    message: string,
    public readonly adapterId: string
  ) {
    super(message, "ADAPTER_ERROR");
    this.name = "AdapterError";
  }
}

export class PipelineError extends RoleMuxError {
  constructor(message: string) {
    super(message, "PIPELINE_ERROR");
    this.name = "PipelineError";
  }
}

export class ReviewLoopExhausted extends PipelineError {
  constructor(maxIterations: number) {
    super(
      `Review loop exhausted after ${maxIterations} iterations. Last review requested changes but limit reached.`
    );
    this.name = "ReviewLoopExhausted";
  }
}

export class TaskTimeout extends RoleMuxError {
  constructor(taskId: string, timeoutMs: number) {
    super(
      `Task "${taskId}" timed out after ${Math.round(timeoutMs / 1000)}s`,
      "TIMEOUT"
    );
    this.name = "TaskTimeout";
  }
}
