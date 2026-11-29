"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [["/", "Home"], ["/fixtures", "Fixtures & Results"], ["/standings", "Standings"], ["/stats", "Stats"], ["/news", "News"], ["/articles", "Articles"], ["/plus", "Plus"]];

export default function NavLinks({ leagues }) {
  const p = usePathname();
  const on = (h) => (h === "/" ? p === "/" : p === h || p.startsWith(h + "/"));
  return (
    <div className="stack">
      <div className="pill comps">
        {leagues.map((l) => (
          <Link key={l.slug} href={`/league/${l.slug}`} className={on(`/league/${l.slug}`) ? "on" : ""}>{l.short_code}</Link>
        ))}
      </div>
      <nav className="pill">
        {NAV.map(([h, t]) => (
          <Link key={h} href={h} className={on(h) ? "on" : ""}>{t}</Link>
        ))}
      </nav>
    </div>
  );
}
