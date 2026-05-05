import type { ValidationResult } from "../types.js";

export function calculateScore(result: ValidationResult): number {
  let score = 100;
  const { checks } = result;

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
