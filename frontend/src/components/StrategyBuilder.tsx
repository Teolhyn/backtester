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
            <span className="text-2xl font-semibold text-white font-gloria">Atlas</span>
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Conditions */}
          <div className="space-y-6">
            {/* Symbol, Resolution & Period Selector */}
            <div className="bg-slate-900/50 rounded-xl p-6 border border-slate-800">
              <h2 className="text-xl font-medium text-white mb-6">Backtest Parameters</h2>

              <div className="space-y-4">
                {/* Symbol Selector */}
                <div>
                  <label className="block text-sm font-light text-slate-400 mb-2">
                    Symbol
                  </label>
                  <select
                    value={selectedSymbol}
                    onChange={(e) => setSelectedSymbol(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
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
                  <label className="block text-sm font-light text-slate-400 mb-2">
                    Resolution
                  </label>
                  <select
                    value={selectedResolution}
                    onChange={(e) => setSelectedResolution(e.target.value)}
                    disabled={resolutions.length === 0}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
                      <label className="block text-sm font-light text-slate-400 mb-2">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        min={dateRange.min}
                        max={dateRange.max}
                        className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-light text-slate-400 mb-2">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        min={dateRange.min}
                        max={dateRange.max}
                        className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
                      />
                    </div>
                  </div>
                )}

                {/* Account & Entry Size */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-light text-slate-400 mb-2">
                      Account Size ($)
                    </label>
                    <input
                      type="number"
                      value={accountSize}
                      onChange={(e) => setAccountSize(Number(e.target.value))}
                      min="0"
                      step="100"
                      className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-light text-slate-400 mb-2">
                      Entry Size ($)
                    </label>
                    <input
                      type="number"
                      value={entrySize}
                      onChange={(e) => setEntrySize(Number(e.target.value))}
                      min="0"
                      step="100"
                      className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
                    />
                  </div>
                </div>

                {/* Leverage */}
                <div>
                  <label className="block text-sm font-light text-slate-400 mb-2">
                    Leverage (1x - 100x)
                  </label>
                  <input
                    type="number"
                    value={leverage}
                    onChange={(e) => setLeverage(Number(e.target.value))}
                    min="1"
                    max="100"
                    step="1"
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
                  />
                </div>

                {/* Direction */}
                <div>
                  <label className="block text-sm font-light text-slate-400 mb-2">
                    Direction
                  </label>
                  <select
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as Direction)}
                    className="w-full px-4 py-2.5 bg-slate-900 border border-slate-700 text-white rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-colors"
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
              className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-black font-medium py-3.5 px-6 rounded-lg transition-colors"
            >
              {loading ? "Running Backtest..." : "Run Backtest"}
            </button>

            {error && (
              <div className="bg-red-900/30 border border-red-800 text-red-400 px-4 py-3 rounded-lg">
                <p className="font-medium">Error</p>
                <p className="text-sm font-light">{error}</p>
              </div>
            )}
          </div>

          {/* Right Column: Results */}
          <div className="space-y-6">
            {response ? (
              <>
                <div className="bg-slate-900/50 rounded-xl p-6 border border-slate-800">
                  <h2 className="text-xl font-medium text-white mb-6">
                    Backtest Results
                  </h2>

                  <div className="mb-6 p-6 bg-slate-900 rounded-lg border border-slate-800">
                    <div className="text-sm font-light text-slate-400 mb-1">Total P/L</div>
                    <div className={`text-4xl font-semibold ${response.result.total_profit_or_loss >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}>
                      {response.result.total_profit_or_loss >= 0 ? '+' : ''}
                      ${response.result.total_profit_or_loss.toFixed(2)}
                    </div>
                  </div>

                  <h3 className="text-lg font-medium text-white mb-4">
                    Trades ({Object.keys(response.result.trades).length})
                  </h3>

                  {Object.keys(response.result.trades).length === 0 ? (
                    <p className="text-slate-400 text-sm font-light">No trades executed.</p>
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
                            className="p-4 bg-slate-900 rounded-lg border border-slate-800"
                          >
                            <div className="flex items-center justify-between mb-3">
                              <span className="text-sm font-light text-slate-400">
                                Trade {tradeNumber}
                              </span>
                              <span className={`font-medium ${trade.pl >= 0 ? 'text-emerald-400' : 'text-red-400'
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
                                <div className="text-slate-500 text-xs font-light">Account Balance</div>
                                <div className="font-mono text-white font-medium mt-1">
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

                {/* Strategy Analysis Card */}
                <AnalysisCard analysis={response.analysis} />
              </>
            ) : (
              <div className="bg-slate-900/50 rounded-xl p-6 border border-slate-800 h-full flex items-center justify-center min-h-[400px]">
                <div className="text-center text-slate-500">
                  <p className="text-sm font-light">
                    Configure your strategy and run a backtest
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
