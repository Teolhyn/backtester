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
        <div className="mb-12">
          <a href="/" className="flex items-center gap-3">
            <div className="w-7 h-7 bg-emerald-400 rounded"></div>
            <span className="-ml-8 mt-0.5 text-2xl font-semibold text-white font-gloria tracking-tighter">B    acktester</span>
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Conditions */}
          <div className="space-y-6">
            {/* Symbol, Resolution & Period Selector */}
            <div className="bg-slate-900/50 rounded-xl p-6 border border-slate-800">
              <div className="mb-6">
                <h2 className="text-xl font-semibold text-white mb-2">Backtest Parameters</h2>
                <p className="text-sm text-slate-400">Configure market data and position sizing</p>
              </div>

              <div className="space-y-4">
                {/* Symbol Selector */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Symbol
                  </label>
                  <select
                    value={selectedSymbol}
                    onChange={(e) => setSelectedSymbol(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all hover:border-slate-600"
                  >
                    {symbols.length === 0 && (
                      <option value="">Loading symbols...</option>
                    )}
                    {symbols.map((symbol) => (
                      <option key={symbol} value={symbol}>
                        {symbol}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Resolution Selector */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Resolution
                  </label>
                  <select
                    value={selectedResolution}
                    onChange={(e) => setSelectedResolution(e.target.value)}
                    disabled={resolutions.length === 0}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all hover:border-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {resolutions.length === 0 && (
                      <option value="">Loading resolutions...</option>
                    )}
                    {resolutions.map((resolution) => (
                      <option key={resolution} value={resolution}>
                        {resolution}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Period Selector */}
                {dateRange && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        min={dateRange.min}
                        max={dateRange.max}
                        className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all hover:border-slate-600"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-2">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        min={dateRange.min}
                        max={dateRange.max}
                        className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all hover:border-slate-600"
                      />
                    </div>
                  </div>
                )}

                {/* Account & Entry Size */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Account Size ($)
                    </label>
                    <input
                      type="number"
                      value={accountSize}
                      onChange={(e) => setAccountSize(Number(e.target.value))}
                      min="0"
                      step="100"
                      className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all hover:border-slate-600 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Entry Size ($)
                    </label>
                    <input
                      type="number"
                      value={entrySize}
                      onChange={(e) => setEntrySize(Number(e.target.value))}
                      min="0"
                      step="100"
                      className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all hover:border-slate-600 font-mono"
                    />
                  </div>
                </div>

                {/* Leverage */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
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
                      className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all hover:border-slate-600 font-mono"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 text-sm">×</span>
                  </div>
                </div>

                {/* Direction */}
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">
                    Direction
                  </label>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as Direction)}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all hover:border-slate-600 font-medium"
                  >
                    <option value="Long">Long</option>
                    <option value="Short">Short</option>
                  </select>
                </div>
              </div>
            </div>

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

            <button
              onClick={handleBacktest}
              disabled={loading || !canRunBacktest}
              className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-semibold py-4 px-6 rounded-lg transition-all hover:shadow-lg hover:shadow-emerald-500/20 active:scale-[0.98]"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Running Analysis...
                </span>
              ) : "Run Backtest"}
            </button>

            {error && (
              <div className="bg-red-900/30 border border-red-800 text-red-400 px-4 py-3.5 rounded-lg animate-in fade-in slide-in-from-top-2 duration-300">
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
                <div className="bg-slate-900/50 rounded-xl p-6 border border-slate-800 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="mb-6">
                    <h2 className="text-xl font-semibold text-white mb-2">
                      Backtest Results
                    </h2>
                    <p className="text-sm text-slate-400">Performance summary of your strategy</p>
                  </div>

                  <div className="mb-6 p-6 bg-slate-900 rounded-lg border border-slate-800">
                    <div className="text-sm font-medium text-slate-400 mb-2">Total P/L</div>
                    <div className={`text-5xl font-bold ${response.result.total_profit_or_loss >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}>
                      {response.result.total_profit_or_loss >= 0 ? '+' : ''}
                      ${response.result.total_profit_or_loss.toFixed(2)}
                    </div>
                    <div className="text-xs text-slate-500 mt-2">
                      {Object.keys(response.result.trades).length} {Object.keys(response.result.trades).length === 1 ? 'trade' : 'trades'} executed
                    </div>
                  </div>

                  <h3 className="text-base font-semibold text-white mb-4">
                    Trade History
                  </h3>

                  {Object.keys(response.result.trades).length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <svg className="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <p className="text-sm font-medium">No trades executed</p>
                      <p className="text-xs mt-1">Strategy conditions were never met during this period</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[600px] overflow-y-auto">
                      {Object.entries(response.result.trades)
                        .sort(([idA], [idB]) => {
                          const numA = parseInt(idA.replace('TRADE', ''));
                          const numB = parseInt(idB.replace('TRADE', ''));
                          return numA - numB;
                        })
                        .map(([id, trade]) => {
                          const tradeNumber = parseInt(id.replace('TRADE', '')) + 1;
                          return (
                            <div
                              key={id}
                              className="p-4 bg-slate-900 rounded-lg border border-slate-800 hover:border-slate-700 transition-colors"
                            >
                              <div className="flex items-center justify-between mb-3">
                                <span className="text-xs font-medium text-slate-500">
                                  #{tradeNumber}
                                </span>
                                <span className={`font-semibold text-lg ${trade.pl >= 0 ? 'text-emerald-400' : 'text-red-400'
                                  }`}>
                                  {trade.pl >= 0 ? '+' : ''}${trade.pl.toFixed(2)}
                                </span>
                              </div>
                              <div className="space-y-3">
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                  <div>
                                    <div className="text-slate-500 text-xs font-light">Entry Price</div>
                                    <div className="font-mono text-white font-medium mt-1">
                                      ${trade.entry.toFixed(2)}
                                    </div>
                                    <div className="text-slate-600 text-xs mt-1">
                                      {trade.entry_time}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-slate-500 text-xs font-light">Exit Price</div>
                                    <div className="font-mono text-white font-medium mt-1">
                                      ${trade.exit.toFixed(2)}
                                    </div>
                                    <div className="text-slate-600 text-xs mt-1">
                                      {trade.exit_time}
                                    </div>
                                  </div>
                                </div>
                                <div className="pt-3 border-t border-slate-800">
                                  <div className="text-slate-500 text-xs font-medium">Account Balance</div>
                                  <div className="font-mono text-slate-300 font-semibold mt-1">
                                    ${trade.account_size.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Strategy Analysis Card */}
                <AnalysisCard analysis={response.analysis} />
              </>
            ) : (
              <div className="bg-slate-900/50 rounded-xl p-6 border border-slate-800 border-dashed h-full flex items-center justify-center min-h-[400px]">
                <div className="text-center text-slate-500">
                  <svg className="w-16 h-16 mx-auto mb-4 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <p className="text-base font-medium mb-1">
                    Ready to test your strategy
                  </p>
                  <p className="text-sm text-slate-600">
                    Configure parameters and conditions, then run your backtest
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
