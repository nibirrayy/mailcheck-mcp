# AGENTS.md

## Commands

- `npm run build` — tsup, produces ESM (`dist/index.js`) + CJS (`dist/index.cjs`) + declarations
- `npm run typecheck` — `tsc --noEmit`
- `npm test` — vitest (mocked; no DNS/SMTP network calls)
- `npm run dev` — tsup in watch mode

## Architecture

MCP server (`mailcheck-mcp`) exposing two tools over stdio transport:

- `validate_email` — single email → detailed per-check result
- `validate_emails` — batch (max 50, concurrency 5) → array + summary

Entry point: `src/index.ts`. Tool logic in `src/tools/`. Types in `src/types.ts`.

Core validation is delegated to `deep-email-validator` which runs: format → typo → disposable → DNS MX → SMTP RCPT TO.

## Key constraints

- **Node.js >= 20** required (by `deep-emailprotocol/server` v2 alpha)
- `@modelcontextprotocol/server` is **v2.0.0-alpha.2** — `StdioServerTransport` is exported from the main entry (`@modelcontextprotocol/server`), not a `/stdio` subpath
- Runtime deps are marked `external` in tsup config — they are **not bundled**, consumers must install them
- The CJS output has a shebang and is the `bin` entry
- Zod is v4 — import from `zod/v4`, not `zod`

## Testing

Tests mock `deep-email-validator` entirely (no network). Real SMTP verification is unreliable: many providers (Gmail, Yahoo) accept all RCPT TO or block probes. Test assertions should account for `valid: false` being inconclusive for smtp-only failures.

## Distribution

Published as `mailcheck-mcp` on npm. Users configure it as an MCP server:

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
