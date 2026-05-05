export interface ValidationResult {
  email: string;
  valid: boolean;
  reason: string | null;
  checks: {
    format: CheckResult;
    typo: CheckResult;
    disposable: CheckResult;
    mx: CheckResult;
    smtp: CheckResult;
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
