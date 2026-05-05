import { validate } from "deep-email-validator";
import { checkCatchAll } from "../lib/catch-all.js";
import { isRoleEmail } from "../lib/role-check.js";
import { isFreeProvider } from "../lib/free-check.js";
import type { EmailSuggestion, SuggestEmailsResult } from "../types.js";

function generatePatterns(
  firstName: string,
  lastName: string,
  domain: string,
): { email: string; pattern: string }[] {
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
    { email: `${f}${last}${Math.floor(Math.random() * 10)}@${domain}`, pattern: "flastN" },
  ];
}

async function quickValidate(email: string): Promise<{
  valid: boolean | null;
  reason?: string | null;
  mxValid: boolean;
  mxExchange?: string;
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

    const mxValid = result.validators.mx?.valid !== false;
    return {
      valid: result.valid,
      reason: result.reason ?? null,
      mxValid,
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
  const patterns = generatePatterns(firstName, lastName, domain);

  const suggestions: EmailSuggestion[] = await Promise.all(
    patterns.map(async ({ email, pattern }) => {
      const result = await quickValidate(email);

      let score = 50;
      if (result.mxValid) score += 10;
      if (result.valid === true) score += 30;
      else if (result.valid === false && result.reason === "smtp") score -= 20;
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
      s.score = Math.min(s.score, 50);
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
