import { validate } from "deep-email-validator";
import type { ValidationResult } from "../types.js";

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

  const checks = {
    format: result.validators.regex ?? { valid: true },
    typo: result.validators.typo ?? { valid: true },
    disposable: result.validators.disposable ?? { valid: true },
    mx: result.validators.mx ?? { valid: true },
    smtp: result.validators.smtp ?? { valid: true },
  };

  return {
    email,
    valid: result.valid,
    reason: result.reason ?? null,
    checks,
  };
}
