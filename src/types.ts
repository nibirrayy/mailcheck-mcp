export interface ValidationResult {
  email: string;
  valid: boolean;
  reason: string | null;
  score: number;
  checks: {
    format: CheckResult;
    typo: CheckResult;
    disposable: CheckResult;
    mx: CheckResult;
    smtp: CheckResult;
    catchAll: CheckResult & { isCatchAll?: boolean };
    role: CheckResult & { isRole?: boolean };
    free: CheckResult & { isFree?: boolean };
  };
}

export interface CheckResult {
  valid: boolean;
  reason?: string;
}

export interface BatchResult {
  results: ValidationResult[];
  summary: {
    total: number;
    valid: number;
    invalid: number;
    uncertain: number;
  };
}

export interface EmailSuggestion {
  email: string;
  pattern: string;
  score: number;
  valid: boolean | null;
  reason?: string | null;
}

export interface SuggestEmailsResult {
  domain: string;
  person: { firstName: string; lastName: string };
  suggestions: EmailSuggestion[];
  catchAll: boolean | null;
  bestGuess: string | null;
}
