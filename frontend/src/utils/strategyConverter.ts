import type { Condition, Value } from "../components/ConditionBuilder";
import type { ExprSpec, StrategySpec } from "../types/strategy";

export function convertToStrategySpec(
  entryCondition: Condition | null,
  exitCondition: Condition | null
): StrategySpec | null {
  if (!entryCondition || !exitCondition) {
    return null;
  }

  const expressions: ExprSpec[] = [];
  const indexMap = new Map<string, number>();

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
    }

    indexMap.set(key, index);
    return index;
  };

  const addCondition = (condition: Condition): number => {
    const key = JSON.stringify(condition);
    if (indexMap.has(key)) {
      return indexMap.get(key)!;
    }

    const left = condition.left as Value;
    const right = condition.right as Value;

    const leftIndex = addValue(left);
    const rightIndex = addValue(right);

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
    }

    indexMap.set(key, index);
    return index;
  };

  const entryIndex = addCondition(entryCondition);
  const exitIndex = addCondition(exitCondition);

  return {
    expressions,
    entry: entryIndex,
    exit: exitIndex,
  };
}
