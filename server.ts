import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import yahooFinanceModule from "yahoo-finance2";

// Dynamic instantiation that works across both dev (ES3/ESM) and production (CommonJS bundle)
function getYahooFinanceInstance() {
  const mod: any = yahooFinanceModule;
  let ClassConstructor: any = null;
  if (typeof mod === "function" && mod.prototype?.constructor?.name === "YahooFinance") {
    ClassConstructor = mod;
  } else if (mod && typeof mod.default === "function" && mod.default.prototype?.constructor?.name === "YahooFinance") {
    ClassConstructor = mod.default;
  } else if (mod && typeof mod.default?.default === "function" && mod.default.default.prototype?.constructor?.name === "YahooFinance") {
    ClassConstructor = mod.default.default;
  } else {
    ClassConstructor = mod.default || mod;
  }
  return new ClassConstructor();
}

const yahooFinance = getYahooFinanceInstance();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route to fetch real stock quotes on demand from Yahoo Finance
  app.get("/api/stocks/realtime", async (req, res) => {
    try {
      const symbolsQuery = req.query.symbols as string;
      if (!symbolsQuery) {
        return res.status(400).json({ error: "No symbols specified in query parameters." });
      }

      // Standardize list of tickers (upper case and strip spaces)
      const symbolsList = symbolsQuery
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter((s) => s.length > 0);

      if (symbolsList.length === 0) {
        return res.status(400).json({ error: "Invalid symbols list." });
      }

      let fetchedStocks: any[] = [];
      try {
        // Try to fetch all symbols in a single batch first
        const quotes = await yahooFinance.quote(symbolsList) as any;
        const quotesList = Array.isArray(quotes) ? quotes : [quotes];
        
        fetchedStocks = quotesList.map((item: any) => ({
          ticker: item.symbol,
          price: item.regularMarketPrice ?? null,
          prevPrice: item.regularMarketPreviousClose ?? item.regularMarketPrice ?? null,
          name: item.longName || item.shortName || null,
        }));
      } catch (err: any) {
        console.warn("Batch quote fetching failed, attempting individual tickers...", err);
        // Fallback: Fetch individually so single invalid symbol (like EXE) doesn't prevent other real symbols from updating!
        const individualPromises = symbolsList.map(async (sym) => {
          try {
            const item = await yahooFinance.quote(sym) as any;
            if (item) {
              return {
                ticker: item.symbol,
                price: item.regularMarketPrice ?? null,
                prevPrice: item.regularMarketPreviousClose ?? item.regularMarketPrice ?? null,
                name: item.longName || item.shortName || null,
              };
            }
          } catch (e) {
            console.warn(`Could not fetch details for ticker: ${sym}`);
          }
          return null;
        });
        
        const individualResults = await Promise.all(individualPromises);
        fetchedStocks = individualResults.filter((item): item is NonNullable<typeof item> => item !== null);
      }

      // Return results mapped for easy client lookup
      res.json({ success: true, count: fetchedStocks.length, data: fetchedStocks });
    } catch (error: any) {
      console.error("Error in realtime stocks endpoint:", error);
      res.status(500).json({ success: false, error: error.message || "Internal Server Error" });
    }
  });

  // Vite integration middleware configuration
  if (process.env.NODE_ENV !== "production") {
    console.log("Running in development mode. Initializing Vite middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Running in production mode. Serving static files from ./dist...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server successfully started. Running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("CRITICAL: Failed to start the server:", err);
});
