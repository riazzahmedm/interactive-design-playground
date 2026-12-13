/**
 * UI FONTS — change the product's typeface in this one file.
 *
 * To swap: import another family from "next/font/google", keep the
 * `variable` names below (--font-bricolage / --font-dm-mono), and every
 * screen follows. If you rename a variable, update --font-display,
 * --font-sans and --font-mono in src/design/theme.css to match.
 *
 * (These are the interface fonts. The fonts users can pick inside the
 * Typography tool live separately in src/core/fonts.ts.)
 */
import { Bricolage_Grotesque, DM_Mono } from "next/font/google";

export const displayFont = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
  display: "swap",
});

export const monoFont = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

export const fontVariables = `${displayFont.variable} ${monoFont.variable}`;
