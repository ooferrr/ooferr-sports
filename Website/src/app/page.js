import Link from "next/link";
import { getLeagues, getFixtures, getPosts, getBroadcasts } from "@/lib/data";
import { getUser } from "@/lib/session";
import { MatchStrip, PostCard, BroadcastCard } from "@/components/ui";

export default async function Home() {
  const [leagues, fixtures, news, bc, user] = await Promise.all([getLeagues(), getFixtures(null, { upcoming: true }), getPosts("news", 3), getBroadcasts(), getUser()]);
  const live = bc.find((b) => b.is_live);
  return (
    <>
      <div className="dk">
        <section className="hero">
          <img className="ghost" src="/mark-white.png" alt="" />
          <h1>{live ? `Watch live: ${live.title}` : "Every match. Every moment."}</h1>
          <Link className="vm" href={live ? `/watch/${live.id}` : "/plus"}>{live ? "Watch now" : "Open Ooferr Plus"} &raquo;</Link>
        </section>
        <div className="cta"><Link className="live" href="/fixtures">Today’s Live Scores &raquo;</Link></div>
        <MatchStrip fixtures={fixtures} broadcasts={bc} />
      </div>
      <div className="page">
        <h2>Leagues</h2>
        <div className="grid">{leagues.map((l) => (
          <Link className="card" key={l.id} href={`/league/${l.slug}`}><h3><span className="dot" style={{ background: l.color }} />{l.name}</h3><div className="mu">{l.country}</div></Link>
        ))}</div>
        <h2>Latest news</h2>
        <div className="grid">{news.map((p) => <PostCard key={p.id} p={p} />)}{!news.length && <p className="mu">No news yet.</p>}</div>
        <h2>New on <span className="plus">Plus</span></h2>
        <div className="grid">{bc.slice(0, 3).map((b) => <BroadcastCard key={b.id} b={b} locked={b.plus_only && !user} />)}{!bc.length && <p className="mu">No broadcasts yet.</p>}</div>
      </div>
    </>
  );
}
