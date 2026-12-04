import React, { useEffect } from "react";
import {
  X,
  BookOpen,
  Search,
  Layers,
  RotateCcw,
  RefreshCw,
  Briefcase,
  LayoutGrid,
  PieChart,
  Square,
  TrendingUp,
  SlidersHorizontal,
  Flame,
  Edit3,
  Plus,
  MousePointerClick,
} from "lucide-react";

interface FeaturesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FeatureItem {
  name: string;
  badge?: string;
  icon: React.ReactNode;
  description: string;
}

interface FeatureSection {
  id: string;
  title: string;
  subtitle: string;
  items: FeatureItem[];
}

const FEATURE_SECTIONS: FeatureSection[] = [
  {
    id: "header-controls",
    title: "1. Barra Superior (Controles Principales)",
    subtitle: "Herramientas globales siempre disponibles para buscar, cambiar escalas y actualizar datos.",
    items: [
      {
        name: "Buscador de Ticker o Sector",
        badge: "Filtro en vivo",
        icon: <Search className="w-4 h-4 text-[#34d399]" />,
        description:
          "Permite localizar rápidamente cualquier acción por su símbolo (ej. AAPL, NVDA), nombre corporativo o sector industrial. Resalta las coincidencias en el mapa de calor, atenúa el resto y filtra la lista de posiciones.",
      },
      {
        name: "Tamaño por Valor / Cantidad Acciones",
        badge: "Escala del mapa",
        icon: <Layers className="w-4 h-4 text-[#34d399]" />,
        description:
          "Define el tamaño proporcional de cada bloque: «Tamaño por Valor» calcula el área según el monto en USD (Acciones × Precio), mientras que «Cantidad Acciones» la calcula según el número total de títulos.",
      },
      {
        name: "Restaurar Nov 2026",
        badge: "Reinicio",
        icon: <RotateCcw className="w-4 h-4 text-zinc-300" />,
        description:
          "Restablece el portafolio completo a las posiciones, cantidades y precios oficiales de Noviembre 2026, descartando cualquier edición manual o activo agregado localmente.",
      },
      {
        name: "Precios Reales (On-Demand)",
        badge: "Yahoo Finance",
        icon: <RefreshCw className="w-4 h-4 text-[#34d399]" />,
        description:
          "Descarga las cotizaciones reales más recientes de todos los activos del portafolio desde Yahoo Finance, recalcula la valoración y variación diaria, y pausa el simulador automáticamente para conservar los precios reales.",
      },
      {
        name: "Transacciones y Sectores (Panel)",
        badge: "Panel lateral",
        icon: <Briefcase className="w-4 h-4 text-[#34d399]" />,
        description:
          "Abre el menú deslizable derecho con acceso a las pestañas de detalle y edición de activos, registro de nuevas posiciones y resumen de exposición sectorial.",
      },
    ],
  },
  {
    id: "heatmap-views",
    title: "2. Vistas del Mapa de Calor (Heatmap)",
    subtitle: "Cambia la forma de visualizar tus sectores y acciones desde la barra superior del mapa.",
    items: [
      {
        name: "3 Líneas",
        badge: "Vista por defecto",
        icon: <LayoutGrid className="w-4 h-4 text-[#34d399]" />,
        description:
          "Distribuye los sectores industriales en 3 filas horizontales proporcionadas para que los nombres, valores y acciones de cada grupo se lean claramente sin comprimirse.",
      },
      {
        name: "Sectores",
        badge: "Solo sectores + Drill-down",
        icon: <PieChart className="w-4 h-4 text-[#34d399]" />,
        description:
          "Muestra únicamente un bloque consolidado por cada sector con su peso porcentual, valoración total, rendimiento ponderado y los 3 activos principales. Al tocar o hacer clic en cualquier sector, puedes entrar a ver sus acciones en detalle.",
      },
      {
        name: "Mosaico",
        badge: "Estilo Finviz",
        icon: <Square className="w-4 h-4 text-zinc-300" />,
        description:
          "Presenta todas las posiciones y sectores en un único lienzo squarificado continuo para tener una panorámica global en una sola vista.",
      },
      {
        name: "Interacción y Leyenda de Colores (%)",
        badge: "-3% a +3%",
        icon: <MousePointerClick className="w-4 h-4 text-[#34d399]" />,
        description:
          "El color de cada celda indica su rendimiento de sesión: tonos verdes para subidas (+0.5% a +3% o más), gris neutro cerca de 0% y tonos rojos para caídas (-0.5% a -3% o menos). Pasar el cursor en PC muestra una tarjeta rápida; hacer clic o tocar abre el detalle y edición de esa acción.",
      },
    ],
  },
  {
    id: "metrics-simulator",
    title: "3. Indicadores Financieros y Simulador",
    subtitle: "Seguimiento del valor total del portafolio y pruebas de escenarios de mercado.",
    items: [
      {
        name: "Valoración Total y Variación en Sesión",
        badge: "Resumen USD / %",
        icon: <TrendingUp className="w-4 h-4 text-[#34d399]" />,
        description:
          "Calcula en vivo el valor total en USD de todas tus posiciones y la ganancia o pérdida acumulada (en dólares y porcentaje) frente al precio base de inicio.",
      },
      {
        name: "Fijar base de inicio (Reset P&L)",
        badge: "Punto cero",
        icon: <SlidersHorizontal className="w-4 h-4 text-[#34d399]" />,
        description:
          "Iguala el precio de referencia al precio actual de cada acción para reiniciar el rendimiento de la sesión a 0.00% y medir variaciones nuevas desde ese instante.",
      },
      {
        name: "Simulador de Mercado (Reanudar / Pausar, Escenario e Intervalo)",
        badge: "Opcional",
        icon: <Flame className="w-4 h-4 text-orange-400" />,
        description:
          "Inicia pausado para mostrar las cifras exactas del portafolio. Al pulsar «Reanudar» simula fluctuaciones en vivo según la tendencia elegida en la barra inferior (Alcista, Bajista, Volátil o Lateral) y la velocidad del control «Intervalo» (0.5s a 5.0s).",
      },
    ],
  },
  {
    id: "side-panel",
    title: "4. Panel Lateral (Herramientas y Operaciones)",
    subtitle: "Gestión directa de tus posiciones con guardado automático en tu navegador.",
    items: [
      {
        name: "Pestaña Activo (Gráfico y Ajustar Posición)",
        badge: "Edición",
        icon: <Edit3 className="w-4 h-4 text-[#34d399]" />,
        description:
          "Muestra cotización, cambio porcentual y gráfico sparkline del activo seleccionado. Permite modificar la cantidad de acciones o el precio y guardar los cambios al instante.",
      },
      {
        name: "Pestaña Transacción (Agregar Ticker y Lista)",
        badge: "Nuevo activo",
        icon: <Plus className="w-4 h-4 text-[#34d399]" />,
        description:
          "Permite añadir nuevas acciones al portafolio (ticker, compañía, sector, cantidad y precio de compra) y navegar la tabla paginada de todas tus posiciones.",
      },
      {
        name: "Pestaña Sectores (Exposición)",
        badge: "Balance",
        icon: <PieChart className="w-4 h-4 text-[#34d399]" />,
        description:
          "Desglosa con barras porcentuales cuánto capital está invertido en cada sector industrial, ordenados de mayor a menor peso, e identifica el sector líder.",
      },
    ],
  },
];

export default function FeaturesModal({ isOpen, onClose }: FeaturesModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="features-modal-title"
      id="features-guide-modal"
    >
      <div
        className="w-full max-w-3xl max-h-[90dvh] bg-[#111111] border border-[#2a2a2e] rounded-lg shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-4 border-b border-[#222222] bg-[#16161a] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded bg-[#10b981]/15 border border-[#10b981]/30 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 text-[#34d399]" />
            </div>
            <div className="min-w-0">
              <h2
                id="features-modal-title"
                className="text-sm sm:text-base font-bold text-white uppercase tracking-wide truncate"
              >
                Funcionalidades y Guía de Botones
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                Significado y funcionamiento de cada herramienta de Portfolio Castillo Uria
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded border border-[#222222] bg-[#050505] text-zinc-400 hover:text-white hover:border-zinc-600 transition-all cursor-pointer shrink-0"
            aria-label="Cerrar guía de funcionalidades"
            title="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-6">
          {FEATURE_SECTIONS.map((section) => (
            <section key={section.id} className="space-y-3">
              <div className="border-b border-[#222222] pb-2">
                <h3 className="text-xs sm:text-sm font-bold text-[#34d399] uppercase tracking-wider">
                  {section.title}
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">{section.subtitle}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                {section.items.map((item) => (
                  <div
                    key={item.name}
                    className="bg-[#09090b] border border-[#222222] rounded p-3 flex flex-col gap-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded bg-[#141418] border border-[#25252b] flex items-center justify-center shrink-0">
                          {item.icon}
                        </span>
                        <h4 className="text-xs font-bold text-zinc-100 leading-snug">
                          {item.name}
                        </h4>
                      </div>
                      {item.badge && (
                        <span className="text-[9px] font-mono font-semibold uppercase px-1.5 py-0.5 rounded bg-[#10b981]/10 border border-[#10b981]/20 text-[#34d399] shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-zinc-400 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-3 sm:px-5 border-t border-[#222222] bg-[#16161a] shrink-0 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] sm:text-[11px] font-mono text-zinc-500">
            Tus ediciones locales se guardan automáticamente en este dispositivo.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#059669] hover:bg-[#10b981] text-white text-xs font-semibold transition-all cursor-pointer ml-auto"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
