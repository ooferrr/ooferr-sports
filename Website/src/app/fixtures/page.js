import { getLeagues, getFixtures } from "@/lib/data";
import { FixtureRows } from "@/components/ui";

export default async function Fixtures() {
  const [leagues, all] = await Promise.all([getLeagues(), getFixtures()]);
  return (
    <div className="page"><h1>Fixtures &amp; Results</h1>
      {leagues.map((l) => (<div key={l.id}><h2>{l.name}</h2><div className="card"><FixtureRows fixtures={all.filter((f) => f.league_id === l.id)} /></div></div>))}
    </div>
  );
}
