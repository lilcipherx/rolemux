# Architecture

RoleMux follows a layered architecture:

```
CLI Layer (commander)
  |
Orchestrator (pipeline engine)
  |
Adapter Registry (plugin system)
  |
Agent Adapters (codex, claude, gemini, hermes)
  |
Subprocess Execution (child_process)
```

## Manifest

The manifest defines the pipeline, roles, and review policy.
It uses Zod for runtime validation.

## Adapters

Each adapter implements the `AgentAdapter` interface:
- `detect()` - Check if CLI is installed
- `authStatus()` - Check authentication
- `discoverModels()` - List available models
- `capabilities()` - Report adapter capabilities
- `execute()` - Run a prompt
- `resume()` - Resume a session (optional)
