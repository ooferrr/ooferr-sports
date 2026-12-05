import Link from "next/link";
import { getLeagues, getFixtures, getBroadcasts } from "@/lib/data";
import { TZ_LABEL } from "@/lib/format";
import { FixtureGroups, LeagueMark } from "@/components/ui";

export default async function Fixtures() {
  const [leagues, all, bc] = await Promise.all([getLeagues(), getFixtures(), getBroadcasts()]);
  return (
    <div className="page"><h1>Fixtures &amp; Results</h1>
      <p className="mu">Kick-off times are shown in {TZ_LABEL}. Open a game for its table, stats and recent form.</p>
      {leagues.map((l) => {
        const mine = all.filter((f) => f.league_id === l.id);
        const upcoming = mine.filter((f) => f.status !== "finished"), results = mine.filter((f) => f.status === "finished").reverse();
        return (
          <section key={l.id}>
            <h2><Link href={`/league/${l.slug}`} className="lh"><LeagueMark logo={l.logo_path} color={l.color} name={l.name} size={28} /> {l.name}</Link></h2>
            {!mine.length && <p className="mu">No games yet.</p>}
            {upcoming.length > 0 && <><h3 className="sub">Upcoming</h3><FixtureGroups fixtures={upcoming} broadcasts={bc} /></>}
            {results.length > 0 && <><h3 className="sub">Results</h3><FixtureGroups fixtures={results} broadcasts={bc} /></>}
          </section>
        );
      })}
    </div>
  );
}
