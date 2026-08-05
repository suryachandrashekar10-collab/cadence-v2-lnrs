"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  {
    href: "/",
    label: "Intervention Queue",
    icon: (
      <path d="M2 4h12M2 8h12M2 12h8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    ),
  },
  {
    href: "/about",
    label: "About",
    icon: <path d="M8 5.5v.01M8 8v3.5M2 8a6 6 0 1 1 12 0A6 6 0 0 1 2 8Z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />,
  },
  {
    href: "/connectors",
    label: "Connectors",
    icon: (
      <>
        <circle cx="4" cy="8" r="2.3" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="12" cy="8" r="2.3" stroke="currentColor" strokeWidth="1.4" />
        <path d="M6.3 8h3.4" stroke="currentColor" strokeWidth="1.4" />
      </>
    ),
  },
];

export function SideNav() {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`hidden md:flex shrink-0 flex-col bg-nav-bg text-nav-text transition-[width] duration-150 ${
        collapsed ? "w-[56px]" : "w-60"
      }`}
    >
      <div className={`h-14 flex items-center gap-2 border-b border-white/10 ${collapsed ? "justify-center px-0" : "px-4"}`}>
        <div className="h-6 w-6 shrink-0 rounded bg-accent flex items-center justify-center text-white text-[11px] font-bold">C</div>
        {!collapsed && <span className="text-white text-sm font-semibold tracking-tight">Cadence</span>}
      </div>

      <nav className="flex-1 py-3 px-2">
        {LINKS.map((link) => {
          const active = link.href === "/" ? pathname === "/" : pathname?.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              title={collapsed ? link.label : undefined}
              className={`relative flex items-center gap-2.5 rounded px-3 py-2 mb-0.5 text-[13px] font-medium transition-colors ${
                collapsed ? "justify-center px-0" : ""
              }`}
              style={{
                background: active ? "var(--nav-active-bg)" : "transparent",
                color: active ? "var(--nav-text-active)" : "var(--nav-text)",
              }}
            >
              {active && !collapsed && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-accent" />}
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0">
                {link.icon}
              </svg>
              {!collapsed && link.label}
            </Link>
          );
        })}
      </nav>

      <div className={`py-3 border-t border-white/10 ${collapsed ? "px-0 flex justify-center" : "px-4"}`}>
        <button
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex items-center gap-2 text-[11px] text-nav-text hover:text-white transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className={`shrink-0 transition-transform ${collapsed ? "rotate-180" : ""}`}>
            <path d="M10 3L5 8l5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {!collapsed && "Collapse"}
        </button>
        {!collapsed && (
          <>
            <Link href="/methodology" className="block mt-2.5 text-[11px] text-nav-text hover:text-white transition-colors">
              Methodology
            </Link>
            <div className="mt-1 text-[10px] text-nav-text/60 font-mono">R114096 · London Wall</div>
          </>
        )}
      </div>
    </aside>
  );
}
