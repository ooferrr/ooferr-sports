import { notFound } from "next/navigation";
import { getLeague, getTable, getFixtures, getBroadcasts } from "@/lib/data";
import { getUser } from "@/lib/session";
import { safeColor } from "@/lib/format";
import { Table, FixtureGroups, BroadcastCard, LeagueMark } from "@/components/ui";
import LeagueTheme from "@/components/LeagueTheme";

export default async function LeaguePage({ params }) {
  const { slug } = await params;
  const l = await getLeague(slug);
  if (!l) notFound();
  const [table, fixtures, bc, user] = await Promise.all([getTable(l.id), getFixtures(l.id), getBroadcasts(), getUser()]);
  const upcoming = fixtures.filter((f) => f.status !== "finished"), results = fixtures.filter((f) => f.status === "finished").reverse();
  const mine = bc.filter((b) => b.league_id === l.id);
  return (
    <>
      <LeagueTheme color={l.color} />
      <section className="dk lg-hero" style={{ "--ac": safeColor(l.color) }}>
        <span className="flare r" aria-hidden="true" />
        <div className="lg-in"><LeagueMark logo={l.logo_path} color={l.color} name={l.name} size={72} /><div><h1>{l.name}</h1><p className="mu">{l.country}</p></div></div>
      </section>
      <div className="page">
        <h2 style={{ marginTop: 0 }}>Standings</h2><div className="card"><Table rows={table} color={l.color} /></div>
        <h2>Upcoming</h2><FixtureGroups fixtures={upcoming} broadcasts={bc} />
        {results.length > 0 && <><h2>Results</h2><FixtureGroups fixtures={results} broadcasts={bc} /></>}
        <h2>Broadcasts</h2>
        <div className="grid">{mine.map((b) => <BroadcastCard key={b.id} b={b} locked={b.plus_only && !user} />)}{!mine.length && <p className="mu">No broadcasts for this league yet.</p>}</div>
      </div>
    </>
  );
}
