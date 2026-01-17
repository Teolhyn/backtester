import { useState } from "react";
import type { ChartIndicator } from "../types/strategy";

interface ChartIndicatorToggleProps {
  indicators: ChartIndicator[];
  onToggle: (indicator: ChartIndicator) => void;
  onAdd: (type: string, param: number) => void;
  onRemove: (indicator: ChartIndicator) => void;
}

export default function ChartIndicatorToggle({
  indicators,
  onToggle,
  onAdd,
  onRemove,
}: ChartIndicatorToggleProps) {
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [newType, setNewType] = useState<string>("sma");
  const [newParam, setNewParam] = useState<number>(20);

  const handleAdd = () => {
    onAdd(newType, newParam);
    setShowAddMenu(false);
    setNewType("sma");
    setNewParam(20);
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {/* Existing indicators as toggleable pills */}
      {indicators.map((ind, i) => (
        <div
          key={`${ind.type}-${ind.param}-${i}`}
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
            {ind.type.toUpperCase()}({ind.param})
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
              rounded-xl p-4 shadow-xl z-50 min-w-[180px]"
            >
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg
                      text-white text-sm focus:ring-2 focus:ring-emerald-500/50 outline-none"
                  >
                    <option value="sma">SMA</option>
                    <option value="ema">EMA</option>
                    <option value="vwma">VWMA</option>
                    <option value="rsi">RSI</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    {newType === "rsi" ? "Lookback" : "Window"}
                  </label>
                  <input
                    type="number"
                    value={newParam}
                    onChange={(e) => setNewParam(parseInt(e.target.value) || 20)}
                    min={1}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg
                      text-white text-sm font-mono focus:ring-2 focus:ring-emerald-500/50 outline-none"
                  />
                </div>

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
