# RoleMux Workflow Skill

RoleMux orchestrates multi-agent workflows (Planner → Worker → Reviewer) across different AI coding agent CLIs.

## When to use RoleMux
- When the user wants multiple AI agents to collaborate on a task
- When planning, implementing, and reviewing should use different agents
- When cross-agent review is needed (e.g., Codex reviews Claude's work)

## How to invoke RoleMux
```bash
rolemux run "Your task description here"
rolemux run --manifest my-pipeline.yaml "Fix the bug"
```

## Configuration
Create a `rolemux.yaml` in your project root:
```yaml
version: 1
pipeline: [planner, worker, reviewer]
roles:
  planner:
    agent: codex
    model: auto
  worker:
    agent: claude
    model: auto
  reviewer:
    agent: codex
    model: auto
review:
  on_reject: worker
  max_iterations: 3
```

## Commands
- `rolemux init` — create default manifest
- `rolemux run <task>` — execute pipeline
- `rolemux doctor` — check agent availability
- `rolemux detect` — discover installed agents
- `rolemux models` — list available models
- `rolemux validate` — validate manifest
- `rolemux status` — show run artifacts
- `rolemux install` — install SKILL.md to compatible environments
