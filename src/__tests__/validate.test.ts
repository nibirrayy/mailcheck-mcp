import { describe, it, expect, vi, beforeEach } from "vitest";
import { validateEmail } from "../tools/validate-email.js";
import { validateEmails } from "../tools/validate-emails.js";

vi.mock("deep-email-validator", () => ({
  validate: vi.fn(),
}));

import { validate } from "deep-email-validator";

const mockValidate = vi.mocked(validate);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("validateEmail", () => {
  it("returns valid result for a good email", async () => {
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

    expect(result.email).toBe("user@gmail.com");
    expect(result.valid).toBe(true);
    expect(result.reason).toBeNull();
    expect(result.checks.format.valid).toBe(true);
    expect(result.checks.smtp.valid).toBe(true);
  });

  it("returns invalid result for bad format", async () => {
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
    expect(result.checks.format.valid).toBe(false);
    expect(result.checks.format.reason).toBe("invalid format");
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
    expect(result.checks.smtp.reason).toBe("Mailbox not found.");
  });
});

describe("validateEmails", () => {
  it("validates a batch of emails", async () => {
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

    const result = await validateEmails(["a@test.com", "b@test.com"]);

    expect(result.results).toHaveLength(2);
    expect(result.summary.total).toBe(2);
    expect(result.summary.valid).toBe(2);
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
  });
});
