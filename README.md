# RoleMux

**Portable role-based orchestration layer for AI coding agents.**

Define **Planner -> Worker -> Reviewer** once. Run it with **any** supported agent and model.

[![CI](https://github.com/lilcipherx/rolemux/actions/workflows/ci.yml/badge.svg)](https://github.com/lilcipherx/rolemux/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/rolemux)](https://www.npmjs.com/package/rolemux)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

---

## Why RoleMux?

Most AI agent tools are single-agent. You get one model, one role, one interaction loop.
RoleMux lets you **compose multiple agents into a pipeline**, each with a specific role,
each using whichever CLI/model works best for that job.

**Key differentiators:**

- **Vendor-neutral**: Codex for planning, Claude for coding, Gemini for review -- mix freely
- **Portable manifest**: `rolemux.yaml` defines everything; run it anywhere
- **Review loop**: Automatic REQUEST_CHANGES -> fix cycles with configurable max iterations
- **Artifact store**: Every stage outputs structured artifacts for debugging/replay
- **Plugin architecture**: Add new agent adapters without touching core code
- **Local-first**: No cloud service, no vendor lock-in, no API keys stored

```
User Task
    |
  PLANNER (e.g., Codex) -> structured plan
    |
  WORKER (e.g., Claude) -> implementation + tests
    |
  REVIEWER (e.g., Codex) -> APPROVE / REQUEST_CHANGES / FAIL
    |
  DONE (or loop back to worker)
```

## Quick Start

```bash
# Install
npm install -g rolemux

# Initialize a manifest
rolemux init

# Check your agents
rolemux doctor

# Run a pipeline
rolemux run "Fix the authentication bug"
```

## Supported Agents

| Agent | CLI | Non-interactive | Model Flag | JSON Output | Status |
|-------|-----|----------------|------------|-------------|--------|
| [OpenAI Codex](https://github.com/openai/codex) | `codex exec` | Yes | Yes | Yes | Built-in |
| [Claude Code](https://github.com/anthropics/claude-code) | `claude -p` | Yes | Yes | Yes | Built-in |
| [Gemini CLI](https://github.com/google-gemini/gemini-cli) | `gemini -p` | Yes | Yes | Yes | Built-in |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent) | `hermes -z` | Yes | Yes | No | Built-in |

## Manifest Example

```yaml
version: 1

pipeline:
  - planner
  - worker
  - reviewer

roles:
  planner:
    agent: codex
    model: auto
    effort: medium
    permissions:
      allow_bash: false
      allow_file_write: false

  worker:
    agent: claude
    model: auto
    effort: high
    permissions:
      allow_bash: true
      allow_file_write: true

  reviewer:
    agent: codex
    model: auto
    effort: high
    permissions:
      allow_bash: false
      allow_file_write: false

review:
  on_reject: worker
  max_iterations: 3

context:
  pass_git_diff: true
  pass_test_output: true
  pass_previous_artifacts: true
```

## Pipeline Combinations

RoleMux lets you swap any agent for any role:

```
Codex planner -> Claude worker -> Codex reviewer

Claude planner -> Codex worker -> Claude reviewer

Hermes planner -> Codex worker -> Gemini reviewer

Codex planner -> Codex worker -> Claude reviewer
```

## CLI Commands

| Command | Description |
|---------|-------------|
| `rolemux run <task>` | Execute a pipeline with a task |
| `rolemux init` | Create a default `rolemux.yaml` manifest |
| `rolemux doctor` | Check installed agents, auth, and capabilities |
| `rolemux detect` | Discover available agent CLIs |
| `rolemux models [agent]` | List available models |
| `rolemux validate [manifest]` | Validate a manifest file |
| `rolemux status` | Show recent pipeline runs |
| `rolemux install` | Install SKILL.md to compatible environments |

## Architecture

```mermaid
flowchart TD
    CLI[CLI Layer] --> Orch[Orchestrator]
    Orch --> Reg[Adapter Registry]
    Reg --> CA[Codex Adapter]
    Reg --> CLA[Claude Adapter]
    Reg --> GA[Gemini Adapter]
    Reg --> HA[Hermes Adapter]
    Orch --> AS[Artifact Store]
    CA --> |codex exec| C[Codex CLI]
    CLA --> |claude -p| CC[Claude CLI]
    GA --> |gemini -p| GC[Gemini CLI]
    HA --> |hermes -z| HC[Hermes CLI]
    AS --> AR[.rolemux/runs/]
```

### Adapter Interface

Every agent adapter implements the same interface:

```typescript
interface AgentAdapter {
  detect(): Promise<DetectResult>;          // Is CLI installed?
  authStatus(): Promise<AuthResult>;        // Is agent authenticated?
  discoverModels(): Promise<ModelDiscoveryResult>; // Available models
  capabilities(): Promise<AdapterCapabilities>;    // What can it do?
  execute(request: ExecuteRequest): Promise<ExecuteResult>; // Run a prompt
  resume?(sessionId: string, request: ExecuteRequest): Promise<ExecuteResult>;
}
```

New providers are added by implementing this interface and registering with the adapter registry.

## Comparison with Existing Solutions

| Feature | RoleMux | AgentMesh | Claude Code | Codex CLI |
|---------|---------|-----------|-------------|-----------|
| Multi-agent pipeline | Yes | Yes | No | No |
| Vendor-neutral | Yes | No | Anthropic only | OpenAI only |
| Role-based orchestration | Yes | Partial | No | No |
| Review loop | Yes | No | No | No |
| Portable manifest | Yes | No | No | No |
| Plugin architecture | Yes | No | No | No |
| Local-first | Yes | No | Cloud | Cloud |

## Creating a Custom Adapter

```typescript
import { registerAdapter } from "rolemux/adapters";
import type { AgentAdapter } from "rolemux/adapters";

registerAdapter("myagent", () => ({
  id: "myagent",
  name: "My Custom Agent",
  detect: async () => ({ installed: true }),
  version: async () => "1.0.0",
  authStatus: async () => ({ authenticated: true }),
  discoverModels: async () => ({ status: "unsupported", models: [] }),
  capabilities: async () => ({
    hasNonInteractive: true, hasJsonOutput: false,
    hasModelFlag: true, hasWorkDirFlag: false,
    hasResume: false, hasSandbox: false,
    hasEffortLevel: false, supportsSchemaOutput: false,
    supportsStreaming: false,
  }),
  execute: async (req) => ({
    success: true, output: "Done", duration: 100,
  }),
}));
```

## License

MIT
