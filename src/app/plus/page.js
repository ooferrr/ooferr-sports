import { getBroadcasts } from "@/lib/data";
import { getUser } from "@/lib/session";
import { doSignIn } from "@/lib/actions";
import { BroadcastCard } from "@/components/ui";

export default async function Plus() {
  const [user, bc] = await Promise.all([getUser(), getBroadcasts()]);
  return (
    <div className="page">
      <section className="dk pl">
        <img src="/logo-plus-white.png" alt="Ooferr Sports Plus" />
        <p>Live shows, full replays and behind-the-scenes, free for every fan. {user ? `Signed in as ${user.display_name || user.username}.` : "Sign in with Roblox to watch."}</p>
        {!user && <form action={doSignIn}><button className="btn">Sign in with Roblox</button></form>}
      </section>
      <h2>All broadcasts</h2>
      <div className="grid">{bc.map((b) => <BroadcastCard key={b.id} b={b} locked={b.plus_only && !user} />)}{!bc.length && <p className="mu">Nothing published yet.</p>}</div>
    </div>
  );
}
