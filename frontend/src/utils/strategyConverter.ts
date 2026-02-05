import type { ConditionChain, SimpleCondition, SourceValue, Value } from "../components/ConditionBuilder";
import type { ChangeSourceSpec, Direction, ExprSpec, StrategySpec } from "../types/strategy";

export function convertToStrategySpec(
  symbol: string,
  entryChain: ConditionChain | null,
  exitChain: ConditionChain | null,
  resolution: string,
  startDate: string,
  endDate: string,
  accountSize: number,
  entrySize: number,
  leverage: number,
  feePercentage: number,
  direction: Direction
): StrategySpec | null {
  if (!symbol || !entryChain || !exitChain || !resolution) {
    return null;
  }

  const expressions: ExprSpec[] = [];
  const indexMap = new Map<string, number>();

  const convertSource = (source: SourceValue | undefined): ChangeSourceSpec => {
    if (!source || source.type === "price") {
      return { kind: "Price" };
    } else if (source.type === "sma") {
      return { kind: "SMA", window: source.window || 20 };
    } else if (source.type === "ema") {
      return { kind: "EMA", window: source.window || 20 };
    } else if (source.type === "vwma") {
      return { kind: "VWMA", window: source.window || 20 };
    } else if (source.type === "rsi") {
      return { kind: "RSI", lookback: source.lookback || 14 };
    }
    return { kind: "Price" };
  };

  const addValue = (value: Value): number => {
    const key = JSON.stringify(value);
    if (indexMap.has(key)) {
      return indexMap.get(key)!;
    }

    const index = expressions.length;

    if (value.type === "price") {
      expressions.push({ type: "Value", kind: "Price" });
    } else if (value.type === "const") {
      expressions.push({ type: "Value", kind: "Const", value: value.value || 0 });
    } else if (value.type === "sma") {
      expressions.push({ type: "Value", kind: "SMA", window: value.window || 20 });
    } else if (value.type === "ema") {
      expressions.push({ type: "Value", kind: "EMA", window: value.window || 20 });
    } else if (value.type === "vwma") {
      expressions.push({ type: "Value", kind: "VWMA", window: value.window || 20 });
    } else if (value.type === "rsi") {
      expressions.push({ type: "Value", kind: "RSI", lookback: value.lookback || 14 });
    } else if (value.type === "change") {
      expressions.push({
        type: "Value",
        kind: "Change",
        source: convertSource(value.source),
        lookback: value.lookback || 4,
      });
    } else if (value.type === "changepct") {
      expressions.push({
        type: "Value",
        kind: "ChangePct",
        source: convertSource(value.source),
        lookback: value.lookback || 4,
      });
    }
    // MACD
    else if (value.type === "macdline") {
      expressions.push({
        type: "Value",
        kind: "MACDLine",
        fast_period: value.fastPeriod || 12,
        slow_period: value.slowPeriod || 26,
        signal_period: value.signalPeriod || 9,
      });
    } else if (value.type === "macdsignal") {
      expressions.push({
        type: "Value",
        kind: "MACDSignal",
        fast_period: value.fastPeriod || 12,
        slow_period: value.slowPeriod || 26,
        signal_period: value.signalPeriod || 9,
      });
    } else if (value.type === "macdhistogram") {
      expressions.push({
        type: "Value",
        kind: "MACDHistogram",
        fast_period: value.fastPeriod || 12,
        slow_period: value.slowPeriod || 26,
        signal_period: value.signalPeriod || 9,
      });
    }
    // Bollinger Bands
    else if (value.type === "bbUpper") {
      expressions.push({
        type: "Value",
        kind: "BollingerUpper",
        period: value.window || 20,
        std_dev: value.stdDev || 2.0,
      });
    } else if (value.type === "bbLower") {
      expressions.push({
        type: "Value",
        kind: "BollingerLower",
        period: value.window || 20,
        std_dev: value.stdDev || 2.0,
      });
    }
    // Pivot Points
    else if (value.type === "pivotPP") {
      expressions.push({ type: "Value", kind: "PivotPP", bars_per_period: value.barsPerPeriod || 24 });
    } else if (value.type === "pivotS1") {
      expressions.push({ type: "Value", kind: "PivotS1", bars_per_period: value.barsPerPeriod || 24 });
    } else if (value.type === "pivotS2") {
      expressions.push({ type: "Value", kind: "PivotS2", bars_per_period: value.barsPerPeriod || 24 });
    } else if (value.type === "pivotR1") {
      expressions.push({ type: "Value", kind: "PivotR1", bars_per_period: value.barsPerPeriod || 24 });
    } else if (value.type === "pivotR2") {
      expressions.push({ type: "Value", kind: "PivotR2", bars_per_period: value.barsPerPeriod || 24 });
    }
    // Fibonacci
    else if (value.type === "fib0") {
      expressions.push({ type: "Value", kind: "Fib0", lookback: value.lookback || 50 });
    } else if (value.type === "fib236") {
      expressions.push({ type: "Value", kind: "Fib236", lookback: value.lookback || 50 });
    } else if (value.type === "fib382") {
      expressions.push({ type: "Value", kind: "Fib382", lookback: value.lookback || 50 });
    } else if (value.type === "fib500") {
      expressions.push({ type: "Value", kind: "Fib500", lookback: value.lookback || 50 });
    } else if (value.type === "fib618") {
      expressions.push({ type: "Value", kind: "Fib618", lookback: value.lookback || 50 });
    } else if (value.type === "fib786") {
      expressions.push({ type: "Value", kind: "Fib786", lookback: value.lookback || 50 });
    } else if (value.type === "fib1000") {
      expressions.push({ type: "Value", kind: "Fib1000", lookback: value.lookback || 50 });
    }
    // ATR & ADX
    else if (value.type === "atr") {
      expressions.push({ type: "Value", kind: "ATR", period: value.lookback || 14 });
    } else if (value.type === "adx") {
      expressions.push({ type: "Value", kind: "ADX", period: value.lookback || 14 });
    } else if (value.type === "plusdi") {
      expressions.push({ type: "Value", kind: "PlusDI", period: value.lookback || 14 });
    } else if (value.type === "minusdi") {
      expressions.push({ type: "Value", kind: "MinusDI", period: value.lookback || 14 });
    }
    // Unrealized P/L
    else if (value.type === "unrealizedPL") {
      expressions.push({ type: "Value", kind: "UnrealizedPL" });
    } else if (value.type === "unrealizedPLPct") {
      expressions.push({ type: "Value", kind: "UnrealizedPLPct" });
    }

    indexMap.set(key, index);
    return index;
  };

  const addSimpleCondition = (condition: SimpleCondition): number => {
    const key = JSON.stringify(condition);
    if (indexMap.has(key)) {
      return indexMap.get(key)!;
    }

    const leftIndex = addValue(condition.left);
    const rightIndex = addValue(condition.right);

    const index = expressions.length;

    if (condition.type === "cross") {
      if (condition.cross === "above") {
        expressions.push({ type: "CrossAbove", a: leftIndex, b: rightIndex });
      } else {
        expressions.push({ type: "CrossBelow", a: leftIndex, b: rightIndex });
      }
    } else if (condition.type === "comparison") {
      if (condition.comparison === "greater") {
        expressions.push({ type: "Greater", a: leftIndex, b: rightIndex });
      } else if (condition.comparison === "less") {
        expressions.push({ type: "Less", a: leftIndex, b: rightIndex });
      } else {
        expressions.push({ type: "Equals", a: leftIndex, b: rightIndex });
      }
    } else if (condition.type === "percentdiff") {
      const threshold = condition.threshold || 5;
      if (condition.percentdiff === "greaterby") {
        expressions.push({ type: "GreaterByPercent", a: leftIndex, b: rightIndex, threshold });
      } else if (condition.percentdiff === "lessby") {
        expressions.push({ type: "LessByPercent", a: leftIndex, b: rightIndex, threshold });
      } else {
        expressions.push({ type: "WithinPercent", a: leftIndex, b: rightIndex, threshold });
      }
    }

    indexMap.set(key, index);
    return index;
  };

  const addChain = (chain: ConditionChain): number => {
    if (chain.conditions.length === 1) {
      return addSimpleCondition(chain.conditions[0]);
    }

    // Build from left to right: ((A op B) op C) op D...
    let currentIndex = addSimpleCondition(chain.conditions[0]);

    for (let i = 1; i < chain.conditions.length; i++) {
      const nextConditionIndex = addSimpleCondition(chain.conditions[i]);
      const operator = chain.operators[i - 1];

      const newIndex = expressions.length;
      if (operator === "and") {
        expressions.push({ type: "And", a: currentIndex, b: nextConditionIndex });
      } else {
        expressions.push({ type: "Or", a: currentIndex, b: nextConditionIndex });
      }

      currentIndex = newIndex;
    }

    return currentIndex;
  };

  const entryIndex = addChain(entryChain);
  const exitIndex = addChain(exitChain);

  return {
    symbol,
    resolution,
    start_date: startDate,
    end_date: endDate,
    account_size: accountSize,
    entry_size: entrySize,
    leverage,
    fee_percentage: feePercentage,
    direction,
    expressions,
    entry: entryIndex,
    exit: exitIndex,
  };
}
