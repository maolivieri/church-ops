import { describe, expect, it } from "vitest";
import { addMinutes, canEdit, linkState, MAX_LINK_REQUESTS, mayRequestLink, normalizeEmail } from "@/domain/access";

const now = new Date("2026-12-20T10:00:00Z");

describe("access (R11)", () => {
  it("lets a signed-in leader edit and a visitor not", () => {
    expect(canEdit({ id: 1, email: "lider@example.test" })).toBe(true);
    expect(canEdit(null)).toBe(false);
    expect(canEdit(undefined)).toBe(false);
  });

  it("treats e-mails case- and space-insensitively", () => {
    expect(normalizeEmail("  Lider@Example.TEST ")).toBe("lider@example.test");
  });

  it("accepts a fresh link, refuses an expired or used one", () => {
    const expiresAt = addMinutes(now, 15);
    expect(linkState({ expiresAt, usedAt: null }, now)).toBe("ok");
    expect(linkState({ expiresAt, usedAt: null }, addMinutes(now, 15))).toBe("expired");
    expect(linkState({ expiresAt, usedAt: now }, now)).toBe("used");
  });

  it("stops sending links after too many requests", () => {
    expect(mayRequestLink(MAX_LINK_REQUESTS - 1)).toBe(true);
    expect(mayRequestLink(MAX_LINK_REQUESTS)).toBe(false);
  });
});
