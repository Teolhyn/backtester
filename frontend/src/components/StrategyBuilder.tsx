import { useState, useEffect } from "react";
import type { BacktestResponse, Direction } from "../types/strategy";
import type { ConditionChain } from "./ConditionBuilder";
import ConditionBuilder from "./ConditionBuilder";
import AnalysisCard from "./AnalysisCard";
import { convertToStrategySpec } from "../utils/strategyConverter";

export default function StrategyBuilder() {
  const [entryChain, setEntryChain] = useState<ConditionChain | null>(null);
  const [exitChain, setExitChain] = useState<ConditionChain | null>(null);
  const [response, setResponse] = useState<BacktestResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [symbols, setSymbols] = useState<string[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState<string>("");
  const [resolutions, setResolutions] = useState<string[]>([]);
  const [selectedResolution, setSelectedResolution] = useState<string>("");
  const [dateRange, setDateRange] = useState<{ min: string; max: string } | null>(null);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [accountSize, setAccountSize] = useState<number>(10000);
  const [entrySize, setEntrySize] = useState<number>(1000);
  const [leverage, setLeverage] = useState<number>(1);
  const [feePercentage, setFeePercentage] = useState<number>(0);
  const [direction, setDirection] = useState<Direction>("Long");

  useEffect(() => {
    fetchSymbols();
  }, []);

  useEffect(() => {
    if (selectedSymbol) {
      fetchResolutions(selectedSymbol);
    }
  }, [selectedSymbol]);

  useEffect(() => {
    if (selectedSymbol && selectedResolution) {
      fetchDateRange(selectedSymbol, selectedResolution);
    }
  }, [selectedSymbol, selectedResolution]);

  const fetchSymbols = async () => {
    try {
      const response = await fetch("http://localhost:3000/symbols");
      if (response.ok) {
        const data = await response.json();
        setSymbols(data);
        if (data.length > 0) {
          setSelectedSymbol(data[0]);
        }
      }
    } catch (err) {
      console.error("Failed to fetch symbols:", err);
    }
  };

  const fetchResolutions = async (symbol: string) => {
    try {
      const response = await fetch(`http://localhost:3000/resolutions?symbol=${symbol}`);
      if (response.ok) {
        const data = await response.json();
        setResolutions(data);
        if (data.length > 0) {
          setSelectedResolution(data[0]);
        }
      }
    } catch (err) {
      console.error("Failed to fetch resolutions:", err);
    }
  };

  const fetchDateRange = async (symbol: string, resolution: string) => {
    try {
      const response = await fetch(
        `http://localhost:3000/date-range?symbol=${symbol}&resolution=${resolution}`
      );
      if (response.ok) {
        const data = await response.json();
        setDateRange(data);
        setStartDate(data.min);
        setEndDate(data.max);
      }
    } catch (err) {
      console.error("Failed to fetch date range:", err);
    }
  };

  const handleBacktest = async () => {
    const strategy = convertToStrategySpec(
      selectedSymbol,
      entryChain,
      exitChain,
      selectedResolution,
      startDate,
      endDate,
      accountSize,
      entrySize,
      leverage,
      feePercentage,
      direction
    );

    if (!strategy) {
      setError("Please set both entry and exit conditions");
      return;
    }

    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      const httpResponse = await fetch("http://localhost:3000/backtest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(strategy),
      });

      if (!httpResponse.ok) {
        throw new Error(`Backtest failed: ${httpResponse.statusText}`);
      }

      const backtestResponse = await httpResponse.json();
      setResponse(backtestResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const canRunBacktest = entryChain && exitChain && selectedSymbol && selectedResolution;

  return (
    <div className="min-h-screen bg-slate-950 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <a href="/" className="flex items-center gap-3 group">
            <div className="w-7 h-7 bg-emerald-400 rounded"></div>
            <span className="-ml-8 mt-0.5 text-2xl font-semibold text-white font-gloria tracking-tighter">
              B    acktester
            </span>
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Configuration */}
          <div className="space-y-6">
            {/* Parameters Card */}
            <div className="bg-slate-900 rounded-2xl p-8 border border-slate-800 shadow-2xl">
              <div className="mb-6">
                <h2 className="text-2xl font-semibold text-white mb-3 tracking-tight">
                  Backtest Parameters
                </h2>
                <p className="text-sm text-slate-400 font-light leading-relaxed">
                  Configure market data and position sizing
                </p>
              </div>

              <div className="space-y-5">
                {/* Symbol Selector */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2 tracking-wide">
                    Symbol
                  </label>
                  <div className="relative">
                    <select
                      value={selectedSymbol}
                      onChange={(e) => setSelectedSymbol(e.target.value)}
                      className="w-full px-4 py-3 pr-10 bg-slate-900/60 border border-slate-700/50 text-white rounded-xl
                        focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                        transition-all duration-200 hover:border-slate-600/80 font-medium
                        appearance-none cursor-pointer"
                    >
                      {symbols.length === 0 && (
                        <option value="">Loading symbols...</option>
                      )}
                      {symbols.map((symbol) => (
                        <option key={symbol} value={symbol} className="bg-slate-900 text-white py-2">
                          {symbol}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* Resolution Selector */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2 tracking-wide">
                    Timeframe
                  </label>
                  <div className="relative">
                    <select
                      value={selectedResolution}
                      onChange={(e) => setSelectedResolution(e.target.value)}
                      disabled={resolutions.length === 0}
                      className="w-full px-4 py-3 pr-10 bg-slate-900/60 border border-slate-700/50 text-white rounded-xl
                        focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                        transition-all duration-200 hover:border-slate-600/80 font-medium
                        appearance-none cursor-pointer
                        disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {resolutions.length === 0 && (
                        <option value="">Loading timeframes...</option>
                      )}
                      {resolutions.map((resolution) => (
                        <option key={resolution} value={resolution} className="bg-slate-900 text-white py-2">
                          {resolution}
                        </option>
                      ))}
                    </select>
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* Date Range */}
                {dateRange && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2 tracking-wide">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        min={dateRange.min}
                        max={dateRange.max}
                        className="w-full px-4 py-3 bg-slate-900/60 border border-slate-700/50 text-white rounded-xl
                          focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                          transition-all duration-200 hover:border-slate-600/80 font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2 tracking-wide">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        min={dateRange.min}
                        max={dateRange.max}
                        className="w-full px-4 py-3 bg-slate-900/60 border border-slate-700/50 text-white rounded-xl
                          focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                          transition-all duration-200 hover:border-slate-600/80 font-medium"
                      />
                    </div>
                  </div>
                )}

                {/* Account & Entry Size */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2 tracking-wide">
                      Account Size
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-medium">$</span>
                      <input
                        type="number"
                        value={accountSize}
                        onChange={(e) => setAccountSize(Number(e.target.value))}
                        min="0"
                        step="100"
                        className="w-full pl-8 pr-4 py-3 bg-slate-900/60 border border-slate-700/50 text-white rounded-xl
                          focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                          transition-all duration-200 hover:border-slate-600/80 font-mono font-medium tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2 tracking-wide">
                      Position Size
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-medium">$</span>
                      <input
                        type="number"
                        value={entrySize}
                        onChange={(e) => setEntrySize(Number(e.target.value))}
                        min="0"
                        step="100"
                        className="w-full pl-8 pr-4 py-3 bg-slate-900/60 border border-slate-700/50 text-white rounded-xl
                          focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                          transition-all duration-200 hover:border-slate-600/80 font-mono font-medium tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                {/* Leverage */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2 tracking-wide">
                    Leverage
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={leverage}
                      onChange={(e) => setLeverage(Number(e.target.value))}
                      min="1"
                      max="100"
                      step="1"
                      className="w-full px-4 py-3 bg-slate-900/60 border border-slate-700/50 text-white rounded-xl
                        focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                        transition-all duration-200 hover:border-slate-600/80 font-mono font-medium tabular-nums"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 font-medium">×</span>
                  </div>
                </div>

                {/* Fee Percentage */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2 tracking-wide">
                    Fee Percentage
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={feePercentage}
                      onChange={(e) => setFeePercentage(Number(e.target.value))}
                      min="0"
                      max="1"
                      step="0.001"
                      className="w-full px-4 py-3 bg-slate-900/60 border border-slate-700/50 text-white rounded-xl
                        focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                        transition-all duration-200 hover:border-slate-600/80 font-mono font-medium tabular-nums"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 font-medium">%</span>
                  </div>
                </div>

                {/* Direction */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2 tracking-wide">
                    Direction
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setDirection("Long")}
                      className={`px-4 py-3 rounded-xl font-semibold transition-all duration-200 ${direction === "Long"
                        ? "bg-emerald-500 text-slate-900 shadow-lg shadow-emerald-500/30"
                        : "bg-slate-900/60 text-slate-400 border border-slate-700/50 hover:border-slate-600/80 hover:text-slate-300"
                        }`}
                    >
                      Long
                    </button>
                    <button
                      onClick={() => setDirection("Short")}
                      className={`px-4 py-3 rounded-xl font-semibold transition-all duration-200 ${direction === "Short"
                        ? "bg-emerald-500 text-slate-900 shadow-lg shadow-emerald-500/30"
                        : "bg-slate-900/60 text-slate-400 border border-slate-700/50 hover:border-slate-600/80 hover:text-slate-300"
                        }`}
                    >
                      Short
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Condition Builders */}
            <ConditionBuilder
              chain={entryChain}
              onChange={setEntryChain}
              label="Entry Condition"
            />

            <ConditionBuilder
              chain={exitChain}
              onChange={setExitChain}
              label="Exit Condition"
            />

            {/* Run Backtest Button */}
            <button
              onClick={handleBacktest}
              disabled={loading || !canRunBacktest}
              className="w-full bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300
                disabled:from-slate-700 disabled:to-slate-700 disabled:cursor-not-allowed
                text-slate-900 font-bold py-4 px-6 rounded-xl
                transition-all duration-200 hover:shadow-2xl hover:shadow-emerald-500/30
                active:scale-[0.98] disabled:shadow-none disabled:text-slate-500"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-3">
                  <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Running Analysis...
                </span>
              ) : (
                "Run Backtest"
              )}
            </button>

            {/* Error Message */}
            {error && (
              <div className="bg-red-900/30 border border-red-800/50 text-red-400 px-5 py-4 rounded-xl animate-in fade-in slide-in-from-top-2 duration-300 shadow-lg">
                <div className="flex items-start gap-3">
                  <svg className="w-5 h-5 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <div>
                    <p className="font-semibold">Error</p>
                    <p className="text-sm font-light mt-1">{error}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Results */}
          <div className="space-y-6">
            {response ? (
              <>
                {/* Results Card */}
                <div className="bg-slate-900 rounded-2xl p-8 border border-slate-800 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="mb-8">
                    <h2 className="text-2xl font-semibold text-white mb-3 tracking-tight">
                      Backtest Results
                    </h2>
                    <p className="text-sm text-slate-400 font-light leading-relaxed">
                      Performance summary of your strategy
                    </p>
                  </div>

                  {/* Total P/L Display */}
                  <div className="mb-8 p-8 bg-slate-900/60 rounded-xl border border-slate-800/50">
                    <div className="text-sm font-medium text-slate-400 mb-3 tracking-wide">Total Profit/Loss</div>
                    <div
                      className={`text-5xl font-bold tabular-nums tracking-tight ${response.result.total_profit_or_loss >= 0 ? "text-emerald-400" : "text-red-400"
                        }`}
                    >
                      {response.result.total_profit_or_loss >= 0 ? "+" : ""}$
                      {response.result.total_profit_or_loss.toFixed(2)}
                    </div>
                    <div className="text-xs text-slate-500 mt-3 font-light">
                      {Object.keys(response.result.trades).length}{" "}
                      {Object.keys(response.result.trades).length === 1 ? "trade" : "trades"} executed
                    </div>
                  </div>

                  {/* Trade History */}
                  <h3 className="text-lg font-semibold text-white mb-4 tracking-tight">Trade History</h3>

                  {Object.keys(response.result.trades).length === 0 ? (
                    <div className="text-center py-12 text-slate-500">
                      <svg
                        className="w-16 h-16 mx-auto mb-4 opacity-30"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                      <p className="text-sm font-medium mb-1">No trades executed</p>
                      <p className="text-xs text-slate-600 font-light">
                        Strategy conditions were never met during this period
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                      {Object.entries(response.result.trades)
                        .sort(([idA], [idB]) => {
                          const numA = parseInt(idA.replace("TRADE", ""));
                          const numB = parseInt(idB.replace("TRADE", ""));
                          return numA - numB;
                        })
                        .map(([id, trade]) => {
                          const tradeNumber = parseInt(id.replace("TRADE", "")) + 1;
                          return (
                            <div
                              key={id}
                              className="p-5 bg-slate-900/60 rounded-xl border border-slate-800/50 hover:border-slate-700/80 transition-all duration-200"
                            >
                              <div className="flex items-center justify-between mb-4">
                                <span className="text-xs font-medium text-slate-500 tracking-wider">
                                  TRADE #{tradeNumber}
                                </span>
                                <span
                                  className={`font-bold text-xl tabular-nums ${trade.pl >= 0 ? "text-emerald-400" : "text-red-400"
                                    }`}
                                >
                                  {trade.pl >= 0 ? "+" : ""}${trade.pl.toFixed(2)}
                                </span>
                              </div>
                              <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <div className="text-slate-500 text-xs font-medium mb-1.5 tracking-wide">
                                      Entry
                                    </div>
                                    <div className="font-mono text-white font-semibold tabular-nums">
                                      ${trade.entry.toFixed(2)}
                                    </div>
                                    <div className="text-slate-600 text-xs mt-1 font-light">
                                      {trade.entry_time}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-slate-500 text-xs font-medium mb-1.5 tracking-wide">
                                      Exit
                                    </div>
                                    <div className="font-mono text-white font-semibold tabular-nums">
                                      ${trade.exit.toFixed(2)}
                                    </div>
                                    <div className="text-slate-600 text-xs mt-1 font-light">
                                      {trade.exit_time}
                                    </div>
                                  </div>
                                </div>
                                <div className="pt-4 border-t border-slate-800/50">
                                  <div className="text-slate-500 text-xs font-medium mb-1.5 tracking-wide">
                                    Account Balance
                                  </div>
                                  <div className="font-mono text-slate-300 font-semibold tabular-nums">
                                    $
                                    {trade.account_size.toLocaleString("en-US", {
                                      minimumFractionDigits: 2,
                                      maximumFractionDigits: 2,
                                    })}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Analysis Card */}
                <AnalysisCard analysis={response.analysis} />
              </>
            ) : (
              <div className="bg-slate-900/50 rounded-2xl p-8 border border-slate-800/50 border-dashed h-full flex items-center justify-center min-h-[600px]">
                <div className="text-center text-slate-500">
                  <svg
                    className="w-20 h-20 mx-auto mb-5 opacity-20"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                    />
                  </svg>
                  <p className="text-lg font-medium mb-2 text-slate-400">Ready to test your strategy</p>
                  <p className="text-sm text-slate-600 font-light max-w-xs mx-auto">
                    Configure parameters and conditions, then run your backtest
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgb(15 23 42 / 0.5);
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgb(71 85 105 / 0.5);
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgb(71 85 105 / 0.8);
        }
      `}</style>
    </div>
  );
}
