---
name: mailcheck
description: Validate email addresses with format, typo, disposable, DNS MX, SMTP, catch-all, role-based, and free provider checks plus deliverability scoring. Also suggests email patterns given a name and domain. Works without an MCP server.
license: MIT
---

## What I do

Validate email addresses with deep verification and suggest likely email formats for cold outreach.

### Validation checks

- **Format** — RFC 5322 syntax
- **Typo** — Common domain misspellings
- **Disposable** — Temporary/throwaway providers
- **MX** — Domain has mail server DNS records
- **SMTP** — Mailbox exists (connects to mail server)
- **Catch-all** — Detects domains that accept all addresses (makes SMTP unreliable)
- **Role-based** — Identifies team inboxes (info@, support@, hr@)
- **Free provider** — Flags gmail.com, yahoo.com, etc.
- **Deliverability score** — 0–100 composite score based on all checks

### Email suggestion

Given a company domain and a person's name, generates and validates common email patterns (first.last@, flast@, first@, etc.). Returns ranked suggestions with scores.

## When to use me

- Check if an email address is valid and deliverable
- Verify corporate emails for cold outreach
- Find the right email format for someone at a company
- Detect catch-all domains where SMTP verification is unreliable
- Batch-validate a list of emails

## Requirements

- **Node.js >= 20** must be installed
- The `deep-email-validator` dependency is auto-installed on first run — no setup needed

## How to use

### Single email

```bash
node <skill-dir>/validate.mjs user@example.com
```

Returns JSON with all checks, catch-all detection, role/free flags, and a score:

```json
{
  "email": "info@company.com",
  "valid": true,
  "score": 80,
  "checks": {
    "format": { "valid": true },
    "typo": { "valid": true },
    "disposable": { "valid": true },
    "mx": { "valid": true },
    "smtp": { "valid": true },
    "catchAll": { "valid": true, "isCatchAll": false },
    "role": { "valid": true, "isRole": true, "reason": "Role-based email address" },
    "free": { "valid": true, "isFree": false }
  }
}
```

### Batch (up to 50)

```bash
echo '["a@company.com", "b@company.com"]' | node <skill-dir>/validate.mjs --stdin
```

Returns JSON with `results` array and `summary` object.

### Suggest email patterns

```bash
node <skill-dir>/validate.mjs --suggest company.com John Doe
```

Returns ranked suggestions with scores and catch-all detection.

**16 patterns tested** (frequency-weighted): `first.last` (42%), `flast` (30%), `first`, `firstlast`, `f.last`, `first_last`, `first.l`, `lastfirst`, `last.first`, `lastf`, `first-last`, `last`, `f-last`, `last_first`, `fl`, `l-first`.

**Nickname variants** are also generated (e.g., William → will, bill, billy; Robert → rob, bob; ~30 mappings).

## Score breakdown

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

## Limitations

SMTP verification is best-effort. Major providers (Gmail, Yahoo, Outlook) accept all `RCPT TO` commands or block probes, making SMTP results inconclusive for those domains. A `valid: false` with `reason: "smtp"` may not mean the inbox doesn't exist. The catch-all detection helps identify these domains.
