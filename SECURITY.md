# Security Policy

## Reporting Vulnerabilities

Please report security vulnerabilities by opening a GitHub issue with the "security" label.

## Security Considerations

- RoleMux does not store API keys or tokens
- Agent CLIs are invoked via subprocess, not network
- No credentials are written to logs or artifacts
- All subprocess execution uses `execFile` (not `exec`)
