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
  | { kind: "ChangePct"; source: ChangeSourceSpec; lookback: number }
  // MACD
  | { kind: "MACDLine"; fast_period: number; slow_period: number; signal_period: number }
  | { kind: "MACDSignal"; fast_period: number; slow_period: number; signal_period: number }
  | { kind: "MACDHistogram"; fast_period: number; slow_period: number; signal_period: number }
  // Bollinger Bands
  | { kind: "BollingerUpper"; period: number; std_dev: number }
  | { kind: "BollingerLower"; period: number; std_dev: number }
  // Pivot Points
  | { kind: "PivotPP"; bars_per_period: number }
  | { kind: "PivotS1"; bars_per_period: number }
  | { kind: "PivotS2"; bars_per_period: number }
  | { kind: "PivotR1"; bars_per_period: number }
  | { kind: "PivotR2"; bars_per_period: number }
  // Fibonacci
  | { kind: "Fib0"; lookback: number }
  | { kind: "Fib236"; lookback: number }
  | { kind: "Fib382"; lookback: number }
  | { kind: "Fib500"; lookback: number }
  | { kind: "Fib618"; lookback: number }
  | { kind: "Fib786"; lookback: number }
  | { kind: "Fib1000"; lookback: number }
  // ATR & ADX
  | { kind: "ATR"; period: number }
  | { kind: "ADX"; period: number }
  | { kind: "PlusDI"; period: number }
  | { kind: "MinusDI"; period: number }
  // Position P/L
  | { kind: "UnrealizedPL" }
  | { kind: "UnrealizedPLPct" };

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
  type: 'sma' | 'ema' | 'vwma' | 'rsi' | 'macd' | 'bb' | 'pivot' | 'fib' | 'atr' | 'adx';
  param: number;           // Primary parameter (period/lookback)
  param2?: number;         // MACD slow period
  param3?: number;         // MACD signal period
  paramFloat?: number;     // BB std_dev
  color: string;
  color2?: string;         // Multi-line indicators (signal, lower band, etc.)
  color3?: string;         // Third line (histogram, etc.)
  visible: boolean;
}

export interface IndicatorData {
  sma?: Record<number, (number | null)[]>;
  ema?: Record<number, (number | null)[]>;
  vwma?: Record<number, (number | null)[]>;
  rsi?: Record<number, (number | null)[]>;
  atr?: Record<number, (number | null)[]>;
  macd?: {
    line: (number | null)[];
    signal: (number | null)[];
    histogram: (number | null)[];
    fast: number;
    slow: number;
    signal_period: number;
  };
  bollinger_bands?: {
    upper: (number | null)[];
    lower: (number | null)[];
    period: number;
    std_dev: number;
  };
  pivot_points?: {
    pp: (number | null)[];
    s1: (number | null)[];
    s2: (number | null)[];
    r1: (number | null)[];
    r2: (number | null)[];
    bars_per_period: number;
  };
  fibonacci?: {
    fib_0: (number | null)[];
    fib_236: (number | null)[];
    fib_382: (number | null)[];
    fib_500: (number | null)[];
    fib_618: (number | null)[];
    fib_786: (number | null)[];
    fib_1000: (number | null)[];
    lookback: number;
  };
  adx?: {
    adx: (number | null)[];
    plus_di: (number | null)[];
    minus_di: (number | null)[];
    period: number;
  };
}

export interface PricesResponse {
  prices: PriceData[];
  indicators?: IndicatorData;
  isScrambled: boolean;
}
