import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nifty 50 Live | NSE Market Dashboard",
  description: "Real-time Nifty 50 live stock market data dashboard — all 50 NSE stocks, indices, sector heatmap, gainers & losers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ background: "var(--bg)", minHeight: "100vh" }}>{children}</body>
    </html>
  );
}