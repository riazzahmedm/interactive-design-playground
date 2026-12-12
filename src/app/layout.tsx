import type { Metadata } from "next";
import "@/styles/globals.css";
import Navbar from "@/components/layout/Navbar";

export const metadata: Metadata = {
  title: "Aetherform · Procedural Vector Studio",
  description:
    "Aetherform, an interactive design playground with a full typography playground, image playground, geometric shapes, grid systems, visual effects, colour tools, a 3D visualiser and an editable vector workspace.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">
        <div className="route-shell">
          <Navbar />
          <div className="route-content">{children}</div>
        </div>
      </body>
    </html>
  );
}
