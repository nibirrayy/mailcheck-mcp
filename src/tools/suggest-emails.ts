import { validate } from "deep-email-validator";
import { checkCatchAll } from "../lib/catch-all.js";
import { isRoleEmail } from "../lib/role-check.js";
import { isFreeProvider } from "../lib/free-check.js";
import { getNicknames } from "../lib/nicknames.js";
import type { EmailSuggestion, SuggestEmailsResult } from "../types.js";

interface PatternDef {
  pattern: string;
  weight: number;
  gen: (first: string, last: string, domain: string) => string;
}

const PATTERNS: PatternDef[] = [
  { pattern: "first.last", weight: 70, gen: (f, l, d) => `${f}.${l}@${d}` },
  { pattern: "flast", weight: 65, gen: (f, l, d) => `${f.charAt(0)}${l}@${d}` },
  { pattern: "first", weight: 55, gen: (f, _l, d) => `${f}@${d}` },
  { pattern: "firstlast", weight: 50, gen: (f, l, d) => `${f}${l}@${d}` },
  { pattern: "f.last", weight: 50, gen: (f, l, d) => `${f.charAt(0)}.${l}@${d}` },
  { pattern: "first_last", weight: 45, gen: (f, l, d) => `${f}_${l}@${d}` },
  { pattern: "first.l", weight: 45, gen: (f, l, d) => `${f}.${l.charAt(0)}@${d}` },
  { pattern: "lastfirst", weight: 45, gen: (f, l, d) => `${l}${f}@${d}` },
  { pattern: "last.first", weight: 45, gen: (f, l, d) => `${l}.${f}@${d}` },
  { pattern: "lastf", weight: 45, gen: (f, l, d) => `${l}${f.charAt(0)}@${d}` },
  { pattern: "first-last", weight: 45, gen: (f, l, d) => `${f}-${l}@${d}` },
  { pattern: "last", weight: 45, gen: (_f, l, d) => `${l}@${d}` },
  { pattern: "f-last", weight: 40, gen: (f, l, d) => `${f.charAt(0)}-${l}@${d}` },
  { pattern: "last_first", weight: 40, gen: (f, l, d) => `${l}_${f}@${d}` },
  { pattern: "fl", weight: 35, gen: (f, l, d) => `${f.charAt(0)}${l.charAt(0)}@${d}` },
  { pattern: "l-first", weight: 35, gen: (f, l, d) => `${l.charAt(0)}-${f}@${d}` },
];

async function quickValidate(email: string): Promise<{
  valid: boolean | null;
  reason?: string | null;
  mxValid: boolean;
}> {
  try {
    const result = await validate({
      email,
      validateRegex: true,
      validateMx: true,
      validateTypo: false,
      validateDisposable: false,
      validateSMTP: true,
    });
    return {
      valid: result.valid,
      reason: result.reason ?? null,
      mxValid: result.validators.mx?.valid !== false,
    };
  } catch {
    return { valid: null, reason: "Validation error", mxValid: false };
  }
}

export async function suggestEmails(
  domain: string,
  firstName: string,
  lastName: string,
): Promise<SuggestEmailsResult> {
  const firstNames = getNicknames(firstName);
  const cleanLast = lastName.toLowerCase().replace(/[^a-z0-9]/g, "");

  const seen = new Set<string>();
  const candidates: { email: string; pattern: string; weight: number }[] = [];

  for (const first of firstNames) {
    for (const { pattern, weight, gen } of PATTERNS) {
      const email = gen(first, cleanLast, domain);
      if (!seen.has(email.toLowerCase())) {
        seen.add(email.toLowerCase());
        candidates.push({ email, pattern, weight });
      }
    }
  }

  const suggestions: EmailSuggestion[] = await Promise.all(
    candidates.map(async ({ email, pattern, weight }) => {
      const result = await quickValidate(email);

      let score = weight;
      if (result.mxValid) score += 10;
      if (result.valid === true) score += 20;
      else if (result.valid === false && result.reason === "smtp") score -= 15;
      if (isRoleEmail(email)) score -= 5;
      if (isFreeProvider(email)) score -= 5;
      score = Math.max(0, Math.min(100, score));

      return {
        email,
        pattern,
        score,
        valid: result.valid,
        reason: result.reason,
      };
    }),
  );

  let catchAll: boolean | null = null;
  try {
    const dns = await import("node:dns").then((m) => m.promises);
    const mxRecords = await dns.resolveMx(domain);
    const bestMx = mxRecords.sort((a, b) => a.priority - b.priority)[0]
      ?.exchange;
    if (bestMx) {
      catchAll = await checkCatchAll(domain, bestMx);
    }
  } catch {
    catchAll = null;
  }

  if (catchAll) {
    for (const s of suggestions) {
      s.valid = null;
      s.reason = "Catch-all domain — SMTP verification inconclusive";
      s.score = Math.min(s.score, suggestions.find((x) => x.email === s.email)?.score ?? 50);
    }
  }

  suggestions.sort((a, b) => b.score - a.score);

  const bestGuess = suggestions[0]?.email ?? null;

  return {
    domain,
    person: { firstName, lastName },
    suggestions,
    catchAll,
    bestGuess,
  };
}
