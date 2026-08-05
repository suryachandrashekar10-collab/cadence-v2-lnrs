"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [{ href: "/", label: "Intervention Queue" }, { href: "/connectors", label: "Connectors" }];

export function SideNav() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex md:w-60 shrink-0 flex-col bg-nav-bg text-nav-text">
      <div className="h-14 flex items-center gap-2 px-4 border-b border-white/10">
        <div className="h-6 w-6 rounded bg-accent flex items-center justify-center text-white text-[11px] font-bold">C</div>
        <span className="text-white text-sm font-semibold tracking-tight">Cadence</span>
      </div>

      <nav className="flex-1 py-3 px-2">
        {LINKS.map((link) => {
          const active = link.href === "/" ? pathname === "/" : pathname?.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className="relative flex items-center rounded px-3 py-2 mb-0.5 text-[13px] font-medium transition-colors"
              style={{
                background: active ? "var(--nav-active-bg)" : "transparent",
                color: active ? "var(--nav-text-active)" : "var(--nav-text)",
              }}
            >
              {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-accent" />}
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-4 py-3 border-t border-white/10">
        <Link href="/methodology" className="text-[11px] text-nav-text hover:text-white transition-colors">
          Methodology
        </Link>
        <div className="mt-1 text-[10px] text-nav-text/60 font-mono">R114096 · London Wall</div>
      </div>
    </aside>
  );
}
