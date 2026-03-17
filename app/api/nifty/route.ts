import { NextResponse } from "next/server";

const NIFTY50_STOCKS = [
  { symbol: "RELIANCE.NS", name: "Reliance Industries", sector: "Energy" },
  { symbol: "TCS.NS", name: "Tata Consultancy Services", sector: "IT" },
  { symbol: "HDFCBANK.NS", name: "HDFC Bank", sector: "Banking" },
  { symbol: "BHARTIARTL.NS", name: "Bharti Airtel", sector: "Telecom" },
  { symbol: "ICICIBANK.NS", name: "ICICI Bank", sector: "Banking" },
  { symbol: "INFOSYS.NS", name: "Infosys", sector: "IT" },
  { symbol: "SBIN.NS", name: "State Bank of India", sector: "Banking" },
  { symbol: "HINDUNILVR.NS", name: "Hindustan Unilever", sector: "FMCG" },
  { symbol: "ITC.NS", name: "ITC", sector: "FMCG" },
  { symbol: "LT.NS", name: "Larsen & Toubro", sector: "Infrastructure" },
  { symbol: "KOTAKBANK.NS", name: "Kotak Mahindra Bank", sector: "Banking" },
  { symbol: "BAJFINANCE.NS", name: "Bajaj Finance", sector: "Finance" },
  { symbol: "HCLTECH.NS", name: "HCL Technologies", sector: "IT" },
  { symbol: "MARUTI.NS", name: "Maruti Suzuki", sector: "Auto" },
  { symbol: "SUNPHARMA.NS", name: "Sun Pharmaceutical", sector: "Pharma" },
  { symbol: "ADANIENT.NS", name: "Adani Enterprises", sector: "Conglomerate" },
  { symbol: "TITAN.NS", name: "Titan Company", sector: "Consumer" },
  { symbol: "ONGC.NS", name: "ONGC", sector: "Energy" },
  { symbol: "NTPC.NS", name: "NTPC", sector: "Power" },
  { symbol: "AXISBANK.NS", name: "Axis Bank", sector: "Banking" },
  { symbol: "BAJAJFINSV.NS", name: "Bajaj Finserv", sector: "Finance" },
  { symbol: "WIPRO.NS", name: "Wipro", sector: "IT" },
  { symbol: "ULTRACEMCO.NS", name: "UltraTech Cement", sector: "Cement" },
  { symbol: "ASIANPAINT.NS", name: "Asian Paints", sector: "Consumer" },
  { symbol: "NESTLEIND.NS", name: "Nestle India", sector: "FMCG" },
  { symbol: "POWERGRID.NS", name: "Power Grid Corp", sector: "Power" },
  { symbol: "TECHM.NS", name: "Tech Mahindra", sector: "IT" },
  { symbol: "M&M.NS", name: "Mahindra & Mahindra", sector: "Auto" },
  { symbol: "TATAMOTORS.NS", name: "Tata Motors", sector: "Auto" },
  { symbol: "TATASTEEL.NS", name: "Tata Steel", sector: "Metals" },
  { symbol: "JSWSTEEL.NS", name: "JSW Steel", sector: "Metals" },
  { symbol: "ADANIPORTS.NS", name: "Adani Ports", sector: "Infrastructure" },
  { symbol: "COALINDIA.NS", name: "Coal India", sector: "Mining" },
  { symbol: "INDUSINDBK.NS", name: "IndusInd Bank", sector: "Banking" },
  { symbol: "CIPLA.NS", name: "Cipla", sector: "Pharma" },
  { symbol: "GRASIM.NS", name: "Grasim Industries", sector: "Cement" },
  { symbol: "HEROMOTOCO.NS", name: "Hero MotoCorp", sector: "Auto" },
  { symbol: "DRREDDY.NS", name: "Dr. Reddy's Labs", sector: "Pharma" },
  { symbol: "APOLLOHOSP.NS", name: "Apollo Hospitals", sector: "Healthcare" },
  { symbol: "EICHERMOT.NS", name: "Eicher Motors", sector: "Auto" },
  { symbol: "TRENT.NS", name: "Trent", sector: "Retail" },
  { symbol: "BPCL.NS", name: "BPCL", sector: "Energy" },
  { symbol: "SHRIRAMFIN.NS", name: "Shriram Finance", sector: "Finance" },
  { symbol: "BAJAJ-AUTO.NS", name: "Bajaj Auto", sector: "Auto" },
  { symbol: "BEL.NS", name: "Bharat Electronics", sector: "Defence" },
  { symbol: "SBILIFE.NS", name: "SBI Life Insurance", sector: "Insurance" },
  { symbol: "HDFCLIFE.NS", name: "HDFC Life Insurance", sector: "Insurance" },
  { symbol: "BRITANNIA.NS", name: "Britannia Industries", sector: "FMCG" },
  { symbol: "HINDALCO.NS", name: "Hindalco Industries", sector: "Metals" },
  { symbol: "ZOMATO.NS", name: "Zomato", sector: "Consumer Tech" },
];

const INDEX_SYMBOLS = ["^NSEI", "^NSEBANK"];

async function fetchWithCrumb(symbols: string[]) {
  // Step 1: Get crumb + cookies from Yahoo Finance
  const cookieRes = await fetch("https://finance.yahoo.com/quote/RELIANCE.NS/", {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });

  const cookies = cookieRes.headers.get("set-cookie") || "";
  const cookieStr = cookies.split(",").map((c) => c.split(";")[0].trim()).join("; ");

  // Step 2: Get crumb
  const crumbRes = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
      "Cookie": cookieStr,
    },
  });

  const crumb = await crumbRes.text();

  // Step 3: Fetch quotes with crumb
  const symbolsQuery = symbols.join(",");
  const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(symbolsQuery)}&crumb=${encodeURIComponent(crumb)}&fields=symbol,regularMarketPrice,regularMarketChange,regularMarketChangePercent,regularMarketOpen,regularMarketDayHigh,regularMarketDayLow,regularMarketVolume,regularMarketPreviousClose,regularMarketTime,fiftyTwoWeekHigh,fiftyTwoWeekLow,marketCap,trailingPE,averageDailyVolume3Month`;

  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
      "Accept": "application/json",
      "Accept-Language": "en-US,en;q=0.9",
      "Referer": "https://finance.yahoo.com",
      "Cookie": cookieStr,
    },
  });

  if (!res.ok) throw new Error(`Yahoo Finance responded with ${res.status}`);
  return res.json();
}

async function fetchDirect(symbols: string[]) {
  // Fallback: try v8 endpoint without crumb
  const symbolsQuery = symbols.join(",");
  const url = `https://query2.finance.yahoo.com/v8/finance/quote?symbols=${encodeURIComponent(symbolsQuery)}&fields=symbol,regularMarketPrice,regularMarketChange,regularMarketChangePercent,regularMarketOpen,regularMarketDayHigh,regularMarketDayLow,regularMarketVolume,regularMarketPreviousClose,regularMarketTime,fiftyTwoWeekHigh,fiftyTwoWeekLow,marketCap,trailingPE,averageDailyVolume3Month`;

  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
      "Accept": "application/json",
      "Accept-Language": "en-US,en;q=0.9",
      "Referer": "https://finance.yahoo.com",
      "Origin": "https://finance.yahoo.com",
    },
    cache: "no-store",
  });

  if (!res.ok) throw new Error(`Yahoo Finance v8 responded with ${res.status}`);
  return res.json();
}

export async function GET() {
  try {
    const allSymbols = [...INDEX_SYMBOLS, ...NIFTY50_STOCKS.map((s) => s.symbol)];

    let data;
    try {
      data = await fetchDirect(allSymbols);
    } catch {
      data = await fetchWithCrumb(allSymbols);
    }

    const quotes: Record<string, unknown>[] = data?.quoteResponse?.result || [];

    // Index data
    const indexMap: Record<string, unknown> = {};
    for (const q of quotes) {
      if (INDEX_SYMBOLS.includes(q.symbol as string)) {
        indexMap[q.symbol as string] = {
          symbol: q.symbol,
          price: q.regularMarketPrice,
          change: q.regularMarketChange,
          changePercent: q.regularMarketChangePercent,
          open: q.regularMarketOpen,
          high: q.regularMarketDayHigh,
          low: q.regularMarketDayLow,
          prevClose: q.regularMarketPreviousClose,
          time: q.regularMarketTime,
        };
      }
    }

    // Stock data
    const stockMap: Record<string, Record<string, unknown>> = {};
    for (const q of quotes) {
      if (!INDEX_SYMBOLS.includes(q.symbol as string)) {
        stockMap[q.symbol as string] = q as Record<string, unknown>;
      }
    }

    const stocks = NIFTY50_STOCKS.map((s) => {
      const q = stockMap[s.symbol];
      return {
        symbol: s.symbol.replace(".NS", ""),
        name: s.name,
        sector: s.sector,
        price: (q?.regularMarketPrice as number) ?? null,
        change: (q?.regularMarketChange as number) ?? null,
        changePercent: (q?.regularMarketChangePercent as number) ?? null,
        open: (q?.regularMarketOpen as number) ?? null,
        high: (q?.regularMarketDayHigh as number) ?? null,
        low: (q?.regularMarketDayLow as number) ?? null,
        prevClose: (q?.regularMarketPreviousClose as number) ?? null,
        volume: (q?.regularMarketVolume as number) ?? null,
        avgVolume: (q?.averageDailyVolume3Month as number) ?? null,
        marketCap: (q?.marketCap as number) ?? null,
        pe: (q?.trailingPE as number) ?? null,
        weekHigh52: (q?.fiftyTwoWeekHigh as number) ?? null,
        weekLow52: (q?.fiftyTwoWeekLow as number) ?? null,
        time: (q?.regularMarketTime as number) ?? null,
      };
    });

    const advances = stocks.filter((s) => (s.change ?? 0) > 0).length;
    const declines = stocks.filter((s) => (s.change ?? 0) < 0).length;
    const unchanged = stocks.filter((s) => s.change === 0).length;

    return NextResponse.json({
      indices: indexMap,
      stocks,
      market: { advances, declines, unchanged },
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Nifty API error:", err);
    return NextResponse.json(
      { error: "Failed to fetch market data", details: String(err) },
      { status: 500 }
    );
  }
}