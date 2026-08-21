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

export class GeminiAdapter implements AgentAdapter {
  id = "gemini";
  name = "Gemini CLI";

  async detect(): Promise<DetectResult> {
    try {
      const { stdout } = await execFileAsync("gemini", ["--version"], {
        timeout: 5000,
      });
      const version = stdout.trim();
      return { installed: true, version };
    } catch {
      // Try npx fallback
      try {
        const { stdout } = await execFileAsync(
          "npx",
          ["@google/gemini-cli", "--version"],
          { timeout: 15000 }
        );
        return { installed: true, version: stdout.trim(), path: "npx" };
      } catch {
        return { installed: false };
      }
    }
  }

  async version(): Promise<string | null> {
    try {
      const { stdout } = await execFileAsync("gemini", ["--version"], {
        timeout: 5000,
      });
      return stdout.trim() || null;
    } catch {
      return null;
    }
  }

  async authStatus(): Promise<AuthResult> {
    try {
      const { stdout } = await execFileAsync("gemini", ["auth", "status"], {
        timeout: 10000,
      });
      const output = stdout.trim();
      return {
        authenticated:
          output.includes("authenticated") || output.includes("logged in"),
        method: "google-oauth",
        user: output,
      };
    } catch {
      // Check env vars
      if (process.env["GEMINI_API_KEY"]) {
        return {
          authenticated: true,
          method: "api_key",
        };
      }
      return {
        authenticated: false,
        error: "Not authenticated. Set GEMINI_API_KEY or run: gemini",
      };
    }
  }

  async discoverModels(): Promise<ModelDiscoveryResult> {
    // Gemini CLI doesn't expose a model listing CLI command.
    // We honestly report "unsupported" for model listing.
    return {
      status: "unsupported",
      models: [],
      source: "gemini CLI does not expose model listing. Use -m to specify model.",
    };
  }

  async capabilities(): Promise<AdapterCapabilities> {
    return {
      hasNonInteractive: true,
      hasJsonOutput: true,
      hasModelFlag: true,
      hasWorkDirFlag: false, // Gemini uses cwd
      hasResume: true,       // via checkpointing
      hasSandbox: false,
      hasEffortLevel: false,
      supportsSchemaOutput: false,
      supportsStreaming: true,
    };
  }

  async execute(request: ExecuteRequest): Promise<ExecuteResult> {
    const start = Date.now();
    const args = ["-p", request.prompt, "--output-format", "json"];

    // Model
    if (request.model && request.model !== "auto") {
      args.push("-m", request.model);
    }

    const timeoutMs = request.timeout ?? 300_000;

    try {
      const { stdout, stderr } = await execFileAsync("gemini", args, {
        timeout: timeoutMs,
        maxBuffer: 50 * 1024 * 1024,
        cwd: request.workDir || process.cwd(),
      });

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
}
