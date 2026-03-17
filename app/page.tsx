"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
} from "recharts";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Stock {
  symbol: string;
  name: string;
  sector: string;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  prevClose: number | null;
  volume: number | null;
  avgVolume: number | null;
  marketCap: number | null;
  pe: number | null;
  weekHigh52: number | null;
  weekLow52: number | null;
}

interface IndexData {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
}

interface MarketData {
  advances: number;
  declines: number;
  unchanged: number;
}

interface ApiResponse {
  indices: { "^NSEI": IndexData; "^NSEBANK": IndexData };
  stocks: Stock[];
  market: MarketData;
  fetchedAt: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmt = (v: number | null, decimals = 2) =>
  v == null ? "—" : v.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

const fmtVol = (v: number | null) => {
  if (v == null) return "—";
  if (v >= 1e7) return (v / 1e7).toFixed(2) + " Cr";
  if (v >= 1e5) return (v / 1e5).toFixed(2) + " L";
  return v.toLocaleString("en-IN");
};

const fmtCap = (v: number | null) => {
  if (v == null) return "—";
  const cr = v / 1e7;
  if (cr >= 1e5) return "₹" + (cr / 1e5).toFixed(2) + " L Cr";
  if (cr >= 1e3) return "₹" + (cr / 1e3).toFixed(2) + " T Cr";
  return "₹" + cr.toFixed(0) + " Cr";
};

const isMarketOpen = () => {
  const now = new Date();
  const ist = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const day = ist.getDay();
  if (day === 0 || day === 6) return false;
  const h = ist.getHours(), m = ist.getMinutes();
  const mins = h * 60 + m;
  return mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30;
};

const getISTTime = () =>
  new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit" });

const getISTDate = () =>
  new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric" });

// ─── Sparkline ───────────────────────────────────────────────────────────────

function Spark({ change, color }: { change: number | null; color: string }) {
  const data = Array.from({ length: 20 }, (_, i) => ({
    v: 100 + (change ?? 0) * (i / 20) + (Math.random() - 0.5) * Math.abs(change ?? 1) * 0.3,
  }));
  return (
    <ResponsiveContainer width="100%" height={32}>
      <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
        <defs>
          <linearGradient id={"sg" + color.replace(/[^a-z0-9]/gi, "")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} fill={"url(#sg" + color.replace(/[^a-z0-9]/gi, "") + ")"} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// ─── Index Card ───────────────────────────────────────────────────────────────

function IndexCard({ label, data }: { label: string; data: IndexData | undefined }) {
  const up = (data?.change ?? 0) >= 0;
  const color = up ? "var(--green)" : "var(--red)";
  return (
    <div className="glow-card rounded-xl p-5" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
      <div className="flex justify-between items-start mb-3">
        <div>
          <p className="text-xs font-semibold tracking-widest uppercase" style={{ color: "var(--text-muted)" }}>{label}</p>
          <p className="font-mono text-2xl font-bold mt-1" style={{ color: "var(--text)" }}>
            {data ? fmt(data.price, 2) : "—"}
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-sm font-bold" style={{ color }}>
            {data ? (up ? "+" : "") + fmt(data.change, 2) : "—"}
          </p>
          <p className="font-mono text-xs mt-0.5" style={{ color }}>
            {data ? (up ? "▲ " : "▼ ") + Math.abs(data.changePercent).toFixed(2) + "%" : "—"}
          </p>
        </div>
      </div>
      <Spark change={data?.changePercent ?? 0} color={color} />
      <div className="flex justify-between mt-3 text-xs" style={{ color: "var(--text-muted)" }}>
        <span>O: <span className="font-mono" style={{ color: "var(--text-dim)" }}>{fmt(data?.open ?? null)}</span></span>
        <span>H: <span className="font-mono" style={{ color: "var(--green)" }}>{fmt(data?.high ?? null)}</span></span>
        <span>L: <span className="font-mono" style={{ color: "var(--red)" }}>{fmt(data?.low ?? null)}</span></span>
        <span>PC: <span className="font-mono" style={{ color: "var(--text-dim)" }}>{fmt(data?.prevClose ?? null)}</span></span>
      </div>
    </div>
  );
}

// ─── Market Breadth ───────────────────────────────────────────────────────────

function BreadthBar({ market }: { market: MarketData | undefined }) {
  const total = (market?.advances ?? 0) + (market?.declines ?? 0) + (market?.unchanged ?? 0) || 50;
  const aPct = ((market?.advances ?? 0) / total) * 100;
  const dPct = ((market?.declines ?? 0) / total) * 100;
  const uPct = ((market?.unchanged ?? 0) / total) * 100;
  return (
    <div className="glow-card rounded-xl p-5" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
      <p className="text-xs font-semibold tracking-widest uppercase mb-4" style={{ color: "var(--text-muted)" }}>Market Breadth</p>
      <div className="flex gap-4 mb-4">
        <div className="flex-1 text-center">
          <p className="font-mono text-xl font-bold" style={{ color: "var(--green)" }}>{market?.advances ?? "—"}</p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Advances</p>
        </div>
        <div className="flex-1 text-center border-x" style={{ borderColor: "var(--border)" }}>
          <p className="font-mono text-xl font-bold" style={{ color: "var(--text-muted)" }}>{market?.unchanged ?? "—"}</p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Unchanged</p>
        </div>
        <div className="flex-1 text-center">
          <p className="font-mono text-xl font-bold" style={{ color: "var(--red)" }}>{market?.declines ?? "—"}</p>
          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Declines</p>
        </div>
      </div>
      <div className="h-2 rounded-full overflow-hidden flex" style={{ background: "var(--border)" }}>
        <div style={{ width: `${aPct}%`, background: "var(--green)" }} className="transition-all duration-500" />
        <div style={{ width: `${uPct}%`, background: "var(--text-muted)" }} className="transition-all duration-500" />
        <div style={{ width: `${dPct}%`, background: "var(--red)" }} className="transition-all duration-500" />
      </div>
    </div>
  );
}

// ─── Stock Row ────────────────────────────────────────────────────────────────

function StockRow({ stock, rank }: { stock: Stock; rank: number }) {
  const up = (stock.change ?? 0) >= 0;
  const color = up ? "var(--green)" : "var(--red)";
  const bg = up ? "rgba(0, 230, 118, 0.06)" : "rgba(255, 61, 113, 0.06)";
  const rangePct =
    stock.price && stock.weekLow52 && stock.weekHigh52
      ? ((stock.price - stock.weekLow52) / (stock.weekHigh52 - stock.weekLow52)) * 100
      : null;
  return (
    <tr className="table-row" style={{ borderBottom: "1px solid var(--border)", transition: "background 0.15s" }}>
      <td className="px-4 py-3 text-xs font-mono" style={{ color: "var(--text-muted)", width: 36 }}>{rank}</td>
      <td className="px-2 py-3" style={{ minWidth: 200 }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0" style={{ background: bg, color, border: `1px solid ${color}22` }}>
            {stock.symbol.slice(0, 2)}
          </div>
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--text)" }}>{stock.symbol}</p>
            <p className="text-xs truncate" style={{ color: "var(--text-muted)", maxWidth: 140 }}>{stock.name}</p>
          </div>
        </div>
      </td>
      <td className="px-2 py-3"><span className="sector-badge">{stock.sector}</span></td>
      <td className="px-4 py-3 text-right font-mono font-bold text-sm" style={{ color: "var(--text)" }}>₹{fmt(stock.price)}</td>
      <td className="px-4 py-3 text-right font-mono text-sm" style={{ color }}>{stock.change != null ? (up ? "+" : "") + fmt(stock.change) : "—"}</td>
      <td className="px-4 py-3 text-right" style={{ minWidth: 80 }}>
        <span className="font-mono text-xs font-bold px-2 py-1 rounded" style={{ background: bg, color, border: `1px solid ${color}30` }}>
          {stock.changePercent != null ? (up ? "▲" : "▼") + " " + Math.abs(stock.changePercent).toFixed(2) + "%" : "—"}
        </span>
      </td>
      <td className="px-4 py-3 text-right text-xs font-mono" style={{ color: "var(--text-dim)" }}>{fmtVol(stock.volume)}</td>
      <td className="px-4 py-3 text-right text-xs font-mono" style={{ color: "var(--text-dim)" }}>{fmtCap(stock.marketCap)}</td>
      <td className="px-4 py-3 text-right text-xs font-mono" style={{ color: "var(--text-dim)" }}>{stock.pe ? stock.pe.toFixed(1) : "—"}</td>
      <td className="px-4 py-3" style={{ minWidth: 120 }}>
        {rangePct != null ? (
          <div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--border2)" }}>
              <div style={{ width: `${rangePct}%`, background: "var(--accent)", borderRadius: "999px", height: "100%", transition: "width 0.5s" }} />
            </div>
            <div className="flex justify-between mt-0.5">
              <span style={{ color: "var(--text-muted)", fontSize: 9 }} className="font-mono">{fmt(stock.weekLow52)}</span>
              <span style={{ color: "var(--text-muted)", fontSize: 9 }} className="font-mono">{fmt(stock.weekHigh52)}</span>
            </div>
          </div>
        ) : <span style={{ color: "var(--text-muted)" }}>—</span>}
      </td>
      <td className="px-2 py-3" style={{ width: 80 }}>
        <Spark change={stock.changePercent ?? 0} color={color} />
      </td>
    </tr>
  );
}

// ─── Ticker Tape ─────────────────────────────────────────────────────────────

function TickerTape({ stocks }: { stocks: Stock[] }) {
  const items = stocks.filter((s) => s.price != null).slice(0, 25);
  const doubled = [...items, ...items];
  return (
    <div className="overflow-hidden" style={{ background: "var(--surface2)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
      <div className="ticker-inner py-2">
        {doubled.map((s, i) => {
          const up = (s.change ?? 0) >= 0;
          return (
            <span key={i} className="flex items-center gap-2 px-6 flex-shrink-0">
              <span className="font-semibold text-xs" style={{ color: "var(--text)" }}>{s.symbol}</span>
              <span className="font-mono text-xs" style={{ color: "var(--text-dim)" }}>₹{fmt(s.price)}</span>
              <span className="font-mono text-xs font-bold" style={{ color: up ? "var(--green)" : "var(--red)" }}>
                {up ? "▲" : "▼"} {Math.abs(s.changePercent ?? 0).toFixed(2)}%
              </span>
              <span style={{ color: "var(--border2)" }}>·</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

// ─── Sector Heatmap ───────────────────────────────────────────────────────────

function SectorHeatmap({ stocks }: { stocks: Stock[] }) {
  const sectorMap: Record<string, number[]> = {};
  for (const s of stocks) {
    if (!sectorMap[s.sector]) sectorMap[s.sector] = [];
    if (s.changePercent != null) sectorMap[s.sector].push(s.changePercent);
  }
  const sectors = Object.entries(sectorMap).map(([name, changes]) => ({
    name,
    avg: changes.length ? changes.reduce((a, b) => a + b, 0) / changes.length : 0,
  })).sort((a, b) => b.avg - a.avg);

  const getColor = (v: number) => {
    if (v >= 2) return { bg: "rgba(0,230,118,0.25)", border: "rgba(0,230,118,0.5)", text: "var(--green)" };
    if (v >= 0.5) return { bg: "rgba(0,230,118,0.12)", border: "rgba(0,230,118,0.25)", text: "var(--green)" };
    if (v >= 0) return { bg: "rgba(0,230,118,0.05)", border: "rgba(0,230,118,0.1)", text: "rgba(0,230,118,0.7)" };
    if (v >= -0.5) return { bg: "rgba(255,61,113,0.05)", border: "rgba(255,61,113,0.1)", text: "rgba(255,61,113,0.7)" };
    if (v >= -2) return { bg: "rgba(255,61,113,0.12)", border: "rgba(255,61,113,0.25)", text: "var(--red)" };
    return { bg: "rgba(255,61,113,0.25)", border: "rgba(255,61,113,0.5)", text: "var(--red)" };
  };

  return (
    <div className="glow-card rounded-xl p-5" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
      <p className="text-xs font-semibold tracking-widest uppercase mb-4" style={{ color: "var(--text-muted)" }}>Sector Performance</p>
      <div className="flex flex-wrap gap-2">
        {sectors.map((s) => {
          const c = getColor(s.avg);
          return (
            <div key={s.name} className="rounded-lg px-3 py-2 flex flex-col items-center" style={{ background: c.bg, border: `1px solid ${c.border}`, minWidth: 80 }}>
              <span className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{s.name}</span>
              <span className="font-mono text-sm font-bold mt-0.5" style={{ color: c.text }}>
                {s.avg >= 0 ? "+" : ""}{s.avg.toFixed(2)}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Top Movers ───────────────────────────────────────────────────────────────

function TopMovers({ stocks }: { stocks: Stock[] }) {
  const valid = stocks.filter((s) => s.changePercent != null);
  const gainers = [...valid].sort((a, b) => (b.changePercent ?? 0) - (a.changePercent ?? 0)).slice(0, 5);
  const losers = [...valid].sort((a, b) => (a.changePercent ?? 0) - (b.changePercent ?? 0)).slice(0, 5);

  const MoverList = ({ items, color }: { items: Stock[]; color: string }) => (
    <div className="space-y-3">
      {items.map((s) => (
        <div key={s.symbol} className="flex items-center justify-between">
          <div>
            <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>{s.symbol}</span>
            <span className="text-xs ml-2" style={{ color: "var(--text-muted)" }}>{s.sector}</span>
          </div>
          <div className="text-right">
            <span className="font-mono text-xs font-bold" style={{ color }}>
              {(s.changePercent ?? 0) >= 0 ? "+" : ""}{(s.changePercent ?? 0).toFixed(2)}%
            </span>
            <span className="font-mono text-xs ml-2" style={{ color: "var(--text-dim)" }}>₹{fmt(s.price)}</span>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="glow-card rounded-xl p-5" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
        <p className="text-xs font-semibold tracking-widest uppercase mb-4" style={{ color: "var(--text-muted)" }}>🚀 Top Gainers</p>
        <MoverList items={gainers} color="var(--green)" />
      </div>
      <div className="glow-card rounded-xl p-5" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
        <p className="text-xs font-semibold tracking-widest uppercase mb-4" style={{ color: "var(--text-muted)" }}>📉 Top Losers</p>
        <MoverList items={losers} color="var(--red)" />
      </div>
    </div>
  );
}

// ─── Volume Leaders ───────────────────────────────────────────────────────────

function VolumeBar({ stocks }: { stocks: Stock[] }) {
  const topVol = [...stocks].filter((s) => s.volume != null).sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0)).slice(0, 8);
  const max = topVol[0]?.volume ?? 1;
  return (
    <div className="glow-card rounded-xl p-5" style={{ background: "var(--surface2)", border: "1px solid var(--border)" }}>
      <p className="text-xs font-semibold tracking-widest uppercase mb-4" style={{ color: "var(--text-muted)" }}>Volume Leaders</p>
      <div className="space-y-2.5">
        {topVol.map((s) => {
          const pct = ((s.volume ?? 0) / max) * 100;
          const up = (s.change ?? 0) >= 0;
          return (
            <div key={s.symbol}>
              <div className="flex justify-between mb-1">
                <span className="text-xs font-semibold" style={{ color: "var(--text)" }}>{s.symbol}</span>
                <span className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>{fmtVol(s.volume)}</span>
              </div>
              <div className="h-1 rounded-full overflow-hidden" style={{ background: "var(--border2)" }}>
                <div style={{ width: `${pct}%`, background: up ? "var(--green-dim)" : "var(--red-dim)", height: "100%", transition: "width 0.5s" }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

type SortKey = "symbol" | "price" | "change" | "changePercent" | "volume" | "marketCap" | "pe";

export default function Dashboard() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<string>("");
  const [clock, setClock] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("changePercent");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState("All");
  const [view, setView] = useState<"table" | "cards">("table");
  const [countdown, setCountdown] = useState(60);
  const cdRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/nifty");
      if (!res.ok) throw new Error("API error " + res.status);
      const json: ApiResponse = await res.json();
      setData(json);
      setLastUpdate(getISTTime());
      setError(null);
      setCountdown(60);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const dataInt = setInterval(fetchData, 60000);
    const clockInt = setInterval(() => setClock(getISTTime()), 1000);
    cdRef.current = setInterval(() => setCountdown((c) => (c > 0 ? c - 1 : 60)), 1000);
    return () => { clearInterval(dataInt); clearInterval(clockInt); if (cdRef.current) clearInterval(cdRef.current); };
  }, [fetchData]);

  const marketOpen = isMarketOpen();
  const stocks = data?.stocks ?? [];
  const sectors = ["All", ...Array.from(new Set(stocks.map((s) => s.sector))).sort()];

  const filtered = stocks
    .filter((s) => {
      if (search && !s.symbol.toLowerCase().includes(search.toLowerCase()) && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (sectorFilter !== "All" && s.sector !== sectorFilter) return false;
      return true;
    })
    .sort((a, b) => {
      const av = a[sortKey] ?? (sortKey === "symbol" ? "" : 0);
      const bv = b[sortKey] ?? (sortKey === "symbol" ? "" : 0);
      if (typeof av === "string") return sortDir === "asc" ? av.localeCompare(bv as string) : (bv as string).localeCompare(av);
      return sortDir === "asc" ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("desc"); }
  };

  const ColH = ({ k, label, cls = "" }: { k: SortKey; label: string; cls?: string }) => (
    <th
      className={`px-4 py-3 text-xs font-semibold tracking-wider cursor-pointer select-none ${cls}`}
      style={{ color: sortKey === k ? "var(--accent)" : "var(--text-muted)", background: "var(--bg)" }}
      onClick={() => handleSort(k)}
    >
      {label}{sortKey === k ? (sortDir === "desc" ? " ↓" : " ↑") : ""}
    </th>
  );

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)" }}>
      {/* Header */}
      <header style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}>
        <div className="max-w-screen-2xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xl font-bold" style={{ color: "var(--accent)" }}>NIFTY</span>
                <span className="font-mono text-xl font-bold" style={{ color: "var(--text)" }}>50</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded" style={{
                  background: marketOpen ? "rgba(0,230,118,0.12)" : "rgba(255,61,113,0.1)",
                  color: marketOpen ? "var(--green)" : "var(--red)",
                  border: `1px solid ${marketOpen ? "rgba(0,230,118,0.3)" : "rgba(255,61,113,0.2)"}`,
                }}>
                  <span className="live-dot inline-block w-1.5 h-1.5 rounded-full mr-1.5" style={{ background: marketOpen ? "var(--green)" : "var(--red)", verticalAlign: "middle" }} />
                  {marketOpen ? "LIVE" : "CLOSED"}
                </span>
              </div>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>NSE India · Live Market Dashboard</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right hidden md:block">
              <p className="font-mono text-sm font-bold" style={{ color: "var(--accent)" }}>{clock} IST</p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>{getISTDate()}</p>
            </div>
            <div className="text-right hidden md:block">
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>Last update</p>
              <p className="font-mono text-xs" style={{ color: "var(--text-dim)" }}>{lastUpdate || "—"}</p>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono font-bold" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--accent)" }}>
                {countdown}s
              </div>
              <button onClick={fetchData} className="px-3 py-1.5 rounded-lg text-xs font-semibold" style={{ background: "rgba(0,212,255,0.1)", border: "1px solid rgba(0,212,255,0.2)", color: "var(--accent)" }}>
                ↻ Refresh
              </button>
            </div>
          </div>
        </div>
      </header>

      {stocks.length > 0 && <TickerTape stocks={stocks} />}

      <main className="max-w-screen-2xl mx-auto px-6 py-6">
        {loading && (
          <div className="flex flex-col items-center justify-center py-32 gap-4">
            <div className="w-12 h-12 rounded-full border-2 animate-spin" style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }} />
            <p className="font-mono text-sm" style={{ color: "var(--text-muted)" }}>Fetching live market data from NSE...</p>
          </div>
        )}
        {error && !loading && (
          <div className="text-center py-20">
            <p className="text-lg font-bold mb-2" style={{ color: "var(--red)" }}>Failed to load market data</p>
            <p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>{error}</p>
            <button onClick={fetchData} className="px-4 py-2 rounded-lg text-sm" style={{ background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text)" }}>
              Try Again
            </button>
          </div>
        )}
        {data && !loading && (
          <div className="fade-in space-y-6">
            {/* Index Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <IndexCard label="NIFTY 50" data={data.indices["^NSEI"]} />
              <IndexCard label="BANK NIFTY" data={data.indices["^NSEBANK"]} />
              <BreadthBar market={data.market} />
            </div>

            {/* Top Movers */}
            <TopMovers stocks={stocks} />

            {/* Sector & Volume */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2"><SectorHeatmap stocks={stocks} /></div>
              <VolumeBar stocks={stocks} />
            </div>

            {/* All Stocks */}
            <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--border)" }}>
              <div className="flex flex-wrap items-center gap-3 px-5 py-4" style={{ background: "var(--surface2)", borderBottom: "1px solid var(--border)" }}>
                <div className="flex-1">
                  <p className="text-sm font-bold" style={{ color: "var(--text)" }}>All Stocks</p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>{filtered.length} of {stocks.length} companies</p>
                </div>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search symbol or name..."
                  className="px-3 py-1.5 rounded-lg text-sm w-48"
                  style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", outline: "none" }}
                />
                <select value={sectorFilter} onChange={(e) => setSectorFilter(e.target.value)} className="px-3 py-1.5 rounded-lg text-sm"
                  style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", outline: "none" }}>
                  {sectors.map((s) => <option key={s}>{s}</option>)}
                </select>
                <div className="flex gap-1">
                  {(["table", "cards"] as const).map((v) => (
                    <button key={v} onClick={() => setView(v)} className="px-3 py-1.5 text-xs rounded-lg capitalize font-medium" style={{
                      background: view === v ? "rgba(0,212,255,0.15)" : "var(--bg)",
                      border: `1px solid ${view === v ? "rgba(0,212,255,0.4)" : "var(--border)"}`,
                      color: view === v ? "var(--accent)" : "var(--text-muted)",
                    }}>{v}</button>
                  ))}
                </div>
              </div>

              {view === "table" && (
                <div className="overflow-x-auto" style={{ background: "var(--surface)" }}>
                  <table className="w-full" style={{ borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ borderBottom: "2px solid var(--border)" }}>
                        <th className="px-4 py-3 text-xs text-left" style={{ color: "var(--text-muted)", background: "var(--bg)", width: 36 }}>#</th>
                        <ColH k="symbol" label="Company" cls="text-left" />
                        <th className="px-2 py-3 text-xs text-left" style={{ color: "var(--text-muted)", background: "var(--bg)" }}>Sector</th>
                        <ColH k="price" label="LTP" cls="text-right" />
                        <ColH k="change" label="Chng" cls="text-right" />
                        <ColH k="changePercent" label="% Chng" cls="text-right" />
                        <ColH k="volume" label="Volume" cls="text-right" />
                        <ColH k="marketCap" label="Mkt Cap" cls="text-right" />
                        <ColH k="pe" label="P/E" cls="text-right" />
                        <th className="px-4 py-3 text-xs" style={{ color: "var(--text-muted)", background: "var(--bg)", minWidth: 120 }}>52W Range</th>
                        <th className="px-2 py-3 text-xs" style={{ color: "var(--text-muted)", background: "var(--bg)", width: 80 }}>Trend</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((s, i) => <StockRow key={s.symbol} stock={s} rank={i + 1} />)}
                    </tbody>
                  </table>
                </div>
              )}

              {view === "cards" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-px" style={{ background: "var(--border)" }}>
                  {filtered.map((s) => {
                    const up = (s.change ?? 0) >= 0;
                    const color = up ? "var(--green)" : "var(--red)";
                    const bg = up ? "rgba(0,230,118,0.06)" : "rgba(255,61,113,0.06)";
                    return (
                      <div key={s.symbol} className="p-4" style={{ background: "var(--surface)" }}>
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            <p className="font-bold text-sm" style={{ color: "var(--text)" }}>{s.symbol}</p>
                            <p className="text-xs truncate" style={{ color: "var(--text-muted)", maxWidth: 130 }}>{s.name}</p>
                          </div>
                          <span className="text-xs font-bold px-2 py-0.5 rounded" style={{ background: bg, color, border: `1px solid ${color}30` }}>
                            {up ? "▲" : "▼"} {Math.abs(s.changePercent ?? 0).toFixed(2)}%
                          </span>
                        </div>
                        <p className="font-mono text-lg font-bold mb-1" style={{ color: "var(--text)" }}>₹{fmt(s.price)}</p>
                        <p className="font-mono text-xs mb-2" style={{ color }}>{up ? "+" : ""}{fmt(s.change)}</p>
                        <Spark change={s.changePercent ?? 0} color={color} />
                        <div className="flex justify-between mt-2 text-xs" style={{ color: "var(--text-muted)" }}>
                          <span>Vol: {fmtVol(s.volume)}</span>
                          <span className="sector-badge">{s.sector}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <p className="text-center text-xs pb-4" style={{ color: "var(--text-muted)" }}>
              Data sourced from Yahoo Finance · Auto-refreshes every 60 seconds · For informational purposes only · Not financial advice
            </p>
          </div>
        )}
      </main>
    </div>
  );
}