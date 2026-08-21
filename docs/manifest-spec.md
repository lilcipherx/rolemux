# RoleMux Manifest Specification v1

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
    timeout: 300
    system_prompt: "You are a planning agent"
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

review:
  on_reject: worker
  max_iterations: 3

context:
  pass_git_diff: true
  pass_test_output: true
  pass_previous_artifacts: true
```
