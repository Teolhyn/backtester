import { useState } from "react";

export type ConditionType = "comparison" | "cross" | "logical";

export interface Condition {
  id: string;
  type: ConditionType;
  // For comparisons: Greater, Less, Equals
  comparison?: "greater" | "less" | "equals";
  // For crosses: CrossAbove, CrossBelow
  cross?: "above" | "below";
  // For logical: And, Or
  logical?: "and" | "or";
  // Operands (either value or nested condition)
  left?: Value | Condition;
  right?: Value | Condition;
}

export interface Value {
  type: "price" | "const" | "sma" | "ema";
  value?: number;
  window?: number;
}

interface ConditionBuilderProps {
  condition: Condition | null;
  onChange: (condition: Condition | null) => void;
  label: string;
}

export default function ConditionBuilder({ condition, onChange, label }: ConditionBuilderProps) {
  const [mode, setMode] = useState<"comparison" | "cross">("cross");

  const createDefaultCondition = (): Condition => {
    if (mode === "cross") {
      return {
        id: crypto.randomUUID(),
        type: "cross",
        cross: "above",
        left: { type: "ema", window: 20 },
        right: { type: "sma", window: 50 }
      };
    } else {
      return {
        id: crypto.randomUUID(),
        type: "comparison",
        comparison: "greater",
        left: { type: "price" },
        right: { type: "const", value: 100 }
      };
    }
  };

  const updateValue = (side: "left" | "right", updates: Partial<Value>) => {
    if (!condition) return;

    const currentValue = condition[side] as Value;
    onChange({
      ...condition,
      [side]: { ...currentValue, ...updates }
    });
  };

  const renderValueInput = (side: "left" | "right") => {
    if (!condition) return null;
    const value = condition[side] as Value;
    if (!value) return null;

    return (
      <div className="space-y-2">
        <select
          value={value.type}
          onChange={(e) => updateValue(side, {
            type: e.target.value as Value["type"],
            window: e.target.value === "sma" || e.target.value === "ema" ? 20 : undefined,
            value: e.target.value === "const" ? 100 : undefined
          })}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
        >
          <option value="price">Price</option>
          <option value="const">Constant</option>
          <option value="sma">SMA</option>
          <option value="ema">EMA</option>
        </select>

        {(value.type === "sma" || value.type === "ema") && (
          <input
            type="number"
            placeholder="Window"
            value={value.window || 20}
            onChange={(e) => updateValue(side, { window: parseInt(e.target.value) || 20 })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          />
        )}

        {value.type === "const" && (
          <input
            type="number"
            placeholder="Value"
            value={value.value || 0}
            onChange={(e) => updateValue(side, { value: parseFloat(e.target.value) || 0 })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          />
        )}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-200">
      <h2 className="text-xl font-semibold text-slate-900 mb-4">{label}</h2>

      {!condition ? (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Condition Type
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "comparison" | "cross")}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="cross">Cross (e.g., EMA crosses SMA)</option>
              <option value="comparison">Comparison (e.g., Price &gt; 100)</option>
            </select>
          </div>
          <button
            onClick={() => onChange(createDefaultCondition())}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
          >
            Create Condition
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4 items-center">
            {/* Left side */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-2">
                First Value
              </label>
              {renderValueInput("left")}
            </div>

            {/* Operator */}
            <div className="text-center">
              <label className="block text-xs font-medium text-slate-600 mb-2">
                Operator
              </label>
              {condition.type === "cross" && (
                <select
                  value={condition.cross}
                  onChange={(e) => onChange({ ...condition, cross: e.target.value as "above" | "below" })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                >
                  <option value="above">⬆ Above</option>
                  <option value="below">⬇ Below</option>
                </select>
              )}
              {condition.type === "comparison" && (
                <select
                  value={condition.comparison}
                  onChange={(e) => onChange({ ...condition, comparison: e.target.value as "greater" | "less" | "equals" })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                >
                  <option value="greater">&gt;</option>
                  <option value="less">&lt;</option>
                  <option value="equals">==</option>
                </select>
              )}
            </div>

            {/* Right side */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-2">
                Second Value
              </label>
              {renderValueInput("right")}
            </div>
          </div>

          <button
            onClick={() => onChange(null)}
            className="w-full bg-red-50 hover:bg-red-100 text-red-600 font-semibold py-2 px-4 rounded-lg transition-colors border border-red-200"
          >
            Clear Condition
          </button>

          {/* Preview */}
          <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-xs font-medium text-slate-600 mb-1">Preview</div>
            <code className="text-sm text-slate-900">
              {formatCondition(condition)}
            </code>
          </div>
        </div>
      )}
    </div>
  );
}

function formatCondition(condition: Condition): string {
  const formatValue = (v: Value): string => {
    if (v.type === "price") return "Price";
    if (v.type === "const") return `${v.value}`;
    if (v.type === "sma") return `SMA(${v.window})`;
    if (v.type === "ema") return `EMA(${v.window})`;
    return "?";
  };

  const left = condition.left as Value;
  const right = condition.right as Value;

  if (condition.type === "cross") {
    const op = condition.cross === "above" ? "crosses above" : "crosses below";
    return `${formatValue(left)} ${op} ${formatValue(right)}`;
  } else {
    const op = condition.comparison === "greater" ? ">" : condition.comparison === "less" ? "<" : "==";
    return `${formatValue(left)} ${op} ${formatValue(right)}`;
  }
}
