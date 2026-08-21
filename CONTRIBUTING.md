# Contributing to RoleMux

Thank you for your interest in contributing!

## Development Setup

```bash
git clone https://github.com/lilcipherx/rolemux.git
cd rolemux
npm install
npm run build
npm test
```

## Adding a New Adapter

1. Create `src/adapters/youragent.ts`
2. Implement the `AgentAdapter` interface from `src/adapters/base.ts`
3. Register it in `src/adapters/registry.ts`
4. Add tests in `tests/adapters/`

## Running Tests

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```

## Code Style

- TypeScript strict mode
- No template literals with backticks in generator scripts (Windows compatibility)
- Prefer `execFile` over `exec` for security

## Commit Messages

Use conventional commits: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`
