"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, TOOLS } from "@/lib/tools";

export default function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const exploreActive = TOOLS.some((t) => pathname.startsWith(t.route));

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <nav className="shrink-0 h-[59px] bg-surface-raised border-b border-surface-border flex items-center gap-7 px-7">
      <Link
        href="/"
        className="font-bold text-[16px] tracking-tight flex items-center gap-2"
      >
        <span
          className="w-5 h-5 rounded-md shrink-0"
          style={{ background: "linear-gradient(135deg,var(--accent),var(--accent-dark))" }}
        />
        Design Playground
      </Link>

      <div className="flex items-center gap-1 flex-wrap">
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
    </nav>
  );
}
