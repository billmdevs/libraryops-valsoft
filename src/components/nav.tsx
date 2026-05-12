import Link from "next/link";
import { BookOpen, Bot, Gauge, LibraryBig, LogOut, ScrollText, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { logoutAction } from "@/app/actions";
import { can } from "@/lib/roles";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: Gauge, permission: "viewCatalog" },
  { href: "/catalog", label: "Catalog", icon: LibraryBig, permission: "viewCatalog" },
  { href: "/circulation", label: "Circulation", icon: BookOpen, permission: "manageLoans" },
  { href: "/ai", label: "AI", icon: Bot, permission: "useAi" },
  { href: "/admin/audit", label: "Audit", icon: ScrollText, permission: "viewAudit" }
] as const;

export async function Nav() {
  const session = await auth();
  const role = session?.user?.role ?? null;
  const isSignedIn = Boolean(session?.user?.email);

  return (
    <aside className="sidebar">
      <Link href="/dashboard" className="brand">
        <span className="brand-mark">
          <ShieldCheck size={20} />
        </span>
        <span>
          <strong>LibraryOps</strong>
          <small>Valsoft technical test</small>
        </span>
      </Link>

      {isSignedIn ? (
        <nav className="nav-links">
          {links
            .filter((link) => can(role, link.permission))
            .map((link) => {
              const Icon = link.icon;
              return (
                <Link key={link.href} href={link.href}>
                  <Icon size={18} />
                  {link.label}
                </Link>
              );
            })}
        </nav>
      ) : null}

      <div className="user-card">
        {isSignedIn ? (
          <>
            <span>{session?.user?.name ?? session?.user?.email}</span>
            <strong>{role}</strong>
            <form action={logoutAction}>
              <button className="ghost-button" type="submit">
                <LogOut size={16} />
                Sign out
              </button>
            </form>
          </>
        ) : (
          <>
            <span>Not signed in</span>
            <strong>SECURE ACCESS</strong>
          </>
        )}
      </div>
    </aside>
  );
}
