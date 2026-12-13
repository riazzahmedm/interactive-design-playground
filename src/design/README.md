# Design system

All visual decisions live in `src/design/`. Nothing else should hard-code a colour, font or corner radius.

| To change… | Edit |
|---|---|
| a colour, in either theme | `theme.css` (`--c-*`, RGB channels) |
| add a theme | `theme.css`: add a `[data-theme="name"]` block with the same variables |
| the UI typeface | `fonts.ts` (swap the `next/font/google` import, keep the `--font-*` variable names) |
| corner roundness | `theme.css` → `--radius-unit` (`0px` = fully square) |
| hairline strength | `theme.css` → `--line-alpha` |
| product name | `brand.ts` |

Tailwind reads the same variables (`tailwind.config.ts`), so `bg-accent`, `text-text-secondary`, `border-surface-border`, `font-mono`, `rounded-lg` all follow the tokens, including opacity modifiers like `bg-accent/20`.

Plain CSS and inline styles use the aliases at the bottom of `theme.css`: `var(--accent)`, `var(--text)`, `var(--border)`, `var(--font-mono)`.

Theme is `data-theme` on `<html>`, set before first paint from `localStorage` (`dp-theme`) or the OS preference. `ThemeToggle` is in the navbar.

Live reference: `/design-system`.

Not themed on purpose: artboard artwork and export backgrounds (`#0a0a0a`) are document content, not UI.
