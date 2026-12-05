import { requirePerm } from "@/lib/session";
import { sql } from "@/lib/db";
import { setStaffRole, removeStaff } from "@/lib/actions";
import { ROLE_LABEL } from "@/lib/roles";
import { fmtDay, fmtTime } from "@/lib/format";

const CHOICES = [["news", "News"], ["broadcaster", "Broadcaster"], ["head", "Head"]];
const RoleSelect = ({ value }) => (
  <select name="role" defaultValue={value}>{CHOICES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
);

export default async function Owner() {
  await requirePerm("owner");
  const [[c], staff, logs] = await Promise.all([
    sql`select (select count(*) from leagues) as leagues, (select count(*) from teams) as clubs, (select count(*) from broadcasts) as broadcasts,
               (select count(*) from posts where type = 'news') as news, (select count(*) from users) as people`,
    sql`select roblox_id::text as id, username, display_name, role from users where role <> 'member' order by role desc, username`,
    sql`select a.action, a.target, a.created_at, u.username from audit_log a left join users u on u.roblox_id = a.actor_id order by a.created_at desc limit 15`,
  ]);
  const stat = [["Leagues", c.leagues], ["Clubs", c.clubs], ["Broadcasts", c.broadcasts], ["News posts", c.news], ["People", c.people]];
  return (
    <div className="page"><h1>Owner hub</h1>
      <div className="grid">{stat.map(([n, v]) => <div className="card" key={n}><div className="mu">{n}</div><h3>{String(v)}</h3></div>)}</div>
      <h2>Roles</h2>
      <div className="card">
        <p className="mu" style={{ marginTop: 0 }}><b>News</b> can post and delete news. <b>Broadcaster</b> can add and remove Sports+ broadcasts. <b>Head</b> can do both, and also manage leagues, fixtures, standings, crests and spreadsheet imports. Only you have the Owner hub.</p>
      </div>
      <h2>Staff</h2>
      <div className="card">
        {staff.map((x) => (
          <div className="fx" key={x.id}>
            <span><b>{x.display_name || x.username}</b> <span className="mu">Roblox ID {x.id} · {ROLE_LABEL[x.role]}</span></span>
            {x.role !== "owner" && (
              <span className="row" style={{ margin: 0 }}>
                <form action={setStaffRole} className="row" style={{ margin: 0 }}>
                  <input type="hidden" name="roblox_id" value={x.id} /><input type="hidden" name="username" value={x.username} />
                  <RoleSelect value={x.role === "admin" ? "head" : x.role} /><button className="btn sm">Change</button></form>
                <form action={removeStaff}><input type="hidden" name="roblox_id" value={x.id} /><button className="btn sm del">Remove</button></form>
              </span>
            )}
          </div>
        ))}
        <form action={setStaffRole} className="row"><input name="roblox_id" placeholder="Roblox user ID" inputMode="numeric" required /><input name="username" placeholder="Roblox username" required />
          <RoleSelect value="news" /><button className="btn">Add staff</button></form>
      </div>
      <h2>Recent activity</h2>
      <div className="card">{logs.map((l, i) => <div className="fx" key={i}><span>{l.username || "Someone"} · {l.action} {l.target && <span className="mu">{String(l.target).slice(0, 160)}</span>}</span><span className="mu">{fmtDay(l.created_at)} {fmtTime(l.created_at)}</span></div>)}{!logs.length && <p className="mu">Nothing yet.</p>}</div>
    </div>
  );
}
