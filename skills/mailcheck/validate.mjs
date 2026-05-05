#!/usr/bin/env node

import { execSync } from "child_process";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const CACHE_DIR = join(tmpdir(), "mailcheck-skill");
const DEPS_DIR = join(CACHE_DIR, "node_modules");

function ensureDep() {
  const depPath = join(DEPS_DIR, "deep-email-validator");
  if (!existsSync(depPath)) {
    mkdirSync(CACHE_DIR, { recursive: true });
    execSync("npm install --no-save deep-email-validator", {
      cwd: CACHE_DIR,
      stdio: "pipe",
    });
  }
}

async function validateEmail(email) {
  const { validate } = await import(
    join(DEPS_DIR, "deep-email-validator", "dist", "index.js")
  );

  const result = await validate({
    email,
    validateRegex: true,
    validateMx: true,
    validateTypo: true,
    validateDisposable: true,
    validateSMTP: true,
  });

  const LEVEL_MAP = {
    regex: "format",
    typo: "typo",
    disposable: "disposable",
    mx: "mx",
    smtp: "smtp",
  };

  const checks = {};
  for (const [key, label] of Object.entries(LEVEL_MAP)) {
    checks[label] = result.validators[key] ?? { valid: true };
  }

  return {
    email,
    valid: result.valid,
    reason: result.reason ?? null,
    checks,
  };
}

async function main() {
  const input = process.argv[2];
  if (!input) {
    console.error("Usage: node validate.mjs <email>");
    console.error("       echo '[\"a@b.com\",\"c@d.com\"]' | node validate.mjs --stdin");
    process.exit(1);
  }

  ensureDep();

  if (input === "--stdin") {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    const emails = JSON.parse(Buffer.concat(chunks).toString());

    if (!Array.isArray(emails) || emails.length === 0) {
      console.error("Error: stdin must be a non-empty JSON array of emails");
      process.exit(1);
    }

    const capped = emails.slice(0, 50);
    const results = [];
    for (let i = 0; i < capped.length; i += 5) {
      const chunk = capped.slice(i, i + 5);
      const chunkResults = await Promise.all(chunk.map(validateEmail));
      results.push(...chunkResults);
    }

    const summary = {
      total: results.length,
      valid: results.filter((r) => r.valid === true).length,
      invalid: results.filter(
        (r) => r.valid === false && r.reason === "smtp" && r.checks.smtp?.valid === false,
      ).length,
      uncertain: results.filter(
        (r) => r.valid === false && r.reason !== null && r.reason !== "smtp",
      ).length,
    };

    console.log(JSON.stringify({ results, summary }, null, 2));
  } else {
    const result = await validateEmail(input);
    console.log(JSON.stringify(result, null, 2));
  }
}

main().catch((err) => {
  console.error("Error:", err.message);
  process.exit(1);
});
