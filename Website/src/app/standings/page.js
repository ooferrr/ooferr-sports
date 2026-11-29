import { getLeagues, getTable } from "@/lib/data";
import { Table } from "@/components/ui";

export default async function Standings() {
  const leagues = await getLeagues();
  const tables = await Promise.all(leagues.map((l) => getTable(l.id)));
  return (
    <div className="page"><h1>Standings</h1>
      {leagues.map((l, i) => (<div key={l.id}><h2>{l.name}</h2><div className="card"><Table rows={tables[i]} color={l.color} /></div></div>))}
    </div>
  );
}
