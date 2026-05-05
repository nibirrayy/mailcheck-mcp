# mailcheck-mcp

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io) server that validates email addresses with full SMTP verification.

Works with any MCP-compatible client — OpenCode, Claude Desktop, Cursor, Windsurf, and more.

## Features

- **Format validation** — RFC 5322 syntax check
- **Typo detection** — catches common domain misspellings (e.g., `gmial.com`)
- **Disposable email detection** — flags temporary/throwaway providers
- **DNS MX lookup** — verifies the domain has mail server records
- **SMTP mailbox verification** — connects to the mail server to check if the inbox exists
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

## Tools

### `validate_email`

Validates a single email address.

**Input:**
| Parameter | Type | Description |
|-----------|------|-------------|
| `email` | `string` | The email address to validate |

**Example result:**
```json
{
  "email": "user@example.com",
  "valid": false,
  "reason": "smtp",
  "checks": {
    "format": { "valid": true },
    "typo": { "valid": true },
    "disposable": { "valid": true },
    "mx": { "valid": true },
    "smtp": { "valid": false, "reason": "Mailbox not found." }
  }
}
```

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
    { "email": "alice@gmail.com", "valid": true, "reason": null, "checks": { "..." : "..." } },
    { "email": "bob@invalid.xyz", "valid": false, "reason": "mx", "checks": { "..." : "..." } }
  ],
  "summary": {
    "total": 2,
    "valid": 1,
    "invalid": 1,
    "uncertain": 0
  }
}
```

## SMTP Verification Limitations

SMTP-based mailbox verification is a best-effort check. Some providers (Gmail, Yahoo, Outlook) accept all `RCPT TO` commands or block verification entirely, making it impossible to confirm whether a specific inbox exists. For these providers, the SMTP check may return `null` or `true` even for nonexistent addresses.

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
