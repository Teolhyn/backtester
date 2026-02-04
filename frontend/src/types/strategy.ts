export type Direction = "Long" | "Short";

export type ChangeSourceSpec =
  | { kind: "Price" }
  | { kind: "SMA"; window: number }
  | { kind: "EMA"; window: number }
  | { kind: "VWMA"; window: number }
  | { kind: "RSI"; lookback: number };

export type ValueSpec =
  | { kind: "Price" }
  | { kind: "Const"; value: number }
  | { kind: "SMA"; window: number }
  | { kind: "EMA"; window: number }
  | { kind: "VWMA"; window: number }
  | { kind: "RSI"; lookback: number }
  | { kind: "Change"; source: ChangeSourceSpec; lookback: number }
  | { kind: "ChangePct"; source: ChangeSourceSpec; lookback: number };

export type ExprSpec =
  | { type: "Value"; kind: string; value?: number; window?: number; lookback?: number; source?: ChangeSourceSpec }
  | { type: "Greater"; a: number; b: number }
  | { type: "Less"; a: number; b: number }
  | { type: "Equals"; a: number; b: number }
  | { type: "And"; a: number; b: number }
  | { type: "Or"; a: number; b: number }
  | { type: "CrossAbove"; a: number; b: number }
  | { type: "CrossBelow"; a: number; b: number }
  | { type: "GreaterByPercent"; a: number; b: number; threshold: number }
  | { type: "LessByPercent"; a: number; b: number; threshold: number }
  | { type: "WithinPercent"; a: number; b: number; threshold: number };

export interface StrategySpec {
  symbol: string;
  resolution: string;
  start_date: string;
  end_date: string;
  account_size: number;
  entry_size: number;
  leverage: number;
  direction: Direction;
  fee_percentage: number;
  expressions: ExprSpec[];
  entry: number;
  exit: number;
}

export interface Trade {
  entry: number;
  exit: number;
  pl: number;
  entry_time: string;
  exit_time: string;
  account_size: number;
}

export interface BacktestResult {
  trades: Record<string, Trade>;
  total_profit_or_loss: number;
}

export interface StrategyPerformance {
  profit_factor: number;
  sharpe_ratio: number;
}

export interface StrategyAnalysis {
  performance: StrategyPerformance;
  in_sample_mcpt: number;
  walk_forward_mcpt: number | null;
  walk_forward_performance: StrategyPerformance | null;
  walk_forward_mcpt_unavailable_reason: string | null;
  parameter_sensitivity: Record<string, Array<[number, number]>>; // [param_value, profit_factor]
}

export interface BacktestResponse {
  result: BacktestResult;
  walk_forward_result: BacktestResult | null;
  analysis: StrategyAnalysis;
  isScrambled: boolean;
}

// Price chart types
export interface PriceData {
  datetime: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ChartIndicator {
  type: 'sma' | 'ema' | 'vwma' | 'rsi';
  param: number;
  color: string;
  visible: boolean;
}

export interface IndicatorData {
  sma?: Record<number, (number | null)[]>;
  ema?: Record<number, (number | null)[]>;
  vwma?: Record<number, (number | null)[]>;
  rsi?: Record<number, (number | null)[]>;
}

export interface PricesResponse {
  prices: PriceData[];
  indicators?: IndicatorData;
  isScrambled: boolean;
}
