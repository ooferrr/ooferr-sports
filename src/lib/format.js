const wanted = process.env.SITE_TIMEZONE || "UTC";
// If SITE_TIMEZONE is not a real time zone name, fall back to UTC instead of crashing the site.
const TZ = (() => { try { new Intl.DateTimeFormat("en-GB", { timeZone: wanted }); return wanted; } catch { return "UTC"; } })();

const valid = (d) => { if (!d) return null; const x = new Date(d); return Number.isNaN(x.getTime()) ? null : x; };
export const fmtDay = (d) => { const x = valid(d); return x ? new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(x) : "TBC"; };
export const fmtTime = (d) => { const x = valid(d); return x ? new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(x) : ""; };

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

export const fmtFullDay = (d) => { const x = valid(d); return x ? new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(x) : "Date to be confirmed"; };
export const fmtClock = (d) => { const x = valid(d); return x ? new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(x) : ""; };
export const TZ_LABEL = (() => { try { return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value ?? TZ; } catch { return TZ; } })();
// Black or white text, whichever reads better on this colour.
export const textOn = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return "#ffffff"; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150 ? "#0c1018" : "#ffffff"; };
export const safeColor = (c, fallback = "#2020cf") => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : fallback);
