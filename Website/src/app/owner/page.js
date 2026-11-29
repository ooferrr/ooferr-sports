import { requireRole } from "@/lib/session";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { grantAdmin, removeStaff, saveSettings } from "@/lib/actions";
import { fmtDay, fmtTime } from "@/lib/format";

export default async function Owner() {
  await requireRole("owner");
  const [s, [c], staff, logs] = await Promise.all([
    getSettings(),
    sql`select (select count(*) from leagues) as leagues, (select count(*) from teams) as clubs, (select count(*) from broadcasts) as broadcasts,
               (select count(*) from posts) as posts, (select count(*) from posts where status = 'pending') as pending, (select count(*) from users) as people`,
    sql`select roblox_id::text as id, username, display_name, role from users where role <> 'member' order by role desc, username`,
    sql`select a.action, a.target, a.created_at, u.username from audit_log a left join users u on u.roblox_id = a.actor_id order by a.created_at desc limit 15`,
  ]);
  const stat = [["Leagues", c.leagues], ["Clubs", c.clubs], ["Broadcasts", c.broadcasts], ["News and articles", c.posts], ["Awaiting review", c.pending], ["People", c.people]];
  return (
    <div className="page"><h1>Owner hub</h1>
      <div className="grid">{stat.map(([n, v]) => <div className="card" key={n}><div className="mu">{n}</div><h3>{String(v)}</h3></div>)}</div>
      <h2>Staff and roles</h2>
      <div className="card">
        {staff.map((x) => (
          <div className="fx" key={x.id}><span><b>{x.display_name || x.username}</b> <span className="mu">Roblox ID {x.id} · {x.role}</span></span>
            {x.role === "admin" && <form action={removeStaff}><input type="hidden" name="roblox_id" value={x.id} /><button className="btn sm del">Remove admin</button></form>}</div>
        ))}
        <form action={grantAdmin} className="row"><input name="roblox_id" placeholder="Roblox user ID" inputMode="numeric" required /><input name="username" placeholder="Roblox username" required /><button className="btn">Make admin</button></form>
      </div>
      <h2>Site settings</h2>
      <form action={saveSettings} className="card">
        <label><input type="checkbox" name="members_can_write" defaultChecked={s?.members_can_write} /> Let members write articles</label><br />
        <label><input type="checkbox" name="review_articles" defaultChecked={s?.review_articles} /> Review member articles before they publish</label>
        <div className="row"><button className="btn">Save settings</button></div>
      </form>
      <h2>Recent activity</h2>
      <div className="card">{logs.map((l, i) => <div className="fx" key={i}><span>{l.username || "Someone"} · {l.action} {l.target && <span className="mu">{String(l.target).slice(0, 40)}</span>}</span><span className="mu">{fmtDay(l.created_at)} {fmtTime(l.created_at)}</span></div>)}{!logs.length && <p className="mu">Nothing yet.</p>}</div>
    </div>
  );
}
