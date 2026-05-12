import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { can, type Permission, roleForEmail } from "@/lib/roles";

export async function currentSession() {
  return auth();
}

export async function requirePermission(permission: Permission) {
  const session = await auth();
  const role = session?.user?.role;

  if (!session?.user?.email || !can(role, permission)) {
    throw new Error("You do not have permission to perform this action.");
  }

  const user = await prisma.user.upsert({
    where: { email: session.user.email },
    update: {
      name: session.user.name ?? session.user.email,
      role: role ?? roleForEmail(session.user.email)
    },
    create: {
      email: session.user.email,
      name: session.user.name ?? session.user.email,
      role: role ?? roleForEmail(session.user.email)
    }
  });

  return { session, user };
}

export async function requireSignedIn() {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error("Sign in required.");
  }
  return session;
}
