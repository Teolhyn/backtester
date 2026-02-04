import { useEffect, useRef } from "react";
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  type CandlestickData,
  type LineData,
  type Time,
  ColorType,
  CrosshairMode,
  CandlestickSeries,
  LineSeries,
} from "lightweight-charts";
import type { PriceData, ChartIndicator, IndicatorData } from "../types/strategy";
import ChartIndicatorToggle from "./ChartIndicatorToggle";

interface PriceChartProps {
  priceData: PriceData[] | null;
  indicators: ChartIndicator[];
  indicatorData: IndicatorData | null;
  loading: boolean;
  onIndicatorToggle: (indicator: ChartIndicator) => void;
  onIndicatorAdd: (type: string, param: number) => void;
  onIndicatorRemove: (indicator: ChartIndicator) => void;
}

export default function PriceChart({
  priceData,
  indicators,
  indicatorData,
  loading,
  onIndicatorToggle,
  onIndicatorAdd,
  onIndicatorRemove,
}: PriceChartProps) {
  const priceChartContainerRef = useRef<HTMLDivElement>(null);
  const rsiChartContainerRef = useRef<HTMLDivElement>(null);
  const priceChartRef = useRef<IChartApi | null>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const indicatorSeriesRef = useRef<Map<string, ISeriesApi<"Line">>>(new Map());

  // Check if RSI is visible
  const hasVisibleRsi = indicators.some((ind) => ind.visible && ind.type === "rsi");

  // Initialize charts when we have data
  useEffect(() => {
    if (!priceChartContainerRef.current || !priceData || priceData.length === 0) return;

    const priceContainer = priceChartContainerRef.current;
    const rsiContainer = rsiChartContainerRef.current;
    let resizeHandler: (() => void) | null = null;

    const frameId = requestAnimationFrame(() => {
      if (!priceContainer || priceContainer.clientWidth === 0) return;

      // Clean up existing charts
      if (priceChartRef.current) {
        priceChartRef.current.remove();
        priceChartRef.current = null;
        candleSeriesRef.current = null;
        indicatorSeriesRef.current.clear();
      }
      if (rsiChartRef.current) {
        rsiChartRef.current.remove();
        rsiChartRef.current = null;
      }

      // Separate RSI from price-overlay indicators
      const rsiIndicators = indicators.filter((ind) => ind.visible && ind.type === "rsi");
      const priceIndicators = indicators.filter((ind) => ind.visible && ind.type !== "rsi");

      // Create main price chart
      const priceChart = createChart(priceContainer, {
        layout: {
          background: { type: ColorType.Solid, color: "transparent" },
          textColor: "#94a3b8",
        },
        grid: {
          vertLines: { color: "rgba(51, 65, 85, 0.3)" },
          horzLines: { color: "rgba(51, 65, 85, 0.3)" },
        },
        crosshair: {
          mode: CrosshairMode.Normal,
        },
        rightPriceScale: {
          borderColor: "rgba(71, 85, 105, 0.5)",
        },
        timeScale: {
          borderColor: "rgba(71, 85, 105, 0.5)",
          timeVisible: true,
          visible: rsiIndicators.length === 0, // Hide if RSI chart will show
        },
        width: priceContainer.clientWidth,
        height: 280,
      });

      priceChartRef.current = priceChart;

      // Create candlestick series
      const candleSeries = priceChart.addSeries(CandlestickSeries, {
        upColor: "#10b981",
        downColor: "#ef4444",
        borderUpColor: "#10b981",
        borderDownColor: "#ef4444",
        wickUpColor: "#10b981",
        wickDownColor: "#ef4444",
      });
      candleSeriesRef.current = candleSeries;

      // Set candlestick data
      const candleData: CandlestickData<Time>[] = priceData.map((p) => ({
        time: (new Date(p.datetime).getTime() / 1000) as Time,
        open: p.open,
        high: p.high,
        low: p.low,
        close: p.close,
      }));
      candleSeries.setData(candleData);

      // Add price-overlay indicators (SMA, EMA, VWMA)
      if (indicatorData) {
        priceIndicators.forEach((ind) => {
          const key = `${ind.type}_${ind.param}`;
          const values = indicatorData[ind.type]?.[ind.param];

          if (!values) return;

          const series = priceChart.addSeries(LineSeries, {
            color: ind.color,
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
          });

          const lineData: LineData<Time>[] = values
            .map((value, i) => ({
              time: (new Date(priceData[i].datetime).getTime() / 1000) as Time,
              value: value ?? undefined,
            }))
            .filter((d): d is LineData<Time> => d.value !== undefined);

          series.setData(lineData);
          indicatorSeriesRef.current.set(key, series);
        });
      }

      priceChart.timeScale().fitContent();

      // Create RSI chart if RSI indicators are visible
      if (rsiIndicators.length > 0 && rsiContainer && indicatorData) {
        const rsiChart = createChart(rsiContainer, {
          layout: {
            background: { type: ColorType.Solid, color: "transparent" },
            textColor: "#94a3b8",
          },
          grid: {
            vertLines: { color: "rgba(51, 65, 85, 0.3)" },
            horzLines: { color: "rgba(51, 65, 85, 0.3)" },
          },
          crosshair: {
            mode: CrosshairMode.Normal,
          },
          rightPriceScale: {
            borderColor: "rgba(71, 85, 105, 0.5)",
            scaleMargins: {
              top: 0.1,
              bottom: 0.1,
            },
          },
          timeScale: {
            borderColor: "rgba(71, 85, 105, 0.5)",
            timeVisible: true,
          },
          width: rsiContainer.clientWidth,
          height: 120,
        });

        rsiChartRef.current = rsiChart;

        // Add RSI reference levels
        // 70 level (overbought)
        const rsi70 = rsiChart.addSeries(LineSeries, {
          color: "rgba(239, 68, 68, 0.6)",
          lineWidth: 1,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        rsi70.setData(
          priceData.map((p) => ({
            time: (new Date(p.datetime).getTime() / 1000) as Time,
            value: 70,
          }))
        );

        // 30 level (oversold)
        const rsi30 = rsiChart.addSeries(LineSeries, {
          color: "rgba(16, 185, 129, 0.6)",
          lineWidth: 1,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        rsi30.setData(
          priceData.map((p) => ({
            time: (new Date(p.datetime).getTime() / 1000) as Time,
            value: 30,
          }))
        );

        // 50 midline
        const rsi50 = rsiChart.addSeries(LineSeries, {
          color: "rgba(148, 163, 184, 0.4)",
          lineWidth: 1,
          lineStyle: 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
        rsi50.setData(
          priceData.map((p) => ({
            time: (new Date(p.datetime).getTime() / 1000) as Time,
            value: 50,
          }))
        );

        // Add RSI lines
        rsiIndicators.forEach((ind) => {
          const key = `${ind.type}_${ind.param}`;
          const values = indicatorData[ind.type]?.[ind.param];

          if (!values) return;

          const series = rsiChart.addSeries(LineSeries, {
            color: ind.color,
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: false,
          });

          const lineData: LineData<Time>[] = values
            .map((value, i) => ({
              time: (new Date(priceData[i].datetime).getTime() / 1000) as Time,
              value: value ?? undefined,
            }))
            .filter((d): d is LineData<Time> => d.value !== undefined);

          series.setData(lineData);
          indicatorSeriesRef.current.set(key, series);
        });

        rsiChart.timeScale().fitContent();

        // Sync time scales between charts
        priceChart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
          if (range && rsiChartRef.current) {
            rsiChartRef.current.timeScale().setVisibleLogicalRange(range);
          }
        });

        rsiChart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
          if (range && priceChartRef.current) {
            priceChartRef.current.timeScale().setVisibleLogicalRange(range);
          }
        });
      }

      // Handle resize
      resizeHandler = () => {
        if (priceChartContainerRef.current && priceChartRef.current) {
          priceChartRef.current.applyOptions({
            width: priceChartContainerRef.current.clientWidth,
          });
        }
        if (rsiChartContainerRef.current && rsiChartRef.current) {
          rsiChartRef.current.applyOptions({
            width: rsiChartContainerRef.current.clientWidth,
          });
        }
      };
      window.addEventListener("resize", resizeHandler);
    });

    return () => {
      cancelAnimationFrame(frameId);
      if (resizeHandler) {
        window.removeEventListener("resize", resizeHandler);
      }
      if (priceChartRef.current) {
        priceChartRef.current.remove();
        priceChartRef.current = null;
        candleSeriesRef.current = null;
        indicatorSeriesRef.current.clear();
      }
      if (rsiChartRef.current) {
        rsiChartRef.current.remove();
        rsiChartRef.current = null;
      }
    };
  }, [priceData, indicators, indicatorData]);

  return (
    <div className="bg-slate-900/60 rounded-2xl p-6 border border-slate-800 shadow-2xl">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <h3 className="text-lg font-semibold text-white tracking-tight">
          Price Chart
        </h3>
        <ChartIndicatorToggle
          indicators={indicators}
          onToggle={onIndicatorToggle}
          onAdd={onIndicatorAdd}
          onRemove={onIndicatorRemove}
        />
      </div>

      {/* Loading state */}
      {loading && (
        <div className="h-80 flex items-center justify-center">
          <div className="animate-spin h-8 w-8 border-2 border-emerald-500 border-t-transparent rounded-full" />
        </div>
      )}

      {/* Empty state */}
      {!loading && (!priceData || priceData.length === 0) && (
        <div className="h-80 flex items-center justify-center text-slate-500">
          <div className="text-center">
            <svg
              className="w-12 h-12 mx-auto mb-3 opacity-30"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z"
              />
            </svg>
            <p className="text-sm font-medium">No price data available</p>
            <p className="text-xs text-slate-600 mt-1">
              Select symbol and date range to view chart
            </p>
          </div>
        </div>
      )}

      {/* Price chart container */}
      <div
        ref={priceChartContainerRef}
        className={`w-full ${!loading && priceData && priceData.length > 0 ? "" : "hidden"}`}
        style={{ height: 280 }}
      />

      {/* RSI chart container - only shown when RSI is enabled */}
      {hasVisibleRsi && (
        <div
          ref={rsiChartContainerRef}
          className={`w-full mt-1 ${!loading && priceData && priceData.length > 0 ? "" : "hidden"}`}
          style={{ height: 120 }}
        >
          <div className="text-xs text-slate-500 mb-1">RSI</div>
        </div>
      )}
    </div>
  );
}
