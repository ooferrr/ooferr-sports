"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const NAV = [["/", "Home"], ["/fixtures", "Fixtures & Results"], ["/standings", "Standings"], ["/stats", "Stats"], ["/news", "News"], ["/plus", "Sports+"]];

// A pill of links with a highlight that slides to the chosen link (iOS style).
function Pill({ items, active, onPick, className, as: Tag = "div", label }) {
  const ref = useRef(null);
  const [box, setBox] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const measure = () => {
      const el = ref.current?.querySelector('[data-on="1"]');
      setBox(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
    };
    measure();
    const raf = requestAnimationFrame(() => setReady(true));
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", measure); };
  }, [active, items.length]);
  if (!items.length) return null;
  return (
    <Tag ref={ref} className={`pill ${className || ""}${box ? " measured" : ""}${ready ? " ready" : ""}`} aria-label={label}>
      <span className="ind" style={box ? { transform: `translateX(${box.x}px)`, width: box.w, opacity: 1 } : { opacity: 0 }} />
      {items.map(([href, text]) => (
        <Link key={href} href={href} data-on={active === href ? "1" : "0"} onClick={() => onPick(href)}>{text}</Link>
      ))}
    </Tag>
  );
}

export default function NavLinks({ leagues }) {
  const path = usePathname();
  const [pend, setPend] = useState(null);           // the link just tapped, so the highlight moves straight away
  useEffect(() => setPend(null), [path]);

  const lg = leagues.map((l) => [`/league/${l.slug}`, l.short_code]);
  const inPath = (h) => (h === "/" ? path === "/" : path === h || path.startsWith(h + "/"));
  const navReal = path.startsWith("/game") ? "/fixtures" : NAV.filter(([h]) => inPath(h)).map(([h]) => h).pop() ?? null;
  const lgReal = lg.find(([h]) => inPath(h))?.[0] ?? null;
  const pick = (items, real) => (pend ? (items.some(([h]) => h === pend) ? pend : null) : real);

  return (
    <div className="stack">
      <Pill className="comps" items={lg} active={pick(lg, lgReal)} onPick={setPend} label="Leagues" />
      <Pill as="nav" items={NAV} active={pick(NAV, navReal)} onPick={setPend} label="Main" />
    </div>
  );
}
