"use client";

import { useEffect, useState, useCallback, useRef } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Stock {
  symbol: string; name: string; sector: string;
  price: number | null; change: number | null; changePercent: number | null;
  open: number | null; high: number | null; low: number | null;
  prevClose: number | null; volume: number | null;
  weekHigh52: number | null; weekLow52: number | null;
  marketCap: number | null; pe: number | null;
}
interface IndexData {
  price: number; change: number; changePercent: number;
  open: number; high: number; low: number; prevClose: number;
}
interface MarketSummary { advances: number; declines: number; unchanged: number; }
interface ApiResponse {
  indices: { "^NSEI": IndexData | null; "^NSEBANK": IndexData | null };
  stocks: Stock[]; market: MarketSummary; fetchedAt: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const n = (v: number | null, d = 2) =>
  v == null ? "—" : v.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });

const vol = (v: number | null) => {
  if (v == null) return "—";
  if (v >= 1e7) return (v / 1e7).toFixed(2) + " Cr";
  if (v >= 1e5) return (v / 1e5).toFixed(2) + " L";
  return v.toLocaleString("en-IN");
};

const getIST = () =>
  new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit" });

const getISTDate = () =>
  new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" });

const isOpen = () => {
  const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const d = ist.getDay(), h = ist.getHours(), m = ist.getMinutes();
  if (d === 0 || d === 6) return false;
  const mins = h * 60 + m;
  return mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30;
};

const colorOf = (v: number | null) =>
  v == null ? "var(--text-dim)" : v > 0 ? "var(--green)" : v < 0 ? "var(--red)" : "var(--text-dim)";

type SortKey = keyof Stock;

// ── Mini Sparkline (CSS only, no lib) ─────────────────────────────────────────
function Spark({ pct }: { pct: number | null }) {
  const up = (pct ?? 0) >= 0;
  const pts = Array.from({ length: 12 }, (_, i) => {
    const trend = (pct ?? 0) * (i / 11);
    const noise = (Math.random() - 0.5) * Math.abs(pct ?? 1) * 0.4;
    return 20 - ((trend + noise) / Math.max(Math.abs(pct ?? 1), 0.1)) * 8;
  });
  const xs = pts.map((_, i) => (i / 11) * 60);
  const path = pts.map((y, i) => `${i === 0 ? "M" : "L"}${xs[i].toFixed(1)},${y.toFixed(1)}`).join(" ");
  const fillPath = `${path} L60,20 L0,20 Z`;
  return (
    <svg width="60" height="20" viewBox="0 0 60 20" style={{ display: "block" }}>
      <defs>
        <linearGradient id={`sp${up ? "g" : "r"}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={up ? "var(--green)" : "var(--red)"} stopOpacity="0.3" />
          <stop offset="100%" stopColor={up ? "var(--green)" : "var(--red)"} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={fillPath} fill={`url(#sp${up ? "g" : "r"})`} />
      <path d={path} fill="none" stroke={up ? "var(--green)" : "var(--red)"} strokeWidth="1.5" />
    </svg>
  );
}

// ── Index Hero Card ───────────────────────────────────────────────────────────
function IndexCard({ label, sub, data }: { label: string; sub: string; data: IndexData | null }) {
  const up = (data?.change ?? 0) >= 0;
  const c = colorOf(data?.change ?? null);
  return (
    <div className="card" style={{ padding: "16px 20px", flex: 1, minWidth: 220 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
        <div>
          <div className="slabel">{sub}</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "var(--text)", fontFamily: "var(--mono)", marginTop: 2 }}>
            {label}
          </div>
        </div>
        <div className={`pill ${up ? "pill-g" : "pill-r"}`}>
          {up ? "▲" : "▼"} {data ? Math.abs(data.changePercent).toFixed(2) + "%" : "—"}
        </div>
      </div>
      <div style={{ fontFamily: "var(--mono)", fontSize: 26, fontWeight: 700, color: "var(--text)", lineHeight: 1, marginBottom: 4 }}>
        {data ? n(data.price) : <span style={{ color: "var(--text-muted)" }}>—</span>}
      </div>
      <div style={{ fontFamily: "var(--mono)", fontSize: 13, color: c, marginBottom: 12 }}>
        {data ? `${up ? "+" : ""}${n(data.change)}` : "—"}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 16px" }}>
        {[
          ["Open", data?.open ?? null],
          ["Prev Close", data?.prevClose ?? null],
          ["High", data?.high ?? null],
          ["Low", data?.low ?? null],
        ].map(([label, val]) => (
          <div key={label as string}>
            <div className="slabel" style={{ fontSize: 9, marginBottom: 1 }}>{label as string}</div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-dim)" }}>
              {n(val as number | null)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Market Breadth Card ───────────────────────────────────────────────────────
function BreadthCard({ market }: { market: MarketSummary | undefined }) {
  const total = (market?.advances ?? 0) + (market?.declines ?? 0) + (market?.unchanged ?? 0) || 50;
  const gPct = ((market?.advances ?? 0) / total) * 100;
  const rPct = ((market?.declines ?? 0) / total) * 100;
  return (
    <div className="card" style={{ padding: "16px 20px", flex: 1, minWidth: 200 }}>
      <div className="slabel" style={{ marginBottom: 12 }}>Market Breadth · Nifty 50</div>
      <div style={{ display: "flex", gap: 12, marginBottom: 14 }}>
        <div style={{ flex: 1, textAlign: "center" }}>
          <div style={{ fontFamily: "var(--mono)", fontSize: 22, fontWeight: 700, color: "var(--green)" }}>{market?.advances ?? "—"}</div>
          <div className="slabel" style={{ color: "var(--green)", marginTop: 2 }}>Advancing</div>
        </div>
        <div style={{ flex: 1, textAlign: "center", borderLeft: "1px solid var(--border)", borderRight: "1px solid var(--border)" }}>
          <div style={{ fontFamily: "var(--mono)", fontSize: 22, fontWeight: 700, color: "var(--gold)" }}>{market?.unchanged ?? "—"}</div>
          <div className="slabel" style={{ color: "var(--gold)", marginTop: 2 }}>Unchanged</div>
        </div>
        <div style={{ flex: 1, textAlign: "center" }}>
          <div style={{ fontFamily: "var(--mono)", fontSize: 22, fontWeight: 700, color: "var(--red)" }}>{market?.declines ?? "—"}</div>
          <div className="slabel" style={{ color: "var(--red)", marginTop: 2 }}>Declining</div>
        </div>
      </div>
      <div style={{ height: 6, background: "var(--border)", borderRadius: 3, overflow: "hidden", display: "flex" }}>
        <div style={{ width: `${gPct}%`, background: "var(--green)", transition: "width 0.5s" }} />
        <div style={{ width: `${100 - gPct - rPct}%`, background: "var(--gold)", opacity: 0.6, transition: "width 0.5s" }} />
        <div style={{ width: `${rPct}%`, background: "var(--red)", transition: "width 0.5s" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
        <span style={{ fontSize: 10, color: "var(--green)" }}>{gPct.toFixed(0)}%</span>
        <span style={{ fontSize: 10, color: "var(--red)" }}>{rPct.toFixed(0)}%</span>
      </div>
    </div>
  );
}

// ── Mover Row ─────────────────────────────────────────────────────────────────
function MoverRow({ stock, rank }: { stock: Stock; rank: number }) {
  const up = (stock.change ?? 0) >= 0;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "5px 0", borderBottom: "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ color: "var(--text-muted)", fontFamily: "var(--mono)", fontSize: 10, width: 14 }}>{rank}</span>
        <div
          style={{ width: 28, height: 28, borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center",
            background: up ? "var(--green-bg)" : "var(--red-bg)", border: `1px solid ${up ? "var(--green-border)" : "var(--red-border)"}`,
            fontSize: 9, fontWeight: 700, color: up ? "var(--green)" : "var(--red)" }}
        >
          {stock.symbol.slice(0, 3)}
        </div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text)" }}>{stock.symbol}</div>
          <div style={{ fontSize: 10, color: "var(--text-muted)" }}>{stock.sector}</div>
        </div>
      </div>
      <div style={{ textAlign: "right" }}>
        <div style={{ fontFamily: "var(--mono)", fontSize: 12, fontWeight: 600, color: "var(--text)" }}>₹{n(stock.price)}</div>
        <div className={`pill ${up ? "pill-g" : "pill-r"}`} style={{ fontSize: 10, padding: "1px 5px" }}>
          {up ? "+" : ""}{n(stock.changePercent)}%
        </div>
      </div>
    </div>
  );
}

// ── Sector Heatmap ────────────────────────────────────────────────────────────
function SectorMap({ stocks }: { stocks: Stock[] }) {
  const map: Record<string, number[]> = {};
  for (const s of stocks) {
    if (s.changePercent != null) {
      if (!map[s.sector]) map[s.sector] = [];
      map[s.sector].push(s.changePercent);
    }
  }
  const sectors = Object.entries(map)
    .map(([name, vals]) => ({ name, avg: vals.reduce((a, b) => a + b, 0) / vals.length, count: vals.length }))
    .sort((a, b) => b.avg - a.avg);

  const bg = (v: number) => {
    if (v >= 2) return { bg: "rgba(0,230,118,0.2)", border: "rgba(0,230,118,0.4)", text: "var(--green)" };
    if (v >= 0.5) return { bg: "rgba(0,230,118,0.1)", border: "rgba(0,230,118,0.2)", text: "var(--green)" };
    if (v > 0) return { bg: "rgba(0,230,118,0.05)", border: "rgba(0,230,118,0.1)", text: "rgba(0,230,118,0.7)" };
    if (v === 0) return { bg: "rgba(255,193,7,0.05)", border: "rgba(255,193,7,0.1)", text: "var(--gold)" };
    if (v > -0.5) return { bg: "rgba(255,69,96,0.05)", border: "rgba(255,69,96,0.1)", text: "rgba(255,69,96,0.7)" };
    if (v > -2) return { bg: "rgba(255,69,96,0.1)", border: "rgba(255,69,96,0.2)", text: "var(--red)" };
    return { bg: "rgba(255,69,96,0.2)", border: "rgba(255,69,96,0.4)", text: "var(--red)" };
  };

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {sectors.map((s) => {
        const c = bg(s.avg);
        return (
          <div key={s.name} style={{ background: c.bg, border: `1px solid ${c.border}`, borderRadius: 5, padding: "6px 10px", minWidth: 85 }}>
            <div style={{ fontSize: 10, color: "var(--text-dim)", fontWeight: 600, marginBottom: 2 }}>{s.name}</div>
            <div style={{ fontFamily: "var(--mono)", fontSize: 13, fontWeight: 700, color: c.text }}>
              {s.avg >= 0 ? "+" : ""}{s.avg.toFixed(2)}%
            </div>
            <div style={{ fontSize: 9, color: "var(--text-muted)", marginTop: 1 }}>{s.count} stocks</div>
          </div>
        );
      })}
    </div>
  );
}

// ── Volume Leaders ────────────────────────────────────────────────────────────
function VolLeaders({ stocks }: { stocks: Stock[] }) {
  const top = [...stocks].filter((s) => s.volume != null).sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0)).slice(0, 6);
  const max = top[0]?.volume ?? 1;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {top.map((s) => {
        const up = (s.change ?? 0) >= 0;
        const pct = ((s.volume ?? 0) / max) * 100;
        return (
          <div key={s.symbol}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text)" }}>{s.symbol}</span>
              <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>{vol(s.volume)}</span>
            </div>
            <div className="prog-wrap">
              <div className="prog-fill" style={{ width: `${pct}%`, background: up ? "var(--green)" : "var(--red)", opacity: 0.7 }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Ticker Tape ───────────────────────────────────────────────────────────────
function TickerTape({ stocks }: { stocks: Stock[] }) {
  const items = [...stocks, ...stocks].filter((s) => s.price != null);
  return (
    <div className="ticker-track" style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)", height: 30, display: "flex", alignItems: "center" }}>
      <div className="ticker-inner" style={{ gap: 0 }}>
        {items.map((s, i) => {
          const up = (s.change ?? 0) >= 0;
          return (
            <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "0 18px", borderRight: "1px solid var(--border)" }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text)" }}>{s.symbol}</span>
              <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>₹{n(s.price)}</span>
              <span style={{ fontFamily: "var(--mono)", fontSize: 10, fontWeight: 700, color: up ? "var(--green)" : "var(--red)" }}>
                {up ? "▲" : "▼"} {Math.abs(s.changePercent ?? 0).toFixed(2)}%
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

// ── 52W Range Bar ─────────────────────────────────────────────────────────────
function RangeBar({ low, high, cur }: { low: number | null; high: number | null; cur: number | null }) {
  if (!low || !high || !cur) return <span style={{ color: "var(--text-muted)" }}>—</span>;
  const pct = Math.min(100, Math.max(0, ((cur - low) / (high - low)) * 100));
  return (
    <div style={{ width: 80 }}>
      <div className="prog-wrap" style={{ marginBottom: 2 }}>
        <div className="prog-fill" style={{ width: `${pct}%`, background: "var(--accent)" }} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--mono)" }}>{n(low, 0)}</span>
        <span style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--mono)" }}>{n(high, 0)}</span>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clock, setClock] = useState("");
  const [countdown, setCountdown] = useState(60);
  const [sortKey, setSortKey] = useState<SortKey>("changePercent");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [search, setSearch] = useState("");
  const [sector, setSector] = useState("All");
  const [activeTab, setActiveTab] = useState<"all" | "gainers" | "losers">("all");
  const cdRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch("/api/nifty", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: ApiResponse = await res.json();
      setData(json);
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
    const di = setInterval(fetchData, 60000);
    const ci = setInterval(() => setClock(getIST()), 1000);
    cdRef.current = setInterval(() => setCountdown((c) => (c > 0 ? c - 1 : 60)), 1000);
    return () => { clearInterval(di); clearInterval(ci); clearInterval(cdRef.current!); };
  }, [fetchData]);

  const open = isOpen();
  const stocks = data?.stocks ?? [];
  const sectors = ["All", ...Array.from(new Set(stocks.map((s) => s.sector))).sort()];

  const filtered = stocks
    .filter((s) => {
      if (search && !s.symbol.toLowerCase().includes(search.toLowerCase()) &&
        !s.name.toLowerCase().includes(search.toLowerCase())) return false;
      if (sector !== "All" && s.sector !== sector) return false;
      if (activeTab === "gainers" && (s.change ?? 0) <= 0) return false;
      if (activeTab === "losers" && (s.change ?? 0) >= 0) return false;
      return true;
    })
    .sort((a, b) => {
      const av = a[sortKey] as unknown ?? "";
      const bv = b[sortKey] as unknown ?? "";
      if (typeof av === "string" && typeof bv === "string") return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortDir === "asc" ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });

  const gainers = [...stocks].filter((s) => s.changePercent != null).sort((a, b) => (b.changePercent ?? 0) - (a.changePercent ?? 0)).slice(0, 5);
  const losers = [...stocks].filter((s) => s.changePercent != null).sort((a, b) => (a.changePercent ?? 0) - (b.changePercent ?? 0)).slice(0, 5);

  const sort = (k: SortKey) => { if (sortKey === k) setSortDir((d) => d === "asc" ? "desc" : "asc"); else { setSortKey(k); setSortDir("desc"); } };
  const Th = ({ k, label, right }: { k: SortKey; label: string; right?: boolean }) => (
    <th className={sortKey === k ? "active" : ""} style={{ textAlign: right ? "right" : "left" }} onClick={() => sort(k)}>
      {label}{sortKey === k ? (sortDir === "desc" ? " ↓" : " ↑") : ""}
    </th>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: "var(--bg)" }}>

      {/* ── Header ── */}
      <header style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)", padding: "0 20px", height: 52, display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontFamily: "var(--mono)", fontSize: 18, fontWeight: 700, color: "var(--accent)", letterSpacing: "0.05em" }}>NIFTY</span>
            <span style={{ fontFamily: "var(--mono)", fontSize: 18, fontWeight: 700, color: "var(--text)", letterSpacing: "0.05em" }}>50</span>
          </div>
          <div style={{ width: 1, height: 20, background: "var(--border)" }} />
          <div>
            <div style={{ fontSize: 10, color: "var(--text-muted)" }}>INDEXNSE: NIFTY_50</div>
            <div style={{ fontSize: 10, color: "var(--text-muted)" }}>National Stock Exchange of India</div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontFamily: "var(--mono)", fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{clock || "—"} IST</div>
            <div style={{ fontSize: 10, color: "var(--text-muted)" }}>{getISTDate()}</div>
          </div>
          <div style={{ width: 1, height: 20, background: "var(--border)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 6,
            background: open ? "rgba(0,230,118,0.08)" : "rgba(255,69,96,0.08)",
            border: `1px solid ${open ? "rgba(0,230,118,0.25)" : "rgba(255,69,96,0.25)"}`,
            borderRadius: 4, padding: "4px 10px" }}>
            <span className="live-blink" style={{ width: 6, height: 6, borderRadius: "50%", background: open ? "var(--green)" : "var(--red)", display: "inline-block" }} />
            <span style={{ fontSize: 11, fontWeight: 600, color: open ? "var(--green)" : "var(--red)", fontFamily: "var(--mono)" }}>
              {open ? "MARKET OPEN" : "MARKET CLOSED"}
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--surface2)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--mono)", fontSize: 10, color: countdown <= 10 ? "var(--red)" : "var(--accent)", fontWeight: 700 }}>
              {countdown}
            </div>
            <button onClick={fetchData} style={{ background: "var(--accent-dim)", border: "1px solid rgba(0,212,255,0.2)", borderRadius: 4, color: "var(--accent)", padding: "4px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
              ↻ Refresh
            </button>
          </div>
        </div>
      </header>

      {/* ── Ticker Tape ── */}
      {stocks.length > 0 && <TickerTape stocks={stocks} />}

      {/* ── Loading / Error ── */}
      {loading && (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: "50%", border: "2px solid var(--border)", borderTopColor: "var(--accent)", animation: "spin 0.8s linear infinite" }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <span style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-muted)" }}>Connecting to NSE India...</span>
        </div>
      )}
      {error && !loading && (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10 }}>
          <div style={{ fontSize: 13, color: "var(--red)", fontWeight: 600 }}>Failed to load market data</div>
          <div style={{ fontSize: 11, color: "var(--text-muted)", maxWidth: 400, textAlign: "center" }}>{error}</div>
          <button onClick={fetchData} style={{ marginTop: 8, background: "var(--surface2)", border: "1px solid var(--border)", borderRadius: 4, color: "var(--text)", padding: "6px 16px", fontSize: 12, cursor: "pointer" }}>
            Retry
          </button>
        </div>
      )}

      {data && !loading && (
        <div className="fade-up" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 0 }}>

          {/* ── Top Section ── */}
          <div style={{ padding: "14px 20px", display: "flex", gap: 12, flexWrap: "wrap", borderBottom: "1px solid var(--border)" }}>
            <IndexCard label="NIFTY 50" sub="NSE · Broad Market Index" data={data.indices["^NSEI"]} />
            <IndexCard label="BANK NIFTY" sub="NSE · Banking Index" data={data.indices["^NSEBANK"]} />
            <BreadthCard market={data.market} />
          </div>

          {/* ── Middle Section: Gainers | Losers | Sectors | Volume ── */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 2fr 1fr", gap: 1, background: "var(--border)", borderBottom: "1px solid var(--border)" }}>
            {/* Gainers */}
            <div style={{ background: "var(--bg2)", padding: "12px 16px" }}>
              <div className="slabel" style={{ marginBottom: 10 }}>🚀 Top Gainers</div>
              {gainers.map((s, i) => <MoverRow key={s.symbol} stock={s} rank={i + 1} />)}
            </div>
            {/* Losers */}
            <div style={{ background: "var(--bg2)", padding: "12px 16px" }}>
              <div className="slabel" style={{ marginBottom: 10 }}>📉 Top Losers</div>
              {losers.map((s, i) => <MoverRow key={s.symbol} stock={s} rank={i + 1} />)}
            </div>
            {/* Sector Heatmap */}
            <div style={{ background: "var(--bg2)", padding: "12px 16px" }}>
              <div className="slabel" style={{ marginBottom: 10 }}>Sector Performance</div>
              <SectorMap stocks={stocks} />
            </div>
            {/* Volume */}
            <div style={{ background: "var(--bg2)", padding: "12px 16px" }}>
              <div className="slabel" style={{ marginBottom: 10 }}>Volume Leaders</div>
              <VolLeaders stocks={stocks} />
            </div>
          </div>

          {/* ── Main Table ── */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            {/* Table toolbar */}
            <div style={{ padding: "10px 20px", background: "var(--surface)", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ flex: 1 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text)" }}>All Stocks</span>
                <span style={{ fontSize: 11, color: "var(--text-muted)", marginLeft: 8 }}>{filtered.length} of {stocks.length}</span>
              </div>
              {/* Tabs */}
              <div style={{ display: "flex", gap: 2, background: "var(--bg2)", borderRadius: 4, padding: 2, border: "1px solid var(--border)" }}>
                {(["all", "gainers", "losers"] as const).map((t) => (
                  <button key={t} onClick={() => setActiveTab(t)} style={{
                    padding: "3px 10px", borderRadius: 3, fontSize: 11, fontWeight: 600, cursor: "pointer",
                    background: activeTab === t ? "var(--surface3)" : "transparent",
                    border: activeTab === t ? "1px solid var(--border2)" : "1px solid transparent",
                    color: activeTab === t ? "var(--text)" : "var(--text-muted)",
                    textTransform: "capitalize"
                  }}>{t}</button>
                ))}
              </div>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search symbol / name..." className="search-input" />
              <select value={sector} onChange={(e) => setSector(e.target.value)} className="filter-select">
                {sectors.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>

            {/* Table */}
            <div style={{ overflowX: "auto", flex: 1 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: 36, textAlign: "center" }}>#</th>
                    <Th k="symbol" label="Symbol" />
                    <th>Sector</th>
                    <Th k="price" label="LTP" right />
                    <Th k="change" label="Change" right />
                    <Th k="changePercent" label="% Chng" right />
                    <Th k="open" label="Open" right />
                    <Th k="high" label="High" right />
                    <Th k="low" label="Low" right />
                    <Th k="prevClose" label="Prev Close" right />
                    <Th k="volume" label="Volume" right />
                    <th style={{ textAlign: "right" }}>52W Range</th>
                    <th style={{ textAlign: "center" }}>Trend</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s, i) => {
                    const up = (s.change ?? 0) > 0;
                    const down = (s.change ?? 0) < 0;
                    const c = up ? "var(--green)" : down ? "var(--red)" : "var(--text-dim)";
                    return (
                      <tr key={s.symbol} className="trow">
                        <td style={{ textAlign: "center", color: "var(--text-muted)", fontFamily: "var(--mono)", fontSize: 11 }}>{i + 1}</td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <div style={{ width: 30, height: 30, borderRadius: 5, display: "flex", alignItems: "center", justifyContent: "center",
                              background: up ? "var(--green-bg)" : down ? "var(--red-bg)" : "var(--surface3)",
                              border: `1px solid ${up ? "var(--green-border)" : down ? "var(--red-border)" : "var(--border)"}`,
                              fontSize: 9, fontWeight: 700, color: c, flexShrink: 0 }}>
                              {s.symbol.slice(0, 3)}
                            </div>
                            <div>
                              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text)" }}>{s.symbol}</div>
                              <div style={{ fontSize: 10, color: "var(--text-muted)", maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.name}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, background: "var(--surface3)", border: "1px solid var(--border)", color: "var(--text-muted)", fontWeight: 500 }}>
                            {s.sector}
                          </span>
                        </td>
                        <td style={{ textAlign: "right", fontFamily: "var(--mono)", fontWeight: 700, fontSize: 13, color: "var(--text)" }}>
                          ₹{n(s.price)}
                        </td>
                        <td style={{ textAlign: "right", fontFamily: "var(--mono)", fontSize: 12, color: c }}>
                          {s.change != null ? (up ? "+" : "") + n(s.change) : "—"}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <span className={`pill ${up ? "pill-g" : down ? "pill-r" : "pill-n"}`}>
                            {up ? "▲" : down ? "▼" : "–"} {s.changePercent != null ? Math.abs(s.changePercent).toFixed(2) + "%" : "—"}
                          </span>
                        </td>
                        <td style={{ textAlign: "right", fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-dim)" }}>₹{n(s.open)}</td>
                        <td style={{ textAlign: "right", fontFamily: "var(--mono)", fontSize: 12, color: "var(--green)" }}>₹{n(s.high)}</td>
                        <td style={{ textAlign: "right", fontFamily: "var(--mono)", fontSize: 12, color: "var(--red)" }}>₹{n(s.low)}</td>
                        <td style={{ textAlign: "right", fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-dim)" }}>₹{n(s.prevClose)}</td>
                        <td style={{ textAlign: "right", fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-dim)" }}>{vol(s.volume)}</td>
                        <td style={{ textAlign: "right" }}>
                          <RangeBar low={s.weekLow52} high={s.weekHigh52} cur={s.price} />
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <Spark pct={s.changePercent} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* ── Footer ── */}
          <div style={{ padding: "8px 20px", borderTop: "1px solid var(--border)", background: "var(--surface)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
              Data sourced from NSE India · Auto-refreshes every 60s · Last updated: {data.fetchedAt ? new Date(data.fetchedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" }) : "—"} IST
            </span>
            <span style={{ fontSize: 10, color: "var(--text-muted)" }}>For informational purposes only · Not financial advice</span>
          </div>
        </div>
      )}
    </div>
  );
}