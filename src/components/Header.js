import Link from "next/link";
import NavLinks from "./NavLinks";
import { getLeagues } from "@/lib/data";
import { getUser } from "@/lib/session";
import { can, ROLE_LABEL } from "@/lib/roles";
import { doSignIn, doSignOut } from "@/lib/actions";

export default async function Header() {
  const [leagues, user] = await Promise.all([getLeagues().catch(() => []), getUser()]);
  const name = user ? user.display_name || user.username : "";
  const r = user?.role;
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
              <div className="hd">{name}<div className="sub">{ROLE_LABEL[r] || "Plus member"}</div></div>
              <Link href="/plus">Ooferr Plus</Link>
              {can(r, "news") && <Link href="/admin?tab=news">Manage news</Link>}
              {can(r, "broadcasts") && <Link href="/admin?tab=broadcasts">Manage broadcasts</Link>}
              {can(r, "data") && <Link href="/admin?tab=leagues">Leagues &amp; data</Link>}
              {can(r, "owner") && <Link href="/owner">Owner hub</Link>}
              <form action={doSignOut}><button>Sign out</button></form>
            </>
          )}
        </div>
      </details>
    </header>
  );
}
