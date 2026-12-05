import { safeColor, textOn } from "@/lib/format";

// Colours the top menu with a league's colour while that league's pages are open.
export default function LeagueTheme({ color }) {
  const c = safeColor(color);
  return <style>{`:root{--accent:${c};--accent-fg:${textOn(c)}}`}</style>;
}
