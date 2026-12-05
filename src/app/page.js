import Link from "next/link";
import { getLeagues, getFixtures, getNews, getBroadcasts } from "@/lib/data";
import { getUser } from "@/lib/session";
import { MatchStrip, NewsShowcase, BroadcastCard, LeagueMark } from "@/components/ui";

export default async function Home() {
  const [leagues, fixtures, news, bc, user] = await Promise.all([getLeagues(), getFixtures(null, { upcoming: true }), getNews(5), getBroadcasts(), getUser()]);
  const live = bc.find((b) => b.is_live);
  return (
    <>
      <div className="dk">
        <section className="hero">
          <img className="ghost" src="/mark-white.png" alt="" />
          <h1>{live ? `Watch live: ${live.title}` : "Every match. Every moment."}</h1>
          <Link className="vm" href={live ? `/watch/${live.id}` : "/plus"}>{live ? "Watch now" : "Open Ooferr Sports+"} &raquo;</Link>
        </section>
        <div className="cta"><Link className="live" href="/fixtures">Today’s Live Scores &raquo;</Link></div>
        <MatchStrip fixtures={fixtures} broadcasts={bc} />
      </div>
      <div className="page">
        <h2>Latest news</h2>
        <NewsShowcase posts={news} />
        {news.length > 0 && <p><Link href="/news" className="mu">See all news &raquo;</Link></p>}
        <h2>Leagues</h2>
        <div className="grid">{leagues.map((l) => (
          <Link className="card" key={l.id} href={`/league/${l.slug}`}><h3><LeagueMark logo={l.logo_path} color={l.color} name={l.name} size={26} /> {l.name}</h3><div className="mu">{l.country}</div></Link>
        ))}</div>
        <h2>New on <span className="plus">Sports+</span></h2>
        <div className="grid">{bc.slice(0, 3).map((b) => <BroadcastCard key={b.id} b={b} locked={b.plus_only && !user} />)}{!bc.length && <p className="mu">No broadcasts yet.</p>}</div>
      </div>
    </>
  );
}
