import { useState } from "react";

export interface SimpleCondition {
  id: string;
  type: "comparison" | "cross";
  comparison?: "greater" | "less" | "equals";
  cross?: "above" | "below";
  left: Value;
  right: Value;
}

export interface Value {
  type: "price" | "const" | "sma" | "ema";
  value?: number;
  window?: number;
}

export interface ConditionChain {
  conditions: SimpleCondition[];
  operators: ("and" | "or")[];
}

interface ConditionBuilderProps {
  chain: ConditionChain | null;
  onChange: (chain: ConditionChain | null) => void;
  label: string;
}

export default function ConditionBuilder({ chain, onChange, label }: ConditionBuilderProps) {
  const createDefaultCondition = (): SimpleCondition => ({
    id: crypto.randomUUID(),
    type: "cross",
    cross: "above",
    left: { type: "ema", window: 20 },
    right: { type: "sma", window: 50 }
  });

  const handleCreateChain = () => {
    onChange({
      conditions: [createDefaultCondition()],
      operators: []
    });
  };

  const handleAddCondition = (operator: "and" | "or") => {
    if (!chain) return;
    onChange({
      conditions: [...chain.conditions, createDefaultCondition()],
      operators: [...chain.operators, operator]
    });
  };

  const handleRemoveCondition = (index: number) => {
    if (!chain) return;
    const newConditions = chain.conditions.filter((_, i) => i !== index);
    const newOperators = chain.operators.filter((_, i) => i !== index && i !== index - 1);

    if (newConditions.length === 0) {
      onChange(null);
    } else {
      onChange({
        conditions: newConditions,
        operators: newOperators.slice(0, newConditions.length - 1)
      });
    }
  };

  const handleUpdateCondition = (index: number, condition: SimpleCondition) => {
    if (!chain) return;
    const newConditions = [...chain.conditions];
    newConditions[index] = condition;
    onChange({
      ...chain,
      conditions: newConditions
    });
  };

  const handleUpdateOperator = (index: number, operator: "and" | "or") => {
    if (!chain) return;
    const newOperators = [...chain.operators];
    newOperators[index] = operator;
    onChange({
      ...chain,
      operators: newOperators
    });
  };

  return (
    <div className="bg-white rounded-xl shadow-sm p-6 border border-slate-200">
      <h2 className="text-xl font-semibold text-slate-900 mb-4">{label}</h2>

      {!chain ? (
        <button
          onClick={handleCreateChain}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
        >
          Create Condition
        </button>
      ) : (
        <div className="space-y-4">
          {chain.conditions.map((condition, index) => (
            <div key={condition.id}>
              <ConditionEditor
                condition={condition}
                onChange={(updated) => handleUpdateCondition(index, updated)}
                onRemove={() => handleRemoveCondition(index)}
                showRemove={chain.conditions.length > 1}
              />

              {index < chain.conditions.length - 1 && (
                <div className="flex items-center justify-center my-3">
                  <select
                    value={chain.operators[index]}
                    onChange={(e) => handleUpdateOperator(index, e.target.value as "and" | "or")}
                    className="px-4 py-2 border-2 border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent font-semibold text-blue-700 bg-blue-50"
                  >
                    <option value="and">AND</option>
                    <option value="or">OR</option>
                  </select>
                </div>
              )}
            </div>
          ))}

          <div className="flex gap-2">
            <button
              onClick={() => handleAddCondition("and")}
              className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              + Add AND
            </button>
            <button
              onClick={() => handleAddCondition("or")}
              className="flex-1 bg-orange-600 hover:bg-orange-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              + Add OR
            </button>
          </div>

          <button
            onClick={() => onChange(null)}
            className="w-full bg-red-50 hover:bg-red-100 text-red-600 font-semibold py-2 px-4 rounded-lg transition-colors border border-red-200"
          >
            Clear All
          </button>

          {/* Preview */}
          <div className="mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div className="text-xs font-medium text-slate-600 mb-1">Preview</div>
            <code className="text-sm text-slate-900 whitespace-pre-wrap break-words">
              {formatChain(chain)}
            </code>
          </div>
        </div>
      )}
    </div>
  );
}

interface ConditionEditorProps {
  condition: SimpleCondition;
  onChange: (condition: SimpleCondition) => void;
  onRemove: () => void;
  showRemove: boolean;
}

function ConditionEditor({ condition, onChange, onRemove, showRemove }: ConditionEditorProps) {
  const updateValue = (side: "left" | "right", updates: Partial<Value>) => {
    onChange({
      ...condition,
      [side]: { ...condition[side], ...updates }
    });
  };

  const renderValueInput = (side: "left" | "right") => {
    const value = condition[side];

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
    <div className="p-4 rounded-lg border-2 border-slate-200 bg-slate-50 relative">
      {showRemove && (
        <button
          onClick={onRemove}
          className="absolute top-2 right-2 text-red-500 hover:text-red-700 text-xs font-medium px-2 py-1 rounded bg-white border border-red-200"
        >
          Remove
        </button>
      )}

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
          <select
            value={condition.type}
            onChange={(e) => {
              const newType = e.target.value as "cross" | "comparison";
              onChange({
                ...condition,
                type: newType,
                cross: newType === "cross" ? "above" : undefined,
                comparison: newType === "comparison" ? "greater" : undefined
              });
            }}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm mb-2"
          >
            <option value="cross">Cross</option>
            <option value="comparison">Compare</option>
          </select>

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
    </div>
  );
}

function formatChain(chain: ConditionChain): string {
  const formatValue = (v: Value): string => {
    if (v.type === "price") return "Price";
    if (v.type === "const") return `${v.value}`;
    if (v.type === "sma") return `SMA(${v.window})`;
    if (v.type === "ema") return `EMA(${v.window})`;
    return "?";
  };

  const formatCondition = (c: SimpleCondition): string => {
    const left = formatValue(c.left);
    const right = formatValue(c.right);

    if (c.type === "cross") {
      const op = c.cross === "above" ? "crosses above" : "crosses below";
      return `${left} ${op} ${right}`;
    } else {
      const op = c.comparison === "greater" ? ">" : c.comparison === "less" ? "<" : "==";
      return `${left} ${op} ${right}`;
    }
  };

  if (chain.conditions.length === 1) {
    return formatCondition(chain.conditions[0]);
  }

  let result = "";
  for (let i = 0; i < chain.conditions.length; i++) {
    if (i > 0) {
      result += ` ${chain.operators[i - 1].toUpperCase()} `;
    }
    result += `(${formatCondition(chain.conditions[i])})`;
  }
  return result;
}
