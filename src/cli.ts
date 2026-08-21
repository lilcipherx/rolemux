#!/usr/bin/env node
import { Command } from "commander";
import { loadManifest } from "./manifest/loader.js";
import { validateManifest } from "./manifest/schema.js";
import { Orchestrator } from "./core/orchestrator.js";
import { createAdapter, listAdapters } from "./adapters/registry.js";
import { log, setLogLevel } from "./core/logger.js";
import { writeFileSync as wf, readFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_MANIFEST } from "./manifest/defaults.js";
import { stringify as yamlStringify } from "yaml";

const program = new Command();
program.name("rolemux").description("Portable role-based orchestration layer for AI coding agents").version("0.1.0");

program
  .command("run <task>")
  .description("Execute a pipeline with a task")
  .option("-m, --manifest <path>", "Path to manifest file", "rolemux.yaml")
  .option("-w, --workdir <dir>", "Working directory", process.cwd())
  .option("--dry-run", "Show what would run without executing")
  .option("--verbose", "Enable verbose output")
  .action(async (task: string, opts: any) => {
    if (opts.verbose) setLogLevel("debug");
    try {
      const manifest = loadManifest(opts.manifest);
      const orch = new Orchestrator({ manifest, task, workDir: opts.workdir, dryRun: opts.dryRun });
      const result = await orch.run();
      console.log(JSON.stringify(result, null, 2));
      process.exit(result.status === "completed" ? 0 : 1);
    } catch (err: any) { console.error(err.message || String(err)); process.exit(1); }
  });

program
  .command("doctor")
  .description("Check installed agents, auth status, and capabilities")
  .option("--json", "Output as JSON")
  .action(async (opts: any) => {
    const results: Record<string, any> = {};
    for (const id of listAdapters()) {
      const a = createAdapter(id);
      const d = await a.detect();
      const auth = d.installed ? await a.authStatus() : { authenticated: false };
      const models = d.installed ? await a.discoverModels() : { status: "unavailable", models: [] };
      const caps = d.installed ? await a.capabilities() : null;
      results[id] = { name: a.name, installed: d.installed, version: d.version, authenticated: auth.authenticated, authMethod: auth.method, modelDiscovery: models.status, capabilities: caps };
    }
    if (opts.json) { console.log(JSON.stringify(results, null, 2)); }
    else {
      for (const [id, r] of Object.entries(results)) {
        console.log((r.installed ? "[ok] " : "[x] ") + r.name + " (" + id + ") " + (r.version || "unknown"));
        console.log("   Auth: " + (r.authenticated ? "authenticated" : "not authenticated") + (r.authMethod ? " (" + r.authMethod + ")" : ""));
        console.log("   Models: " + r.modelDiscovery);
        if (r.capabilities) {
          const c: string[] = [];
          if (r.capabilities.hasNonInteractive) c.push("non-interactive");
          if (r.capabilities.hasJsonOutput) c.push("json");
          if (r.capabilities.hasModelFlag) c.push("model-flag");
          if (r.capabilities.hasResume) c.push("resume");
          console.log("   Capabilities: " + c.join(", "));
        }
        console.log("");
      }
    }
  });

program
  .command("detect")
  .description("Discover available agent CLIs")
  .action(async () => {
    for (const id of listAdapters()) {
      const a = createAdapter(id);
      const d = await a.detect();
      console.log((d.installed ? "[ok] " : "[x] ") + a.name + " (" + id + ") " + (d.version || ""));
    }
  });

program
  .command("models [agent]")
  .description("List available models")
  .action(async (agent?: string) => {
    const ids = agent ? [agent] : listAdapters();
    for (const id of ids) {
      const a = createAdapter(id);
      const d = await a.detect();
      if (!d.installed) { log.warn(id + ": not installed"); continue; }
      const m = await a.discoverModels();
      console.log(String.fromCharCode(10) + a.name + " (" + id + "):");
      console.log("  Status: " + m.status);
      if (m.defaultModel) console.log("  Default: " + m.defaultModel);
      for (const x of m.models) console.log("  - " + x.id);
      if (m.models.length === 0) console.log("  (no models listed - use --model flag)");
    }
  });

program
  .command("validate [manifest]")
  .description("Validate a manifest file")
  .action((manifest?: string) => {
    const file = manifest || "rolemux.yaml";
    try {
      const m = loadManifest(file);
      validateManifest(m);
      console.log(file + " is valid. Pipeline: " + m.pipeline.join(" -> "));
    } catch (err: any) { log.error("Invalid manifest: " + err.message); process.exit(1); }
  });

program
  .command("init")
  .description("Create a rolemux.yaml manifest")
  .action(() => {
    if (existsSync("rolemux.yaml")) { log.warn("rolemux.yaml already exists"); return; }
    wf("rolemux.yaml", yamlStringify(DEFAULT_MANIFEST, { lineWidth: 0 }));
    log.success("Created rolemux.yaml");
    console.log("Edit and run: rolemux run \"Your task\"");
  });

program
  .command("status")
  .description("Show recent pipeline runs")
  .action(async () => {
    try {
      const { readdirSync, readFileSync: rf, existsSync: ex } = await import("node:fs");
      const base = ".rolemux/runs";
      if (!ex(base)) { console.log("No runs found."); return; }
      const runs = readdirSync(base).filter((d: string) => ex(join(base, d, "metadata.json")));
      for (const rid of runs) {
        const meta = JSON.parse(rf(join(base, rid, "metadata.json"), "utf-8"));
        console.log((meta.status === "completed" ? "[ok]" : "[x]") + " " + rid + " [" + meta.status + "] " + (meta.task || "").slice(0, 60));
      }
    } catch { console.log("No runs found."); }
  });

program
  .command("install")
  .description("Install SKILL.md to compatible environments")
  .action(async () => {
    const src = join(process.cwd(), "skills/SKILL.md");
    const target = join(process.env["HOME"] || "~", ".claude/skills/rolemux-workflow/SKILL.md");
    if (!existsSync(src)) { log.warn("SKILL.md not found at " + src); return; }
    mkdirSync(target.substring(0, target.lastIndexOf("/")), { recursive: true });
    wf(target, readFileSync(src, "utf-8"));
    log.success("Installed SKILL.md for Claude Code at " + target);
  });

program.parse();
