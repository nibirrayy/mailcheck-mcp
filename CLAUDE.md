@AGENTS.md

## Claude Code Setup

### Option 1: MCP server

```bash
claude mcp add mailcheck -- npx -y mailcheck-mcp
```

Or use the project-level `.mcp.json` in this repo (auto-loaded).

### Option 2: Skill

```bash
cp -r skills/mailcheck/ .claude/skills/mailcheck/
```

Loaded on-demand via the `skill` tool — lower token cost than the always-on MCP server.

### Option 3: HTTP server

```bash
MAILCHECK_PORT=3000 npx -y mailcheck-mcp
```

Then connect via URL: `http://localhost:3000/mcp`
