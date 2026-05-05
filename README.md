# mailcheck-mcp

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io) server that validates email addresses with full SMTP verification, catch-all detection, and email pattern suggestion for cold outreach.

Works with any MCP-compatible client — OpenCode, Claude Desktop, Cursor, Windsurf, and more.

## Features

- **Format validation** — RFC 5322 syntax check
- **Typo detection** — catches common domain misspellings (e.g., `gmial.com`)
- **Disposable email detection** — flags temporary/throwaway providers
- **DNS MX lookup** — verifies the domain has mail server records
- **SMTP mailbox verification** — connects to the mail server to check if the inbox exists
- **Catch-all detection** — detects domains that accept all addresses (makes SMTP unreliable)
- **Role-based detection** — identifies team inboxes (info@, support@, hr@)
- **Free provider detection** — flags gmail.com, yahoo.com, etc.
- **Deliverability score** — 0–100 score based on all checks
- **Email suggestion** — given a name + domain, generates and validates common patterns
- **Batch support** — validate up to 50 emails in a single call

## Installation

```bash
npm install -g mailcheck-mcp
```

Or use directly with `npx` (no install required):

```bash
npx mailcheck-mcp
```

## Configuration

### As an MCP Server

Add to your MCP client config:

**OpenCode** (`opencode.json`):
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

**Claude Code:**
```bash
claude mcp add mailcheck -- npx -y mailcheck-mcp
```

**Claude Desktop** (`claude_desktop_config.json`):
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

**Cursor** (`.cursor/mcp.json`):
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

### As a Skill (lower token cost)

For tools that support skills (OpenCode, Claude Code, etc.), copy the skill directory:

```bash
# OpenCode
cp -r skills/mailcheck/ ~/.config/opencode/skills/mailcheck/

# Claude Code
cp -r skills/mailcheck/ .claude/skills/mailcheck/

# Generic (agents spec)
cp -r skills/mailcheck/ .agents/skills/mailcheck/
```

The skill runs on-demand — no MCP server needed. It uses a standalone `validate.mjs` script that auto-installs its dependency on first use.

**Single email:**
```bash
node skills/mailcheck/validate.mjs user@example.com
```

**Batch (up to 50):**
```bash
echo '["a@gmail.com", "b@gmail.com"]' | node skills/mailcheck/validate.mjs --stdin
```

**Suggest email patterns:**
```bash
node skills/mailcheck/validate.mjs --suggest company.com John Doe
```

## Tools

### `validate_email`

Validates a single email address with all checks and a deliverability score.

**Input:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `email` | `string` | The email address to validate |

**Example result:**
```json
{
  "email": "john.doe@company.com",
  "valid": false,
  "reason": "smtp",
  "score": 65,
  "checks": {
    "format": { "valid": true },
    "typo": { "valid": true },
    "disposable": { "valid": true },
    "mx": { "valid": true },
    "smtp": { "valid": false, "reason": "Mailbox not found." },
    "catchAll": { "valid": false, "isCatchAll": true, "reason": "Domain accepts all addresses (catch-all)" },
    "role": { "valid": true, "isRole": false },
    "free": { "valid": true, "isFree": false }
  }
}
```

**Score breakdown:**
| Factor | Penalty |
|--------|---------|
| Format invalid | -100 (score = 0) |
| Typo detected | -20 |
| Disposable provider | -30 |
| MX record missing | -100 (score = 0) |
| SMTP mailbox not found | -20 |
| Catch-all domain | -15 |
| Free provider | -5 |
| Role-based address | -5 |

### `validate_emails`

Validates a batch of email addresses (max 50).

**Input:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `emails` | `string[]` | Array of email addresses (1–50) |

**Example result:**
```json
{
  "results": [
    { "email": "alice@company.com", "valid": true, "score": 100, "reason": null, "checks": { "..." : "..." } },
    { "email": "bob@invalid.xyz", "valid": false, "score": 0, "reason": "mx", "checks": { "..." : "..." } }
  ],
  "summary": {
    "total": 2,
    "valid": 1,
    "invalid": 1,
    "uncertain": 0
  }
}
```

### `suggest_emails`

Given a company domain and a person's name, generates and validates common email patterns. Useful for finding the right email format for cold outreach.

**Input:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `domain` | `string` | The company domain (e.g., `company.com`) |
| `firstName` | `string` | Person's first name |
| `lastName` | `string` | Person's last name |

**Example result:**
```json
{
  "domain": "company.com",
  "person": { "firstName": "John", "lastName": "Doe" },
  "catchAll": false,
  "bestGuess": "john.doe@company.com",
  "suggestions": [
    { "email": "john.doe@company.com", "pattern": "first.last", "score": 90, "valid": true, "reason": null },
    { "email": "jdoe@company.com", "pattern": "flast", "score": 90, "valid": true, "reason": null },
    { "email": "john@company.com", "pattern": "first", "score": 30, "valid": false, "reason": "smtp" }
  ]
}
```

**Patterns tested (16):** `first.last`, `flast`, `first`, `firstlast`, `f.last`, `first_last`, `first.l`, `lastfirst`, `last.first`, `lastf`, `first-last`, `last`, `f-last`, `last_first`, `fl`, `l-first`

Patterns are frequency-weighted based on real-world data from 1M+ analyzed business emails. `first.last` (42%) and `flast` (30%) cover ~72% of corporate email formats.

Common nickname variants are also generated (e.g., William → will, bill; Robert → rob, bob; ~30 mappings), so `suggest_emails` with `"William"` tries patterns for william, will, bill, and billy.

## HTTP Transport

Set `MAILCHECK_PORT` to expose the server over HTTP (Streamable MCP):

```bash
MAILCHECK_PORT=3000 npx -y mailcheck-mcp
```

- **MCP endpoint:** `POST http://localhost:3000/mcp`
- **Health check:** `GET http://localhost:3000/health`
- **Auth:** Set `MAILCHECK_API_KEY` env var to require `Authorization: Bearer <key>` header

**Remote client config (Cursor, etc.):**
```json
{
  "mcpServers": {
    "mailcheck": {
      "url": "http://your-server:3000/mcp",
      "headers": { "Authorization": "Bearer your-api-key" }
    }
  }
}
```

When HTTP is enabled, stdio transport also runs for local MCP clients.

## SMTP Verification Limitations

SMTP-based mailbox verification is a best-effort check. Some providers (Gmail, Yahoo, Outlook) accept all `RCPT TO` commands or block verification entirely, making it impossible to confirm whether a specific inbox exists. The catch-all detection helps identify these domains — when `isCatchAll` is true, SMTP results are inconclusive.

## Requirements

- **Node.js >= 20**
- Internet access (for DNS lookups and SMTP connections)

## Development

```bash
npm install
npm run build      # Build ESM + CJS + declarations
npm run typecheck  # Type checking
npm test           # Run tests (vitest, mocked — no network calls)
npm run dev        # Watch mode
```

## License

MIT
