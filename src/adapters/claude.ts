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

export class ClaudeAdapter implements AgentAdapter {
  id = "claude";
  name = "Claude Code";

  async detect(): Promise<DetectResult> {
    try {
      const { stdout } = await execFileAsync("claude", ["--version"], {
        timeout: 5000,
      });
      const version = stdout.trim();
      return { installed: true, version };
    } catch {
      return { installed: false };
    }
  }

  async version(): Promise<string | null> {
    try {
      const { stdout } = await execFileAsync("claude", ["--version"], {
        timeout: 5000,
      });
      return stdout.trim() || null;
    } catch {
      return null;
    }
  }

  async authStatus(): Promise<AuthResult> {
    try {
      const { stdout } = await execFileAsync(
        "claude",
        ["auth", "status", "--json"],
        { timeout: 10000 }
      );
      const data = JSON.parse(stdout);
      return {
        authenticated: data.authenticated ?? data.status === "authenticated",
        method: data.method ?? "oauth",
        user: data.email ?? data.user ?? undefined,
      };
    } catch (err: any) {
      // Fallback: try text output
      try {
        const { stdout } = await execFileAsync("claude", ["auth", "status"], {
          timeout: 10000,
        });
        const output = stdout.trim();
        return {
          authenticated: output.includes("Logged in") || output.includes("authenticated"),
          method: "oauth",
          user: output,
        };
      } catch {
        return {
          authenticated: false,
          error: err?.message || "Failed to check auth status",
        };
      }
    }
  }

  async discoverModels(): Promise<ModelDiscoveryResult> {
    // Claude Code doesn't expose a model listing CLI.
    // Return provider-reported with known model families.
    return {
      status: "provider-reported",
      models: [],
      defaultModel: "sonnet",
      source: "claude default (use --model to specify: sonnet, opus, haiku, fable)",
    };
  }

  async capabilities(): Promise<AdapterCapabilities> {
    return {
      hasNonInteractive: true,
      hasJsonOutput: true,
      hasModelFlag: true,
      hasWorkDirFlag: true, // via cd
      hasResume: true,
      hasSandbox: false,
      hasEffortLevel: true,
      supportsSchemaOutput: false,
      supportsStreaming: true,
    };
  }

  async execute(request: ExecuteRequest): Promise<ExecuteResult> {
    const start = Date.now();
    const args = ["-p", request.prompt, "--output-format", "json"];

    // Model
    if (request.model && request.model !== "auto") {
      args.push("--model", request.model);
    }

    // Effort level
    if (request.effort) {
      args.push("--effort", request.effort);
    }

    // System prompt
    if (request.systemPrompt) {
      args.push("--append-system-prompt", request.systemPrompt);
    }

    // Permission: allow tools
    const tools: string[] = [];
    if (request.permissions?.allowBash) {
      tools.push("Bash(*)");
    }
    if (tools.length > 0) {
      args.push("--allowedTools", ...tools);
    }

    // Session resume
    if (request.sessionId) {
      args.push("-r", request.sessionId);
    }

    const timeoutMs = request.timeout ?? 300_000;

    try {
      const { stdout, stderr } = await execFileAsync("claude", args, {
        timeout: timeoutMs,
        maxBuffer: 50 * 1024 * 1024,
        cwd: request.workDir || process.cwd(),
      });

      // Try to parse JSON output
      let output = stdout;
      try {
        const parsed = JSON.parse(stdout);
        output = parsed.result ?? parsed.text ?? stdout;
      } catch {
        // Use raw output
      }

      return {
        success: true,
        output,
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
    const args = [
      "-p",
      request.prompt,
      "--output-format",
      "json",
      "-c",
      "-r",
      sessionId,
    ];

    if (request.model && request.model !== "auto") {
      args.push("--model", request.model);
    }

    const timeoutMs = request.timeout ?? 300_000;

    try {
      const { stdout, stderr } = await execFileAsync("claude", args, {
        timeout: timeoutMs,
        maxBuffer: 50 * 1024 * 1024,
        cwd: request.workDir || process.cwd(),
      });
      let output = stdout;
      try {
        const parsed = JSON.parse(stdout);
        output = parsed.result ?? parsed.text ?? stdout;
      } catch {
        // Use raw
      }
      return {
        success: true,
        output,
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
