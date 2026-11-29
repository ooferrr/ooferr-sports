import NextAuth from "next-auth";
import Roblox from "next-auth/providers/roblox";
import { sql } from "@/lib/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Roblox],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ profile }) {
      const id = profile?.sub;
      if (!id) return false;
      // Create the person on first sign-in; on later sign-ins only refresh their names (never their role).
      await sql`insert into users (roblox_id, username, display_name)
        values (${id}::bigint, ${profile.preferred_username ?? ""}, ${profile.nickname ?? profile.name ?? null})
        on conflict (roblox_id) do update
          set username = excluded.username, display_name = excluded.display_name, last_seen_at = now()`;
      if (process.env.OWNER_ROBLOX_ID && String(id) === process.env.OWNER_ROBLOX_ID.trim()) {
        await sql`update users set role = 'owner' where roblox_id = ${id}::bigint`;
      }
      return true;
    },
    async jwt({ token, profile }) {
      if (profile?.sub) token.robloxId = profile.sub;
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.robloxId ?? token.sub;
      return session;
    },
  },
});
