import { useState } from "react";
import type { ChartIndicator } from "../types/strategy";
import NumericInput from "./NumericInput";

interface ChartIndicatorToggleProps {
  indicators: ChartIndicator[];
  onToggle: (indicator: ChartIndicator) => void;
  onAdd: (type: string, param: number, param2?: number, param3?: number, paramFloat?: number) => void;
  onRemove: (indicator: ChartIndicator) => void;
}

// Indicator definitions with their default parameters
const INDICATOR_DEFS: Record<string, { label: string; category: string; params: { name: string; default: number; isFloat?: boolean }[] }> = {
  sma: { label: "SMA", category: "Moving Averages", params: [{ name: "Window", default: 20 }] },
  ema: { label: "EMA", category: "Moving Averages", params: [{ name: "Window", default: 20 }] },
  vwma: { label: "VWMA", category: "Moving Averages", params: [{ name: "Window", default: 20 }] },
  rsi: { label: "RSI", category: "Oscillators", params: [{ name: "Lookback", default: 14 }] },
  macd: { label: "MACD", category: "Oscillators", params: [{ name: "Fast", default: 12 }, { name: "Slow", default: 26 }, { name: "Signal", default: 9 }] },
  bb: { label: "Bollinger Bands", category: "Bands & Levels", params: [{ name: "Period", default: 20 }, { name: "Std Dev", default: 2.0, isFloat: true }] },
  pivot: { label: "Pivot Points", category: "Bands & Levels", params: [{ name: "Bars/Period", default: 24 }] },
  fib: { label: "Fibonacci", category: "Bands & Levels", params: [{ name: "Lookback", default: 50 }] },
  atr: { label: "ATR", category: "Volatility", params: [{ name: "Period", default: 14 }] },
  adx: { label: "ADX", category: "Trend", params: [{ name: "Period", default: 14 }] },
};

const CATEGORIES = ["Moving Averages", "Oscillators", "Bands & Levels", "Volatility", "Trend"];

export default function ChartIndicatorToggle({
  indicators,
  onToggle,
  onAdd,
  onRemove,
}: ChartIndicatorToggleProps) {
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newType, setNewType] = useState<string>("sma");
  const [newParams, setNewParams] = useState<number[]>([20]);

  const currentDef = INDICATOR_DEFS[newType];

  const handleTypeChange = (type: string) => {
    setNewType(type);
    const def = INDICATOR_DEFS[type];
    setNewParams(def.params.map(p => p.default));
  };

  const handleParamChange = (index: number, value: number) => {
    const updated = [...newParams];
    updated[index] = value;
    setNewParams(updated);
  };

  const handleAdd = () => {
    const def = INDICATOR_DEFS[newType];
    const hasFloat = def.params.some(p => p.isFloat);
    if (hasFloat) {
      // BB case: param is period, paramFloat is std_dev
      onAdd(newType, newParams[0], undefined, undefined, newParams[1]);
    } else if (newParams.length === 3) {
      // MACD case
      onAdd(newType, newParams[0], newParams[1], newParams[2]);
    } else {
      onAdd(newType, newParams[0]);
    }
    setShowAddMenu(false);
    setNewType("sma");
    setNewParams([20]);
  };

  const getIndicatorLabel = (ind: ChartIndicator) => {
    switch (ind.type) {
      case 'macd':
        return `MACD(${ind.param},${ind.param2},${ind.param3})`;
      case 'bb':
        return `BB(${ind.param},${ind.paramFloat})`;
      default:
        return `${ind.type.toUpperCase()}(${ind.param})`;
    }
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Existing indicators as toggleable pills */}
      {indicators.map((ind, i) => (
        <div
          key={`${ind.type}-${ind.param}-${ind.param2 || 0}-${i}`}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200
            flex items-center gap-2 group
            ${
              ind.visible
                ? "bg-slate-800 border border-slate-700 text-white"
                : "bg-slate-900/60 border border-slate-800/50 text-slate-500"
            }`}
        >
          <button
            onClick={() => onToggle(ind)}
            className="flex items-center gap-2"
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: ind.color }}
            />
            {getIndicatorLabel(ind)}
          </button>
          <button
            onClick={() => onRemove(ind)}
            className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-400 transition-all ml-1"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}

      {/* Add indicator button */}
      <div className="relative">
        <button
          onClick={() => setShowAddMenu(!showAddMenu)}
          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800/60
            border border-slate-700/50 text-slate-400 hover:text-white
            hover:border-slate-600 transition-all duration-200"
        >
          + Add
        </button>

        {showAddMenu && (
          <>
            {/* Backdrop to close menu */}
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowAddMenu(false)}
            />
            <div
              className="absolute top-full mt-2 right-0 bg-slate-900 border border-slate-700
              rounded-xl p-4 shadow-xl z-50 min-w-[220px]"
            >
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Type</label>
                  <select
                    value={newType}
                    onChange={(e) => handleTypeChange(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg
                      text-white text-sm focus:ring-2 focus:ring-emerald-500/50 outline-none"
                  >
                    {CATEGORIES.map(category => (
                      <optgroup key={category} label={category}>
                        {Object.entries(INDICATOR_DEFS)
                          .filter(([_, def]) => def.category === category)
                          .map(([key, def]) => (
                            <option key={key} value={key}>{def.label}</option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                {currentDef.params.map((param, idx) => (
                  <div key={param.name}>
                    <label className="block text-xs text-slate-400 mb-1.5">
                      {param.name}
                    </label>
                    <NumericInput
                      value={newParams[idx] ?? param.default}
                      defaultValue={param.default}
                      min={param.isFloat ? 0.1 : 1}
                      step={param.isFloat ? 0.1 : 1}
                      isFloat={param.isFloat}
                      onChange={(v) => handleParamChange(idx, v)}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg
                        text-white text-sm font-mono focus:ring-2 focus:ring-emerald-500/50 outline-none"
                    />
                  </div>
                ))}

                <button
                  onClick={handleAdd}
                  className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-900
                    font-semibold rounded-lg text-sm transition-colors"
                >
                  Add Indicator
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
