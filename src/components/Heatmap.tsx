import React, { useState, useEffect, useRef, useMemo } from "react";
import { Stock } from "../types";
import { squarify, LaidOutNode, TreemapNode } from "../utils/treemap";
import { SECTOR_COLORS } from "../data/stocks";
import { TrendingUp, TrendingDown, Layers, Sparkles, LayoutGrid, Square, PieChart, ArrowLeft } from "lucide-react";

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

interface SectorGroup {
  sector: string;
  stocks: Stock[];
  value: number;
  dollarValue: number;
  prevDollarValue: number;
  changeDollar: number;
  changePercent: number;
  percentage: number;
}

// Helper for background colors and borders based on percentage changes
function getChangeColorClass(change: number) {
  if (change >= 3.0) return "bg-[#059669] border-[#34d399] hover:bg-[#10b981] text-white";
  if (change >= 1.5) return "bg-[#065f46] border-[#059669] hover:bg-[#047857] text-[#e6f4ea]";
  if (change >= 0.5) return "bg-[#022c22] border-[#065f46] hover:bg-[#064e3b] text-[#a7f3d0]";
  if (change <= -3.0) return "bg-[#e11d48] border-[#fda4af] hover:bg-[#f43f5e] text-white";
  if (change <= -1.5) return "bg-[#9f1239] border-[#e11d48] hover:bg-[#be123c] text-[#ffe4e6]";
  if (change <= -0.5) return "bg-[#4c0519] border-[#9f1239] hover:bg-[#881337] text-[#fecdd3]";

  return "bg-[#18181b] border-[#3f3f46] hover:bg-[#27272a] text-[#d4d4d8]";
}

function getStockColorClass(stock: Stock) {
  const price = stock.price;
  const prev = stock.prevPrice;
  const change = prev > 0 ? ((price - prev) / prev) * 100 : 0;
  return getChangeColorClass(change);
}

function formatCurrency(val: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(val);
}

function formatCompactValue(val: number, sizingBasis: "value" | "quantity") {
  if (sizingBasis === "quantity") {
    return `${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(val)} acc.`;
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(val);
}

interface SectorTreemapBoxProps {
  group: SectorGroup;
  widthPercent: number;
  rowHeightClass: string;
  sizingBasis: "value" | "quantity";
  searchQuery: string;
  hoveredStock: Stock | null;
  onSelectStock: (stock: Stock) => void;
  onHoverEnter: (stock: Stock) => void;
  onHoverLeave: () => void;
}

const SectorTreemapBox: React.FC<SectorTreemapBoxProps> = ({
  group,
  widthPercent,
  rowHeightClass,
  sizingBasis,
  searchQuery,
  hoveredStock,
  onSelectStock,
  onHoverEnter,
  onHoverLeave,
}) => {
  const innerRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ width: 300, height: 180 });

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setDims((prev) =>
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
        setDims({ width, height });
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

  const stockRects = useMemo(() => {
    const nodes: TreemapNode[] = group.stocks
      .map((s) => ({
        id: s.ticker,
        label: s.ticker,
        value: sizingBasis === "quantity" ? s.quantity : s.quantity * s.price,
        originalData: s,
      }))
      .filter((n) => n.value > 0);

    return squarify(nodes, 0, 0, dims.width, dims.height);
  }, [group.stocks, sizingBasis, dims.width, dims.height]);

  const colorMeta = SECTOR_COLORS[group.sector] || {
    border: "border-zinc-800",
    bg: "bg-[#121212]",
    text: "text-zinc-300",
  };

  return (
    <div
      style={
        {
          "--sector-basis": `${widthPercent}%`,
          "--sector-grow": widthPercent,
        } as React.CSSProperties
      }
      className={`sector-row-item flex flex-col border ${colorMeta.border} bg-[#0d0d10] rounded overflow-hidden min-w-0 ${rowHeightClass}`}
      id={`sector-card-${group.sector.toLowerCase().replace(/\s+/g, "-")}`}
    >
      {/* Always-visible, crisp Sector Header */}
      <div
        className="px-2.5 py-1.5 bg-[#15151a] border-b border-[#25252b] flex items-center justify-between gap-2 shrink-0"
        title={`${group.sector} — ${formatCurrency(group.value)} (${group.percentage.toFixed(1)}%)`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider truncate ${colorMeta.text}`}>
            {group.sector}
          </span>
          <span className="text-[9px] text-zinc-500 font-mono shrink-0">
            ({group.stocks.length})
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[9px] sm:text-[10px] text-zinc-400 shrink-0">
          <span className="text-zinc-300 font-semibold">
            {formatCompactValue(group.value, sizingBasis)}
          </span>
          <span className="text-zinc-500 hidden md:inline">
            {group.percentage.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Inner Squarified Treemap for this Sector's Stocks */}
      <div ref={innerRef} className="relative flex-1 w-full bg-zinc-950 overflow-hidden touch-manipulation">
        {stockRects.map((sr) => {
          const stockData = sr.originalData as Stock;
          const { x, y, w, h } = sr;
          const currentPrice = stockData.price;
          const prevPrice = stockData.prevPrice;
          const percentChange = prevPrice > 0 ? ((currentPrice - prevPrice) / prevPrice) * 100 : 0;

          const isSearching = searchQuery.trim().length > 0;
          const isMatched =
            isSearching &&
            (stockData.ticker.toLowerCase().includes(searchQuery.toLowerCase()) ||
              stockData.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
              stockData.sector.toLowerCase().includes(searchQuery.toLowerCase()));

          const opacityClass = isSearching && !isMatched ? "opacity-20 saturate-50 scale-95" : "opacity-100";
          const queryHighlightClass = isMatched
            ? "ring-2 ring-indigo-400 z-10 shadow-lg shadow-indigo-500/20 scale-102"
            : "border-zinc-950/70";

          const showTicker = w >= 26 && h >= 16;
          const showChange = w >= 40 && h >= 30;
          const showPriceLabel = w >= 64 && h >= 48;

          const tickerFontSize =
            w < 40 || h < 24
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

          const isHoveredSystemWide = hoveredStock && hoveredStock.ticker === stockData.ticker;

          return (
            <div
              key={`stock-tile-${stockData.ticker}`}
              onClick={() => onSelectStock(stockData)}
              onMouseEnter={() => onHoverEnter(stockData)}
              onMouseLeave={onHoverLeave}
              style={{
                position: "absolute",
                left: x,
                top: y,
                width: w,
                height: h,
              }}
              className={`
                border overflow-hidden flex flex-col justify-center items-center font-sans tracking-tight rounded-[2px] transition-all duration-300 cursor-pointer touch-manipulation active:brightness-125
                ${getStockColorClass(stockData)}
                ${opacityClass}
                ${queryHighlightClass}
                ${isHoveredSystemWide ? "ring-2 ring-white z-20 scale-102 shadow-lg brightness-110" : ""}
              `}
              id={`tile-${stockData.ticker.toLowerCase()}`}
            >
              {stockData.price !== stockData.prevPrice && (
                <div
                  className={`absolute inset-0 pointer-events-none transition-opacity duration-1000 opacity-0 bg-transparent ${
                    stockData.price > stockData.prevPrice
                      ? "animate-pulse bg-emerald-400/20"
                      : "animate-pulse bg-red-400/20"
                  }`}
                />
              )}

              {showTicker && (
                <span className={`font-bold tracking-wide px-0.5 truncate max-w-full ${tickerFontSize} ${isMatched ? "text-indigo-200" : ""}`}>
                  {stockData.ticker}
                </span>
              )}
              {showChange && (
                <span className={`font-mono font-semibold ${percentFontSize} mt-0.5`}>
                  {percentChange >= 0 ? "+" : ""}
                  {percentChange.toFixed(2)}%
                </span>
              )}
              {showPriceLabel && (
                <span className="text-[9px] opacity-75 font-mono mt-0.5 text-center truncate max-w-full px-1">
                  {formatCurrency(currentPrice)}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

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
  const wrapperRef = useRef<HTMLDivElement>(null);
  const classicContainerRef = useRef<HTMLDivElement>(null);
  const [layoutMode, setLayoutMode] = useState<"rows" | "sectors" | "classic">("rows");
  const [focusedSector, setFocusedSector] = useState<string | null>(null);
  const [classicDimensions, setClassicDimensions] = useState({ width: 800, height: 500 });
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [activeTooltipStock, setActiveTooltipStock] = useState<Stock | null>(null);

  // Resize observer for classic single-mosaic mode
  useEffect(() => {
    if (layoutMode !== "classic") return;
    const el = classicContainerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setClassicDimensions((prev) =>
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
        setClassicDimensions({ width, height });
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
  }, [layoutMode]);

  const getStockSize = (s: Stock) => {
    if (sizingBasis === "quantity") return s.quantity;
    return s.quantity * s.price;
  };

  // Group stocks by sector and sort by descending value
  const sectorGroups: SectorGroup[] = useMemo(() => {
    const sectorsMap: Record<string, Stock[]> = {};
    stocks.forEach((s) => {
      if (!sectorsMap[s.sector]) {
        sectorsMap[s.sector] = [];
      }
      sectorsMap[s.sector].push(s);
    });

    const total = stocks.reduce((sum, s) => sum + getStockSize(s), 0);

    return Object.keys(sectorsMap)
      .map((sector) => {
        const sectorStocks = sectorsMap[sector];
        const value = sectorStocks.reduce((sum, s) => sum + getStockSize(s), 0);
        const dollarValue = sectorStocks.reduce((sum, s) => sum + s.quantity * s.price, 0);
        const prevDollarValue = sectorStocks.reduce((sum, s) => sum + s.quantity * s.prevPrice, 0);
        const changeDollar = dollarValue - prevDollarValue;
        const changePercent = prevDollarValue > 0 ? (changeDollar / prevDollarValue) * 100 : 0;
        return {
          sector,
          stocks: sectorStocks,
          value,
          dollarValue,
          prevDollarValue,
          changeDollar,
          changePercent,
          percentage: total > 0 ? (value / total) * 100 : 0,
        };
      })
      .filter((g) => g.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [stocks, sizingBasis]);

  // Split sectors cleanly into 3 horizontal rows (largest sectors on row 1, medium on row 2, smaller on row 3)
  const sectorRows = useMemo<SectorGroup[][]>(() => {
    const n = sectorGroups.length;
    if (n === 0) return [];
    if (n <= 3) return [sectorGroups];

    const row1Count = Math.floor(n / 3);
    const row2Count = Math.floor((n + 1) / 3);
    const row1 = sectorGroups.slice(0, row1Count);
    const row2 = sectorGroups.slice(row1Count, row1Count + row2Count);
    const row3 = sectorGroups.slice(row1Count + row2Count);

    return [row1, row2, row3].filter((r) => r.length > 0);
  }, [sectorGroups]);

  // Compute proportional yet readable width percentages within each row
  const computeRowWidths = (row: SectorGroup[]): number[] => {
    const rowTotal = row.reduce((sum, g) => sum + g.value, 0);
    const k = row.length;
    if (k === 1) return [100];

    const minShare = k >= 4 ? 17 : 22; // Guarantee every sector name fits clearly
    const blended = row.map((g) => {
      const raw = rowTotal > 0 ? (g.value / rowTotal) * 100 : 100 / k;
      return Math.max(minShare, raw * 0.62 + (100 / k) * 0.38);
    });

    const sumBlended = blended.reduce((a, b) => a + b, 0);
    return blended.map((v) => (v / sumBlended) * 100);
  };

  // Classic single-mosaic computation
  const { laidOutSectors, finalLaidOutStocks } = useMemo(() => {
    if (layoutMode !== "classic") {
      return { laidOutSectors: [] as LaidOutNode[], finalLaidOutStocks: [] as (LaidOutNode & { sectorName: string; stockData: Stock })[] };
    }

    const sectorNodes: TreemapNode[] = sectorGroups.map((g) => ({
      id: g.sector,
      label: g.sector,
      value: g.value,
    }));

    const sectors = squarify(sectorNodes, 0, 0, classicDimensions.width, classicDimensions.height);
    const stocksOut: (LaidOutNode & { sectorName: string; stockData: Stock })[] = [];

    const isCompactViewport = classicDimensions.width < 640 || classicDimensions.height < 360;

    sectors.forEach((sectorRect) => {
      const group = sectorGroups.find((g) => g.sector === sectorRect.id);
      const sectorStocks = group ? group.stocks : [];

      const hasHeader = sectorRect.h > (isCompactViewport ? 22 : 24) && sectorRect.w > (isCompactViewport ? 48 : 60);
      const headerHeight = hasHeader ? (isCompactViewport ? 18 : 22) : 0;

      const stockNodes: TreemapNode[] = sectorStocks
        .map((s) => ({
          id: s.ticker,
          label: s.ticker,
          value: getStockSize(s),
          originalData: s,
        }))
        .filter((node) => node.value > 0);

      const stockRects = squarify(
        stockNodes,
        sectorRect.x + 1,
        sectorRect.y + headerHeight + 1,
        Math.max(0, sectorRect.w - 2),
        Math.max(0, sectorRect.h - headerHeight - 2)
      );

      stockRects.forEach((sr) => {
        stocksOut.push({
          ...sr,
          sectorName: sectorRect.id,
          stockData: sr.originalData as Stock,
        });
      });
    });

    return { laidOutSectors: sectors, finalLaidOutStocks: stocksOut };
  }, [layoutMode, sectorGroups, classicDimensions, sizingBasis]);

  // Floating tooltip tracker relative to outer heatmap wrapper
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!wrapperRef.current) return;
    const bounds = wrapperRef.current.getBoundingClientRect();
    const x = e.clientX - bounds.left;
    const y = e.clientY - bounds.top;

    const tooltipW = 256;
    const tooltipH = 195;
    setTooltipPos({
      x: Math.max(8, x + 15 + tooltipW > bounds.width ? x - tooltipW - 15 : x + 15),
      y: Math.max(8, y + 15 + tooltipH > bounds.height ? y - tooltipH - 10 : y + 15),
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

  const rowHeightClasses = [
    "h-[220px] sm:h-[240px] lg:h-[275px]",
    "h-[195px] sm:h-[210px] lg:h-[235px]",
    "h-[180px] sm:h-[190px] lg:h-[215px]",
  ];

  return (
    <div
      ref={wrapperRef}
      onMouseMove={handleMouseMove}
      className="relative flex flex-col w-full select-none"
      id="heatmap-section"
    >
      {/* Legend, Status & View Mode Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 py-2 sm:px-4 sm:py-2.5 border-b border-zinc-800 bg-zinc-900/60"
        id="heatmap-legend-bar"
      >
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

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[10px] sm:text-xs text-zinc-400">
          {/* Layout Mode Toggle: 3 Líneas vs Solo Sectores vs Mosaico */}
          <div className="flex items-center gap-0.5 bg-[#050505] border border-[#222222] p-0.5 rounded">
            <button
              onClick={() => {
                setLayoutMode("rows");
                setFocusedSector(null);
              }}
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium transition-all cursor-pointer ${
                layoutMode === "rows"
                  ? "bg-[#222222] text-white font-semibold"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
              title="Organizar sectores y acciones en 3 líneas horizontales"
            >
              <LayoutGrid className="w-3 h-3" />
              <span>3 Líneas</span>
            </button>
            <button
              onClick={() => {
                setLayoutMode("sectors");
                setFocusedSector(null);
              }}
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium transition-all cursor-pointer ${
                layoutMode === "sectors"
                  ? "bg-[#222222] text-white font-semibold"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
              title="Ver únicamente el resumen visual de sectores industriales"
            >
              <PieChart className="w-3 h-3" />
              <span>Sectores</span>
            </button>
            <button
              onClick={() => {
                setLayoutMode("classic");
                setFocusedSector(null);
              }}
              className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium transition-all cursor-pointer ${
                layoutMode === "classic"
                  ? "bg-[#222222] text-white font-semibold"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
              title="Mosaico único estilo Finviz"
            >
              <Square className="w-3 h-3" />
              <span>Mosaico</span>
            </button>
          </div>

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

      {/* MODE 1: 3-ROW SECTOR GRID (DEFAULT) */}
      {layoutMode === "rows" ? (
        <div
          className="flex flex-col gap-2 sm:gap-2.5 p-2 sm:p-2.5 bg-[#08080a]"
          id="treemap-rows-visualizer"
        >
          {sectorRows.map((row, rowIndex) => {
            const widths = computeRowWidths(row);
            const rowHeightClass = rowHeightClasses[rowIndex] || rowHeightClasses[2];

            return (
              <div
                key={`sector-row-${rowIndex}`}
                className="flex flex-col sm:flex-row gap-2 sm:gap-2.5 w-full"
              >
                {row.map((group, idx) => (
                  <SectorTreemapBox
                    key={`sector-group-${group.sector}`}
                    group={group}
                    widthPercent={widths[idx]}
                    rowHeightClass={rowHeightClass}
                    sizingBasis={sizingBasis}
                    searchQuery={searchQuery}
                    hoveredStock={hoveredStock}
                    onSelectStock={onSelectStock}
                    onHoverEnter={handleMouseEnterStock}
                    onHoverLeave={handleMouseLeaveStock}
                  />
                ))}
              </div>
            );
          })}
        </div>
      ) : layoutMode === "sectors" ? (
        /* MODE 2: SECTORS-ONLY HEATMAP VIEW (WITH TAP-TO-DRILL-DOWN) */
        <div className="flex flex-col gap-2.5 p-2.5 sm:p-3 bg-[#08080a]" id="sectors-only-visualizer">
          {focusedSector ? (
            (() => {
              const targetGroup = sectorGroups.find((g) => g.sector === focusedSector);
              if (!targetGroup) return null;
              return (
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <button
                      onClick={() => setFocusedSector(null)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#2a2a2a] bg-[#141418] hover:bg-[#1e1e24] text-zinc-200 text-xs font-semibold transition-all cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 text-[#34d399]" />
                      <span>Volver a todos los sectores</span>
                    </button>
                    <div className="text-[11px] font-mono text-zinc-400">
                      {targetGroup.stocks.length} posiciones · {formatCurrency(targetGroup.dollarValue)} ({targetGroup.percentage.toFixed(1)}%)
                    </div>
                  </div>
                  <SectorTreemapBox
                    group={targetGroup}
                    widthPercent={100}
                    rowHeightClass="h-[52dvh] min-h-[340px] sm:h-[58dvh] sm:min-h-[420px]"
                    sizingBasis={sizingBasis}
                    searchQuery={searchQuery}
                    hoveredStock={hoveredStock}
                    onSelectStock={onSelectStock}
                    onHoverEnter={handleMouseEnterStock}
                    onHoverLeave={handleMouseLeaveStock}
                  />
                </div>
              );
            })()
          ) : (
            sectorRows.map((row, rowIndex) => {
              const widths = computeRowWidths(row);
              const sectorCardHeights = [
                "min-h-[135px] sm:h-[185px] lg:h-[210px]",
                "min-h-[125px] sm:h-[165px] lg:h-[185px]",
                "min-h-[120px] sm:h-[155px] lg:h-[170px]",
              ];
              const cardHeightClass = sectorCardHeights[rowIndex] || sectorCardHeights[2];

              return (
                <div
                  key={`sector-only-row-${rowIndex}`}
                  className="flex flex-col sm:flex-row gap-2 sm:gap-2.5 w-full"
                >
                  {row.map((group, idx) => {
                    const isSearching = searchQuery.trim().length > 0;
                    const q = searchQuery.toLowerCase();
                    const isMatched =
                      isSearching &&
                      (group.sector.toLowerCase().includes(q) ||
                        group.stocks.some(
                          (s) => s.ticker.toLowerCase().includes(q) || s.name.toLowerCase().includes(q)
                        ));

                    const opacityClass = isSearching && !isMatched ? "opacity-25 saturate-50" : "opacity-100";
                    const matchRing = isMatched ? "ring-2 ring-indigo-400" : "";
                    const topTickers = [...group.stocks]
                      .sort((a, b) => getStockSize(b) - getStockSize(a))
                      .slice(0, 3)
                      .map((s) => s.ticker)
                      .join(" · ");

                    return (
                      <button
                        type="button"
                        key={`sector-only-tile-${group.sector}`}
                        onClick={() => setFocusedSector(group.sector)}
                        style={
                          {
                            "--sector-basis": `${widths[idx]}%`,
                            "--sector-grow": widths[idx],
                          } as React.CSSProperties
                        }
                        className={`
                          sector-row-item relative border rounded p-3 sm:p-4 flex flex-col justify-between text-left overflow-hidden min-w-0 transition-all duration-300 cursor-pointer touch-manipulation active:brightness-125
                          ${cardHeightClass}
                          ${getChangeColorClass(group.changePercent)}
                          ${opacityClass}
                          ${matchRing}
                        `}
                        id={`sector-summary-${group.sector.toLowerCase().replace(/\s+/g, "-")}`}
                        title={`Haz clic para ver las ${group.stocks.length} acciones de ${group.sector}`}
                      >
                        {/* Top row: Sector name & portfolio weight */}
                        <div className="flex items-start justify-between gap-2 w-full">
                          <div className="min-w-0">
                            <span className="block text-xs sm:text-sm lg:text-base font-bold uppercase tracking-wide leading-tight truncate">
                              {group.sector}
                            </span>
                            <span className="text-[10px] opacity-75 font-mono">
                              {group.stocks.length} {group.stocks.length === 1 ? "activo" : "activos"}
                            </span>
                          </div>
                          <span className="text-[10px] sm:text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-black/30 border border-white/10 shrink-0">
                            {group.percentage.toFixed(1)}%
                          </span>
                        </div>

                        {/* Center: Performance % & Total Value */}
                        <div className="my-2">
                          <div className="text-lg sm:text-xl lg:text-2xl font-mono font-bold tracking-tight leading-none">
                            {group.changePercent >= 0 ? "+" : ""}
                            {group.changePercent.toFixed(2)}%
                          </div>
                          <div className="text-xs sm:text-sm font-mono font-semibold opacity-90 mt-1 truncate">
                            {sizingBasis === "quantity"
                              ? `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(group.value)} acc.`
                              : formatCurrency(group.dollarValue)}
                          </div>
                        </div>

                        {/* Bottom: Top holdings & P/L */}
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono opacity-80 border-t border-white/10 pt-1.5 w-full">
                          <span className="truncate">{topTickers}</span>
                          <span className="shrink-0">
                            {group.changeDollar >= 0 ? "+" : ""}
                            {formatCompactValue(group.changeDollar, "value")}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* MODE 3: CLASSIC SINGLE-MOSAIC HEATMAP */
        <div
          ref={classicContainerRef}
          className="relative flex-1 h-[56dvh] min-h-[380px] sm:h-[60dvh] sm:min-h-[480px] lg:h-[66dvh] lg:min-h-[540px] landscape-heatmap-shell bg-zinc-950 overflow-hidden cursor-crosshair border border-zinc-900 touch-manipulation"
          id="treemap-visualizer"
        >
          {/* Render Sectors outline */}
          {laidOutSectors.map((sector) => {
            const colorMeta = SECTOR_COLORS[sector.id] || {
              border: "border-zinc-800",
              bg: "bg-zinc-900/10",
              text: "text-zinc-500",
            };
            const isCompactViewport = classicDimensions.width < 640 || classicDimensions.height < 360;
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
                id={`sector-${sector.id.toLowerCase().replace(/\s+/g, "-")}`}
              >
                {hasHeader && (
                  <div
                    className="px-1.5 sm:px-2 py-0.5 text-[8px] sm:text-[9px] font-bold tracking-wider text-zinc-400 uppercase select-none flex items-center justify-between gap-1 border-b border-zinc-900/20 bg-zinc-900/40"
                    style={{ height: isCompactViewport ? "17px" : "20px" }}
                  >
                    <span className="truncate">{sector.id}</span>
                    {showSectorValue && (
                      <span className="font-mono text-[8px] opacity-70 font-medium shrink-0">
                        {sector.w < 190
                          ? formatCompactValue(sector.value, sizingBasis)
                          : sizingBasis === "quantity"
                          ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(sector.value)
                          : formatCurrency(sector.value)}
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

            const isSearching = searchQuery.trim().length > 0;
            const isMatched =
              isSearching &&
              (stockData.ticker.toLowerCase().includes(searchQuery.toLowerCase()) ||
                stockData.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                stockData.sector.toLowerCase().includes(searchQuery.toLowerCase()));

            const opacityClass = isSearching && !isMatched ? "opacity-20 saturate-50 scale-95" : "opacity-100";
            const queryHighlightClass = isMatched
              ? "ring-2 ring-indigo-400 z-10 shadow-lg shadow-indigo-500/20 scale-102"
              : "border-zinc-950/60";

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
                {stockData.price !== stockData.prevPrice && (
                  <div
                    className={`absolute inset-0 pointer-events-none transition-opacity duration-1000 opacity-0 bg-transparent ${
                      stockData.price > stockData.prevPrice
                        ? "animate-pulse bg-emerald-400/20"
                        : "animate-pulse bg-red-400/20"
                    }`}
                  />
                )}

                {showTicker && (
                  <span className={`font-bold tracking-wide ${tickerFontSize} ${isMatched ? "text-indigo-200" : ""}`}>
                    {stockData.ticker}
                  </span>
                )}
                {showChange && (
                  <span className={`font-mono font-semibold ${percentFontSize} mt-0.5`}>
                    {percentChange >= 0 ? "+" : ""}
                    {percentChange.toFixed(2)}%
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
        </div>
      )}

      {/* Floating Tooltip HTML over the Treemap Area (desktop pointer devices only) */}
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
                const chgPrct =
                  activeTooltipStock.prevPrice > 0
                    ? ((activeTooltipStock.price - activeTooltipStock.prevPrice) / activeTooltipStock.prevPrice) * 100
                    : 0;
                const isPos = chgPrct >= 0;
                return (
                  <div className={`flex items-center font-mono font-bold gap-0.5 ${isPos ? "text-emerald-400" : "text-red-400"}`}>
                    {isPos ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    <span>
                      {isPos ? "+" : ""}
                      {chgPrct.toFixed(2)}%
                    </span>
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
            <span>Haz clic para editar o ver gráfico</span>
            <span className="font-mono text-zinc-500">
              P/L:{" "}
              {(() => {
                const profit = activeTooltipStock.quantity * (activeTooltipStock.price - activeTooltipStock.prevPrice);
                return (profit >= 0 ? "+" : "") + formatCurrency(profit);
              })()}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
