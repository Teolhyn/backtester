import type { StrategyAnalysis } from "../types/strategy";

interface AnalysisCardProps {
  analysis: StrategyAnalysis;
  walkForwardEnabled: boolean;
}

export default function AnalysisCard({ analysis, walkForwardEnabled }: AnalysisCardProps) {
  const { performance, in_sample_mcpt, walk_forward_mcpt, parameter_sensitivity } = analysis;

  // Check for no trades executed (NaN values or null)
  const hasNoTrades = !performance ||
    performance.profit_factor == null ||
    performance.sharpe_ratio == null ||
    !isFinite(performance.profit_factor) ||
    !isFinite(performance.sharpe_ratio);

  if (hasNoTrades) {
    return (
      <div className="bg-slate-900 rounded-2xl p-8 border border-slate-800 shadow-2xl">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-white mb-3 tracking-tight">Strategy Analysis</h2>
          <p className="text-sm text-slate-400 font-light leading-relaxed">
            Statistical validation of strategy performance
          </p>
        </div>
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
              d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
            />
          </svg>
          <p className="text-sm font-medium mb-1">No trades executed</p>
          <p className="text-xs text-slate-600 font-light">
            Unable to calculate performance metrics without trade data
          </p>
        </div>
      </div>
    );
  }

  // Helper to determine p-value significance color
  const getPValueColor = (pValue: number) => {
    if (pValue < 0.01) return "text-emerald-400";
    if (pValue < 0.03) return "text-emerald-500";
    if (pValue < 0.05) return "text-yellow-400";
    if (pValue < 0.10) return "text-orange-400";
    return "text-red-400";
  };

  // Helper to get interpretation text
  const getPValueInterpretation = (pValue: number) => {
    if (pValue < 0.01) return "Highly significant evidence of edge";
    if (pValue < 0.05) return "Significant evidence of performance";
    if (pValue < 0.10) return "Marginally significant";
    return "Not statistically significant";
  };

  // Helper to get bar gradient
  const getPValueGradient = (pValue: number) => {
    if (pValue < 0.01) return "from-emerald-500 to-emerald-400";
    if (pValue < 0.03) return "from-emerald-400 to-emerald-300";
    if (pValue < 0.05) return "from-yellow-400 to-yellow-300";
    if (pValue < 0.10) return "from-orange-400 to-orange-300";
    return "from-red-500 to-red-400";
  };

  // Helper for metric colors
  const getMetricColor = (value: number, thresholds: number[]) => {
    if (value >= thresholds[0]) return "text-emerald-400";
    if (value >= thresholds[1]) return "text-yellow-400";
    if (value >= thresholds[2]) return "text-orange-400";
    return "text-red-400";
  };

  // Helper for metric gradient backgrounds
  const getMetricGlow = (value: number, thresholds: number[]) => {
    if (value >= thresholds[0]) return "shadow-emerald-500/20";
    if (value >= thresholds[1]) return "shadow-yellow-500/20";
    if (value >= thresholds[2]) return "shadow-orange-500/20";
    return "shadow-red-500/20";
  };

  return (
    <div className="bg-slate-900 rounded-2xl p-8 border border-slate-800 shadow-2xl">
      {/* Header */}
      <div className="mb-8">
        <h2 className="text-2xl font-semibold text-white mb-3 tracking-tight">Strategy Analysis</h2>
        <p className="text-sm text-slate-400 font-light leading-relaxed">
          Statistical validation of strategy performance
        </p>
      </div>

      {/* Performance Metrics */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-white mb-4 tracking-tight">Performance</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* In-Sample Profit Factor */}
          <div className="group relative bg-slate-900/60 backdrop-blur-sm rounded-xl p-6 border border-slate-800/50 hover:border-slate-700/80 transition-all duration-300 hover:shadow-lg hover:shadow-slate-900/50">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <div className="text-sm font-medium text-slate-300 mb-1 tracking-wide">
                  Profit Factor
                  {walkForwardEnabled && analysis.walk_forward_performance && <span className="text-xs text-slate-500 ml-1">(In-Sample)</span>}
                </div>
                <div className="text-xs text-slate-500 font-light">Gross profit ÷ Gross loss</div>
              </div>
              <div
                className={`text-4xl font-bold tabular-nums tracking-tight ${getMetricColor(
                  performance.profit_factor,
                  [2, 1.5, 1]
                )} transition-colors duration-300`}
              >
                {performance.profit_factor.toFixed(2)}
              </div>
            </div>
            <div className="pt-4 border-t border-slate-800/50">
              <p className="text-xs text-slate-400 leading-relaxed font-light">
                {performance.profit_factor >= 2
                  ? `Excellent—${performance.profit_factor.toFixed(2)}× return per dollar lost`
                  : performance.profit_factor >= 1.5
                    ? "Strong edge with favorable risk/reward"
                    : performance.profit_factor >= 1
                      ? "Profitable but with elevated losses"
                      : "Net unprofitable"}
              </p>
            </div>
          </div>

          {/* In-Sample Sharpe Ratio */}
          <div className="group relative bg-slate-900/60 backdrop-blur-sm rounded-xl p-6 border border-slate-800/50 hover:border-slate-700/80 transition-all duration-300 hover:shadow-lg hover:shadow-slate-900/50">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <div className="text-sm font-medium text-slate-300 mb-1 tracking-wide">
                  Sharpe Ratio
                  {walkForwardEnabled && analysis.walk_forward_performance && <span className="text-xs text-slate-500 ml-1">(In-Sample)</span>}
                </div>
                <div className="text-xs text-slate-500 font-light">Risk-adjusted returns</div>
              </div>
              <div
                className={`text-4xl font-bold tabular-nums tracking-tight ${getMetricColor(
                  performance.sharpe_ratio,
                  [2, 1, 0]
                )} transition-colors duration-300`}
              >
                {performance.sharpe_ratio.toFixed(2)}
              </div>
            </div>
            <div className="pt-4 border-t border-slate-800/50">
              <p className="text-xs text-slate-400 leading-relaxed font-light">
                {performance.sharpe_ratio >= 3
                  ? "Exceptional risk-adjusted performance"
                  : performance.sharpe_ratio >= 2
                    ? "Strong returns with controlled volatility"
                    : performance.sharpe_ratio >= 1
                      ? "Decent returns for risk level"
                      : performance.sharpe_ratio >= 0
                        ? "Returns don't justify volatility"
                        : "Net negative performance"}
              </p>
            </div>
          </div>

          {/* Walk-Forward Profit Factor */}
          {walkForwardEnabled && analysis.walk_forward_performance && (
            <div className="group relative bg-slate-900/60 backdrop-blur-sm rounded-xl p-6 border border-slate-800/50 hover:border-slate-700/80 transition-all duration-300 hover:shadow-lg hover:shadow-slate-900/50">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-300 mb-1 tracking-wide">
                    Profit Factor <span className="text-xs text-slate-500 ml-1">(Walk-Forward)</span>
                  </div>
                  <div className="text-xs text-slate-500 font-light">Gross profit ÷ Gross loss</div>
                </div>
                <div
                  className={`text-4xl font-bold tabular-nums tracking-tight ${getMetricColor(
                    analysis.walk_forward_performance.profit_factor,
                    [2, 1.5, 1]
                  )} transition-colors duration-300`}
                >
                  {analysis.walk_forward_performance.profit_factor.toFixed(2)}
                </div>
              </div>
              <div className="pt-4 border-t border-slate-800/50">
                <p className="text-xs text-slate-400 leading-relaxed font-light">
                  {analysis.walk_forward_performance.profit_factor >= 2
                    ? `Excellent—${analysis.walk_forward_performance.profit_factor.toFixed(2)}× return per dollar lost`
                    : analysis.walk_forward_performance.profit_factor >= 1.5
                      ? "Strong edge with favorable risk/reward"
                      : analysis.walk_forward_performance.profit_factor >= 1
                        ? "Profitable but with elevated losses"
                        : "Net unprofitable"}
                </p>
              </div>
            </div>
          )}

          {/* Walk-Forward Sharpe Ratio */}
          {walkForwardEnabled && analysis.walk_forward_performance && (
            <div className="group relative bg-slate-900/60 backdrop-blur-sm rounded-xl p-6 border border-slate-800/50 hover:border-slate-700/80 transition-all duration-300 hover:shadow-lg hover:shadow-slate-900/50">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-300 mb-1 tracking-wide">
                    Sharpe Ratio <span className="text-xs text-slate-500 ml-1">(Walk-Forward)</span>
                  </div>
                  <div className="text-xs text-slate-500 font-light">Risk-adjusted returns</div>
                </div>
                <div
                  className={`text-4xl font-bold tabular-nums tracking-tight ${getMetricColor(
                    analysis.walk_forward_performance.sharpe_ratio,
                    [2, 1, 0]
                  )} transition-colors duration-300`}
                >
                  {analysis.walk_forward_performance.sharpe_ratio.toFixed(2)}
                </div>
              </div>
              <div className="pt-4 border-t border-slate-800/50">
                <p className="text-xs text-slate-400 leading-relaxed font-light">
                  {analysis.walk_forward_performance.sharpe_ratio >= 3
                    ? "Exceptional risk-adjusted performance"
                    : analysis.walk_forward_performance.sharpe_ratio >= 2
                      ? "Strong returns with controlled volatility"
                      : analysis.walk_forward_performance.sharpe_ratio >= 1
                        ? "Decent returns for risk level"
                        : analysis.walk_forward_performance.sharpe_ratio >= 0
                          ? "Returns don't justify volatility"
                          : "Net negative performance"}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Statistical Significance Section */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-white mb-4 tracking-tight">Statistical Significance</h3>
        <div className="space-y-4">
          {/* In-Sample MCPT */}
          <div className="bg-slate-900/60 backdrop-blur-sm rounded-xl p-6 border border-slate-800/50 hover:border-slate-700/80 transition-all duration-300">
            <div className="flex items-baseline justify-between mb-3">
              <div className="flex-1">
                <div className="text-sm font-medium text-slate-300 mb-0.5">In-Sample MCPT</div>
                <div className="text-xs text-slate-500 font-light">1,000 permutations</div>
              </div>
              <div className={`text-xl font-semibold tabular-nums ${getPValueColor(in_sample_mcpt)}`}>
                p = {in_sample_mcpt.toFixed(4)}
              </div>
            </div>

            <div className="mb-3">
              <p className="text-xs text-slate-400 font-medium mb-1.5">
                {getPValueInterpretation(in_sample_mcpt)}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed font-light">
                Tests if strategy outperforms random chance. Lower p-values suggest genuine edge over luck.
              </p>
            </div>

            {/* Progress Bar with Gradient */}
            <div className="relative h-1.5 bg-slate-800/50 rounded-full overflow-hidden">
              <div
                className={`h-full bg-gradient-to-r ${getPValueGradient(in_sample_mcpt)} shadow-lg transition-all duration-500`}
                style={{ width: `${Math.min((1 - in_sample_mcpt) * 100, 100)}%` }}
              />
            </div>
          </div>

          {/* Walk-Forward MCPT */}
          {walkForwardEnabled && walk_forward_mcpt !== null ? (
            <div className="bg-slate-900/60 backdrop-blur-sm rounded-xl p-6 border border-slate-800/50 hover:border-slate-700/80 transition-all duration-300">
              <div className="flex items-baseline justify-between mb-3">
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-300 mb-0.5">Walk-Forward MCPT</div>
                  <div className="text-xs text-slate-500 font-light">Out-of-sample validation</div>
                </div>
                <div className={`text-xl font-semibold tabular-nums ${getPValueColor(walk_forward_mcpt)}`}>
                  p = {walk_forward_mcpt.toFixed(4)}
                </div>
              </div>

              <div className="mb-3">
                <p className="text-xs text-slate-400 font-medium mb-1.5">
                  {getPValueInterpretation(walk_forward_mcpt)}
                </p>
                <p className="text-xs text-slate-500 leading-relaxed font-light">
                  Validates performance on unseen data beyond training period.
                </p>
              </div>

              {/* Progress Bar with Gradient */}
              <div className="relative h-1.5 bg-slate-800/50 rounded-full overflow-hidden">
                <div
                  className={`h-full bg-gradient-to-r ${getPValueGradient(walk_forward_mcpt)} shadow-lg transition-all duration-500`}
                  style={{ width: `${Math.min((1 - walk_forward_mcpt) * 100, 100)}%` }}
                />
              </div>
            </div>
          ) : walkForwardEnabled && analysis.walk_forward_mcpt_unavailable_reason && (
            <div className="bg-slate-900/60 backdrop-blur-sm rounded-xl p-6 border border-slate-800/50">
              <div className="flex items-baseline justify-between mb-3">
                <div className="flex-1">
                  <div className="text-sm font-medium text-slate-300 mb-0.5">Walk-Forward MCPT</div>
                  <div className="text-xs text-slate-500 font-light">Out-of-sample validation</div>
                </div>
                <div className="text-sm font-medium text-slate-400 italic">
                  Unavailable
                </div>
              </div>

              <div className="flex items-start gap-2 p-3 bg-slate-800/40 border border-slate-700/40 rounded-lg">
                <svg className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                </svg>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {analysis.walk_forward_mcpt_unavailable_reason}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Parameter Sensitivity Heatmap */}
      {Object.keys(parameter_sensitivity).length > 0 && (
        <div className="pt-8 border-t border-slate-800/50">
          <div className="mb-5">
            <h3 className="text-lg font-semibold text-white mb-2 tracking-tight">Parameter Sensitivity</h3>
            <p className="text-xs text-slate-400 leading-relaxed font-light max-w-3xl">
              Colors represent each value as a percentage of the parameter's maximum.
              Uniform green indicates robustness across values.
              Wide color variations reveal sensitivity and potential overfitting.
            </p>
          </div>

          <div className="space-y-5">
            {Object.entries(parameter_sensitivity).map(([paramName, values]) => {
              if (!values || values.length === 0) return null;

              // Filter out any invalid (null, NaN, Infinity) profit factors
              const validValues = values.filter(([_, pf]) => pf != null && isFinite(pf));
              if (validValues.length === 0) return null;

              const profitFactors = validValues.map(([_, pf]) => pf);
              const maxProfit = Math.max(...profitFactors);
              const minProfit = Math.min(...profitFactors);
              const avgProfit = profitFactors.reduce((a, b) => a + b, 0) / profitFactors.length;
              const range = maxProfit - minProfit;
              const stability = 1 - (range / maxProfit);

              // Enhanced color function with smoother gradients
              const getNormalizedColor = (profitFactor: number) => {
                const percentOfMax = profitFactor / maxProfit;

                if (percentOfMax >= 0.95) return "bg-emerald-400/90";
                if (percentOfMax >= 0.85) return "bg-emerald-500/80";
                if (percentOfMax >= 0.75) return "bg-yellow-400/90";
                if (percentOfMax >= 0.60) return "bg-yellow-500/80";
                if (percentOfMax >= 0.45) return "bg-orange-400/90";
                if (percentOfMax >= 0.30) return "bg-orange-500/80";
                return "bg-red-500/90";
              };

              return (
                <div
                  key={paramName}
                  className="bg-slate-900/60 backdrop-blur-sm rounded-xl p-6 border border-slate-800/50 hover:border-slate-700/80 transition-all duration-300"
                >
                  {/* Header with Stats */}
                  <div className="flex items-baseline justify-between mb-4">
                    <div>
                      <div className="text-sm font-medium text-slate-300 tracking-wide">{paramName}</div>
                      <div className="text-xs text-slate-500 font-light mt-0.5">
                        Stability: <span className={stability > 0.85 ? "text-emerald-400" : stability > 0.7 ? "text-yellow-400" : "text-orange-400"}>
                          {(stability * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500 font-light">Average</div>
                      <div className="text-sm text-slate-300 font-semibold tabular-nums">{avgProfit.toFixed(2)}</div>
                    </div>
                  </div>

                  {/* Heatmap */}
                  <div className="flex gap-1.5 mb-4">
                    {validValues.map(([window, profitFactor], idx) => {
                      const color = getNormalizedColor(profitFactor);
                      const percentOfMax = (profitFactor / maxProfit) * 100;

                      return (
                        <div
                          key={idx}
                          className={`flex-1 h-24 ${color} rounded-lg relative group cursor-pointer
                            transition-all duration-200 ease-out
                            hover:scale-105 hover:shadow-lg hover:z-10
                            border border-slate-900/20`}
                          title={`Window: ${window}, PF: ${profitFactor.toFixed(3)}`}
                        >
                          {/* Hover Tooltip */}
                          <div className="absolute inset-0 flex flex-col items-center justify-center
                            opacity-0 group-hover:opacity-100
                            bg-slate-950/95 backdrop-blur-sm rounded-lg
                            transition-opacity duration-200">
                            <div className="text-xs text-white font-semibold mb-0.5">{window}</div>
                            <div className="text-xs text-emerald-400 font-medium tabular-nums">
                              {profitFactor.toFixed(2)}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                              {percentOfMax.toFixed(0)}% of max
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer Stats */}
                  <div className="flex items-center justify-between pt-4 border-t border-slate-800/50">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs text-slate-500 font-light">Range</span>
                      <span className="text-xs text-slate-400 font-mono tabular-nums">
                        {minProfit.toFixed(2)} — {maxProfit.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs text-slate-500 font-light">Spread</span>
                      <span className="text-xs text-slate-400 font-mono tabular-nums">
                        {range.toFixed(2)}
                      </span>
                    </div>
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
