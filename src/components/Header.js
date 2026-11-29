import Link from "next/link";
import NavLinks from "./NavLinks";
import { getLeagues, getSettings } from "@/lib/data";
import { getUser } from "@/lib/session";
import { doSignIn, doSignOut } from "@/lib/actions";

export default async function Header() {
  const [leagues, user, settings] = await Promise.all([
    getLeagues().catch(() => []),
    getUser(),
    getSettings().catch(() => null),
  ]);
  const name = user ? user.display_name || user.username : "";
  return (
    <header>
      <Link className="mark" href="/" aria-label="Ooferr Sports home"><img src="/mark-blue.png" alt="" /></Link>
      <NavLinks leagues={leagues} />
      <details className="acct">
        <summary className={"circ" + (user ? " in" : "")} aria-label="Account menu">
          {user ? name[0]?.toUpperCase() : (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" /></svg>
          )}
        </summary>
        <div className="menu">
          {!user ? (
            <form action={doSignIn}><button>Sign in with Roblox</button></form>
          ) : (
            <>
              <div className="hd">{name}<div className="sub">{user.role === "owner" ? "Owner" : user.role === "admin" ? "Admin" : "Plus member"}</div></div>
              <Link href="/plus">Ooferr Plus</Link>
              {settings?.members_can_write && <Link href="/write">Write an article</Link>}
              {user.role !== "member" && (
                <>
                  <Link href="/admin?tab=broadcasts">Admin: broadcasts</Link>
                  <Link href="/admin?tab=news">Admin: news</Link>
                  <Link href="/admin?tab=articles">Admin: articles</Link>
                  <Link href="/admin?tab=leagues">Admin: leagues &amp; data</Link>
                </>
              )}
              {user.role === "owner" && <Link href="/owner">Owner hub</Link>}
              <form action={doSignOut}><button>Sign out</button></form>
            </>
          )}
        </div>
      </details>
    </header>
  );
}
