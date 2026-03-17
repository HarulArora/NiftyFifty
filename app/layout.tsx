import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nifty 50 Live Dashboard | NSE India",
  description: "Live real-time Nifty 50 stock market data dashboard. Prices, changes, volume, market cap for all 50 NSE constituents.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}