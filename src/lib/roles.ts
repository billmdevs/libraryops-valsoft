export const roles = ["ADMIN", "USER"] as const;

export type Role = (typeof roles)[number];

export const demoUsers = [
  { email: "admin@libraryops.test", name: "Avery Admin", role: "ADMIN" as const, password: "demo-pass" },
  { email: "user@libraryops.test", name: "Patron User", role: "USER" as const, password: "demo-pass" }
];

const permissions = {
  manageUsers: ["ADMIN"],
  deleteBooks: ["ADMIN"],
  manageBooks: ["ADMIN", "USER"],
  manageLoans: ["ADMIN", "USER"],
  useAi: ["ADMIN", "USER"],
  viewAudit: ["ADMIN"],
  viewCatalog: ["ADMIN", "USER"]
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof permissions;

export function normalizeRole(role?: string | null): Role {
  if (role === "LIBRARIAN" || role === "VIEWER") return "USER";
  return roles.includes(role as Role) ? (role as Role) : "USER";
}

export function can(role: string | null | undefined, permission: Permission) {
  return (permissions[permission] as readonly Role[]).includes(normalizeRole(role));
}

export function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "admin@libraryops.test")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function librarianEmails() {
  return (process.env.LIBRARIAN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function userEmails() {
  return (process.env.USER_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function viewerEmails() {
  return (process.env.VIEWER_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function allowedOauthEmails() {
  return [...adminEmails(), ...userEmails(), ...librarianEmails(), ...viewerEmails()];
}

export function allowedEmailDomains() {
  return (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

export function hasAllowedEmailDomain(email?: string | null) {
  if (!email || !email.includes("@")) return false;
  const domain = email.toLowerCase().split("@").pop();
  return Boolean(domain && allowedEmailDomains().includes(domain));
}

export function isAllowedOauthEmail(email?: string | null) {
  if (!email) return false;
  const allowed = allowedOauthEmails();
  return allowed.includes(email.toLowerCase()) || hasAllowedEmailDomain(email);
}

export function roleForEmail(email?: string | null): Role {
  if (!email) return "USER";
  const demoUser = demoUsers.find((user) => user.email === email.toLowerCase());
  if (demoUser) return demoUser.role;
  if (adminEmails().includes(email.toLowerCase())) return "ADMIN";
  if (userEmails().includes(email.toLowerCase())) return "USER";
  if (librarianEmails().includes(email.toLowerCase())) return "USER";
  if (viewerEmails().includes(email.toLowerCase())) return "USER";
  if (hasAllowedEmailDomain(email)) return "USER";
  return "USER";
}
