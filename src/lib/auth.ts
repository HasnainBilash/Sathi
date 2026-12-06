import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import type { AppKycStatus, AppUserRole } from "@/types/next-auth";

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: (credentials.email as string).trim().toLowerCase() },
        });

        if (!user || user.bannedAt) return null;

        const passwordMatch = await bcrypt.compare(
          credentials.password as string,
          user.passwordHash
        );

        if (!passwordMatch) return null;

        return {
          id: user.id,
          name: user.fullName,
          email: user.email,
          role: user.role as AppUserRole,
          kycStatus: user.kycStatus as AppKycStatus,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.kycStatus = user.kycStatus;
      } else if (token.id) {
        // Refresh role & kycStatus from DB so approvals reflect immediately
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, kycStatus: true, bannedAt: true },
        });
        if (dbUser && !dbUser.bannedAt) {
          token.role = dbUser.role as AppUserRole;
          token.kycStatus = dbUser.kycStatus as AppKycStatus;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as AppUserRole) ?? "user";
        session.user.kycStatus = (token.kycStatus as AppKycStatus) ?? "unverified";
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
});
