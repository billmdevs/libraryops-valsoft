import { describe, expect, it } from "vitest";
import { can, normalizeRole, roleForEmail } from "@/lib/roles";

describe("role permissions", () => {
  it("keeps destructive operations admin-only", () => {
    expect(can("ADMIN", "deleteBooks")).toBe(true);
    expect(can("USER", "deleteBooks")).toBe(false);
  });

  it("allows users to borrow and return books without catalog-admin permissions", () => {
    expect(can("USER", "manageLoans")).toBe(true);
    expect(can("USER", "manageBooks")).toBe(false);
    expect(can("USER", "useAi")).toBe(false);
    expect(can("USER", "viewAudit")).toBe(false);
  });

  it("normalizes legacy roles to user", () => {
    expect(normalizeRole("SOMETHING_ELSE")).toBe("USER");
    expect(normalizeRole("LIBRARIAN")).toBe("USER");
    expect(normalizeRole("VIEWER")).toBe("USER");
    expect(roleForEmail("admin@libraryops.test")).toBe("ADMIN");
  });
});
