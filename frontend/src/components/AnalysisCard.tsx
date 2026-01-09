import type { StrategyAnalysis } from "../types/strategy";

interface AnalysisCardProps {
  analysis: StrategyAnalysis;
}

export default function AnalysisCard({ analysis }: AnalysisCardProps) {
  const { performance, in_sample_mcpt, walk_forward_mcpt, parameter_sensitivity } = analysis;

  // Handle missing performance data
  if (!performance || performance.profit_factor == null || performance.sharpe_ratio == null) {
    return (
      <div className="bg-slate-900/50 rounded-xl p-6 border border-slate-800">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-white mb-2">Strategy Analysis</h2>
          <p className="text-sm text-slate-400">
            Loading performance data...
          </p>
        </div>
      </div>
    );
  }

  // Helper to determine p-value significance color (gradient-based)
  const getPValueColor = (pValue: number) => {
    if (pValue < 0.01) return "text-emerald-400";
    if (pValue < 0.03) return "text-emerald-500";
    if (pValue < 0.05) return "text-yellow-400";
    if (pValue < 0.10) return "text-orange-400";
    return "text-red-400";
  };

  // Helper to get interpretation text with more context
  const getPValueInterpretation = (pValue: number) => {
    if (pValue < 0.01) return "Highly significant - Very strong evidence the strategy has edge";
    if (pValue < 0.05) return "Significant - Good evidence of genuine performance";
    if (pValue < 0.10) return "Marginally significant - Some evidence, but borderline";
    return "Not significant - Performance may be due to luck";
  };

  // Helper to get bar color for p-value visualization
  const getPValueBarColor = (pValue: number) => {
    if (pValue < 0.01) return "bg-emerald-500";
    if (pValue < 0.03) return "bg-emerald-400";
    if (pValue < 0.05) return "bg-yellow-400";
    if (pValue < 0.10) return "bg-orange-400";
    return "bg-red-500";
  };

  return (
    <div className="bg-slate-900/50 rounded-xl p-6 border border-slate-800">
      <div className="mb-6">
        <h2 className="text-xl font-semibold text-white mb-2">Strategy Analysis</h2>
        <p className="text-sm text-slate-400">
          Statistical validation of your strategy's performance
        </p>
      </div>

      {/* Performance Metrics */}
      <div className="space-y-4 mb-6">
        <div className="p-4 bg-slate-900 rounded-lg border border-slate-800 hover:border-slate-700 transition-colors">
          <div className="flex items-start justify-between mb-2">
            <div>
              <div className="text-sm font-medium text-slate-300 mb-1">Profit Factor</div>
              <div className="text-xs text-slate-500">Gross profit ÷ Gross loss</div>
            </div>
            <div className={`text-3xl font-bold ${performance.profit_factor >= 2 ? "text-emerald-400" :
              performance.profit_factor >= 1.5 ? "text-yellow-400" :
                performance.profit_factor >= 1 ? "text-orange-400" :
                  "text-red-400"
              }`}>
              {performance.profit_factor.toFixed(2)}
            </div>
          </div>
          <div className="text-xs text-slate-400 leading-relaxed">
            {performance.profit_factor >= 2
              ? "Excellent - For every $1 lost, you make $" + performance.profit_factor.toFixed(2)
              : performance.profit_factor >= 1.5
                ? "Good - Strong edge with decent risk/reward balance"
                : performance.profit_factor >= 1
                  ? "Profitable - Making money but with relatively high losses"
                  : "Unprofitable - Losing more than gaining"}
          </div>
        </div>

        <div className="p-4 bg-slate-900 rounded-lg border border-slate-800 hover:border-slate-700 transition-colors">
          <div className="flex items-start justify-between mb-2">
            <div>
              <div className="text-sm font-medium text-slate-300 mb-1">Sharpe Ratio</div>
              <div className="text-xs text-slate-500">Risk-adjusted returns</div>
            </div>
            <div className={`text-3xl font-bold ${performance.sharpe_ratio >= 2 ? "text-emerald-400" :
              performance.sharpe_ratio >= 1 ? "text-yellow-400" :
                performance.sharpe_ratio >= 0 ? "text-orange-400" :
                  "text-red-400"
              }`}>
              {performance.sharpe_ratio.toFixed(2)}
            </div>
          </div>
          <div className="text-xs text-slate-400 leading-relaxed">
            {performance.sharpe_ratio >= 3
              ? "Exceptional - Outstanding returns relative to volatility"
              : performance.sharpe_ratio >= 2
                ? "Very Good - Strong returns with controlled risk"
                : performance.sharpe_ratio >= 1
                  ? "Good - Decent returns for the risk taken"
                  : performance.sharpe_ratio >= 0
                    ? "Poor - Returns don't justify the volatility"
                    : "Negative - Losing money on average"}
          </div>
        </div>
      </div>

      {/* Monte Carlo Permutation Tests */}
      <div className="space-y-4 mb-6">
        <h3 className="text-base font-semibold text-white mb-3">Statistical Significance</h3>
        <div className="p-4 bg-slate-900 rounded-lg border border-slate-800 hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-light text-slate-400">In-Sample MCPT (1000 permutations)</div>
            <div className={`text-lg font-semibold ${getPValueColor(in_sample_mcpt)}`}>
              p = {in_sample_mcpt.toFixed(4)}
            </div>
          </div>
          <div className="text-xs text-slate-400 mb-2">
            {getPValueInterpretation(in_sample_mcpt)}
          </div>
          <div className="text-xs text-slate-500 mb-2">
            Tests if your strategy outperforms random chance by shuffling price returns 1000 times.
            Lower p-values indicate your edge is likely real, not luck.
          </div>
          <div className="mt-2 h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full ${getPValueBarColor(in_sample_mcpt)}`}
              style={{ width: `${Math.min((1 - in_sample_mcpt) * 100, 100)}%` }}
            />
          </div>
        </div>

        {walk_forward_mcpt !== null && (
          <div className="p-4 bg-slate-900 rounded-lg border border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-light text-slate-400">Walk-Forward MCPT</div>
              <div className={`text-lg font-semibold ${getPValueColor(walk_forward_mcpt)}`}>
                p = {walk_forward_mcpt.toFixed(4)}
              </div>
            </div>
            <div className="text-xs text-slate-400 mb-2">
              {getPValueInterpretation(walk_forward_mcpt)}
            </div>
            <div className="text-xs text-slate-500 mb-2">
              Tests strategy on unseen data to check if performance generalizes beyond the training period.
            </div>
            <div className="mt-2 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full ${getPValueBarColor(walk_forward_mcpt)}`}
                style={{ width: `${Math.min((1 - walk_forward_mcpt) * 100, 100)}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Parameter Sensitivity Heatmap */}
      {Object.keys(parameter_sensitivity).length > 0 && (
        <div className="pt-6 border-t border-slate-800">
          <h3 className="text-base font-semibold text-white mb-2">Parameter Sensitivity</h3>
          <p className="text-xs text-slate-400 leading-relaxed mb-4">
            Shows how profit factor changes with different parameter values.
            Colors show each value as a percentage of that parameter's maximum - if all values are near the max (mostly green),
            the strategy is robust. Large color variations indicate sensitivity and potential overfitting.
          </p>
          <div className="space-y-4">
            {Object.entries(parameter_sensitivity).map(([paramName, values]) => {
              if (!values || values.length === 0) return null;

              const profitFactors = values.map(([_, pf]) => pf);
              const maxProfit = Math.max(...profitFactors);
              const minProfit = Math.min(...profitFactors);
              const avgProfit = profitFactors.reduce((a, b) => a + b, 0) / profitFactors.length;

              // Use percentage of this parameter's max
              const getNormalizedColor = (profitFactor: number) => {
                const percentOfMax = profitFactor / maxProfit;

                // Map percentage of parameter's max to color gradient
                if (percentOfMax >= 0.95) return "bg-emerald-400";
                if (percentOfMax >= 0.85) return "bg-emerald-600";
                if (percentOfMax >= 0.75) return "bg-yellow-400";
                if (percentOfMax >= 0.60) return "bg-yellow-600";
                if (percentOfMax >= 0.45) return "bg-orange-400";
                if (percentOfMax >= 0.30) return "bg-orange-600";
                return "bg-red-500";
              };

              return (
                <div key={paramName} className="p-4 bg-slate-900 rounded-lg border border-slate-800">
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-sm font-medium text-slate-300">{paramName}</div>
                    <div className="text-xs text-slate-500">
                      Avg: <span className="text-slate-400 font-medium">{avgProfit.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Heatmap */}
                  <div className="flex gap-1 mb-3">
                    {values.map(([window, profitFactor], idx) => {
                      const color = getNormalizedColor(profitFactor);

                      return (
                        <div
                          key={idx}
                          className={`flex-1 h-20 ${color} rounded-md relative group cursor-pointer transition-all hover:scale-110 hover:z-10 shadow-sm`}
                          title={`Window: ${window}, PF: ${profitFactor.toFixed(3)}`}
                        >
                          <div className="absolute inset-0 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 bg-black/80 rounded-md transition-opacity">
                            <div className="text-xs text-white font-semibold">{window}</div>
                            <div className="text-xs text-emerald-400 font-medium mt-0.5">PF: {profitFactor.toFixed(2)}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Stats */}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Range</span>
                    <span className="text-slate-400 font-mono">{minProfit.toFixed(2)} — {maxProfit.toFixed(2)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
