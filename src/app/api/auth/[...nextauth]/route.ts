import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db";
import { createCookie } from "@/server/auth";
import { config } from "@/server/config";

const handler = NextAuth({
  secret: config.auth.jwtSecret,
  providers: [GoogleProvider({
    clientId: config.auth.googleClientId,
    clientSecret: config.auth.googleClientSecret,
    checks: ["pkce", "state"],
  })],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google" || !profile?.email ||
          !("email_verified" in profile) || profile.email_verified !== true) return false;

      const googleId = account.providerAccountId;
      let user = await prisma.user.findUnique({ where: { googleId } });
      if (!user) {
        const email = profile.email.toLowerCase();
        // Linking a password account requires a separate authenticated flow.
        if (await prisma.user.findUnique({ where: { email } })) return false;
        const [firstName, ...rest] = (profile.name || email.split("@")[0]).trim().split(/\s+/);
        user = await prisma.user.upsert({
          where: { googleId },
          update: {},
          create: {
            googleId, email, emailVerifiedAt: new Date(), firstName: firstName.slice(0, 100),
            lastName: rest.join(" ").slice(0, 100), username: "user-" + randomUUID(),
            avatarUrl: profile.image ?? null, status: "ACTIVE",
          },
        });
      }
      if (user.deletedAt || user.status !== "ACTIVE") return false;
      // Complete OAuth with the same session cookie used by password login.
      await createCookie(user.id);
      return "/";
    },
  },
});

export { handler as GET, handler as POST };
