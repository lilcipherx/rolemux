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

export class HermesAdapter implements AgentAdapter {
  id = "hermes";
  name = "Hermes Agent";

  async detect(): Promise<DetectResult> {
    try {
      const { stdout } = await execFileAsync("hermes", ["--version"], {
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
      const { stdout } = await execFileAsync("hermes", ["--version"], {
        timeout: 5000,
      });
      return stdout.trim() || null;
    } catch {
      return null;
    }
  }

  async authStatus(): Promise<AuthResult> {
    try {
      const { stdout } = await execFileAsync("hermes", ["doctor"], {
        timeout: 10000,
      });
      const output = stdout.trim();
      const authenticated =
        output.includes("authenticated") ||
        output.includes("logged in") ||
        output.includes("API key set") ||
        output.includes("Portal");
      return {
        authenticated,
        method: "provider-config",
        user: output.slice(0, 200),
      };
    } catch {
      return {
        authenticated: false,
        error: "Failed to check Hermes auth status. Run: hermes setup",
      };
    }
  }

  async discoverModels(): Promise<ModelDiscoveryResult> {
    // Hermes uses configurable model providers, not a fixed model list.
    // We honestly report "unsupported" for CLI model discovery.
    return {
      status: "unsupported",
      models: [],
      source: "hermes uses provider-based model config. Set via: hermes model",
    };
  }

  async capabilities(): Promise<AdapterCapabilities> {
    // Check if hermes supports -z (headless mode) dynamically
    let hasHeadless = false;
    try {
      const { stdout } = await execFileAsync("hermes", ["--help"], {
        timeout: 5000,
      });
      hasHeadless = stdout.includes("-z") || stdout.includes("--headless");
    } catch {
      // Assume it has headless based on known versions
      hasHeadless = true;
    }

    return {
      hasNonInteractive: hasHeadless,
      hasJsonOutput: false,
      hasModelFlag: true,      // --model via config
      hasWorkDirFlag: false,    // hermes uses cwd
      hasResume: true,          // --resume
      hasSandbox: false,
      hasEffortLevel: false,
      supportsSchemaOutput: false,
      supportsStreaming: false,
    };
  }

  async execute(request: ExecuteRequest): Promise<ExecuteResult> {
    const start = Date.now();

    // Use -z for headless/non-interactive mode
    const args = ["-z", request.prompt];

    // Model
    if (request.model && request.model !== "auto") {
      args.push("--model", request.model);
    }

    // Skills
    if (request.systemPrompt) {
      args.push("--skills", request.systemPrompt);
    }

    const timeoutMs = request.timeout ?? 300_000;

    try {
      const { stdout, stderr } = await execFileAsync("hermes", args, {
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
    const args = ["-z", "--resume", sessionId, request.prompt];

    if (request.model && request.model !== "auto") {
      args.push("--model", request.model);
    }

    const timeoutMs = request.timeout ?? 300_000;

    try {
      const { stdout, stderr } = await execFileAsync("hermes", args, {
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
