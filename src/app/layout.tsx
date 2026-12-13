import type { Metadata } from "next";
import "@/design/theme.css";
import "@/styles/globals.css";
import Navbar from "@/components/layout/Navbar";
import { BRAND } from "@/design/brand";
import { fontVariables } from "@/design/fonts";
import { noFlashScript } from "@/design/theme";

export const metadata: Metadata = {
  title: `${BRAND.name} · ${BRAND.tagline}`,
  description: BRAND.description,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: noFlashScript }} />
      </head>
      <body className="antialiased font-sans">
        <div className="route-shell">
          <Navbar />
          <div className="route-content">{children}</div>
        </div>
      </body>
    </html>
  );
}
