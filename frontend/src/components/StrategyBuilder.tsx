import { useState, useEffect } from "react";
import type { BacktestResult } from "../types/strategy";
import type { ConditionChain } from "./ConditionBuilder";
import ConditionBuilder from "./ConditionBuilder";
import { convertToStrategySpec } from "../utils/strategyConverter";

export default function StrategyBuilder() {
  const [entryChain, setEntryChain] = useState<ConditionChain | null>(null);
  const [exitChain, setExitChain] = useState<ConditionChain | null>(null);
  const [result, setResult] = useState<BacktestResult | null>(null);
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
      leverage
    );

    if (!strategy) {
      setError("Please set both entry and exit conditions");
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("http://localhost:3000/backtest", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(strategy),
      });

      if (!response.ok) {
        throw new Error(`Backtest failed: ${response.statusText}`);
      }

      const backtestResult = await response.json();
      setResult(backtestResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const canRunBacktest = entryChain && exitChain && selectedSymbol && selectedResolution;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-2">Strategy Builder</h1>
          <p className="text-slate-600">Build and backtest your trading strategies visually</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Conditions */}
          <div className="space-y-6">
            {/* Symbol, Resolution & Period Selector */}
            <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-200">
              <h2 className="text-xl font-semibold text-slate-900 mb-4">Backtest Parameters</h2>

              <div className="space-y-4">
                {/* Symbol Selector */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Symbol
                  </label>
                  <select
                    value={selectedSymbol}
                    onChange={(e) => setSelectedSymbol(e.target.value)}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Resolution
                  </label>
                  <select
                    value={selectedResolution}
                    onChange={(e) => setSelectedResolution(e.target.value)}
                    disabled={resolutions.length === 0}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100 disabled:cursor-not-allowed"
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
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        min={dateRange.min}
                        max={dateRange.max}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        min={dateRange.min}
                        max={dateRange.max}
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>
                )}

                {/* Account & Entry Size */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Account Size ($)
                    </label>
                    <input
                      type="number"
                      value={accountSize}
                      onChange={(e) => setAccountSize(Number(e.target.value))}
                      min="0"
                      step="100"
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Entry Size ($)
                    </label>
                    <input
                      type="number"
                      value={entrySize}
                      onChange={(e) => setEntrySize(Number(e.target.value))}
                      min="0"
                      step="100"
                      className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>

                {/* Leverage */}
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Leverage (1x - 100x)
                  </label>
                  <input
                    type="number"
                    value={leverage}
                    onChange={(e) => setLeverage(Number(e.target.value))}
                    min="1"
                    max="100"
                    step="1"
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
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
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-lg transition-colors shadow-sm"
            >
              {loading ? "Running Backtest..." : "Run Backtest"}
            </button>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                <p className="font-medium">Error</p>
                <p className="text-sm">{error}</p>
              </div>
            )}
          </div>

          {/* Right Column: Results */}
          <div>
            {result ? (
              <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-200">
                <h2 className="text-xl font-semibold text-slate-900 mb-4">
                  Backtest Results
                </h2>

                <div className="mb-6 p-4 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
                  <div className="text-sm text-slate-600 mb-1">Total P/L</div>
                  <div className={`text-3xl font-bold ${
                    result.total_profit_or_loss >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {result.total_profit_or_loss >= 0 ? '+' : ''}
                    {result.total_profit_or_loss.toFixed(2)}
                  </div>
                </div>

                <h3 className="text-lg font-semibold text-slate-900 mb-3">
                  Trades ({Object.keys(result.trades).length})
                </h3>

                {Object.keys(result.trades).length === 0 ? (
                  <p className="text-slate-500 text-sm">No trades executed.</p>
                ) : (
                  <div className="space-y-2 max-h-[600px] overflow-y-auto">
                    {Object.entries(result.trades)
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
                            className="p-4 bg-slate-50 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors"
                          >
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-semibold text-slate-700">
                                {tradeNumber}. Trade
                              </span>
                              <span className={`font-semibold ${
                                trade.pl >= 0 ? 'text-green-600' : 'text-red-600'
                              }`}>
                                {trade.pl >= 0 ? '+' : ''}{trade.pl.toFixed(2)}
                              </span>
                            </div>
                            <div className="space-y-3">
                              <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                  <div className="text-slate-500 text-xs">Entry Price</div>
                                  <div className="font-mono text-slate-900 font-semibold">
                                    ${trade.entry.toFixed(2)}
                                  </div>
                                  <div className="text-slate-400 text-xs mt-1">
                                    {trade.entry_time}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-slate-500 text-xs">Exit Price</div>
                                  <div className="font-mono text-slate-900 font-semibold">
                                    ${trade.exit.toFixed(2)}
                                  </div>
                                  <div className="text-slate-400 text-xs mt-1">
                                    {trade.exit_time}
                                  </div>
                                </div>
                              </div>
                              <div className="pt-2 border-t border-slate-200">
                                <div className="text-slate-500 text-xs">Account Balance After Trade</div>
                                <div className="font-mono text-slate-700 font-semibold">
                                  ${trade.account_size.toFixed(2)}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-200 h-full flex items-center justify-center">
                <div className="text-center text-slate-500">
                  <svg
                    className="mx-auto h-12 w-12 text-slate-400 mb-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                    />
                  </svg>
                  <p className="text-sm">
                    Set your entry and exit conditions, then run a backtest to see results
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
