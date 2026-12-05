import { describe, expect, it } from "vitest";
import { isValidEmail, normalizeEmail } from "./email";

describe("normalizeEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  Foo@Example.COM \n")).toBe("foo@example.com");
  });
});

describe("isValidEmail", () => {
  it("accepts normal addresses", () => {
    expect(isValidEmail("a@example.com")).toBe(true);
    expect(isValidEmail("first.last+tag@mail.example.com")).toBe(true);
    expect(isValidEmail("  a@example.com  ")).toBe(true);
  });

  it("rejects empty and missing parts", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("   ")).toBe(false);
    expect(isValidEmail("@example.com")).toBe(false);
    expect(isValidEmail("a@")).toBe(false);
  });

  it("rejects wrong number of @", () => {
    expect(isValidEmail("example.com")).toBe(false);
    expect(isValidEmail("a@b@example.com")).toBe(false);
  });

  it("rejects domains without a proper dot", () => {
    expect(isValidEmail("a@localhost")).toBe(false);
    expect(isValidEmail("a@.com")).toBe(false);
    expect(isValidEmail("a@example.")).toBe(false);
    expect(isValidEmail("a@example..com")).toBe(false);
  });

  it("rejects inner spaces", () => {
    expect(isValidEmail("a b@example.com")).toBe(false);
    expect(isValidEmail("a@exa mple.com")).toBe(false);
  });

  it("enforces the 254 character limit", () => {
    const ok = `${"a".repeat(64)}@${"b".repeat(185)}.com`;
    expect(ok.length).toBe(254);
    expect(isValidEmail(ok)).toBe(true);
    expect(isValidEmail(`a${ok}`)).toBe(false);
  });
});
