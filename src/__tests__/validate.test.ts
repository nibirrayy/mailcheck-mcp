import { describe, it, expect, vi, beforeEach } from "vitest";
import { validateEmail } from "../tools/validate-email.js";
import { validateEmails } from "../tools/validate-emails.js";

vi.mock("deep-email-validator", () => ({
  validate: vi.fn(),
}));

vi.mock("../lib/catch-all.js", () => ({
  checkCatchAll: vi.fn().mockResolvedValue(false),
}));

vi.mock("node:dns", () => ({
  default: {
    promises: {
      resolveMx: vi.fn().mockResolvedValue([
        { priority: 10, exchange: "mail.example.com" },
      ]),
    },
  },
}));

import { validate } from "deep-email-validator";

const mockValidate = vi.mocked(validate);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("validateEmail", () => {
  it("returns valid result with score for a good email", async () => {
    mockValidate.mockResolvedValue({
      valid: true,
      validators: {
        regex: { valid: true },
        typo: { valid: true },
        disposable: { valid: true },
        mx: { valid: true },
        smtp: { valid: true },
      },
    });

    const result = await validateEmail("user@company.com");

    expect(result.email).toBe("user@company.com");
    expect(result.valid).toBe(true);
    expect(result.reason).toBeNull();
    expect(result.score).toBe(100);
    expect(result.checks.format.valid).toBe(true);
    expect(result.checks.smtp.valid).toBe(true);
    expect(result.checks.catchAll.isCatchAll).toBe(false);
    expect(result.checks.role.isRole).toBe(false);
    expect(result.checks.free.isFree).toBe(false);
  });

  it("returns invalid result for bad format with score 0", async () => {
    mockValidate.mockResolvedValue({
      valid: false,
      reason: "regex",
      validators: {
        regex: { valid: false, reason: "invalid format" },
      },
    });

    const result = await validateEmail("not-an-email");

    expect(result.valid).toBe(false);
    expect(result.reason).toBe("regex");
    expect(result.score).toBe(0);
    expect(result.checks.format.valid).toBe(false);
  });

  it("returns invalid result for mailbox not found", async () => {
    mockValidate.mockResolvedValue({
      valid: false,
      reason: "smtp",
      validators: {
        regex: { valid: true },
        mx: { valid: true },
        smtp: { valid: false, reason: "Mailbox not found." },
      },
    });

    const result = await validateEmail("nobody@example.com");

    expect(result.valid).toBe(false);
    expect(result.reason).toBe("smtp");
    expect(result.checks.smtp.valid).toBe(false);
    expect(result.score).toBeLessThan(100);
  });

  it("detects role-based emails", async () => {
    mockValidate.mockResolvedValue({
      valid: true,
      validators: {
        regex: { valid: true },
        typo: { valid: true },
        disposable: { valid: true },
        mx: { valid: true },
        smtp: { valid: true },
      },
    });

    const result = await validateEmail("info@company.com");

    expect(result.checks.role.isRole).toBe(true);
    expect(result.checks.role.valid).toBe(true);
    expect(result.score).toBeLessThan(100);
  });

  it("detects free provider emails", async () => {
    mockValidate.mockResolvedValue({
      valid: true,
      validators: {
        regex: { valid: true },
        typo: { valid: true },
        disposable: { valid: true },
        mx: { valid: true },
        smtp: { valid: true },
      },
    });

    const result = await validateEmail("user@gmail.com");

    expect(result.checks.free.isFree).toBe(true);
    expect(result.checks.free.valid).toBe(true);
    expect(result.score).toBeLessThan(100);
  });

  it("detects disposable emails and applies score penalty", async () => {
    mockValidate.mockResolvedValue({
      valid: false,
      reason: "disposable",
      validators: {
        regex: { valid: true },
        typo: { valid: true },
        disposable: { valid: false, reason: "Disposable email" },
      },
    });

    const result = await validateEmail("user@guerrillamail.com");

    expect(result.checks.disposable.valid).toBe(false);
    expect(result.score).toBeLessThanOrEqual(70);
  });
});

describe("validateEmails", () => {
  it("validates a batch of emails with scores", async () => {
    mockValidate.mockResolvedValue({
      valid: true,
      validators: {
        regex: { valid: true },
        typo: { valid: true },
        disposable: { valid: true },
        mx: { valid: true },
        smtp: { valid: true },
      },
    });

    const result = await validateEmails(["a@company.com", "b@company.com"]);

    expect(result.results).toHaveLength(2);
    expect(result.summary.total).toBe(2);
    expect(result.summary.valid).toBe(2);
    expect(result.results[0].score).toBeDefined();
  });

  it("caps at 50 emails", async () => {
    const emails = Array.from({ length: 60 }, (_, i) => `user${i}@test.com`);

    mockValidate.mockResolvedValue({
      valid: true,
      validators: { regex: { valid: true } },
    });

    const result = await validateEmails(emails);

    expect(result.results).toHaveLength(50);
    expect(result.summary.total).toBe(50);
  }, 30000);
});
