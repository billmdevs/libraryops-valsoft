import { describe, expect, it, vi } from "vitest";

describe("oauth allowlist", () => {
  it("allows only configured OAuth emails and maps roles", async () => {
    vi.resetModules();
    vi.stubEnv("ADMIN_EMAILS", "owner@example.com");
    vi.stubEnv("USER_EMAILS", "user@example.com");
    vi.stubEnv("LIBRARIAN_EMAILS", "legacy-lib@example.com");
    vi.stubEnv("VIEWER_EMAILS", "legacy-viewer@example.com");
    vi.stubEnv("ALLOWED_EMAIL_DOMAINS", "valsoftcorp.com");

    const { hasAllowedEmailDomain, isAllowedOauthEmail, roleForEmail } = await import("@/lib/roles");

    expect(isAllowedOauthEmail("owner@example.com")).toBe(true);
    expect(isAllowedOauthEmail("outsider@example.com")).toBe(false);
    expect(isAllowedOauthEmail("p.simpson@valsoftcorp.com")).toBe(true);
    expect(hasAllowedEmailDomain("someone@valsoftcorp.com")).toBe(true);
    expect(roleForEmail("owner@example.com")).toBe("ADMIN");
    expect(roleForEmail("user@example.com")).toBe("USER");
    expect(roleForEmail("legacy-lib@example.com")).toBe("USER");
    expect(roleForEmail("legacy-viewer@example.com")).toBe("USER");
    expect(roleForEmail("p.simpson@valsoftcorp.com")).toBe("USER");

    vi.unstubAllEnvs();
  });
});
