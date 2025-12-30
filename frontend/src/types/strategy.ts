export type ValueSpec =
  | { kind: "Price" }
  | { kind: "Const"; value: number }
  | { kind: "SMA"; window: number }
  | { kind: "EMA"; window: number };

export type ExprSpec =
  | { type: "Value"; kind: string; value?: number; window?: number }
  | { type: "Greater"; a: number; b: number }
  | { type: "Less"; a: number; b: number }
  | { type: "Equals"; a: number; b: number }
  | { type: "And"; a: number; b: number }
  | { type: "Or"; a: number; b: number }
  | { type: "CrossAbove"; a: number; b: number }
  | { type: "CrossBelow"; a: number; b: number };

export interface StrategySpec {
  expressions: ExprSpec[];
  entry: number;
  exit: number;
}

export interface Trade {
  entry: number;
  exit: number;
  pl: number;
}

export interface BacktestResult {
  trades: Record<string, Trade>;
  total_profit_or_loss: number;
}
