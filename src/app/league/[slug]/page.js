import { notFound } from "next/navigation";
import { getLeague, getTable, getFixtures, getBroadcasts } from "@/lib/data";
import { getUser } from "@/lib/session";
import { Table, FixtureRows, BroadcastCard } from "@/components/ui";

export default async function LeaguePage({ params }) {
  const { slug } = await params;
  const l = await getLeague(slug);
  if (!l) notFound();
  const [table, fixtures, bc, user] = await Promise.all([getTable(l.id), getFixtures(l.id), getBroadcasts(), getUser()]);
  const mine = bc.filter((b) => b.league_id === l.id);
  return (
    <div className="page">
      <h1><span className="dot" style={{ background: l.color }} />{l.name}</h1>
      <p className="mu">{l.country}</p>
      <h2>Standings</h2><div className="card"><Table rows={table} color={l.color} /></div>
      <h2>Fixtures</h2><div className="card"><FixtureRows fixtures={fixtures} /></div>
      <h2>Broadcasts</h2>
      <div className="grid">{mine.map((b) => <BroadcastCard key={b.id} b={b} locked={b.plus_only && !user} />)}{!mine.length && <p className="mu">No broadcasts for this league yet.</p>}</div>
    </div>
  );
}
