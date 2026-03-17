import { NextResponse } from "next/server";

const NIFTY50_STOCKS = [
  { symbol: "RELIANCE", name: "Reliance Industries", sector: "Energy" },
  { symbol: "TCS", name: "Tata Consultancy Services", sector: "IT" },
  { symbol: "HDFCBANK", name: "HDFC Bank", sector: "Banking" },
  { symbol: "BHARTIARTL", name: "Bharti Airtel", sector: "Telecom" },
  { symbol: "ICICIBANK", name: "ICICI Bank", sector: "Banking" },
  { symbol: "INFOSYS", name: "Infosys", sector: "IT" },
  { symbol: "SBIN", name: "State Bank of India", sector: "Banking" },
  { symbol: "HINDUNILVR", name: "Hindustan Unilever", sector: "FMCG" },
  { symbol: "ITC", name: "ITC", sector: "FMCG" },
  { symbol: "LT", name: "Larsen & Toubro", sector: "Infrastructure" },
  { symbol: "KOTAKBANK", name: "Kotak Mahindra Bank", sector: "Banking" },
  { symbol: "BAJFINANCE", name: "Bajaj Finance", sector: "Finance" },
  { symbol: "HCLTECH", name: "HCL Technologies", sector: "IT" },
  { symbol: "MARUTI", name: "Maruti Suzuki", sector: "Auto" },
  { symbol: "SUNPHARMA", name: "Sun Pharmaceutical", sector: "Pharma" },
  { symbol: "ADANIENT", name: "Adani Enterprises", sector: "Conglomerate" },
  { symbol: "TITAN", name: "Titan Company", sector: "Consumer" },
  { symbol: "ONGC", name: "ONGC", sector: "Energy" },
  { symbol: "NTPC", name: "NTPC", sector: "Power" },
  { symbol: "AXISBANK", name: "Axis Bank", sector: "Banking" },
  { symbol: "BAJAJFINSV", name: "Bajaj Finserv", sector: "Finance" },
  { symbol: "WIPRO", name: "Wipro", sector: "IT" },
  { symbol: "ULTRACEMCO", name: "UltraTech Cement", sector: "Cement" },
  { symbol: "ASIANPAINT", name: "Asian Paints", sector: "Consumer" },
  { symbol: "NESTLEIND", name: "Nestle India", sector: "FMCG" },
  { symbol: "POWERGRID", name: "Power Grid Corp", sector: "Power" },
  { symbol: "TECHM", name: "Tech Mahindra", sector: "IT" },
  { symbol: "M&M", name: "Mahindra & Mahindra", sector: "Auto" },
  { symbol: "TATAMOTORS", name: "Tata Motors", sector: "Auto" },
  { symbol: "TATASTEEL", name: "Tata Steel", sector: "Metals" },
  { symbol: "JSWSTEEL", name: "JSW Steel", sector: "Metals" },
  { symbol: "ADANIPORTS", name: "Adani Ports", sector: "Infrastructure" },
  { symbol: "COALINDIA", name: "Coal India", sector: "Mining" },
  { symbol: "INDUSINDBK", name: "IndusInd Bank", sector: "Banking" },
  { symbol: "CIPLA", name: "Cipla", sector: "Pharma" },
  { symbol: "GRASIM", name: "Grasim Industries", sector: "Cement" },
  { symbol: "HEROMOTOCO", name: "Hero MotoCorp", sector: "Auto" },
  { symbol: "DRREDDY", name: "Dr. Reddy's Labs", sector: "Pharma" },
  { symbol: "APOLLOHOSP", name: "Apollo Hospitals", sector: "Healthcare" },
  { symbol: "EICHERMOT", name: "Eicher Motors", sector: "Auto" },
  { symbol: "TRENT", name: "Trent", sector: "Retail" },
  { symbol: "BPCL", name: "BPCL", sector: "Energy" },
  { symbol: "SHRIRAMFIN", name: "Shriram Finance", sector: "Finance" },
  { symbol: "BAJAJ-AUTO", name: "Bajaj Auto", sector: "Auto" },
  { symbol: "BEL", name: "Bharat Electronics", sector: "Defence" },
  { symbol: "SBILIFE", name: "SBI Life Insurance", sector: "Insurance" },
  { symbol: "HDFCLIFE", name: "HDFC Life Insurance", sector: "Insurance" },
  { symbol: "BRITANNIA", name: "Britannia Industries", sector: "FMCG" },
  { symbol: "HINDALCO", name: "Hindalco Industries", sector: "Metals" },
  { symbol: "ZOMATO", name: "Zomato", sector: "Consumer Tech" },
];

const NSE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
  "Accept": "*/*",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br",
  "Referer": "https://www.nseindia.com/market-data/live-equity-market",
  "Origin": "https://www.nseindia.com",
  "Connection": "keep-alive",
  "sec-ch-ua": '"Google Chrome";v="123", "Not:A-Brand";v="8", "Chromium";v="123"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "Sec-Fetch-Dest": "empty",
  "Sec-Fetch-Mode": "cors",
  "Sec-Fetch-Site": "same-origin",
};

async function getNSECookies(): Promise<string> {
  const res = await fetch("https://www.nseindia.com/", {
    headers: {
      "User-Agent": NSE_HEADERS["User-Agent"],
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
    cache: "no-store",
  });
  const raw = res.headers.get("set-cookie") || "";
  // Extract all cookie key=value pairs
  const cookies = raw
    .split(/,(?=[^ ].*?=)/)
    .map((c) => c.split(";")[0].trim())
    .filter(Boolean)
    .join("; ");
  return cookies;
}

export async function GET() {
  try {
    // Step 1: get NSE session cookies
    const cookies = await getNSECookies();

    // Step 2: fetch Nifty 50 index data
    const indexRes = await fetch(
      "https://www.nseindia.com/api/allIndices",
      {
        headers: { ...NSE_HEADERS, Cookie: cookies },
        cache: "no-store",
      }
    );
    const indexJson = await indexRes.json();
    const allIndices: Record<string, unknown>[] = indexJson?.data || [];

    const nifty50 = allIndices.find((i) => (i.index as string) === "NIFTY 50");
    const bankNifty = allIndices.find((i) => (i.index as string) === "NIFTY BANK");

    // Step 3: fetch all Nifty 50 stocks
    const stockRes = await fetch(
      "https://www.nseindia.com/api/equity-stockIndices?index=NIFTY%2050",
      {
        headers: { ...NSE_HEADERS, Cookie: cookies },
        cache: "no-store",
      }
    );
    const stockJson = await stockRes.json();
    const rawStocks: Record<string, unknown>[] = stockJson?.data || [];

    // Map stocks with our metadata
    const stockMetaMap: Record<string, { name: string; sector: string }> = {};
    for (const s of NIFTY50_STOCKS) {
      stockMetaMap[s.symbol] = { name: s.name, sector: s.sector };
    }

    const stocks = rawStocks
      .filter((s) => s.symbol !== "NIFTY 50") // remove index entry from list
      .map((s) => {
        const sym = s.symbol as string;
        const meta = stockMetaMap[sym] || { name: sym, sector: "Other" };
        return {
          symbol: sym,
          name: meta.name,
          sector: meta.sector,
          price: (s.lastPrice as number) ?? null,
          change: (s.change as number) ?? null,
          changePercent: (s.pChange as number) ?? null,
          open: (s.open as number) ?? null,
          high: (s.dayHigh as number) ?? null,
          low: (s.dayLow as number) ?? null,
          prevClose: (s.previousClose as number) ?? null,
          volume: (s.totalTradedVolume as number) ?? null,
          marketCap: null as number | null,
          pe: null as number | null,
          weekHigh52: (s.yearHigh as number) ?? null,
          weekLow52: (s.yearLow as number) ?? null,
          nearWKH: (s.nearWKH as string) ?? null,
          nearWKL: (s.nearWKL as string) ?? null,
        };
      });

    const advances = stocks.filter((s) => (s.change ?? 0) > 0).length;
    const declines = stocks.filter((s) => (s.change ?? 0) < 0).length;
    const unchanged = stocks.filter((s) => s.change === 0).length;

    return NextResponse.json({
      indices: {
        "^NSEI": nifty50
          ? {
              price: nifty50.last,
              change: nifty50.variation,
              changePercent: nifty50.percentChange,
              open: nifty50.open,
              high: nifty50.high,
              low: nifty50.low,
              prevClose: nifty50.previousClose,
              advances: nifty50.advances,
              declines: nifty50.declines,
              unchanged: nifty50.unchanged,
            }
          : null,
        "^NSEBANK": bankNifty
          ? {
              price: bankNifty.last,
              change: bankNifty.variation,
              changePercent: bankNifty.percentChange,
              open: bankNifty.open,
              high: bankNifty.high,
              low: bankNifty.low,
              prevClose: bankNifty.previousClose,
            }
          : null,
      },
      stocks,
      market: { advances, declines, unchanged },
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("NSE API error:", err);
    return NextResponse.json(
      { error: "Failed to fetch market data", details: String(err) },
      { status: 500 }
    );
  }
}