import { useEffect, useRef } from "react";
import {
  createChart,
  type IChartApi,
  type ISeriesApi,
  type CandlestickData,
  type LineData,
  type HistogramData,
  type Time,
  ColorType,
  CrosshairMode,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
} from "lightweight-charts";
import type { PriceData, ChartIndicator, IndicatorData } from "../types/strategy";
import ChartIndicatorToggle from "./ChartIndicatorToggle";

interface PriceChartProps {
  priceData: PriceData[] | null;
  indicators: ChartIndicator[];
  indicatorData: IndicatorData | null;
  loading: boolean;
  onIndicatorToggle: (indicator: ChartIndicator) => void;
  onIndicatorAdd: (type: string, param: number, param2?: number, param3?: number, paramFloat?: number) => void;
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
  const macdChartContainerRef = useRef<HTMLDivElement>(null);
  const atrChartContainerRef = useRef<HTMLDivElement>(null);
  const adxChartContainerRef = useRef<HTMLDivElement>(null);
  const priceChartRef = useRef<IChartApi | null>(null);
  const rsiChartRef = useRef<IChartApi | null>(null);
  const macdChartRef = useRef<IChartApi | null>(null);
  const atrChartRef = useRef<IChartApi | null>(null);
  const adxChartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const indicatorSeriesRef = useRef<Map<string, ISeriesApi<"Line"> | ISeriesApi<"Histogram">>>(new Map());

  // Check which panels are visible
  const hasVisibleRsi = indicators.some((ind) => ind.visible && ind.type === "rsi");
  const hasVisibleMacd = indicators.some((ind) => ind.visible && ind.type === "macd");
  const hasVisibleAtr = indicators.some((ind) => ind.visible && ind.type === "atr");
  const hasVisibleAdx = indicators.some((ind) => ind.visible && ind.type === "adx");

  // Initialize charts when we have data
  useEffect(() => {
    if (!priceChartContainerRef.current || !priceData || priceData.length === 0) return;

    const priceContainer = priceChartContainerRef.current;
    const rsiContainer = rsiChartContainerRef.current;
    const macdContainer = macdChartContainerRef.current;
    const atrContainer = atrChartContainerRef.current;
    const adxContainer = adxChartContainerRef.current;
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
      if (macdChartRef.current) {
        macdChartRef.current.remove();
        macdChartRef.current = null;
      }
      if (atrChartRef.current) {
        atrChartRef.current.remove();
        atrChartRef.current = null;
      }
      if (adxChartRef.current) {
        adxChartRef.current.remove();
        adxChartRef.current = null;
      }

      // Categorize indicators
      const rsiIndicators = indicators.filter((ind) => ind.visible && ind.type === "rsi");
      const macdIndicators = indicators.filter((ind) => ind.visible && ind.type === "macd");
      const atrIndicators = indicators.filter((ind) => ind.visible && ind.type === "atr");
      const adxIndicators = indicators.filter((ind) => ind.visible && ind.type === "adx");
      // Price overlay indicators: SMA, EMA, VWMA, BB, Pivot, Fib
      const priceIndicators = indicators.filter((ind) =>
        ind.visible && !["rsi", "macd", "atr", "adx"].includes(ind.type)
      );

      // Count how many panels will show (affects which one shows the time scale)
      const panelCount = [rsiIndicators.length > 0, macdIndicators.length > 0, atrIndicators.length > 0, adxIndicators.length > 0].filter(Boolean).length;

      // Determine if price chart should show time scale (only if no sub-panels)
      const showPriceTimeScale = panelCount === 0;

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
          visible: showPriceTimeScale,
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

      // Helper to create line data
      const createLineData = (values: (number | null)[]): LineData<Time>[] =>
        values
          .map((value, i) => ({
            time: (new Date(priceData[i].datetime).getTime() / 1000) as Time,
            value: value ?? undefined,
          }))
          .filter((d): d is LineData<Time> => d.value !== undefined);

      // Add price-overlay indicators
      if (indicatorData) {
        priceIndicators.forEach((ind) => {
          // Handle simple indicators (SMA, EMA, VWMA)
          if (["sma", "ema", "vwma"].includes(ind.type)) {
            const key = `${ind.type}_${ind.param}`;
            const values = indicatorData[ind.type as "sma" | "ema" | "vwma"]?.[ind.param];
            if (!values) return;

            const series = priceChart.addSeries(LineSeries, {
              color: ind.color,
              lineWidth: 2,
              priceLineVisible: false,
              lastValueVisible: false,
            });
            series.setData(createLineData(values));
            indicatorSeriesRef.current.set(key, series);
          }

          // Handle Bollinger Bands
          if (ind.type === "bb" && indicatorData.bollinger_bands) {
            const bb = indicatorData.bollinger_bands;
            // Upper band
            const upperSeries = priceChart.addSeries(LineSeries, {
              color: ind.color,
              lineWidth: 1,
              priceLineVisible: false,
              lastValueVisible: false,
            });
            upperSeries.setData(createLineData(bb.upper));
            // Lower band
            const lowerSeries = priceChart.addSeries(LineSeries, {
              color: ind.color,
              lineWidth: 1,
              priceLineVisible: false,
              lastValueVisible: false,
            });
            lowerSeries.setData(createLineData(bb.lower));
          }

          // Handle Pivot Points
          if (ind.type === "pivot" && indicatorData.pivot_points) {
            const pivot = indicatorData.pivot_points;
            const pivotColor = ind.color || "#64748b";
            const levels = [
              { data: pivot.pp, style: 0 },   // solid
              { data: pivot.r1, style: 2 },   // dashed
              { data: pivot.r2, style: 2 },
              { data: pivot.s1, style: 2 },
              { data: pivot.s2, style: 2 },
            ];
            levels.forEach(({ data, style }) => {
              const series = priceChart.addSeries(LineSeries, {
                color: pivotColor,
                lineWidth: 1,
                lineStyle: style,
                priceLineVisible: false,
                lastValueVisible: false,
              });
              series.setData(createLineData(data));
            });
          }

          // Handle Fibonacci levels
          if (ind.type === "fib" && indicatorData.fibonacci) {
            const fib = indicatorData.fibonacci;
            const fibColor = ind.color || "#f59e0b";
            const fibLevels = [
              fib.fib_0, fib.fib_236, fib.fib_382, fib.fib_500,
              fib.fib_618, fib.fib_786, fib.fib_1000
            ];
            fibLevels.forEach((data) => {
              const series = priceChart.addSeries(LineSeries, {
                color: fibColor,
                lineWidth: 1,
                lineStyle: 2, // dashed
                priceLineVisible: false,
                lastValueVisible: false,
              });
              series.setData(createLineData(data));
            });
          }
        });
      }

      priceChart.timeScale().fitContent();

      // Array to track all sub-charts for time sync
      const subCharts: IChartApi[] = [];

      // Helper to create a sub-chart
      const createSubChart = (container: HTMLDivElement, height: number, showTimeScale: boolean): IChartApi => {
        const chart = createChart(container, {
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
            scaleMargins: { top: 0.1, bottom: 0.1 },
          },
          timeScale: {
            borderColor: "rgba(71, 85, 105, 0.5)",
            timeVisible: true,
            visible: showTimeScale,
          },
          width: container.clientWidth,
          height,
        });
        subCharts.push(chart);
        return chart;
      };

      // Determine which panel shows the time scale (the last one)
      const panels = [
        { visible: rsiIndicators.length > 0, name: 'rsi' },
        { visible: macdIndicators.length > 0, name: 'macd' },
        { visible: atrIndicators.length > 0, name: 'atr' },
        { visible: adxIndicators.length > 0, name: 'adx' },
      ].filter(p => p.visible);
      const lastPanel = panels[panels.length - 1]?.name;

      // Create RSI chart if RSI indicators are visible
      if (rsiIndicators.length > 0 && rsiContainer && indicatorData) {
        const rsiChart = createSubChart(rsiContainer, 100, lastPanel === 'rsi');
        rsiChartRef.current = rsiChart;

        // Add RSI reference levels
        [{ value: 70, color: "rgba(239, 68, 68, 0.6)" },
         { value: 30, color: "rgba(16, 185, 129, 0.6)" },
         { value: 50, color: "rgba(148, 163, 184, 0.4)" }]
          .forEach(({ value, color }) => {
            const series = rsiChart.addSeries(LineSeries, {
              color, lineWidth: 1, lineStyle: 2,
              priceLineVisible: false, lastValueVisible: false,
            });
            series.setData(priceData.map((p) => ({
              time: (new Date(p.datetime).getTime() / 1000) as Time,
              value,
            })));
          });

        // Add RSI lines
        rsiIndicators.forEach((ind) => {
          const values = indicatorData.rsi?.[ind.param];
          if (!values) return;
          const series = rsiChart.addSeries(LineSeries, {
            color: ind.color, lineWidth: 2,
            priceLineVisible: false, lastValueVisible: false,
          });
          series.setData(createLineData(values));
        });

        rsiChart.timeScale().fitContent();
      }

      // Create MACD chart if MACD indicators are visible
      if (macdIndicators.length > 0 && macdContainer && indicatorData?.macd) {
        const macdChart = createSubChart(macdContainer, 120, lastPanel === 'macd');
        macdChartRef.current = macdChart;

        const macd = indicatorData.macd;
        const ind = macdIndicators[0];

        // Zero line
        const zeroLine = macdChart.addSeries(LineSeries, {
          color: "rgba(148, 163, 184, 0.4)", lineWidth: 1, lineStyle: 2,
          priceLineVisible: false, lastValueVisible: false,
        });
        zeroLine.setData(priceData.map((p) => ({
          time: (new Date(p.datetime).getTime() / 1000) as Time,
          value: 0,
        })));

        // Histogram
        const histogramSeries = macdChart.addSeries(HistogramSeries, {
          priceLineVisible: false,
          lastValueVisible: false,
        });
        const histData: HistogramData<Time>[] = macd.histogram
          .map((value, i) => ({
            time: (new Date(priceData[i].datetime).getTime() / 1000) as Time,
            value: value ?? 0,
            color: (value ?? 0) >= 0 ? "rgba(16, 185, 129, 0.5)" : "rgba(239, 68, 68, 0.5)",
          }))
          .filter((d) => d.value !== 0);
        histogramSeries.setData(histData);

        // MACD line
        const macdLineSeries = macdChart.addSeries(LineSeries, {
          color: ind.color || "#3b82f6", lineWidth: 2,
          priceLineVisible: false, lastValueVisible: false,
        });
        macdLineSeries.setData(createLineData(macd.line));

        // Signal line
        const signalSeries = macdChart.addSeries(LineSeries, {
          color: ind.color2 || "#f59e0b", lineWidth: 2,
          priceLineVisible: false, lastValueVisible: false,
        });
        signalSeries.setData(createLineData(macd.signal));

        macdChart.timeScale().fitContent();
      }

      // Create ATR chart if ATR indicators are visible
      if (atrIndicators.length > 0 && atrContainer && indicatorData?.atr) {
        const atrChart = createSubChart(atrContainer, 100, lastPanel === 'atr');
        atrChartRef.current = atrChart;

        atrIndicators.forEach((ind) => {
          const values = indicatorData.atr?.[ind.param];
          if (!values) return;
          const series = atrChart.addSeries(LineSeries, {
            color: ind.color || "#ec4899", lineWidth: 2,
            priceLineVisible: false, lastValueVisible: false,
          });
          series.setData(createLineData(values));
        });

        atrChart.timeScale().fitContent();
      }

      // Create ADX chart if ADX indicators are visible
      if (adxIndicators.length > 0 && adxContainer && indicatorData?.adx) {
        const adxChart = createSubChart(adxContainer, 120, lastPanel === 'adx');
        adxChartRef.current = adxChart;

        const adx = indicatorData.adx;
        const ind = adxIndicators[0];

        // Reference levels
        [20, 25, 40].forEach((value) => {
          const series = adxChart.addSeries(LineSeries, {
            color: "rgba(148, 163, 184, 0.3)", lineWidth: 1, lineStyle: 2,
            priceLineVisible: false, lastValueVisible: false,
          });
          series.setData(priceData.map((p) => ({
            time: (new Date(p.datetime).getTime() / 1000) as Time,
            value,
          })));
        });

        // ADX line
        const adxSeries = adxChart.addSeries(LineSeries, {
          color: ind.color || "#ef4444", lineWidth: 2,
          priceLineVisible: false, lastValueVisible: false,
        });
        adxSeries.setData(createLineData(adx.adx));

        // +DI line
        const plusDiSeries = adxChart.addSeries(LineSeries, {
          color: ind.color2 || "#10b981", lineWidth: 1,
          priceLineVisible: false, lastValueVisible: false,
        });
        plusDiSeries.setData(createLineData(adx.plus_di));

        // -DI line
        const minusDiSeries = adxChart.addSeries(LineSeries, {
          color: ind.color3 || "#3b82f6", lineWidth: 1,
          priceLineVisible: false, lastValueVisible: false,
        });
        minusDiSeries.setData(createLineData(adx.minus_di));

        adxChart.timeScale().fitContent();
      }

      // Sync time scales between all charts
      const allCharts = [priceChart, ...subCharts];
      allCharts.forEach((chart) => {
        chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
          if (range) {
            allCharts.forEach((otherChart) => {
              if (otherChart !== chart) {
                otherChart.timeScale().setVisibleLogicalRange(range);
              }
            });
          }
        });
      });

      // Handle resize
      resizeHandler = () => {
        const containers = [
          { ref: priceChartContainerRef, chart: priceChartRef },
          { ref: rsiChartContainerRef, chart: rsiChartRef },
          { ref: macdChartContainerRef, chart: macdChartRef },
          { ref: atrChartContainerRef, chart: atrChartRef },
          { ref: adxChartContainerRef, chart: adxChartRef },
        ];
        containers.forEach(({ ref, chart }) => {
          if (ref.current && chart.current) {
            chart.current.applyOptions({ width: ref.current.clientWidth });
          }
        });
      };
      window.addEventListener("resize", resizeHandler);
    });

    return () => {
      cancelAnimationFrame(frameId);
      if (resizeHandler) {
        window.removeEventListener("resize", resizeHandler);
      }
      [priceChartRef, rsiChartRef, macdChartRef, atrChartRef, adxChartRef].forEach((ref) => {
        if (ref.current) {
          ref.current.remove();
          ref.current = null;
        }
      });
      candleSeriesRef.current = null;
      indicatorSeriesRef.current.clear();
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

      {/* RSI chart container */}
      {hasVisibleRsi && (
        <div
          ref={rsiChartContainerRef}
          className={`w-full mt-1 ${!loading && priceData && priceData.length > 0 ? "" : "hidden"}`}
          style={{ height: 100 }}
        >
          <div className="text-xs text-slate-500 mb-1">RSI</div>
        </div>
      )}

      {/* MACD chart container */}
      {hasVisibleMacd && (
        <div
          ref={macdChartContainerRef}
          className={`w-full mt-1 ${!loading && priceData && priceData.length > 0 ? "" : "hidden"}`}
          style={{ height: 120 }}
        >
          <div className="text-xs text-slate-500 mb-1">MACD</div>
        </div>
      )}

      {/* ATR chart container */}
      {hasVisibleAtr && (
        <div
          ref={atrChartContainerRef}
          className={`w-full mt-1 ${!loading && priceData && priceData.length > 0 ? "" : "hidden"}`}
          style={{ height: 100 }}
        >
          <div className="text-xs text-slate-500 mb-1">ATR</div>
        </div>
      )}

      {/* ADX chart container */}
      {hasVisibleAdx && (
        <div
          ref={adxChartContainerRef}
          className={`w-full mt-1 ${!loading && priceData && priceData.length > 0 ? "" : "hidden"}`}
          style={{ height: 120 }}
        >
          <div className="text-xs text-slate-500 mb-1">ADX</div>
        </div>
      )}
    </div>
  );
}
