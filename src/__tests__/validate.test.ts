import { describe, it, expect, vi, beforeEach } from "vitest";
import { validateEmail } from "../tools/validate-email.js";
import { validateEmails } from "../tools/validate-emails.js";
import { getNicknames } from "../lib/nicknames.js";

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
  it("returns valid result with score 100 for a good corporate email", async () => {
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

    const result = await validateEmail("john.doe@company.com");

    expect(result.valid).toBe(true);
    expect(result.score).toBe(100);
    expect(result.checks.catchAll.isCatchAll).toBe(false);
    expect(result.checks.role.isRole).toBe(false);
    expect(result.checks.free.isFree).toBe(false);
  });

  it("returns score 0 for bad format", async () => {
    mockValidate.mockResolvedValue({
      valid: false,
      reason: "regex",
      validators: {
        regex: { valid: false, reason: "invalid format" },
      },
    });

    const result = await validateEmail("not-an-email");

    expect(result.valid).toBe(false);
    expect(result.score).toBe(0);
  });

  it("detects role-based emails with score penalty", async () => {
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
    expect(result.score).toBe(95);
  });

  it("detects free provider emails with score penalty", async () => {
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
    expect(result.score).toBe(95);
  });

  it("applies multiple penalties", async () => {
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

    const result = await validateEmail("info@gmail.com");

    expect(result.checks.role.isRole).toBe(true);
    expect(result.checks.free.isFree).toBe(true);
    expect(result.score).toBe(90);
  });

  it("detects disposable with score penalty", async () => {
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
  it("validates a batch with scores", async () => {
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
  }, 30000);
});

describe("nicknames", () => {
  it("returns original name when no nicknames", () => {
    const result = getNicknames("Sarah");
    expect(result).toEqual(["sarah"]);
  });

  it("returns nicknames for known names", () => {
    const result = getNicknames("William");
    expect(result).toContain("william");
    expect(result).toContain("bill");
    expect(result).toContain("will");
  });

  it("handles lowercase", () => {
    const result = getNicknames("robert");
    expect(result).toContain("rob");
    expect(result).toContain("bob");
  });
});
