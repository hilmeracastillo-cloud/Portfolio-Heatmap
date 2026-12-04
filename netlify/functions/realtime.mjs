import yahooFinanceModule from "yahoo-finance2";

function getYahooFinanceInstance() {
  let mod = yahooFinanceModule;

  if (mod && mod.default) {
    if (mod.default.default) {
      mod = mod.default.default;
    } else {
      mod = mod.default;
    }
  }

  if (mod && typeof mod === "object" && typeof mod.quote === "function") {
    return mod;
  }

  if (typeof mod === "function") {
    try {
      return new mod();
    } catch (e) {
      console.warn("Could not instantiate yahoo-finance2 with 'new':", e);
      return mod;
    }
  }

  return mod;
}

const yahooFinance = getYahooFinanceInstance();

export default async (req) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };

  try {
    const url = new URL(req.url);
    const symbolsQuery = url.searchParams.get("symbols") || "";

    if (!symbolsQuery) {
      return new Response(
        JSON.stringify({ success: false, error: "No symbols specified in query parameters." }),
        { status: 400, headers }
      );
    }

    const symbolsList = symbolsQuery
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter((s) => s.length > 0);

    if (symbolsList.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid symbols list." }),
        { status: 400, headers }
      );
    }

    let fetchedStocks = [];
    try {
      const quotes = await yahooFinance.quote(symbolsList);
      const quotesList = Array.isArray(quotes) ? quotes : [quotes];

      fetchedStocks = quotesList.map((item) => ({
        ticker: item.symbol,
        price: item.regularMarketPrice ?? null,
        prevPrice: item.regularMarketPreviousClose ?? item.regularMarketPrice ?? null,
        name: item.longName || item.shortName || null,
      }));
    } catch (err) {
      console.warn("Batch quote fetching failed, falling back to individual tickers:", err);
      const individualPromises = symbolsList.map(async (sym) => {
        try {
          const item = await yahooFinance.quote(sym);
          if (item) {
            return {
              ticker: item.symbol,
              price: item.regularMarketPrice ?? null,
              prevPrice: item.regularMarketPreviousClose ?? item.regularMarketPrice ?? null,
              name: item.longName || item.shortName || null,
            };
          }
        } catch {
          console.warn(`Could not fetch details for ticker: ${sym}`);
        }
        return null;
      });

      const individualResults = await Promise.all(individualPromises);
      fetchedStocks = individualResults.filter((item) => item !== null);
    }

    return new Response(
      JSON.stringify({ success: true, count: fetchedStocks.length, data: fetchedStocks }),
      { status: 200, headers }
    );
  } catch (error) {
    console.error("Error in Netlify realtime stocks function:", error);
    return new Response(
      JSON.stringify({ success: false, error: error?.message || "Internal Server Error" }),
      { status: 500, headers }
    );
  }
};
