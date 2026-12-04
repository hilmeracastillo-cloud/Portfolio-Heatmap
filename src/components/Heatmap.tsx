import React, { useState, useEffect, useRef } from "react";
import { Stock } from "../types";
import { squarify, LaidOutNode, TreemapNode } from "../utils/treemap";
import { SECTOR_COLORS } from "../data/stocks";
import { Info, TrendingUp, TrendingDown, Layers, Sparkles } from "lucide-react";

interface HeatmapProps {
  stocks: Stock[];
  searchQuery: string;
  sizingBasis: "value" | "quantity";
  onSelectStock: (stock: Stock) => void;
  hoveredStock: Stock | null;
  onHoverStock: (stock: Stock | null) => void;
  isPaused?: boolean;
  lastRealtimeUpdate?: string | null;
}

export default function Heatmap({
  stocks,
  searchQuery,
  sizingBasis,
  onSelectStock,
  hoveredStock,
  onHoverStock,
  isPaused = true,
  lastRealtimeUpdate = null,
}: HeatmapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height: 500 });
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [activeTooltipStock, setActiveTooltipStock] = useState<Stock | null>(null);

  // Responsive Resize Observer + orientationchange recalculation for phones/tablets
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setDimensions((prev) =>
          Math.abs(prev.width - rect.width) > 0.5 || Math.abs(prev.height - rect.height) > 0.5
            ? { width: rect.width, height: rect.height }
            : prev
        );
      }
    };

    updateSize();

    const observer = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;
      const { width, height } = entries[0].contentRect;
      if (width > 0 && height > 0) {
        setDimensions({ width, height });
      }
    });

    observer.observe(el);

    const handleOrientation = () => {
      requestAnimationFrame(updateSize);
      setTimeout(updateSize, 150);
    };

    window.addEventListener("resize", updateSize);
    window.addEventListener("orientationchange", handleOrientation);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSize);
      window.removeEventListener("orientationchange", handleOrientation);
    };
  }, []);

  // Group stocks by sector
  const sectorsMap: Record<string, Stock[]> = {};
  stocks.forEach((s) => {
    if (!sectorsMap[s.sector]) {
      sectorsMap[s.sector] = [];
    }
    sectorsMap[s.sector].push(s);
  });

  // Calculate values based on sizing basis
  const getStockSize = (s: Stock) => {
    if (sizingBasis === "quantity") {
      return s.quantity;
    }
    return s.quantity * s.price; // Default: Total Value
  };

  // Prepare sector nodes for top-level treemap
  const sectorNodes: TreemapNode[] = Object.keys(sectorsMap).map((sectorName) => {
    const sectorStocks = sectorsMap[sectorName];
    const totalSectorValue = sectorStocks.reduce((sum, s) => sum + getStockSize(s), 0);
    return {
      id: sectorName,
      label: sectorName,
      value: totalSectorValue,
    };
  }).filter(node => node.value > 0);

  // Layout Sectors
  const laidOutSectors = squarify(
    sectorNodes,
    0,
    0,
    dimensions.width,
    dimensions.height
  );

  // Layout Stocks inside each Sector Rect
  const finalLaidOutStocks: (LaidOutNode & { sectorName: string; stockData: Stock })[] = [];

  laidOutSectors.forEach((sectorRect) => {
    const sectorStocks = sectorsMap[sectorRect.id] || [];
    
    // We deduct some height for the sector title if the sector box is tall enough
    const isCompactViewport = dimensions.width < 640 || dimensions.height < 360;
    const hasHeader = sectorRect.h > (isCompactViewport ? 22 : 24) && sectorRect.w > (isCompactViewport ? 48 : 60);
    const headerHeight = hasHeader ? (isCompactViewport ? 18 : 22) : 0;
    
    const stockNodes: TreemapNode[] = sectorStocks.map((s) => ({
      id: s.ticker,
      label: s.ticker,
      value: getStockSize(s),
      originalData: s,
    })).filter(node => node.value > 0);

    // Run squarify for stocks inside the remaining sector rectangle
    const stockRects = squarify(
      stockNodes,
      sectorRect.x + 1, // small margin
      sectorRect.y + headerHeight + 1,
      Math.max(0, sectorRect.w - 2),
      Math.max(0, sectorRect.h - headerHeight - 2)
    );

    stockRects.forEach((sr) => {
      finalLaidOutStocks.push({
        ...sr,
        sectorName: sectorRect.id,
        stockData: sr.originalData as Stock,
      });
    });
  });

  // Helper for stock background colors and borders based on percentage changes
  const getStockColorClass = (stock: Stock) => {
    const price = stock.price;
    const prev = stock.prevPrice;
    const change = prev > 0 ? ((price - prev) / prev) * 100 : 0;

    if (change >= 3.0) return "bg-[#059669] border-[#34d399] hover:bg-[#10b981] text-white";
    if (change >= 1.5) return "bg-[#065f46] border-[#059669] hover:bg-[#047857] text-[#e6f4ea]";
    if (change >= 0.5) return "bg-[#022c22] border-[#065f46] hover:bg-[#064e3b] text-[#a7f3d0]";
    if (change <= -3.0) return "bg-[#e11d48] border-[#fda4af] hover:bg-[#f43f5e] text-white";
    if (change <= -1.5) return "bg-[#9f1239] border-[#e11d48] hover:bg-[#be123c] text-[#ffe4e6]";
    if (change <= -0.5) return "bg-[#4c0519] border-[#9f1239] hover:bg-[#881337] text-[#fecdd3]";
    
    return "bg-[#18181b] border-[#3f3f46] hover:bg-[#27272a] text-[#d4d4d8]";
  };

  // Floating tooltip tracker
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const bounds = containerRef.current.getBoundingClientRect();
    const x = e.clientX - bounds.left;
    const y = e.clientY - bounds.top;
    
    // Position tooltip safely inside container bounds
    const tooltipW = 256;
    const tooltipH = 195;
    setTooltipPos({
      x: Math.max(8, x + 15 + tooltipW > dimensions.width ? x - tooltipW - 15 : x + 15),
      y: Math.max(8, y + 15 + tooltipH > dimensions.height ? y - tooltipH - 10 : y + 15),
    });
  };

  const handleMouseEnterStock = (stock: Stock) => {
    onHoverStock(stock);
    setActiveTooltipStock(stock);
  };

  const handleMouseLeaveStock = () => {
    onHoverStock(null);
    setActiveTooltipStock(null);
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(val);
  };

  const formatCompactCurrency = (val: number) => {
    if (sizingBasis === "quantity") {
      return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(val);
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(val);
  };

  return (
    <div className="relative flex flex-col h-full select-none" id="heatmap-section">
      {/* Legend & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 py-2 sm:px-4 sm:py-2.5 border-b border-zinc-800 bg-zinc-900/60" id="heatmap-legend-bar">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Layers className="w-3.5 h-3.5 text-zinc-400 shrink-0 hidden sm:block" />
          <span className="text-[10px] sm:text-xs font-semibold text-zinc-400 uppercase tracking-wider">
            <span className="hidden sm:inline">Leyenda de Cambios (%):</span>
            <span className="sm:hidden">Var. %:</span>
          </span>
          <div className="flex items-center gap-1 text-[9px] sm:text-[10px] font-mono">
            <span className="px-1 sm:px-1.5 py-0.5 rounded bg-red-600 text-white font-bold">-3%</span>
            <span className="px-1 sm:px-1.5 py-0.5 rounded bg-red-700 text-white">-2%</span>
            <span className="px-1 sm:px-1.5 py-0.5 rounded bg-red-800 text-zinc-200">-1%</span>
            <span className="px-1 sm:px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">0%</span>
            <span className="px-1 sm:px-1.5 py-0.5 rounded bg-emerald-800 text-zinc-200">+1%</span>
            <span className="px-1 sm:px-1.5 py-0.5 rounded bg-emerald-700 text-white">+2%</span>
            <span className="px-1 sm:px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold">+3%</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-xs text-zinc-400">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                !isPaused
                  ? "bg-amber-400 animate-pulse"
                  : lastRealtimeUpdate
                  ? "bg-emerald-400"
                  : "bg-zinc-500"
              }`}
            />
            <span className="truncate">
              {!isPaused
                ? "Simulación en Vivo"
                : lastRealtimeUpdate
                ? `Yahoo Real (${lastRealtimeUpdate})`
                : "Portafolio Base"}
            </span>
          </div>
          {searchQuery && (
            <div className="flex items-center gap-1 bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded text-indigo-400 font-mono text-[10px]">
              <Sparkles className="w-3 h-3 animate-spin" />
              <span className="truncate max-w-[110px]">&quot;{searchQuery}&quot;</span>
            </div>
          )}
        </div>
      </div>

      {/* Heatmap Area Wrapper */}
      <div
        ref={containerRef}
        onMouseMove={handleMouseMove}
        className="relative flex-1 min-h-[260px] bg-zinc-950 overflow-hidden cursor-crosshair border border-zinc-900 touch-manipulation"
        id="treemap-visualizer"
      >
        {/* Render Sectors outline */}
        {laidOutSectors.map((sector) => {
          const colorMeta = SECTOR_COLORS[sector.id] || { border: "border-zinc-800", bg: "bg-zinc-900/10", text: "text-zinc-500" };
          const isCompactViewport = dimensions.width < 640 || dimensions.height < 360;
          const hasHeader = sector.h > (isCompactViewport ? 22 : 24) && sector.w > (isCompactViewport ? 48 : 60);
          const showSectorValue = sector.w >= 105;
          
          return (
            <div
              key={`sector-box-${sector.id}`}
              style={{
                position: "absolute",
                left: sector.x,
                top: sector.y,
                width: sector.w,
                height: sector.h,
              }}
              className={`border ${colorMeta.border} ${colorMeta.bg} pointer-events-none transition-all duration-300`}
              id={`sector-${sector.id.toLowerCase().replace(/\s+/g, '-')}`}
            >
              {hasHeader && (
                <div
                  className="px-1.5 sm:px-2 py-0.5 text-[8px] sm:text-[9px] font-bold tracking-wider text-zinc-400 uppercase select-none flex items-center justify-between gap-1 border-b border-zinc-900/20 bg-zinc-900/40"
                  style={{ height: isCompactViewport ? "17px" : "20px" }}
                >
                  <span className="truncate">{sector.id}</span>
                  {showSectorValue && (
                    <span className="font-mono text-[8px] opacity-70 font-medium shrink-0">
                      {sector.w < 190 ? formatCompactCurrency(sector.value) : (sizingBasis === "quantity" ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(sector.value) : formatCurrency(sector.value))}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Render Stocks */}
        {finalLaidOutStocks.map((stockNode) => {
          const { stockData, x, y, w, h } = stockNode;
          const currentPrice = stockData.price;
          const prevPrice = stockData.prevPrice;
          const percentChange = prevPrice > 0 ? ((currentPrice - prevPrice) / prevPrice) * 100 : 0;
          
          // Check query matching
          const isSearching = searchQuery.trim().length > 0;
          const isMatched = isSearching && (
            stockData.ticker.toLowerCase().includes(searchQuery.toLowerCase()) ||
            stockData.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            stockData.sector.toLowerCase().includes(searchQuery.toLowerCase())
          );

          const opacityClass = isSearching && !isMatched ? "opacity-20 saturate-50 scale-95" : "opacity-100";
          const queryHighlightClass = isMatched ? "ring-2 ring-indigo-400 z-10 shadow-lg shadow-indigo-500/20 scale-102" : "border-zinc-950/60";

          // Responsive text layout size gates for phone, tablet & desktop
          const showTicker = w >= 28 && h >= 18;
          const showChange = w >= 42 && h >= 32;
          const showPriceLabel = w >= 66 && h >= 50;

          const tickerFontSize =
            w < 42 || h < 26
              ? "text-[8px] leading-none"
              : w < 64
              ? "text-[10px] leading-tight"
              : w < 105
              ? "text-xs leading-tight"
              : "text-sm md:text-base leading-tight";
          const percentFontSize =
            w < 54
              ? "text-[8px] leading-none"
              : w < 100
              ? "text-[10px] leading-tight"
              : "text-xs leading-tight";

          // Check if hovering
          const isHoveredSystemWide = hoveredStock && hoveredStock.ticker === stockData.ticker;

          return (
            <div
              key={`stock-tile-${stockData.ticker}`}
              onClick={() => onSelectStock(stockData)}
              onMouseEnter={() => handleMouseEnterStock(stockData)}
              onMouseLeave={handleMouseLeaveStock}
              style={{
                position: "absolute",
                left: x,
                top: y,
                width: w,
                height: h,
              }}
              className={`
                border overflow-hidden flex flex-col justify-center items-center font-sans tracking-tight rounded-sm transition-all duration-300 cursor-pointer touch-manipulation active:brightness-125
                ${getStockColorClass(stockData)}
                ${opacityClass}
                ${queryHighlightClass}
                ${isHoveredSystemWide ? "ring-2 ring-white z-20 scale-102 shadow-lg brightness-110" : ""}
              `}
              id={`tile-${stockData.ticker.toLowerCase()}`}
            >
              {/* Pulsing indicator when updating */}
              {stockData.price !== stockData.prevPrice && (
                <div 
                  className={`absolute inset-0 pointer-events-none transition-opacity duration-1000 opacity-0 bg-transparent ${
                    stockData.price > stockData.prevPrice ? 'animate-pulse bg-emerald-400/20' : 'animate-pulse bg-red-400/20'
                  }`}
                />
              )}

              {showTicker && (
                <span className={`font-bold tracking-wide ${tickerFontSize} ${isMatched ? 'text-indigo-200' : ''}`}>
                  {stockData.ticker}
                </span>
              )}
              {showChange && (
                <span className={`font-mono font-semibold ${percentFontSize} mt-0.5`}>
                  {percentChange >= 0 ? "+" : ""}{percentChange.toFixed(2)}%
                </span>
              )}
              {showPriceLabel && (
                <span className="text-[9px] opacity-75 font-mono mt-1 text-center truncate max-w-full px-1">
                  {formatCurrency(currentPrice)}
                </span>
              )}
            </div>
          );
        })}

        {/* Floating Tooltip HTML over the Treemap Area */}
        {activeTooltipStock && (
          <div
            style={{
              position: "absolute",
              left: tooltipPos.x,
              top: tooltipPos.y,
              pointerEvents: "none",
            }}
            className="hover-tooltip-only z-50 w-64 bg-zinc-900 border border-[#222222] rounded-lg shadow-2xl p-3.5 space-y-2.5 shadow-black/80 ring-1 ring-white/10"
            id="heatmap-floating-tooltip"
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b border-zinc-800 pb-1.5">
              <div className="min-w-0">
                <span className="inline-block text-xs font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/20 rounded-md px-1.5 py-0.5 font-mono">
                  {activeTooltipStock.ticker}
                </span>
                <h4 className="text-xs font-bold text-zinc-100 truncate mt-1">
                  {activeTooltipStock.name}
                </h4>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-zinc-400 block font-mono">
                  {activeTooltipStock.sector}
                </span>
              </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-zinc-950/40 border border-zinc-850/50 rounded p-1.5">
                <span className="text-[9px] text-zinc-500 block uppercase font-semibold">Precio Actual:</span>
                <span className="font-mono font-bold text-zinc-200">
                  {formatCurrency(activeTooltipStock.price)}
                </span>
              </div>
              <div className="bg-zinc-950/40 border border-zinc-850/50 rounded p-1.5">
                <span className="text-[9px] text-zinc-500 block uppercase font-semibold">Cambio Hoy:</span>
                {(() => {
                  const chgPrct = activeTooltipStock.prevPrice > 0 
                    ? ((activeTooltipStock.price - activeTooltipStock.prevPrice) / activeTooltipStock.prevPrice) * 100 
                    : 0;
                  const isPos = chgPrct >= 0;
                  return (
                    <div className={`flex items-center font-mono font-bold gap-0.5 ${isPos ? "text-emerald-400" : "text-red-400"}`}>
                      {isPos ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      <span>{isPos ? "+" : ""}{chgPrct.toFixed(2)}%</span>
                    </div>
                  );
                })()}
              </div>
              <div className="bg-zinc-950/40 border border-zinc-850/50 rounded p-1.5">
                <span className="text-[9px] text-zinc-500 block uppercase font-semibold">Tus Acciones:</span>
                <span className="font-mono font-bold text-zinc-200">
                  {new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 }).format(activeTooltipStock.quantity)}
                </span>
              </div>
              <div className="bg-zinc-950/40 border border-zinc-850/50 rounded p-1.5">
                <span className="text-[9px] text-zinc-500 block uppercase font-semibold">Valor Total:</span>
                <span className="font-mono font-bold text-zinc-100">
                  {formatCurrency(activeTooltipStock.quantity * activeTooltipStock.price)}
                </span>
              </div>
            </div>

            {/* Tooltip Footer */}
            <div className="text-[9px] text-zinc-500 flex items-center justify-between border-t border-zinc-800 pt-1.5">
              <span>Actualizado en tiempo real</span>
              <span className="font-mono text-zinc-500">
                P/L: {(() => {
                  const profit = activeTooltipStock.quantity * (activeTooltipStock.price - activeTooltipStock.prevPrice);
                  return (profit >= 0 ? "+" : "") + formatCurrency(profit);
                })()}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
