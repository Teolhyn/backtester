import type { StrategyAnalysis } from "../types/strategy";

interface AnalysisCardProps {
  analysis: StrategyAnalysis;
}

export default function AnalysisCard({ analysis }: AnalysisCardProps) {
  const { performance, in_sample_mcpt, walk_forward_mcpt, parameter_sensitivity } = analysis;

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
      <h2 className="text-xl font-medium text-white mb-6">Strategy Analysis</h2>

      {/* Performance Metrics */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="p-4 bg-slate-900 rounded-lg border border-slate-800">
          <div className="text-sm font-light text-slate-400 mb-1">Profit Factor</div>
          <div className={`text-2xl font-semibold ${
            performance.profit_factor >= 2 ? "text-emerald-400" :
            performance.profit_factor >= 1 ? "text-yellow-400" :
            "text-red-400"
          }`}>
            {performance.profit_factor.toFixed(3)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {performance.profit_factor >= 2 ? "Excellent" :
             performance.profit_factor >= 1.5 ? "Good" :
             performance.profit_factor >= 1 ? "Profitable" : "Unprofitable"}
          </div>
        </div>

        <div className="p-4 bg-slate-900 rounded-lg border border-slate-800">
          <div className="text-sm font-light text-slate-400 mb-1">Sharpe Ratio</div>
          <div className={`text-2xl font-semibold ${
            performance.sharpe_ratio >= 2 ? "text-emerald-400" :
            performance.sharpe_ratio >= 1 ? "text-yellow-400" :
            "text-red-400"
          }`}>
            {performance.sharpe_ratio.toFixed(3)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {performance.sharpe_ratio >= 3 ? "Excellent" :
             performance.sharpe_ratio >= 2 ? "Very Good" :
             performance.sharpe_ratio >= 1 ? "Good" : "Poor"}
          </div>
        </div>
      </div>

      {/* Monte Carlo Permutation Tests */}
      <div className="space-y-4 mb-6">
        <div className="p-4 bg-slate-900 rounded-lg border border-slate-800">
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
          <div className="p-4 bg-slate-900 rounded-lg border border-slate-800">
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
        <div className="mt-6">
          <h3 className="text-lg font-medium text-white mb-2">Parameter Sensitivity</h3>
          <p className="text-xs text-slate-400 mb-4">
            Shows how profit factor changes with different parameter values.
            Stable strategies should show consistent performance across nearby values, not sharp peaks.
            Greener = better performance relative to other values tested.
          </p>
          <div className="space-y-4">
            {Object.entries(parameter_sensitivity).map(([paramName, values]) => {
              if (!values || values.length === 0) return null;

              const profitFactors = values.map(([_, pf]) => pf);
              const maxProfit = Math.max(...profitFactors);
              const minProfit = Math.min(...profitFactors);
              const avgProfit = profitFactors.reduce((a, b) => a + b, 0) / profitFactors.length;

              // Use relative scoring based on absolute performance quality
              const getAbsoluteColor = (profitFactor: number) => {
                // Excellent range (PF >= 2.5)
                if (profitFactor >= 2.5) return "bg-emerald-500";
                // Very good range (PF 2.0-2.5)
                if (profitFactor >= 2.0) return "bg-emerald-400";
                // Good range (PF 1.5-2.0)
                if (profitFactor >= 1.5) return "bg-yellow-400";
                // Decent range (PF 1.2-1.5)
                if (profitFactor >= 1.2) return "bg-yellow-500";
                // Marginal range (PF 1.0-1.2)
                if (profitFactor >= 1.0) return "bg-orange-400";
                // Unprofitable
                return "bg-red-500";
              };

              return (
                <div key={paramName} className="p-4 bg-slate-900 rounded-lg border border-slate-800">
                  <div className="text-sm font-medium text-slate-300 mb-3">{paramName}</div>

                  {/* Heatmap */}
                  <div className="flex gap-1 mb-2">
                    {values.map(([window, profitFactor], idx) => {
                      const color = getAbsoluteColor(profitFactor);

                      return (
                        <div
                          key={idx}
                          className={`flex-1 h-16 ${color} rounded relative group cursor-pointer transition-all hover:scale-105`}
                          title={`Window: ${window}, PF: ${profitFactor.toFixed(3)}`}
                        >
                          <div className="absolute inset-0 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 bg-black/70 rounded transition-opacity">
                            <div className="text-xs text-white font-medium">{window}</div>
                            <div className="text-xs text-slate-300">{profitFactor.toFixed(2)}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Stats */}
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Range: {minProfit.toFixed(2)} - {maxProfit.toFixed(2)}</span>
                    <span>Avg: {avgProfit.toFixed(2)}</span>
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
