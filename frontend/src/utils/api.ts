import type { StrategySpec, BacktestResult } from "../types/strategy";

const API_BASE_URL = import.meta.env.PUBLIC_API_URL || "http://localhost:3000";

export async function runBacktest(
  strategy: StrategySpec
): Promise<BacktestResult> {
  const response = await fetch(`${API_BASE_URL}/backtest`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(strategy),
  });

  if (!response.ok) {
    throw new Error(`Backtest failed: ${response.statusText}`);
  }

  return response.json();
}
