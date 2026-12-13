"use client";

import { useEffect, useState } from "react";
import { THEME_KEY, type Theme } from "./theme";

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const t = document.documentElement.getAttribute("data-theme");
    setTheme(t === "dark" ? "dark" : "light");
  }, []);

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem(THEME_KEY, next); } catch {}
    setTheme(next);
  }

  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      className={`inline-flex items-center gap-2 h-9 px-3 border border-text-primary/40 hover:border-text-primary text-[12px] font-mono text-text-primary transition-colors rounded ${className}`}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <circle cx="7" cy="7" r="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 1A6 6 0 0 1 7 13Z" fill="currentColor" />
      </svg>
      <span className="hidden sm:inline">{theme === null ? "Theme" : dark ? "Light" : "Dark"}</span>
    </button>
  );
}
