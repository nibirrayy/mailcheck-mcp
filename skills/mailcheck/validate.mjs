#!/usr/bin/env node

import { execSync } from "child_process";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import * as net from "node:net";
import * as dns from "node:dns/promises";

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

const ROLE_PREFIXES = new Set([
  "admin", "administrator", "billing", "careers", "ceo", "cfo", "compliance",
  "contact", "crew", "customerservice", "cto", "coo", "director", "dmca",
  "enquiry", "everyone", "executive", "feedback", "finance", "founder",
  "help", "hello", "hi", "hr", "humanresources", "info", "inquiries",
  "investors", "ir", "it", "jobs", "legal", "mail", "management", "manager",
  "marketing", "media", "newsletter", "no-reply", "noreply", "office",
  "operations", "order", "partners", "postmaster", "press", "pr", "privacy",
  "procurement", "recruiting", "recruitment", "root", "sales", "security",
  "service", "shop", "staff", "subscribe", "support", "tech", "team",
  "unsubscribe", "webmaster",
]);

const FREE_PROVIDERS = new Set([
  "aol.com", "blueyonder.co.uk", "btinternet.com", "gmail.com",
  "googlemail.com", "gmx.com", "gmx.net", "gmx.us", "hotmail.co.uk",
  "hotmail.com", "hotmail.fr", "icloud.com", "inbox.com", "live.com",
  "live.co.uk", "mail.com", "mail.ru", "me.com", "msn.com", "outlook.com",
  "protonmail.com", "proton.me", "qq.com", "rediffmail.com", "seznam.cz",
  "t-online.de", "yahoo.co.id", "yahoo.co.in", "yahoo.co.uk", "yahoo.com",
  "yahoo.fr", "yandex.com", "yandex.ru", "ymail.com", "zoho.com", "zoho.eu",
]);

function isRoleEmail(email) {
  const local = email.split("@")[0]?.toLowerCase().replace(/[^a-z0-9-]/g, "");
  return local ? ROLE_PREFIXES.has(local) : false;
}

function isFreeProvider(email) {
  const domain = email.split("@")[1]?.toLowerCase();
  return domain ? FREE_PROVIDERS.has(domain) : false;
}

async function checkCatchAll(domain, mxExchange) {
  const random = `zz-catchall-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@${domain}`;
  return new Promise((resolve) => {
    let resolved = false;
    const done = (r) => { if (!resolved) { resolved = true; socket.removeAllListeners(); socket.destroy(); resolve(r); } };
    const socket = net.createConnection(25, mxExchange, () => {});
    socket.setEncoding("ascii");
    socket.setTimeout(10000);
    socket.on("error", () => done(false));
    socket.on("close", () => done(false));
    socket.on("timeout", () => done(false));
    let step = 0;
    const cmds = [`helo ${mxExchange}\r\n`, `mail from: <test@check.mailcheck>\r\n`, `rcpt to: <${random}>\r\n`];
    socket.on("data", (d) => {
      const r = d.toString();
      if (step === 0 && r.includes("220")) { socket.write(cmds[0]); step = 1; }
      else if (step === 1 && r.match(/^250/im)) { socket.write(cmds[1]); step = 2; }
      else if (step === 2 && r.match(/^250/im)) { socket.write(cmds[2]); step = 3; }
      else if (step === 3) { done(!!r.match(/^250/im)); }
    });
  });
}

function calculateScore(checks) {
  let score = 100;
  if (!checks.format.valid) return 0;
  if (!checks.typo.valid) score -= 20;
  if (!checks.disposable.valid) score -= 30;
  if (!checks.mx.valid) return 0;
  if (!checks.smtp.valid) score -= 20;
  if (checks.catchAll.isCatchAll) score -= 15;
  if (checks.free.isFree) score -= 5;
  if (checks.role.isRole) score -= 5;
  return Math.max(0, Math.min(100, score));
}

async function validateEmail(email) {
  const { validate } = await import(join(DEPS_DIR, "deep-email-validator", "dist", "index.js"));
  const result = await validate({ email, validateRegex: true, validateMx: true, validateTypo: true, validateDisposable: true, validateSMTP: true });
  const domain = email.split("@")[1]?.toLowerCase() ?? "";

  let catchAllResult = { valid: true, isCatchAll: false };
  if (result.validators.mx?.valid !== false && domain) {
    try {
      const mxRecords = await dns.resolveMx(domain);
      const bestMx = mxRecords.sort((a, b) => a.priority - b.priority)[0]?.exchange;
      if (bestMx) {
        const isCA = await checkCatchAll(domain, bestMx);
        catchAllResult = { valid: !isCA, isCatchAll: isCA, ...(isCA ? { reason: "Domain accepts all addresses (catch-all)" } : {}) };
      }
    } catch { catchAllResult = { valid: true, isCatchAll: false }; }
  }

  const isRole = isRoleEmail(email);
  const isFree = isFreeProvider(email);

  const checks = {
    format: result.validators.regex ?? { valid: true },
    typo: result.validators.typo ?? { valid: true },
    disposable: result.validators.disposable ?? { valid: true },
    mx: result.validators.mx ?? { valid: true },
    smtp: result.validators.smtp ?? { valid: true },
    catchAll: catchAllResult,
    role: { valid: true, isRole, ...(isRole ? { reason: "Role-based email address" } : {}) },
    free: { valid: true, isFree, ...(isFree ? { reason: "Free email provider" } : {}) },
  };

  const score = calculateScore(checks);
  return { email, valid: result.valid, reason: result.reason ?? null, score, checks };
}

function generatePatterns(firstName, lastName, domain) {
  const first = firstName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const last = lastName.toLowerCase().replace(/[^a-z0-9]/g, "");
  const f = first.charAt(0);
  const l = last.charAt(0);
  return [
    { email: `${first}.${last}@${domain}`, pattern: "first.last" },
    { email: `${first}${last}@${domain}`, pattern: "firstlast" },
    { email: `${first}@${domain}`, pattern: "first" },
    { email: `${f}${last}@${domain}`, pattern: "flast" },
    { email: `${first}${l}@${domain}`, pattern: "firstl" },
    { email: `${first}_${last}@${domain}`, pattern: "first_last" },
    { email: `${f}.${last}@${domain}`, pattern: "f.last" },
    { email: `${last}@${domain}`, pattern: "last" },
    { email: `${first}-${last}@${domain}`, pattern: "first-last" },
  ];
}

async function suggestEmails(domain, firstName, lastName) {
  const patterns = generatePatterns(firstName, lastName, domain);
  const { validate } = await import(join(DEPS_DIR, "deep-email-validator", "dist", "index.js"));

  const suggestions = await Promise.all(patterns.map(async ({ email, pattern }) => {
    try {
      const result = await validate({ email, validateRegex: true, validateMx: true, validateTypo: false, validateDisposable: false, validateSMTP: true });
      let score = 50;
      if (result.validators.mx?.valid !== false) score += 10;
      if (result.valid === true) score += 30;
      else if (result.valid === false && result.reason === "smtp") score -= 20;
      if (isRoleEmail(email)) score -= 5;
      if (isFreeProvider(email)) score -= 5;
      return { email, pattern, score: Math.max(0, Math.min(100, score)), valid: result.valid, reason: result.reason ?? null };
    } catch { return { email, pattern, score: 0, valid: null, reason: "Validation error" }; }
  }));

  let catchAll = null;
  try {
    const mxRecords = await dns.resolveMx(domain);
    const bestMx = mxRecords.sort((a, b) => a.priority - b.priority)[0]?.exchange;
    if (bestMx) catchAll = await checkCatchAll(domain, bestMx);
  } catch {}

  if (catchAll) {
    for (const s of suggestions) {
      s.valid = null;
      s.reason = "Catch-all domain — SMTP verification inconclusive";
      s.score = Math.min(s.score, 50);
    }
  }

  suggestions.sort((a, b) => b.score - a.score);
  return { domain, person: { firstName, lastName }, suggestions, catchAll, bestGuess: suggestions[0]?.email ?? null };
}

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error("Usage:");
    console.error("  node validate.mjs <email>                    — validate a single email");
    console.error("  echo '[...]\' | node validate.mjs --stdin      — validate a batch (JSON array)");
    console.error("  node validate.mjs --suggest <domain> <first> <last> — suggest email patterns");
    process.exit(1);
  }

  ensureDep();

  if (args[0] === "--suggest") {
    const [, domain, firstName, lastName] = args;
    if (!domain || !firstName || !lastName) {
      console.error("Usage: node validate.mjs --suggest <domain> <firstName> <lastName>");
      process.exit(1);
    }
    const result = await suggestEmails(domain, firstName, lastName);
    console.log(JSON.stringify(result, null, 2));
  } else if (args[0] === "--stdin") {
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
      invalid: results.filter((r) => r.valid === false && r.reason === "smtp" && r.checks.smtp?.valid === false).length,
      uncertain: results.filter((r) => r.valid === false && r.reason !== null && r.reason !== "smtp").length,
    };
    console.log(JSON.stringify({ results, summary }, null, 2));
  } else {
    const result = await validateEmail(args[0]);
    console.log(JSON.stringify(result, null, 2));
  }
}

main().catch((err) => { console.error("Error:", err.message); process.exit(1); });
