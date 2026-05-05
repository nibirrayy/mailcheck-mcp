---
name: mailcheck
description: Validate email addresses with format, typo, disposable, DNS MX, and SMTP checks. Works without an MCP server — runs a standalone Node.js script.
license: MIT
---

## What I do

Validate email addresses with deep verification: format, typo detection, disposable provider detection, DNS MX lookup, and SMTP mailbox verification.

## When to use me

Use this skill when you need to:

- Check if an email address is valid and deliverable
- Detect typos in email domains (e.g., `gmial.com`)
- Identify disposable/temporary email providers
- Verify a domain has valid MX records
- Batch-validate a list of emails

## Requirements

- **Node.js >= 20** must be installed
- The `deep-email-validator` dependency is auto-installed on first run to a temp directory — no global install needed

## How to use

### Single email

```bash
node <skill-dir>/validate.mjs user@example.com
```

Returns JSON:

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

### Batch (up to 50)

```bash
echo '["a@gmail.com", "b@gmail.com"]' | node <skill-dir>/validate.mjs --stdin
```

Returns JSON with `results` array and `summary` object.

## Check explanations

| Check | What it validates |
|-------|-------------------|
| `format` | RFC 5322 syntax |
| `typo` | Common domain misspellings |
| `disposable` | Temporary/throwaway providers |
| `mx` | Domain has mail server DNS records |
| `smtp` | Mailbox exists (connects to mail server) |

## Limitations

SMTP verification is best-effort. Major providers (Gmail, Yahoo, Outlook) accept all `RCPT TO` commands or block probes, making SMTP results inconclusive for those domains. A `valid: false` with `reason: "smtp"` may not mean the inbox doesn't exist.
