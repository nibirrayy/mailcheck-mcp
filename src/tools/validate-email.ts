import { validate } from "deep-email-validator";
import type { ValidationResult } from "../types.js";
import { checkCatchAll } from "../lib/catch-all.js";
import { isRoleEmail } from "../lib/role-check.js";
import { isFreeProvider } from "../lib/free-check.js";
import { calculateScore } from "../lib/scoring.js";

const LEVEL_MAP = {
  regex: "format",
  typo: "typo",
  disposable: "disposable",
  mx: "mx",
  smtp: "smtp",
} as const;

export async function validateEmail(
  email: string,
): Promise<ValidationResult> {
  const result = await validate({
    email,
    validateRegex: true,
    validateMx: true,
    validateTypo: true,
    validateDisposable: true,
    validateSMTP: true,
  });

  const domain = email.split("@")[1]?.toLowerCase() ?? "";

  let catchAllResult: ValidationResult["checks"]["catchAll"] = {
    valid: true,
    isCatchAll: false,
  };
  if (result.validators.mx?.valid !== false && domain) {
    try {
      const dns = await import("node:dns").then((m) => m.promises);
      const mxRecords = await dns.resolveMx(domain);
      const bestMx = mxRecords.sort((a, b) => a.priority - b.priority)[0]
        ?.exchange;
      if (bestMx) {
        const isCatchAll = await checkCatchAll(domain, bestMx);
        catchAllResult = {
          valid: !isCatchAll,
          isCatchAll,
          ...(isCatchAll ? { reason: "Domain accepts all addresses (catch-all)" } : {}),
        };
      }
    } catch {
      catchAllResult = { valid: true, isCatchAll: false };
    }
  }

  const isRole = isRoleEmail(email);
  const roleResult: ValidationResult["checks"]["role"] = {
    valid: true,
    isRole,
    ...(isRole ? { reason: "Role-based email address (e.g., info@, support@)" } : {}),
  };

  const isFree = isFreeProvider(email);
  const freeResult: ValidationResult["checks"]["free"] = {
    valid: true,
    isFree,
    ...(isFree ? { reason: "Free email provider (e.g., gmail.com, yahoo.com)" } : {}),
  };

  const checks: ValidationResult["checks"] = {
    format: result.validators.regex ?? { valid: true },
    typo: result.validators.typo ?? { valid: true },
    disposable: result.validators.disposable ?? { valid: true },
    mx: result.validators.mx ?? { valid: true },
    smtp: result.validators.smtp ?? { valid: true },
    catchAll: catchAllResult,
    role: roleResult,
    free: freeResult,
  };

  const validationResult: ValidationResult = {
    email,
    valid: result.valid,
    reason: result.reason ?? null,
    score: 0,
    checks,
  };

  validationResult.score = calculateScore(validationResult);

  return validationResult;
}
