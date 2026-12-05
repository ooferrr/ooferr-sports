import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { sql } from "@/lib/db";
import { can } from "@/lib/roles";

// The signed-in person (with their role from the database), or null.
export async function getUser() {
  try {
    const s = await auth();
    const id = s?.user?.id;
    if (!id) return null;
    const rows = await sql`select roblox_id::text as id, username, display_name, role from users where roblox_id = ${id}::bigint`;
    return rows[0] ? { ...rows[0], image: s.user?.image ?? null } : null;
  } catch {
    return null;
  }
}
export async function requireUser() {
  const u = await getUser();
  if (!u) redirect("/api/auth/signin");
  return u;
}
export async function requirePerm(perm) {
  const u = await getUser();
  if (!u) redirect("/api/auth/signin");
  if (!can(u.role, perm)) redirect("/");
  return u;
}
