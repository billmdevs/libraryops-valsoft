import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Facebook from "next-auth/providers/facebook";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import Nodemailer from "next-auth/providers/nodemailer";
import { prisma } from "@/lib/db";
import { demoUsers, isAllowedOauthEmail, normalizeRole, roleForEmail } from "@/lib/roles";

const providers = [];

if (process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET) {
  providers.push(
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET
    })
  );
}

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET
    })
  );
}

if (process.env.AUTH_FACEBOOK_ID && process.env.AUTH_FACEBOOK_SECRET) {
  providers.push(
    Facebook({
      clientId: process.env.AUTH_FACEBOOK_ID,
      clientSecret: process.env.AUTH_FACEBOOK_SECRET
    })
  );
}

if (process.env.EMAIL_SERVER && process.env.EMAIL_FROM) {
  providers.push(
    Nodemailer({
      server: process.env.EMAIL_SERVER,
      from: process.env.EMAIL_FROM
    })
  );
}

if (process.env.DEMO_AUTH === "true") {
  providers.push(
    Credentials({
      name: "Demo account",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").toLowerCase();
        const password = String(credentials?.password ?? "");
        const demoUser = demoUsers.find((user) => user.email === email && user.password === password);

        if (!demoUser && process.env.DEMO_AUTH !== "true") return null;
        if (!demoUser) return null;

        return {
          id: demoUser.email,
          email: demoUser.email,
          name: demoUser.name,
          role: demoUser.role
        };
      }
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers,
  pages: {
    signIn: "/login"
  },
  session: {
    strategy: "jwt"
  },
  callbacks: {
    signIn({ user, account }) {
      if (["github", "google", "facebook", "nodemailer"].includes(account?.provider ?? "")) {
        return isAllowedOauthEmail(user.email);
      }

      return true;
    },
    jwt({ token, user }) {
      const email = user?.email ?? token.email;
      token.role = normalizeRole((user as { role?: string } | undefined)?.role ?? token.role ?? roleForEmail(email));
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.role = normalizeRole(String(token.role ?? "USER"));
      }
      return session;
    }
  }
});
