import React, { useState, useEffect, useRef } from "react";
import { Stock } from "./types";
import { INITIAL_STOCKS, SECTOR_COLORS } from "./data/stocks";
import Heatmap from "./components/Heatmap";
import FeaturesModal from "./components/FeaturesModal";
import {
  TrendingUp,
  TrendingDown,
  Search,
  Plus,
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Flame,
  Briefcase,
  Layers,
  Activity,
  Edit3,
  Check,
  Undo2,
  DollarSign,
  PieChart,
  HelpCircle,
  BookOpen,
  ExternalLink,
  RefreshCw,
  X
} from "lucide-react";

export default function App() {
  // --- States ---
  const [stocks, setStocks] = useState<Stock[]>(() => {
    const saved = localStorage.getItem("finviz_portfolio_stocks_v6");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error loading saved stocks, resetting", e);
      }
    }
    return INITIAL_STOCKS;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [sizingBasis, setSizingBasis] = useState<"value" | "quantity">("value");
  const [hoveredStock, setHoveredStock] = useState<Stock | null>(null);
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);

  // Real-time API retrieval states
  const [isFetchingRealtime, setIsFetchingRealtime] = useState(false);
  const [lastRealtimeUpdate, setLastRealtimeUpdate] = useState<string | null>(null);
  const [realtimeError, setRealtimeError] = useState<string | null>(null);

  // Simulation controls (start paused so exact portfolio figures match across devices/deployments)
  const [isPaused, setIsPaused] = useState(true);
  const [tickSpeed, setTickSpeed] = useState(1500); // ms per update tick
  const [marketMode, setMarketMode] = useState<"bullish" | "bearish" | "volatile" | "sideways">("bullish");

  // Price tracking history for livesparkline graph
  const [priceHistory, setPriceHistory] = useState<Record<string, number[]>>({});

  // Active info panel tab
  const [activeTab, setActiveTab] = useState<"selected" | "list" | "sectors">("selected");
  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const [isFeaturesOpen, setIsFeaturesOpen] = useState(false);

  // Editing shares form helper states
  const [editQuantityVal, setEditQuantityVal] = useState("");
  const [editPriceVal, setEditPriceVal] = useState("");
  const [editSuccessMsg, setEditSuccessMsg] = useState("");

  // Quick transaction / add stock fields
  const [addNewTicker, setAddNewTicker] = useState("");
  const [addNewName, setAddNewName] = useState("");
  const [addNewSector, setAddNewSector] = useState("Tecnología");
  const [addNewQuantity, setAddNewQuantity] = useState("");
  const [addNewPrice, setAddNewPrice] = useState("");
  const [addNewError, setAddNewError] = useState("");
  const [addNewSuccess, setAddNewSuccess] = useState(false);

  // Pagination for full list of stocks in sidebar table
  const [tablePage, setTablePage] = useState(0);
  const itemsPerPage = 8;

  // --- Initializing Historic Prices on Mount ---
  useEffect(() => {
    const initialHistory: Record<string, number[]> = {};
    stocks.forEach((s) => {
      const points: number[] = [];
      let currentPrice = s.price;
      // Pre-fill 20 historic points by stepping back randomly
      for (let i = 0; i < 20; i++) {
        const drift = (Math.random() - 0.49) * 0.015; // ±1%
        currentPrice = currentPrice * (1 - drift);
        points.unshift(parseFloat(currentPrice.toFixed(2)));
      }
      points.push(s.price); // current actual
      initialHistory[s.ticker] = points;
    });
    setPriceHistory(initialHistory);

    // Default select Apple on launch
    const apple = stocks.find(s => s.ticker === "AAPL");
    if (apple) {
      setSelectedStock(apple);
      setEditQuantityVal(apple.quantity.toString());
      setEditPriceVal(apple.price.toString());
    }
  }, []);

  // Lock background scroll while side drawer or features guide modal is open
  useEffect(() => {
    if (!isSidePanelOpen && !isFeaturesOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isFeaturesOpen) {
          setIsFeaturesOpen(false);
        } else if (isSidePanelOpen) {
          setIsSidePanelOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isSidePanelOpen, isFeaturesOpen]);

  // --- Live-Simulation Loop ---
  useEffect(() => {
    if (isPaused) return;

    const timer = setInterval(() => {
      // Choose how many stocks update in this tick (between 4 and 14 stocks)
      const numToUpdate = Math.floor(Math.random() * 11) + 4;
      const indicesToTick = new Set<number>();
      
      while (indicesToTick.size < Math.min(numToUpdate, stocks.length)) {
        indicesToTick.add(Math.floor(Math.random() * stocks.length));
      }

      setStocks((prevStocks) => {
        const updated = prevStocks.map((stock, idx) => {
          if (!indicesToTick.has(idx)) {
            return stock;
          }

          // Calculate drift multiplier of price
          let upProbability = 0.5; // sideways
          let maxTickLimit = 0.012; // 1.2% maximum change per tick

          if (marketMode === "bullish") {
            upProbability = 0.65; // more likely to go up
            maxTickLimit = 0.016;
          } else if (marketMode === "bearish") {
            upProbability = 0.32; // more likely to go down
            maxTickLimit = 0.016;
          } else if (marketMode === "volatile") {
            upProbability = 0.50;
            maxTickLimit = 0.035; // high variance swings
          } else if (marketMode === "sideways") {
            upProbability = 0.50;
            maxTickLimit = 0.004; // steady movements
          }

          const goUp = Math.random() < upProbability;
          const amplitude = Math.random() * maxTickLimit;
          const factor = goUp ? (1 + amplitude) : (1 - amplitude);

          const nextPrice = Math.max(0.1, stock.price * factor);

          return {
            ...stock,
            price: parseFloat(nextPrice.toFixed(2)),
          };
        });

        // Safe storage save
        localStorage.setItem("finviz_portfolio_stocks_v6", JSON.stringify(updated));

        // Update selected stock state if it was ticked
        if (selectedStock) {
          const freshSelected = updated.find(s => s.ticker === selectedStock.ticker);
          if (freshSelected) {
            setSelectedStock(freshSelected);
          }
        }

        // Return updated stock list
        return updated;
      });
    }, tickSpeed);

    return () => clearInterval(timer);
  }, [isPaused, tickSpeed, marketMode, selectedStock]);

  // --- Syncing Price History state with fresh stocks updates ---
  useEffect(() => {
    setPriceHistory((prevHistory) => {
      const revised = { ...prevHistory };
      stocks.forEach((st) => {
        const currentHist = revised[st.ticker] || [st.price];
        const lastEntry = currentHist[currentHist.length - 1];
        
        // Append historic points only if the price actually changed
        if (lastEntry !== st.price) {
          const chain = [...currentHist, st.price];
          if (chain.length > 35) {
            chain.shift(); // prune history threshold
          }
          revised[st.ticker] = chain;
        }
      });
      return revised;
    });
  }, [stocks]);

  // --- Calculations ---
  // Total current portfolio valuation
  const totalValue = stocks.reduce((sum, s) => sum + s.quantity * s.price, 0);

  // Total baseline cost or initial portfolio value (quantity * prevPrice)
  const totalBaseline = stocks.reduce((sum, s) => sum + s.quantity * s.prevPrice, 0);

  // Session Gain/Loss
  const sessionProfitLossDollar = totalValue - totalBaseline;
  const sessionProfitLossPercent = totalBaseline > 0 ? (sessionProfitLossDollar / totalBaseline) * 100 : 0;
  const isProfit = sessionProfitLossDollar >= 0;

  // Exposure breakdown by Sector
  const sectorShareMap: Record<string, number> = {};
  stocks.forEach((s) => {
    const val = s.quantity * s.price;
    sectorShareMap[s.sector] = (sectorShareMap[s.sector] || 0) + val;
  });

  const sectorMetricsList = Object.keys(sectorShareMap).map((secName) => {
    const val = sectorShareMap[secName];
    const percentage = totalValue > 0 ? (val / totalValue) * 100 : 0;
    return {
      sector: secName,
      value: val,
      percentage,
    };
  }).sort((a, b) => b.value - a.value);

  // --- Handlers ---
  const handleSelectStock = (stock: Stock) => {
    setSelectedStock(stock);
    setEditQuantityVal(stock.quantity.toString());
    setEditPriceVal(stock.price.toString());
    setActiveTab("selected");
    setEditSuccessMsg("");
    setIsSidePanelOpen(true);
  };

  const handleUpdatePosition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStock) return;

    const qty = parseFloat(editQuantityVal);
    const p = parseFloat(editPriceVal);

    if (isNaN(qty) || qty < 0) {
      alert("Por favor, introduce una cantidad de acciones válida (mayor que cero).");
      return;
    }

    if (isNaN(p) || p <= 0) {
      alert("Por favor, introduce un precio válido de cotización.");
      return;
    }

    setStocks((prev) => {
      const copy = prev.map((item) => {
        if (item.ticker === selectedStock.ticker) {
          return {
            ...item,
            quantity: qty,
            price: p,
          };
        }
        return item;
      });
      localStorage.setItem("finviz_portfolio_stocks_v6", JSON.stringify(copy));
      return copy;
    });

    const activeFresh = { ...selectedStock, quantity: qty, price: p };
    setSelectedStock(activeFresh);
    setEditSuccessMsg("¡Posición actualizada con éxito!");
    setTimeout(() => setEditSuccessMsg(""), 3000);
  };

  const handleAddNewStock = (e: React.FormEvent) => {
    e.preventDefault();
    setAddNewError("");
    setAddNewSuccess(false);

    const tickerUpper = addNewTicker.trim().toUpperCase();
    const nameTrimmed = addNewName.trim();
    const qty = parseFloat(addNewQuantity);
    const pr = parseFloat(addNewPrice);

    if (!tickerUpper) {
      setAddNewError("Por favor, introduce el ticker (ej: META).");
      return;
    }

    if (!nameTrimmed) {
      setAddNewError("Por favor, introduce el nombre corporativo (ej: Meta Platforms Inc.).");
      return;
    }

    if (isNaN(qty) || qty <= 0) {
      setAddNewError("La cantidad de acciones debe ser un número mayor a cero.");
      return;
    }

    if (isNaN(pr) || pr <= 0) {
      setAddNewError("El precio de la acción debe ser mayor a cero.");
      return;
    }

    // Check if duplicate
    if (stocks.some(s => s.ticker === tickerUpper)) {
      setAddNewError(`El activo ${tickerUpper} ya existe en tu portfolio.`);
      return;
    }

    const newStock: Stock = {
      ticker: tickerUpper,
      name: nameTrimmed,
      quantity: qty,
      price: pr,
      prevPrice: pr, // initial base is the cost price
      sector: addNewSector,
    };

    setStocks(prev => {
      const advanced = [newStock, ...prev];
      localStorage.setItem("finviz_portfolio_stocks_v6", JSON.stringify(advanced));
      
      // Seed pre-filled sparkline history
      setPriceHistory(hist => {
        const points = Array.from({ length: 20 }, () => pr * (1 + (Math.random() - 0.5) * 0.01));
        points.push(pr);
        return {
          ...hist,
          [tickerUpper]: points
        };
      });

      return advanced;
    });

    // Select this newly added stock
    setSelectedStock(newStock);
    setEditQuantityVal(qty.toString());
    setEditPriceVal(pr.toString());
    setActiveTab("selected");

    // Clear inputs
    setAddNewTicker("");
    setAddNewName("");
    setAddNewQuantity("");
    setAddNewPrice("");
    setAddNewSuccess(true);
    setTimeout(() => setAddNewSuccess(false), 3000);
  };

  const handleFetchRealtimeQuotes = async () => {
    setIsFetchingRealtime(true);
    setRealtimeError(null);
    try {
      const tickers = stocks.map((s) => s.ticker).join(",");
      const res = await fetch(`/api/stocks/realtime?symbols=${encodeURIComponent(tickers)}`);
      if (!res.ok) {
        throw new Error(`Error de servidor: código ${res.status}`);
      }
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        const fetchedStocks = data.data; // Array of { ticker, price, prevPrice, name }
        
        // Map fetched data to actual stock list
        setStocks((prevStocks) => {
          const updated = prevStocks.map((oldStock) => {
            const fetched = fetchedStocks.find(
              (f: any) => f.ticker.toUpperCase() === oldStock.ticker.toUpperCase()
            );
            if (fetched && fetched.price !== null) {
              return {
                ...oldStock,
                price: parseFloat(fetched.price.toFixed(2)),
                prevPrice: parseFloat((fetched.prevPrice ?? oldStock.prevPrice).toFixed(2)),
                name: fetched.name || oldStock.name,
              };
            }
            return oldStock;
          });
          
          // Save to localstorage
          localStorage.setItem("finviz_portfolio_stocks_v6", JSON.stringify(updated));
          return updated;
        });

        // Initialize / update histories with this value if price actually updated
        setPriceHistory((prevHist) => {
          const revised = { ...prevHist };
          fetchedStocks.forEach((f: any) => {
            if (f.price !== null) {
              const currentHist = revised[f.ticker] || [];
              const lastEntry = currentHist[currentHist.length - 1];
              if (lastEntry !== f.price) {
                const chain = [...currentHist, f.price].slice(-35);
                revised[f.ticker] = chain;
              }
            }
          });
          return revised;
        });

        const now = new Date();
        setLastRealtimeUpdate(now.toLocaleTimeString());
        
        // Pause simulation automatically to preserve the real downloaded figures!
        setIsPaused(true);
      } else {
        throw new Error(data.error || "No se recibieron datos de cotizaciones válidos.");
      }
    } catch (err: any) {
      console.error("Error fetching realtime quotes:", err);
      setRealtimeError(err.message || "Fallo al conectar con el servidor.");
    } finally {
      setIsFetchingRealtime(false);
    }
  };

  const handleResetToSystemDefaults = () => {
    if (window.confirm("¿Seguro que deseas restaurar tu portfolio con las posiciones y cantidades de Noviembre 2026? Se borrarán tus cambios.")) {
      setStocks(INITIAL_STOCKS);
      localStorage.setItem("finviz_portfolio_stocks_v6", JSON.stringify(INITIAL_STOCKS));
      
      const apple = INITIAL_STOCKS.find(s => s.ticker === "AAPL");
      if (apple) {
        setSelectedStock(apple);
        setEditQuantityVal(apple.quantity.toString());
        setEditPriceVal(apple.price.toString());
      }
      setSearchQuery("");
      setAddNewError("");
    }
  };

  const handleResetSessionBaseline = () => {
    // Aligns yesterday close (prev price) with current price to reset session profit/loss to zero
    setStocks((prev) => {
      const resetedPrice = prev.map((s) => ({
        ...s,
        prevPrice: s.price,
      }));
      localStorage.setItem("finviz_portfolio_stocks_v6", JSON.stringify(resetedPrice));
      return resetedPrice;
    });
  };

  // --- Subcomponent: Live Sparkline Canvas drawing ---
  const SparklineChart = ({ ticker }: { ticker: string }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const historyPoints = priceHistory[ticker] || [];

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (historyPoints.length < 2) {
        // Draw static loading message
        ctx.fillStyle = "#52525b";
        ctx.font = "10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Generando datos...", w / 2, h / 2);
        return;
      }

      const minVal = Math.min(...historyPoints);
      const maxVal = Math.max(...historyPoints);
      const valRange = maxVal - minVal || 1;

      // Decide line color based on start vs end of chain
      const isUp = historyPoints[historyPoints.length - 1] >= historyPoints[0];
      const strokeColor = isUp ? "#10b981" : "#ef4444";

      // Draw vector path
      ctx.beginPath();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      historyPoints.forEach((val, idx) => {
        const xPos = (idx / (historyPoints.length - 1)) * (w - 12) + 6;
        const yPos = h - ((val - minVal) / valRange) * (h - 16) - 8;
        if (idx === 0) {
          ctx.moveTo(xPos, yPos);
        } else {
          ctx.lineTo(xPos, yPos);
        }
      });
      ctx.stroke();

      // Filled subtle gradient
      ctx.lineTo((w - 6), h);
      ctx.lineTo(6, h);
      ctx.closePath();
      const fillGrad = ctx.createLinearGradient(0, 0, 0, h);
      fillGrad.addColorStop(0, isUp ? "rgba(16, 185, 129, 0.18)" : "rgba(239, 68, 68, 0.18)");
      fillGrad.addColorStop(1, "rgba(9, 9, 11, 0)");
      ctx.fillStyle = fillGrad;
      ctx.fill();

      // Draw terminal pulsing node point
      const lastX = (w - 6);
      const lastY = h - ((historyPoints[historyPoints.length - 1] - minVal) / valRange) * (h - 16) - 8;
      ctx.beginPath();
      ctx.arc(lastX, lastY, 4, 0, 2 * Math.PI);
      ctx.fillStyle = strokeColor;
      ctx.fill();
    }, [historyPoints]);

    return (
      <div className="relative border border-zinc-800 bg-zinc-950/60 p-2 rounded-lg flex flex-col justify-end">
        <div className="flex items-center justify-between text-[10px] text-zinc-500 mb-2 font-mono">
          <span>HISTORIAL EN VIVO ({historyPoints.length} PUNTOS)</span>
          <span className="flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full inline-block ${historyPoints[historyPoints.length - 1] >= historyPoints[0] ? 'bg-emerald-400' : 'bg-red-400'}`} />
            Cotización Real
          </span>
        </div>
        <canvas ref={canvasRef} width={280} height={100} className="w-full h-[100px]" />
      </div>
    );
  };

  // Filtered stocks lists matching current search query
  const filteredStocksList = stocks.filter((s) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      s.ticker.toLowerCase().includes(q) ||
      s.name.toLowerCase().includes(q) ||
      s.sector.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.ceil(filteredStocksList.length / itemsPerPage);
  const currentTableStocks = filteredStocksList.slice(
    tablePage * itemsPerPage,
    (tablePage + 1) * itemsPerPage
  );

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(val);
  };

  return (
    <div className="min-h-dvh bg-[#050505] text-[#e0e0e0] flex flex-col antialiased overflow-x-clip">
      {/* HEADER BAR */}
      <header className="border-b border-[#222222] bg-[#111111]" id="app-header">
        <div className="max-w-[1600px] mx-auto safe-x py-3 sm:py-4 landscape-compact-header flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          
          {/* Top Row on Mobile/Tablet: Logo + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 xl:flex-1">
            {/* Logo & Portfolio overview metadata */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-[#059669] flex items-center justify-center text-white shadow-lg shadow-emerald-990/20 shrink-0">
                <Layers className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h1 className="text-base sm:text-lg lg:text-xl font-bold tracking-tight text-white uppercase truncate">
                    PORTFOLIO <span className="text-[#10b981]">CASTILLO URIA</span>
                  </h1>
                  <span className="text-[9px] sm:text-[10px] bg-[#10b981]/10 text-[#34d399] border border-[#10b981]/20 px-1.5 py-0.2 rounded font-sans uppercase font-bold shrink-0">
                    PRO
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-zinc-500 font-medium truncate">
                  Visualizador en tiempo real ({stocks.length} activos)
                </p>
              </div>
            </div>

            {/* SEARCH FIELD */}
            <div className="relative w-full sm:max-w-xs lg:max-w-sm shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar ticker (AAPL, NVDA) o sector..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-base md:text-xs pl-9 pr-12 py-1.5 sm:py-2 rounded bg-[#050505] border border-[#222222] text-[#e0e0e0] placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-[#10b981] focus:border-[#10b981] transition-all font-sans"
                id="ticker-search-input"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-zinc-400 hover:text-zinc-200 font-mono px-1 py-0.5"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* PRESETS & BASES */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Sizing basis selection */}
            <div className="flex items-center gap-0.5 bg-[#050505] border border-[#222222] p-0.5 rounded">
              <button
                onClick={() => setSizingBasis("value")}
                className={`px-2 sm:px-2.5 py-1.5 sm:py-1 rounded text-[11px] font-medium transition-all whitespace-nowrap ${
                  sizingBasis === "value"
                    ? "bg-[#222222] text-white shadow-sm font-semibold"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <span className="hidden sm:inline">Tamaño por Valor</span>
                <span className="sm:hidden">Valor</span>
              </button>
              <button
                onClick={() => setSizingBasis("quantity")}
                className={`px-2 sm:px-2.5 py-1.5 sm:py-1 rounded text-[11px] font-medium transition-all whitespace-nowrap ${
                  sizingBasis === "quantity"
                    ? "bg-[#222222] text-white shadow-sm font-semibold"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <span className="hidden sm:inline">Cantidad Acciones</span>
                <span className="sm:hidden">Acciones</span>
              </button>
            </div>

            {/* Quick Actions Reset */}
            <button
              onClick={handleResetToSystemDefaults}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded border border-[#222222] bg-[#111111] hover:bg-[#18181b] text-zinc-300 hover:text-white transition-all text-[11px] font-medium whitespace-nowrap"
              title="Restaurar portfolio original"
            >
              <RotateCcw className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="hidden sm:inline">Restaurar Nov 2026</span>
              <span className="sm:hidden">Nov 2026</span>
            </button>

            {/* Real-Time Stock Quotes On Demand Button */}
            <button
              onClick={handleFetchRealtimeQuotes}
              disabled={isFetchingRealtime}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded border transition-all text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                isFetchingRealtime
                  ? "bg-[#222222] border-[#333333] text-zinc-500"
                  : "bg-[#10b981]/15 border-[#10b981]/30 hover:bg-[#10b981]/25 text-[#34d399] hover:text-[#58f3be] shadow-sm active:translate-y-0.5"
              }`}
              title="Obtener cotizaciones en vivo reales desde Yahoo Finance"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isFetchingRealtime ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">{isFetchingRealtime ? "Actualizando..." : "Precios Reales (On-Demand)"}</span>
              <span className="sm:hidden">{isFetchingRealtime ? "Cargando..." : "Precios Reales"}</span>
            </button>

            {/* Slider / Drawer Open Button */}
            <button
              onClick={() => setIsSidePanelOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded border border-[#10b981]/40 bg-[#064e3b]/10 hover:bg-[#064e3b]/20 text-[#34d399] hover:text-[#58f3be] transition-all text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              title="Abrir panel de transacciones, sectores y detalles de acciones"
            >
              <Briefcase className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Transacciones y Sectores</span>
              <span className="sm:hidden">Panel</span>
            </button>

            {/* Features / Funcionalidades Guide Button */}
            <button
              onClick={() => setIsFeaturesOpen(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded border border-[#2a2a2e] bg-[#16161a] hover:bg-[#222228] text-zinc-200 hover:text-white transition-all text-[11px] font-semibold cursor-pointer whitespace-nowrap ml-auto sm:ml-0"
              title="Ver significado y funcionamiento de cada botón y funcionalidad"
              id="features-guide-button"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
              <span className="hidden sm:inline">Funcionalidades</span>
              <span className="sm:hidden">Features</span>
            </button>
          </div>

        </div>
      </header>

      {/* WORKSPACE & DASHBOARD PANEL */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto safe-x py-3 sm:py-4 landscape-compact-main flex flex-col gap-3 sm:gap-4" id="dashboard-workspace">
        
        {/* VALUE BANNER CARD */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 landscape-stats-grid gap-3 sm:gap-4 bg-[#111111] border border-[#222222] p-3.5 sm:p-5 rounded relative overflow-hidden" id="financial-statistics-banner">
          
          <div className="flex flex-col justify-between min-w-0">
            <div>
              <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">
                VALORACIÓN TOTAL DEL PORTFOLIO (USD)
              </span>
              <div className="text-2xl sm:text-2xl lg:text-3xl font-bold font-display tracking-tight text-white mb-1 font-mono truncate">
                {formatCurrency(totalValue)}
              </div>
            </div>
            <p className="text-[10px] text-zinc-500">
              Basado en {stocks.length} posiciones con cotización móvil.
            </p>
            <div className="mt-1 flex flex-col gap-1">
              {lastRealtimeUpdate && (
                <span className="text-[9px] text-[#34d399]/90 font-mono flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-[#34d399] rounded-full animate-pulse inline-block shrink-0" />
                  <span className="truncate">Yahoo Real: {lastRealtimeUpdate}</span>
                </span>
              )}
              {realtimeError && (
                <span className="text-[9px] text-[#f43f5e] font-mono leading-tight flex items-center gap-1">
                  ⚠️ Error: {realtimeError}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between border-t sm:border-t-0 sm:border-l border-[#222222] pt-3 sm:pt-0 sm:pl-4 lg:pl-5 min-w-0">
            <div>
              <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block mb-1">
                VARIACIÓN EN SESIÓN EN VIVO
              </span>
              <div className={`text-xl sm:text-2xl font-bold font-mono tracking-tight flex items-center gap-1.5 ${isProfit ? "text-[#34d399]" : "text-[#f43f5e]"}`}>
                {isProfit ? <TrendingUp className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse shrink-0" /> : <TrendingDown className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />}
                <span className="truncate">{isProfit ? "+" : ""}{formatCurrency(sessionProfitLossDollar)}</span>
              </div>
              <div className={`text-xs font-mono font-medium ${isProfit ? "text-[#34d399]/80" : "text-[#f43f5e]/80"}`}>
                {isProfit ? "+" : ""}{sessionProfitLossPercent.toFixed(2)}% desde arranque
              </div>
            </div>
            <div className="mt-2">
              <button
                onClick={handleResetSessionBaseline}
                className="text-[9px] font-semibold text-[#34d399] bg-[#10b981]/5 hover:bg-[#10b981]/10 border border-[#10b981]/10 px-2 py-1 rounded transition-all font-mono"
              >
                Fijar base de inicio (Reset P&L)
              </button>
            </div>
          </div>

          <div className="bg-[#050505] rounded p-3 border border-[#222222] flex flex-col justify-between sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 text-[11px] text-zinc-400 font-medium whitespace-nowrap">
                <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span>SIMULADOR DE MERCADO</span>
              </div>
              <span className="text-[10px] font-mono text-zinc-400">
                {(tickSpeed / 1000).toFixed(1)}s
              </span>
            </div>

            {/* MARKET SPEED & STATE */}
            <div className="flex items-center justify-between text-[11px] font-mono mt-2">
              <span className="text-zinc-500 font-sans">Dirección:</span>
              <span className="text-zinc-300 font-medium capitalize flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${
                  marketMode === "bullish" ? "bg-[#34d399]" :
                  marketMode === "bearish" ? "bg-[#f43f5e]" :
                  marketMode === "volatile" ? "bg-amber-400" : "bg-zinc-400"
                }`} />
                {marketMode === "bullish" && "Alcista 👍"}
                {marketMode === "bearish" && "Bajista 👎"}
                {marketMode === "volatile" && "Volátil 🔥"}
                {marketMode === "sideways" && "Lateral 📈"}
              </span>
            </div>

            {/* QUICK BUTTONS */}
            <div className="flex items-center justify-between gap-2 mt-2">
              <button
                onClick={() => setIsPaused(!isPaused)}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded text-[10px] font-bold tracking-wider transition-all uppercase cursor-pointer ${
                  isPaused 
                    ? "bg-[#10b981]/10 hover:bg-[#10b981]/20 text-[#34d399] border border-[#10b981]/20" 
                    : "bg-[#f43f5e]/10 hover:bg-[#f43f5e]/20 text-[#f43f5e] border border-[#f43f5e]/20"
                }`}
                id="toggle-sim-button"
              >
                {isPaused ? (
                  <>
                    <Play className="w-2.5 h-2.5" />
                    <span>Reanudar</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-2.5 h-2.5" />
                    <span>Pausar</span>
                  </>
                )}
              </button>
            </div>

          </div>

        </div>

        {/* REAL HEATMAP VISUALIZER BOX */}
        <div className="bg-[#111111] border border-[#222222] rounded flex flex-col shadow-xl">
          <Heatmap
            stocks={stocks}
            searchQuery={searchQuery}
            sizingBasis={sizingBasis}
            onSelectStock={handleSelectStock}
            hoveredStock={hoveredStock}
            onHoverStock={setHoveredStock}
            isPaused={isPaused}
            lastRealtimeUpdate={lastRealtimeUpdate}
          />
        </div>

        {/* LOWER STATUS AND CONTROL ROW */}
        <div className="flex flex-col sm:flex-row flex-wrap sm:items-center justify-between gap-3 p-3 sm:p-4 border border-[#222222] bg-[#111111] rounded text-xs text-zinc-500 font-mono">
          <div className="flex flex-wrap items-center gap-1.5">
            <Flame className="w-4 h-4 text-orange-500/80 shrink-0" />
            <span>Simular sesión:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(["bullish", "bearish", "volatile", "sideways"] as const).map((mode) => (
                <button
                  key={`mode-btn-${mode}`}
                  onClick={() => setMarketMode(mode)}
                  className={`px-2 py-1 rounded text-[10px] font-semibold transition-all uppercase cursor-pointer ${
                    marketMode === mode 
                      ? "bg-[#10b981]/10 text-[#34d399] border border-[#10b981]/20" 
                      : "bg-[#050505] border border-[#222222] text-zinc-500 hover:text-zinc-400"
                  }`}
                >
                  {mode === "bullish" && "Alcista"}
                  {mode === "bearish" && "Bajista"}
                  {mode === "volatile" && "Volátil"}
                  {mode === "sideways" && "Lateral"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span>Intervalo:</span>
            <input
              type="range"
              min="500"
              max="5000"
              step="500"
              value={tickSpeed}
              onChange={(e) => setTickSpeed(parseInt(e.target.value))}
              className="flex-1 sm:flex-none sm:w-28 accent-[#10b981] cursor-pointer h-1.5 rounded bg-[#050505]"
            />
            <span className="text-zinc-400 w-9 text-right">{(tickSpeed / 1000).toFixed(1)}s</span>
          </div>
        </div>

      </main>

      {/* BACKDROP OVERLAY */}
      {isSidePanelOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 transition-opacity duration-300"
          onClick={() => setIsSidePanelOpen(false)}
        />
      )}

      {/* RESPONSIVE DRAWER / SIDE OVER PANEL */}
      <div
        className={`fixed top-0 right-0 z-50 h-dvh w-full max-w-[100vw] sm:max-w-md md:max-w-lg bg-[#111111] border-l border-[#222222] shadow-2xl flex flex-col safe-drawer transform transition-transform duration-300 ease-in-out ${
          isSidePanelOpen ? "translate-x-0 pointer-events-auto visible" : "translate-x-full pointer-events-none invisible"
        }`}
        id="responsive-drawer-overlay"
      >
        {/* HEADER of Drawer */}
        <div className="flex items-center justify-between px-4 py-3 sm:p-4 landscape-drawer-pad border-b border-[#222222] bg-[#16161a] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-[#34d399] shrink-0" />
            <h2 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider truncate">
              Herramientas y Operaciones
            </h2>
          </div>
          <button
            onClick={() => setIsSidePanelOpen(false)}
            className="p-2 text-xs rounded border border-[#222222] text-zinc-400 hover:text-white bg-[#050505] transition-all cursor-pointer"
            title="Cerrar panel"
            aria-label="Cerrar panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* TABS OF SIDEBAR */}
        <div className="flex items-center border-b border-[#222222] bg-[#141416] p-1.5 sm:p-2 gap-1 shrink-0" id="drawer-tab-navigation">
          <button
            onClick={() => setActiveTab("selected")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-xs font-semibold transition-all ${
              activeTab === "selected"
                ? "bg-[#222222] text-white font-bold border border-[#333333]"
                : "text-zinc-500 hover:text-zinc-350"
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 text-[#34d399]" />
            <span>Activo</span>
          </button>
          <button
            onClick={() => setActiveTab("list")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-xs font-semibold transition-all ${
              activeTab === "list"
                ? "bg-[#222222] text-white font-bold border border-[#333333]"
                : "text-zinc-500 hover:text-zinc-350"
            }`}
          >
            <Plus className="w-3.5 h-3.5 text-[#34d399]" />
            <span>Transacción</span>
          </button>
          <button
            onClick={() => setActiveTab("sectors")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded text-xs font-semibold transition-all ${
              activeTab === "sectors"
                ? "bg-[#222222] text-white font-bold border border-[#333333]"
                : "text-zinc-500 hover:text-zinc-350"
            }`}
          >
            <PieChart className="w-3.5 h-3.5 text-[#34d399]" />
            <span>Sectores</span>
          </button>
        </div>

        {/* SCROLLABLE PANEL CONTENT */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4 text-xs" id="drawer-scroll-area">
          {/* ACTIVE TAB CONTENTS */}
          
          {/* TAB 1: SELECTED STOCK UTILITY & GRAPH */}
          {activeTab === "selected" && (
            <div className="space-y-4">
              {selectedStock ? (
                <div className="space-y-4">
                  {/* Header profile */}
                  <div className="bg-[#050505] p-4 rounded border border-[#222222] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold font-mono tracking-tight text-white bg-[#10b981]/10 px-2 py-0.5 rounded border border-[#10b981]/20">
                        {selectedStock.ticker}
                      </span>
                      <span className="text-[10px] uppercase font-bold text-zinc-400 bg-[#222222] px-2 py-0.5 rounded border border-[#333333] truncate max-w-[150px]">
                        {selectedStock.sector}
                      </span>
                    </div>
                    
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-bold text-zinc-100 leading-snug">
                        {selectedStock.name}
                      </h3>
                      <p className="text-[10px] text-zinc-500 font-mono">
                        Compañía pública operando en mercados de EE.UU.
                      </p>
                    </div>

                    {/* Numbers breakdown */}
                    <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-[#222222] font-mono">
                      <div>
                        <span className="text-[9px] text-zinc-500 block uppercase font-sans">Cotización actual:</span>
                        <span className="text-sm font-bold text-zinc-200">
                          {formatCurrency(selectedStock.price)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] text-zinc-500 block uppercase font-sans">Var. de Sesión:</span>
                        {(() => {
                          const pct = selectedStock.prevPrice > 0 
                            ? ((selectedStock.price - selectedStock.prevPrice) / selectedStock.prevPrice) * 100 
                            : 0;
                          const pos = pct >= 0;
                          return (
                            <span className={`text-sm font-bold block ${pos ? "text-[#34d399]" : "text-[#f43f5e]"}`}>
                              {pos ? "+" : ""}{pct.toFixed(2)}%
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Live Sparkline Graph */}
                  <SparklineChart ticker={selectedStock.ticker} />

                  {/* Position Details Form */}
                  <form onSubmit={handleUpdatePosition} className="bg-[#16161a] p-4 rounded border border-[#222222] space-y-3.5">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-300 font-bold">
                      <Edit3 className="w-3.5 h-3.5 text-[#34d399]" />
                      <span>Ajustar Posición en Portfolio</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-zinc-500 uppercase">Cantidad Acciones</label>
                        <input
                          type="number"
                          step="any"
                          value={editQuantityVal}
                          onChange={(e) => setEditQuantityVal(e.target.value)}
                          placeholder="674.649"
                          className="w-full text-base md:text-xs bg-[#050505] border border-[#222222] rounded px-2.5 py-2 md:py-1.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-[#10b981] focus:border-[#10b981] font-mono"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-zinc-500 uppercase">Precio Acción (USD)</label>
                        <input
                          type="number"
                          step="any"
                          value={editPriceVal}
                          onChange={(e) => setEditPriceVal(e.target.value)}
                          placeholder="345.51"
                          className="w-full text-base md:text-xs bg-[#050505] border border-[#222222] rounded px-2.5 py-2 md:py-1.5 text-zinc-100 focus:outline-none focus:ring-1 focus:ring-[#10b981] focus:border-[#10b981] font-mono"
                        />
                      </div>
                    </div>

                    <div className="bg-[#050505] p-2 rounded border border-[#222222] flex items-center justify-between text-xs font-mono">
                      <span className="text-zinc-500 font-sans">Valor total actual:</span>
                      <span className="font-mono font-bold text-zinc-200">
                        {formatCurrency(parseFloat(editQuantityVal || "0") * parseFloat(editPriceVal || "0"))}
                      </span>
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-[#059669] hover:bg-[#10b981] text-white py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-all shadow-md flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Guardar Posición
                    </button>

                    {editSuccessMsg && (
                      <div className="text-[11px] text-emerald-400 font-mono bg-emerald-500/5 border border-emerald-500/10 p-1.5 rounded text-center">
                        {editSuccessMsg}
                      </div>
                    )}
                  </form>
                </div>
              ) : (
                <div className="text-center py-20 text-xs text-zinc-500">
                  <p>Haz clic en cualquier celda del heatmap para ver gráfico y ajustar posición.</p>
                </div>
              )}

              {/* Foot Guide */}
              <div className="p-3 bg-[#10b981]/5 border border-[#10b981]/10 rounded space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#34d399] font-bold">
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>¿Cómo interpretar?</span>
                </div>
                <p className="text-[10px] text-zinc-400 leading-snug font-sans">
                  Las áreas del mosaico son proporcionales a la valuación neta de tu posición en el portfolio. El color representa las ganancias o pérdidas de cotización acumuladas en vivo.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: TRANSACTION / ADD NEW ASSET FORM */}
          {activeTab === "list" && (
            <div className="space-y-4">
              {/* Transaction list overview heading */}
              <div className="bg-[#16161a] p-4 rounded border border-[#222222] space-y-3">
                <div className="flex items-center gap-1.5 text-xs text-zinc-300 font-bold">
                  <Plus className="w-3.5 h-3.5 text-[#34d399]" />
                  <span>Agregar Nuevo Ticker al Portfolio</span>
                </div>

                <form onSubmit={handleAddNewStock} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase">Ticker</label>
                      <input
                        type="text"
                        placeholder="ej: MET"
                        value={addNewTicker}
                        onChange={(e) => setAddNewTicker(e.target.value)}
                        className="w-full text-base md:text-xs bg-[#050505] border border-[#222222] rounded px-2.5 py-2 md:py-1.5 text-zinc-100 placeholder-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#10b981] focus:border-[#10b981] font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase">Compañía</label>
                      <input
                        type="text"
                        placeholder="ej: Meta Plat."
                        value={addNewName}
                        onChange={(e) => setAddNewName(e.target.value)}
                        className="w-full text-base md:text-xs bg-[#050505] border border-[#222222] rounded px-2.5 py-2 md:py-1.5 text-zinc-100 placeholder-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#10b981] focus:border-[#10b981]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase block">Sector Industrial</label>
                    <select
                      value={addNewSector}
                      onChange={(e) => setAddNewSector(e.target.value)}
                      className="w-full text-base md:text-xs bg-[#050505] border border-[#222222] rounded px-2.5 py-2 md:py-1.5 text-zinc-300 focus:outline-none focus:ring-1 focus:ring-[#10b981] focus:border-[#10b981] cursor-pointer"
                    >
                      {Object.keys(SECTOR_COLORS).map((sec) => (
                        <option key={`opt-sec-${sec}`} className="bg-[#111111]" value={sec}>{sec}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase">Acciones / Qty</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="ej: 100"
                        value={addNewQuantity}
                        onChange={(e) => setAddNewQuantity(e.target.value)}
                        className="w-full text-base md:text-xs bg-[#050505] border border-[#222222] rounded px-2.5 py-2 md:py-1.5 text-zinc-100 placeholder-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#10b981] focus:border-[#10b981] font-mono"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase">Precio Compra (USD)</label>
                      <input
                        type="number"
                        step="any"
                        placeholder="ej: 150"
                        value={addNewPrice}
                        onChange={(e) => setAddNewPrice(e.target.value)}
                        className="w-full text-base md:text-xs bg-[#050505] border border-[#222222] rounded px-2.5 py-2 md:py-1.5 text-zinc-100 placeholder-zinc-700 focus:outline-none focus:ring-1 focus:ring-[#10b981] focus:border-[#10b981] font-mono"
                      />
                    </div>
                  </div>

                  {addNewError && (
                    <div className="text-[10px] text-red-400 font-mono bg-red-500/5 border border-red-500/10 p-1.5 rounded">
                      {addNewError}
                    </div>
                  )}

                  {addNewSuccess && (
                    <div className="text-[10px] text-emerald-400 font-mono bg-[#10b981]/5 border border-[#10b981]/10 p-1.5 rounded">
                      ¡Activo agregado al portfolio con éxito!
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full bg-[#059669] hover:bg-[#10b981] text-white py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-all shadow-md flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar al Mosaico
                  </button>
                </form>
              </div>

              {/* Table search overview list */}
              <div className="bg-[#16161a] p-4 rounded border border-[#222222] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-zinc-300">
                  <span>Lista de Posiciones</span>
                  <span className="font-mono text-[10px] opacity-60">
                    Mostrando {tablePage * itemsPerPage + 1}-
                    {Math.min((tablePage + 1) * itemsPerPage, filteredStocksList.length)} de {filteredStocksList.length}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-zinc-400 font-mono">
                    <thead>
                      <tr className="border-b border-[#222222] text-[9px] text-zinc-500 uppercase text-left">
                        <th className="py-1">Ticker</th>
                        <th className="py-1 text-right">Cant.</th>
                        <th className="py-1 text-right">Precio</th>
                        <th className="py-1 text-right flex justify-end gap-1">Valor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#222222]/50">
                      {currentTableStocks.map((st) => (
                        <tr
                          key={`table-row-${st.ticker}`}
                          onClick={() => handleSelectStock(st)}
                          className={`cursor-pointer transition-colors hover:bg-[#222222] ${
                            selectedStock && selectedStock.ticker === st.ticker ? "bg-[#222222] text-white font-bold" : ""
                          }`}
                        >
                          <td className="py-1 px-1 font-bold">{st.ticker}</td>
                          <td className="py-1 text-right">{new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(st.quantity)}</td>
                          <td className="py-1 text-right">${st.price.toFixed(1)}</td>
                          <td className="py-1 text-right text-zinc-200">${(st.quantity * st.price).toLocaleString("en-US", { maximumFractionDigits: 0 })}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination control footer bar */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between pt-1 border-t border-[#222222] text-[10px]">
                    <button
                      onClick={() => setTablePage(p => Math.max(0, p - 1))}
                      disabled={tablePage === 0}
                      className="text-[#34d399] hover:text-[#10b981] disabled:opacity-40 disabled:hover:text-[#34d399] font-bold"
                    >
                      Atrás
                    </button>
                    <span className="text-zinc-500">Pág {tablePage + 1} de {totalPages}</span>
                    <button
                      onClick={() => setTablePage(p => Math.min(totalPages - 1, p + 1))}
                      disabled={tablePage >= totalPages - 1}
                      className="text-[#34d399] hover:text-[#10b981] disabled:opacity-40 disabled:hover:text-[#34d399] font-bold"
                    >
                      Siguiente
                    </button>
                  </div>
                )}

              </div>
            </div>
          )}

          {/* TAB 3: SECTORS WEIGHT ANALYSIS EXPOSURE */}
          {activeTab === "sectors" && (
            <div className="bg-[#16161a] p-4 rounded border border-[#222222] flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs text-zinc-300 font-bold">
                  <PieChart className="w-3.5 h-3.5 text-[#34d399]" />
                  <span>Exposición de Sectores del Portfolio</span>
                </div>

                <p className="text-[10px] text-zinc-500 leading-snug">
                  Resumen estructurado del peso e inversión acumulada para cada sector industrial:
                </p>
              </div>

              {/* Progress bars list for each sector */}
              <div className="space-y-3.5 pr-1">
                {sectorMetricsList.map((metric) => {
                  return (
                    <div key={`sector-bar-${metric.sector}`} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-zinc-300 font-bold truncate">{metric.sector}</span>
                        <span className="text-zinc-400 shrink-0">
                          {formatCurrency(metric.value)} ({metric.percentage.toFixed(1)}%)
                        </span>
                      </div>
                      {/* Custom visual progress bar */}
                      <div className="h-1.5 w-full bg-[#050505] border border-[#222222] rounded overflow-hidden">
                        <div
                          className="h-full bg-[#10b981] rounded text-[9px]"
                          style={{ width: `${metric.percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Insights Summary */}
              <div className="p-3 bg-[#050505] border border-[#222222] rounded space-y-1 font-mono text-[10px] text-zinc-400">
                <div className="flex items-center justify-between text-zinc-500 text-[9px] font-sans font-bold uppercase mb-1">
                  <span>Métricas clave de balance:</span>
                  <span>PRO RESUMEN</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Sector líder:</span>
                  <span className="font-bold text-zinc-200 truncate">
                    {sectorMetricsList[0]?.sector || "Ninguno"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Varianza neta:</span>
                  <span className="font-bold text-zinc-200">
                    {sectorMetricsList.length} Sectores
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* DRAWER FOOTER UTILITY */}
        <div className="px-4 py-2.5 sm:p-4 landscape-drawer-pad border-t border-[#222222] bg-[#16161a] mt-auto shrink-0 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
          <span>Toca fuera para cerrar</span>
          <span className="text-[#34d399] font-bold">Modo Portátil</span>
        </div>
      </div>

      {/* FEATURES & FUNCTIONALITIES GUIDE MODAL */}
      <FeaturesModal isOpen={isFeaturesOpen} onClose={() => setIsFeaturesOpen(false)} />

      {/* FOOTER BAR */}
      <footer className="border-t border-[#222222] bg-[#111111] py-3.5 sm:py-4 safe-x safe-bottom text-center text-xs text-zinc-500 mt-auto" id="app-footer-bar">
        <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row items-center justify-between gap-2">
          <p>© 2026 Portfolio Castillo Uria. Desarrollado con precisión matemática de mosaico squarificado.</p>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 font-mono text-[10px]">
            <span>Adaptado para móvil, tablet y escritorio</span>
            <span className="text-zinc-700 hidden sm:inline">|</span>
            <span className="text-[#34d399] flex items-center gap-0.5">
              Finviz Style
              <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
