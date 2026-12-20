import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Monopoly — Business Board Game",
  description:
    "An online Monopoly-style board game with five boards: classic businesses, Indian companies, global brands, countries and Indian states. Buy, trade, build and bankrupt your way to victory.",
  applicationName: "Monopoly",
};

export const viewport: Viewport = {
  themeColor: "#060b16",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
