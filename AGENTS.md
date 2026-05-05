# AGENTS.md

## Commands

- `npm run build` — tsup, produces ESM (`dist/index.js`) + CJS (`dist/index.cjs`) + declarations
- `npm run typecheck` — `tsc --noEmit` (excludes `src/__tests__`)
- `npm test` — vitest run (mocked; no DNS/SMTP network calls)
- `npm run dev` — tsup in watch mode

Run a single test: `npx vitest run src/__tests__/validate.test.ts`

No linting or formatting tooling is configured.

## Architecture

MCP server (`mailcheck-mcp`) exposing three tools over stdio or HTTP transport:

- `validate_email` — single email → detailed per-check result + deliverability score (0–100)
- `validate_emails` — batch (max 50, concurrency 5) → array + summary
- `suggest_emails` — given domain + name, generate & validate common email patterns (16 patterns, nickname variants, frequency-weighted scoring)

Entry point: `src/index.ts`. Tool logic in `src/tools/`. Supporting checks in `src/lib/`. Types in `src/types.ts`.

Core validation is delegated to `deep-email-validator` (v0.1.27) which runs: format → typo → disposable → DNS MX → SMTP RCPT TO. Additional checks implemented in `src/lib/`: catch-all detection, role-based detection, free provider detection, deliverability scoring.

## Key constraints

- **Node.js >= 20** required (declared in `package.json` engines; enforced by `deep-email-validator`)
- `@modelcontextprotocol/server` is **v2.0.0-alpha.2** — `StdioServerTransport` is exported from the main entry (`@modelcontextprotocol/server`), not a `/stdio` subpath
- Runtime deps are marked `external` in tsup config — they are **not bundled**, consumers must install them
- The CJS output has a shebang and is the `bin` entry
- Zod is v4 — import from `zod/v4`, not `zod`

## Testing

Tests live in `src/__tests__/**/*.test.ts`. Tests mock `deep-email-validator` entirely (no network). Real SMTP verification is unreliable: many providers (Gmail, Yahoo) accept all RCPT TO or block probes. Test assertions should account for `valid: false` being inconclusive for smtp-only failures.

tsconfig excludes `src/__tests__` — test files are **not type-checked** by `npm run typecheck`.

## Installation for agents

Any MCP-compatible tool can use this server. Configuration:

**Claude Code:**
```bash
claude mcp add mailcheck -- npx -y mailcheck-mcp
```

**Any tool (generic config):**
```json
{
  "mcpServers": {
    "mailcheck": {
      "command": "npx",
      "args": ["-y", "mailcheck-mcp"]
    }
  }
}
```

## Skill

This repo also ships a standalone skill in `skills/mailcheck/`. It works without the MCP server — agents run `validate.mjs` via bash. The script auto-installs `deep-email-validator` on first use.

To install the skill for a user, copy the skill directory to their tool's skills path:

```bash
# OpenCode
cp -r skills/mailcheck/ ~/.config/opencode/skills/mailcheck/

# Claude Code
cp -r skills/mailcheck/ .claude/skills/mailcheck/

# Generic (agents spec)
cp -r skills/mailcheck/ .agents/skills/mailcheck/
```

## Distribution

Published as `mailcheck-mcp` on npm. Two usage options:

1. **MCP server** — `npx -y mailcheck-mcp` (always-on, higher token cost)
2. **Skill** — copy `skills/mailcheck/` to skills directory (on-demand, lower token cost)

## HTTP transport

Set `MAILCHECK_PORT` to also expose the server over HTTP (Streamable MCP):

```bash
MAILCHECK_PORT=3000 npx -y mailcheck-mcp
```

Optional auth via `MAILCHECK_API_KEY` env var. Endpoint: `POST /mcp`, health: `GET /health`.
