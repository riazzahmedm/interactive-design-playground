"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, TOOLS } from "@/lib/tools";
import { BRAND } from "@/design/brand";
import ThemeToggle from "@/design/ThemeToggle";

const mobileItem = (active: boolean) =>
  `px-3 py-2.5 rounded-lg text-sm font-medium text-left ${
    active ? "bg-accent-soft text-accent font-semibold" : "text-text-primary hover:bg-surface-overlay"
  }`;

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const exploreActive = TOOLS.some((t) => pathname.startsWith(t.route));

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  useEffect(() => {
    setOpen(false);
    setMenuOpen(false);
    setToolsOpen(false);
  }, [pathname]);

  return (
    <nav ref={navRef} className="relative shrink-0 h-[59px] bg-surface-raised border-b border-surface-border flex items-center gap-3 md:gap-7 px-4 md:px-7">
      <Link
        href="/"
        className="font-bold text-[16px] tracking-tight flex items-center gap-2 whitespace-nowrap"
      >
        <svg width="22" height="22" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
          <rect x="1" y="1" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="14" cy="14" r="9" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="14" cy="14" r="2.5" style={{ fill: "var(--accent)" }} />
        </svg>
        <span className="font-display font-extrabold">{BRAND.name}</span>
      </Link>

      <div className="hidden md:flex items-center gap-1">
        <Link
          href="/"
          className={`text-[13px] font-medium px-3 py-1.5 rounded-lg transition-colors ${
            pathname === "/"
              ? "bg-accent/35 text-text-primary font-bold"
              : "text-text-secondary hover:text-text-primary hover:bg-surface-overlay"
          }`}
        >
          Home
        </Link>

        <div className="relative" ref={wrapRef}>
          <button
            onClick={() => setOpen((v) => !v)}
            className={`text-[13px] font-medium px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
              exploreActive
                ? "bg-accent/35 text-text-primary font-bold"
                : "text-text-secondary hover:text-text-primary hover:bg-surface-overlay"
            }`}
          >
            Explore Tools{" "}
            <span
              className="text-[10px] transition-transform"
              style={{ transform: open ? "rotate(180deg)" : undefined }}
            >
              ▾
            </span>
          </button>
          {open && (
            <div className="absolute top-full left-0 mt-1.5 bg-surface-raised border border-surface-border rounded-xl shadow-2xl p-1.5 min-w-[210px] flex flex-col gap-0.5 z-50">
              {TOOLS.map((t) => {
                const active = pathname.startsWith(t.route);
                return (
                  <Link
                    key={t.route}
                    href={t.route}
                    className={`px-3 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap ${
                      active
                        ? "bg-accent-soft text-accent font-semibold"
                        : "text-text-primary hover:bg-surface-overlay"
                    }`}
                  >
                    {t.icon} {t.name}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {NAV_ITEMS.filter((i) => i.route !== "/").map((item) => {
          const active = pathname.startsWith(item.route);
          return (
            <Link
              key={item.route}
              href={item.route}
              className={`text-[13px] font-medium px-3 py-1.5 rounded-lg transition-colors ${
                active
                  ? "bg-accent/35 text-text-primary font-bold"
                  : "text-text-secondary hover:text-text-primary hover:bg-surface-overlay"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      <ThemeToggle className="ml-auto" />

      <button
        onClick={() => setMenuOpen((v) => !v)}
        aria-label="Menu"
        aria-expanded={menuOpen}
        className="md:hidden w-10 h-10 flex items-center justify-center rounded-lg text-xl text-text-primary hover:bg-surface-overlay"
      >
        {menuOpen ? "✕" : "☰"}
      </button>

      {menuOpen && (
        <div className="md:hidden absolute top-full inset-x-0 z-50 max-h-[calc(100dvh-59px)] overflow-y-auto bg-surface-raised border-b border-surface-border shadow-2xl p-2 flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
            const active = item.route === "/" ? pathname === "/" : pathname.startsWith(item.route);
            return (
              <Fragment key={item.route}>
                <Link href={item.route} onClick={() => setMenuOpen(false)} className={mobileItem(active)}>
                  {item.label}
                </Link>

                {item.route === "/" && (
                  <>
                    <button
                      // Stops the outside-click handler from seeing this tap.
                      onClick={(e) => {
                        e.stopPropagation();
                        setToolsOpen((v) => !v);
                      }}
                      aria-expanded={toolsOpen}
                      className={`${mobileItem(exploreActive)} flex items-center justify-between`}
                    >
                      Explore Tools
                      <span className="text-[10px]">{toolsOpen ? "▴" : "▾"}</span>
                    </button>
                    {toolsOpen && (
                      <div className="ml-3 pl-2 border-l border-surface-border flex flex-col gap-0.5">
                        {TOOLS.map((t) => (
                          <Link
                            key={t.route}
                            href={t.route}
                            onClick={() => setMenuOpen(false)}
                            className={mobileItem(pathname.startsWith(t.route))}
                          >
                            {t.icon} {t.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </Fragment>
            );
          })}
        </div>
      )}
    </nav>
  );
}
