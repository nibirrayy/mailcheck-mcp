import { validateEmail } from "./validate-email.js";
import type { ValidationResult, BatchResult } from "../types.js";

const MAX_BATCH = 50;
const CONCURRENCY = 5;

export async function validateEmails(
  emails: string[],
): Promise<BatchResult> {
  const capped = emails.slice(0, MAX_BATCH);
  const results: ValidationResult[] = [];

  for (let i = 0; i < capped.length; i += CONCURRENCY) {
    const chunk = capped.slice(i, i + CONCURRENCY);
    const chunkResults = await Promise.all(chunk.map(validateEmail));
    results.push(...chunkResults);
  }

  const summary = {
    total: results.length,
    valid: results.filter((r) => r.valid === true).length,
    invalid: results.filter((r) => r.valid === false && r.reason === "smtp" && r.checks.smtp?.valid === false).length,
    uncertain: results.filter((r) => r.valid === false && r.reason !== null && r.reason !== "smtp").length,
  };

  return { results, summary };
}
