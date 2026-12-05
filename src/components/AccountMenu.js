"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

// The account button and its menu, which opens and closes with a springy iOS-style animation.
export default function AccountMenu({ label, signedIn, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const down = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div className="acct" ref={ref}>
      <button className={"circ" + (signedIn ? " in" : "")} aria-label="Account menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{label}</button>
      <div className="menu" data-open={open ? "1" : "0"} onClick={(e) => { if (e.target.closest("a,button")) setOpen(false); }}>{children}</div>
    </div>
  );
}
