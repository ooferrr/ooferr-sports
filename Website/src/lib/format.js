const TZ = process.env.SITE_TIMEZONE || "UTC";

export const fmtDay = (d) =>
  d ? new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(new Date(d)) : "TBC";
export const fmtTime = (d) =>
  d ? new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(d)) : "";

// Turns "2026-11-28T14:00" typed in the site time zone into a real UTC date.
export function zonedToUtc(local, tz = TZ) {
  const [d, t] = local.split("T");
  const [y, m, da] = d.split("-").map(Number);
  const [h, mi] = t.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, da, h, mi);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(guess)).map((x) => [x.type, x.value])
  );
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return new Date(guess - (asUtc - guess));
}

export function youtubeId(v) {
  const s = String(v || "").trim();
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|live\/)([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : null;
}
export const crestUrl = (p) =>
  p && process.env.SUPABASE_URL ? `${process.env.SUPABASE_URL}/storage/v1/object/public/crests/${p}` : null;
export function abbr(n) {
  const w = n.trim().split(/\s+/);
  return (w.length > 1 ? w.map((x) => x[0]).join("") : n.trim().slice(0, 3)).toUpperCase().slice(0, 4);
}
