import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type {
  AgentAdapter,
  DetectResult,
  AuthResult,
  ModelDiscoveryResult,
  AdapterCapabilities,
  ExecuteRequest,
  ExecuteResult,
} from "./base.js";

const execFileAsync = promisify(execFile);

export class CodexAdapter implements AgentAdapter {
  id = "codex";
  name = "OpenAI Codex";

  async detect(): Promise<DetectResult> {
    try {
      const { stdout } = await execFileAsync("codex", ["--version"], {
        timeout: 5000,
      });
      const version = stdout.trim();
      const { stdout: pathOut } = await execFileAsync("which", ["codex"], {
        timeout: 5000,
      }).catch(() => ({ stdout: "unknown" }));
      return { installed: true, version, path: pathOut.trim() || undefined };
    } catch {
      return { installed: false };
    }
  }

  async version(): Promise<string | null> {
    try {
      const { stdout } = await execFileAsync("codex", ["--version"], {
        timeout: 5000,
      });
      return stdout.trim() || null;
    } catch {
      return null;
    }
  }

  async authStatus(): Promise<AuthResult> {
    try {
      const { stdout } = await execFileAsync("codex", ["login", "status"], {
        timeout: 10000,
      });
      const output = stdout.trim();
      const authenticated =
        output.includes("Logged in") ||
        output.includes("authenticated") ||
        output.includes("valid");
      return { authenticated, method: "chatgpt/oauth", user: output };
    } catch (err: any) {
      return {
        authenticated: false,
        error: err?.message || "Failed to check auth status",
      };
    }
  }

  async discoverModels(): Promise<ModelDiscoveryResult> {
    // Codex doesn't expose a reliable machine-readable model list via CLI.
    // We report "provider-reported" — the agent/provider picks the default.
    try {
      const { stdout } = await execFileAsync("codex", ["debug", "models"], {
        timeout: 10000,
      }).catch(() => ({ stdout: "" }));
      if (stdout.trim()) {
        // Parse any model output
        const models = stdout
          .trim()
          .split("\n")
          .filter((l) => l.trim())
          .map((m) => {
            const parts = m.trim().split(/\s+/);
            return { id: parts[0]!, name: m.trim(), provider: "openai" };
          });
        if (models.length > 0) {
          return { status: "discovered", models, source: "codex debug models" };
        }
      }
    } catch {
      // Fall through
    }
    return {
      status: "provider-reported",
      models: [],
      source: "codex default (use --model to override)",
    };
  }

  async capabilities(): Promise<AdapterCapabilities> {
    return {
      hasNonInteractive: true,
      hasJsonOutput: true,
      hasModelFlag: true,
      hasWorkDirFlag: true,
      hasResume: true,
      hasSandbox: true,
      hasEffortLevel: false,
      supportsSchemaOutput: true,
      supportsStreaming: false,
    };
  }

  async execute(request: ExecuteRequest): Promise<ExecuteResult> {
    const start = Date.now();
    const args = ["exec"];

    // Model
    if (request.model && request.model !== "auto") {
      args.push("--model", request.model);
    }

    // JSON output
    args.push("--json");

    // Working directory
    if (request.workDir) {
      args.push("-C", request.workDir);
    }

    // Sandbox mode based on permissions
    if (request.permissions?.allowFileWrite) {
      args.push("-s", "workspace-write");
    } else {
      args.push("-s", "read-only");
    }

    // Output file for last message
    args.push("-o", "/dev/stdout");

    // Prompt
    args.push(request.prompt);

    const timeoutMs = request.timeout ?? 300_000;

    try {
      const { stdout, stderr } = await execFileAsync("codex", args, {
        timeout: timeoutMs,
        maxBuffer: 50 * 1024 * 1024,
        cwd: request.workDir || process.cwd(),
      });

      return {
        success: true,
        output: stdout,
        error: stderr || undefined,
        duration: Date.now() - start,
      };
    } catch (err: any) {
      return {
        success: false,
        output: err?.stdout || "",
        error: err?.stderr || err?.message || "Execution failed",
        exitCode: err?.code ?? 1,
        duration: Date.now() - start,
      };
    }
  }

  async resume(
    sessionId: string,
    request: ExecuteRequest
  ): Promise<ExecuteResult> {
    const start = Date.now();
    const args = ["exec", "resume", sessionId];

    if (request.model && request.model !== "auto") {
      args.push("--model", request.model);
    }
    args.push("--json");
    if (request.workDir) {
      args.push("-C", request.workDir);
    }
    args.push(request.prompt);

    const timeoutMs = request.timeout ?? 300_000;

    try {
      const { stdout, stderr } = await execFileAsync("codex", args, {
        timeout: timeoutMs,
        maxBuffer: 50 * 1024 * 1024,
        cwd: request.workDir || process.cwd(),
      });
      return {
        success: true,
        output: stdout,
        error: stderr || undefined,
        duration: Date.now() - start,
      };
    } catch (err: any) {
      return {
        success: false,
        output: err?.stdout || "",
        error: err?.stderr || err?.message || "Resume failed",
        exitCode: err?.code ?? 1,
        duration: Date.now() - start,
      };
    }
  }
}
