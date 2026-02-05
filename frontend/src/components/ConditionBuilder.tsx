import { useState } from "react";
import NumericInput from "./NumericInput";

export interface SimpleCondition {
  id: string;
  type: "comparison" | "cross" | "percentdiff";
  comparison?: "greater" | "less" | "equals";
  cross?: "above" | "below";
  percentdiff?: "greaterby" | "lessby" | "within";
  threshold?: number;
  left: Value;
  right: Value;
}

export interface SourceValue {
  type: "price" | "sma" | "ema" | "vwma" | "rsi";
  window?: number;
  lookback?: number;
}

export interface Value {
  type: "price" | "const" | "sma" | "ema" | "vwma" | "rsi" | "change" | "changepct"
    | "macdline" | "macdsignal" | "macdhistogram"
    | "bbUpper" | "bbLower"
    | "pivotPP" | "pivotS1" | "pivotS2" | "pivotR1" | "pivotR2"
    | "fib0" | "fib236" | "fib382" | "fib500" | "fib618" | "fib786" | "fib1000"
    | "atr" | "adx" | "plusdi" | "minusdi"
    | "unrealizedPL" | "unrealizedPLPct";
  value?: number;
  window?: number;
  lookback?: number;
  source?: SourceValue;
  // MACD params
  fastPeriod?: number;
  slowPeriod?: number;
  signalPeriod?: number;
  // BB params
  stdDev?: number;
  // Pivot params
  barsPerPeriod?: number;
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
    right: { type: "sma", window: 50 },
  });

  const handleCreateChain = () => {
    onChange({
      conditions: [createDefaultCondition()],
      operators: [],
    });
  };

  const handleAddCondition = (operator: "and" | "or") => {
    if (!chain) return;
    onChange({
      conditions: [...chain.conditions, createDefaultCondition()],
      operators: [...chain.operators, operator],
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
        operators: newOperators.slice(0, newConditions.length - 1),
      });
    }
  };

  const handleUpdateCondition = (index: number, condition: SimpleCondition) => {
    if (!chain) return;
    const newConditions = [...chain.conditions];
    newConditions[index] = condition;
    onChange({
      ...chain,
      conditions: newConditions,
    });
  };

  const handleUpdateOperator = (index: number, operator: "and" | "or") => {
    if (!chain) return;
    const newOperators = [...chain.operators];
    newOperators[index] = operator;
    onChange({
      ...chain,
      operators: newOperators,
    });
  };

  return (
    <div className="bg-slate-900/60 rounded-2xl p-8 border border-slate-800 shadow-2xl">
      <h2 className="text-2xl font-semibold text-white mb-6 tracking-tight">{label}</h2>

      {!chain ? (
        <button
          onClick={handleCreateChain}
          className="w-full bg-slate-800/60 hover:bg-slate-700/80 backdrop-blur-sm text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 border border-slate-700/50 hover:border-slate-600/80 hover:shadow-lg"
        >
          Create Condition
        </button>
      ) : (
        <div className="space-y-5">
          {chain.conditions.map((condition, index) => (
            <div key={condition.id}>
              <ConditionEditor
                condition={condition}
                onChange={(updated) => handleUpdateCondition(index, updated)}
                onRemove={() => handleRemoveCondition(index)}
                showRemove={chain.conditions.length > 1}
              />

              {index < chain.conditions.length - 1 && (
                <div className="flex items-center justify-center my-4">
                  <div className="relative">
                    <select
                      value={chain.operators[index]}
                      onChange={(e) => handleUpdateOperator(index, e.target.value as "and" | "or")}
                      className="pl-6 pr-10 py-2.5 bg-emerald-500/10 backdrop-blur-sm border border-emerald-500/40 rounded-xl
                        focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                        font-bold text-emerald-400 tracking-wide transition-all duration-200 hover:bg-emerald-500/20
                        appearance-none cursor-pointer"
                    >
                      <option value="and" className="bg-slate-900 text-white py-2">AND</option>
                      <option value="or" className="bg-slate-900 text-white py-2">OR</option>
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={() => handleAddCondition("and")}
              className="bg-slate-800/60 hover:bg-slate-700/80 backdrop-blur-sm text-white font-semibold py-3 px-5 rounded-xl transition-all duration-200 border border-slate-700/50 hover:border-slate-600/80"
            >
              + Add AND
            </button>
            <button
              onClick={() => handleAddCondition("or")}
              className="bg-slate-800/60 hover:bg-slate-700/80 backdrop-blur-sm text-white font-semibold py-3 px-5 rounded-xl transition-all duration-200 border border-slate-700/50 hover:border-slate-600/80"
            >
              + Add OR
            </button>
          </div>

          <button
            onClick={() => onChange(null)}
            className="w-full bg-red-900/30 hover:bg-red-900/40 backdrop-blur-sm text-red-400 font-semibold py-3 px-5 rounded-xl transition-all duration-200 border border-red-800/50 hover:border-red-700/60"
          >
            Clear All
          </button>

          {/* Preview */}
          <div className="mt-6 p-5 bg-slate-900/60 backdrop-blur-sm rounded-xl border border-slate-800/50">
            <div className="text-xs font-medium text-slate-500 mb-2 tracking-wide uppercase">Preview</div>
            <code className="text-sm text-slate-300 font-mono font-light whitespace-pre-wrap break-words leading-relaxed">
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
      [side]: { ...condition[side], ...updates },
    });
  };

  const renderValueInput = (side: "left" | "right") => {
    const value = condition[side];
    const otherSide = side === "left" ? "right" : "left";
    const otherValue = condition[otherSide];
    const otherIsChange = otherValue.type === "change" || otherValue.type === "changepct";

    // Helper to get default params for new types
    const getDefaultParams = (newType: Value["type"]): Partial<Value> => {
      switch (newType) {
        case "sma":
        case "ema":
        case "vwma":
          return { type: newType, window: 20 };
        case "rsi":
          return { type: newType, lookback: 14 };
        case "change":
        case "changepct":
          return { type: newType, lookback: 4, source: { type: "price" } };
        case "const":
          return { type: newType, value: 100 };
        case "macdline":
        case "macdsignal":
        case "macdhistogram":
          return { type: newType, fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 };
        case "bbUpper":
        case "bbLower":
          return { type: newType, window: 20, stdDev: 2.0 };
        case "pivotPP":
        case "pivotS1":
        case "pivotS2":
        case "pivotR1":
        case "pivotR2":
          return { type: newType, barsPerPeriod: 24 };
        case "fib0":
        case "fib236":
        case "fib382":
        case "fib500":
        case "fib618":
        case "fib786":
        case "fib1000":
          return { type: newType, lookback: 50 };
        case "atr":
        case "adx":
        case "plusdi":
        case "minusdi":
          return { type: newType, lookback: 14 };
        case "unrealizedPL":
        case "unrealizedPLPct":
          return { type: newType };
        default:
          return { type: newType };
      }
    };

    return (
      <div className="space-y-2.5">
        <div className="relative">
          <select
            value={value.type}
            onChange={(e) => {
              const newType = e.target.value as Value["type"];
              const newValue = getDefaultParams(newType);

              // If selecting change/changepct, auto-switch other side to const
              if ((newType === "change" || newType === "changepct") && otherValue.type !== "const") {
                onChange({
                  ...condition,
                  [side]: { ...condition[side], ...newValue },
                  [otherSide]: { type: "const", value: 5 },
                });
              } else {
                updateValue(side, newValue);
              }
            }}
            className="w-full px-4 py-2.5 pr-10 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
              focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
              text-sm font-medium transition-all duration-200 hover:border-slate-600/80
              appearance-none cursor-pointer"
          >
            {otherIsChange ? (
              <option value="const" className="bg-slate-900 text-white py-2">Constant</option>
            ) : (
              <>
                <optgroup label="Basic">
                  <option value="price" className="bg-slate-900 text-white py-2">Price</option>
                  <option value="const" className="bg-slate-900 text-white py-2">Constant</option>
                </optgroup>
                <optgroup label="Moving Averages">
                  <option value="sma" className="bg-slate-900 text-white py-2">SMA</option>
                  <option value="ema" className="bg-slate-900 text-white py-2">EMA</option>
                  <option value="vwma" className="bg-slate-900 text-white py-2">VWMA</option>
                </optgroup>
                <optgroup label="Oscillators">
                  <option value="rsi" className="bg-slate-900 text-white py-2">RSI</option>
                  <option value="macdline" className="bg-slate-900 text-white py-2">MACD Line</option>
                  <option value="macdsignal" className="bg-slate-900 text-white py-2">MACD Signal</option>
                  <option value="macdhistogram" className="bg-slate-900 text-white py-2">MACD Histogram</option>
                </optgroup>
                <optgroup label="Bollinger Bands">
                  <option value="bbUpper" className="bg-slate-900 text-white py-2">BB Upper</option>
                  <option value="bbLower" className="bg-slate-900 text-white py-2">BB Lower</option>
                </optgroup>
                <optgroup label="Pivot Points">
                  <option value="pivotPP" className="bg-slate-900 text-white py-2">Pivot PP</option>
                  <option value="pivotR1" className="bg-slate-900 text-white py-2">Pivot R1</option>
                  <option value="pivotR2" className="bg-slate-900 text-white py-2">Pivot R2</option>
                  <option value="pivotS1" className="bg-slate-900 text-white py-2">Pivot S1</option>
                  <option value="pivotS2" className="bg-slate-900 text-white py-2">Pivot S2</option>
                </optgroup>
                <optgroup label="Fibonacci">
                  <option value="fib0" className="bg-slate-900 text-white py-2">Fib 0%</option>
                  <option value="fib236" className="bg-slate-900 text-white py-2">Fib 23.6%</option>
                  <option value="fib382" className="bg-slate-900 text-white py-2">Fib 38.2%</option>
                  <option value="fib500" className="bg-slate-900 text-white py-2">Fib 50%</option>
                  <option value="fib618" className="bg-slate-900 text-white py-2">Fib 61.8%</option>
                  <option value="fib786" className="bg-slate-900 text-white py-2">Fib 78.6%</option>
                  <option value="fib1000" className="bg-slate-900 text-white py-2">Fib 100%</option>
                </optgroup>
                <optgroup label="Volatility & Trend">
                  <option value="atr" className="bg-slate-900 text-white py-2">ATR</option>
                  <option value="adx" className="bg-slate-900 text-white py-2">ADX</option>
                  <option value="plusdi" className="bg-slate-900 text-white py-2">+DI</option>
                  <option value="minusdi" className="bg-slate-900 text-white py-2">-DI</option>
                </optgroup>
                <optgroup label="Change">
                  <option value="change" className="bg-slate-900 text-white py-2">Change (pts)</option>
                  <option value="changepct" className="bg-slate-900 text-white py-2">Change (%)</option>
                </optgroup>
                <optgroup label="Position">
                  <option value="unrealizedPL" className="bg-slate-900 text-white py-2">Unrealized P/L ($)</option>
                  <option value="unrealizedPLPct" className="bg-slate-900 text-white py-2">Unrealized P/L (%)</option>
                </optgroup>
              </>
            )}
          </select>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
            <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>

        {(value.type === "sma" || value.type === "ema" || value.type === "vwma") && (
          <NumericInput
            placeholder="Window"
            value={value.window || 20}
            defaultValue={20}
            min={1}
            onChange={(v) => updateValue(side, { window: v })}
            className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
              focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
              text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
          />
        )}

        {value.type === "const" && (
          <NumericInput
            placeholder="Value"
            value={value.value || 0}
            defaultValue={0}
            isFloat
            onChange={(v) => updateValue(side, { value: v })}
            className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
              focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
              text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
          />
        )}

        {value.type === "rsi" && (
          <NumericInput
            placeholder="Lookback (bars)"
            value={value.lookback || 14}
            defaultValue={14}
            min={1}
            onChange={(v) => updateValue(side, { lookback: v })}
            className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
              focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
              text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
          />
        )}

        {/* MACD params */}
        {(value.type === "macdline" || value.type === "macdsignal" || value.type === "macdhistogram") && (
          <div className="grid grid-cols-3 gap-2">
            <NumericInput
              placeholder="Fast"
              value={value.fastPeriod || 12}
              defaultValue={12}
              min={1}
              onChange={(v) => updateValue(side, { fastPeriod: v })}
              className="w-full px-3 py-2 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
            />
            <NumericInput
              placeholder="Slow"
              value={value.slowPeriod || 26}
              defaultValue={26}
              min={1}
              onChange={(v) => updateValue(side, { slowPeriod: v })}
              className="w-full px-3 py-2 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
            />
            <NumericInput
              placeholder="Signal"
              value={value.signalPeriod || 9}
              defaultValue={9}
              min={1}
              onChange={(v) => updateValue(side, { signalPeriod: v })}
              className="w-full px-3 py-2 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
            />
          </div>
        )}

        {/* Bollinger Bands params */}
        {(value.type === "bbUpper" || value.type === "bbLower") && (
          <div className="grid grid-cols-2 gap-2">
            <NumericInput
              placeholder="Period"
              value={value.window || 20}
              defaultValue={20}
              min={1}
              onChange={(v) => updateValue(side, { window: v })}
              className="w-full px-3 py-2 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
            />
            <NumericInput
              placeholder="Std Dev"
              value={value.stdDev || 2.0}
              defaultValue={2.0}
              min={0.1}
              step={0.1}
              isFloat
              onChange={(v) => updateValue(side, { stdDev: v })}
              className="w-full px-3 py-2 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
            />
          </div>
        )}

        {/* Pivot Points params */}
        {(value.type === "pivotPP" || value.type === "pivotS1" || value.type === "pivotS2" || value.type === "pivotR1" || value.type === "pivotR2") && (
          <NumericInput
            placeholder="Bars per period"
            value={value.barsPerPeriod || 24}
            defaultValue={24}
            min={1}
            onChange={(v) => updateValue(side, { barsPerPeriod: v })}
            className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
              focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
              text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
          />
        )}

        {/* Fibonacci params */}
        {(value.type === "fib0" || value.type === "fib236" || value.type === "fib382" || value.type === "fib500" || value.type === "fib618" || value.type === "fib786" || value.type === "fib1000") && (
          <NumericInput
            placeholder="Lookback"
            value={value.lookback || 50}
            defaultValue={50}
            min={1}
            onChange={(v) => updateValue(side, { lookback: v })}
            className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
              focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
              text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
          />
        )}

        {/* ATR, ADX, +DI, -DI params */}
        {(value.type === "atr" || value.type === "adx" || value.type === "plusdi" || value.type === "minusdi") && (
          <NumericInput
            placeholder="Period"
            value={value.lookback || 14}
            defaultValue={14}
            min={1}
            onChange={(v) => updateValue(side, { lookback: v })}
            className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
              focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
              text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
          />
        )}

        {(value.type === "change" || value.type === "changepct") && (
          <>
            {/* Source selector */}
            <div className="relative">
              <select
                value={value.source?.type || "price"}
                onChange={(e) => {
                  const srcType = e.target.value as SourceValue["type"];
                  updateValue(side, {
                    source: {
                      type: srcType,
                      window: srcType === "sma" || srcType === "ema" || srcType === "vwma" ? 20 : undefined,
                      lookback: srcType === "rsi" ? 14 : undefined,
                    },
                  });
                }}
                className="w-full px-4 py-2.5 pr-10 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                  focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                  text-sm font-medium transition-all duration-200 hover:border-slate-600/80
                  appearance-none cursor-pointer"
              >
                <option value="price" className="bg-slate-900 text-white py-2">of Price</option>
                <option value="sma" className="bg-slate-900 text-white py-2">of SMA</option>
                <option value="ema" className="bg-slate-900 text-white py-2">of EMA</option>
                <option value="vwma" className="bg-slate-900 text-white py-2">of VWMA</option>
                <option value="rsi" className="bg-slate-900 text-white py-2">of RSI</option>
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Source window/lookback */}
            {value.source && (value.source.type === "sma" || value.source.type === "ema" || value.source.type === "vwma") && (
              <NumericInput
                placeholder="Source Window"
                value={value.source.window || 20}
                defaultValue={20}
                min={1}
                onChange={(v) =>
                  updateValue(side, {
                    source: { ...value.source!, window: v },
                  })
                }
                className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                  focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                  text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
              />
            )}

            {value.source?.type === "rsi" && (
              <NumericInput
                placeholder="RSI Lookback"
                value={value.source.lookback || 14}
                defaultValue={14}
                min={1}
                onChange={(v) =>
                  updateValue(side, {
                    source: { ...value.source!, lookback: v },
                  })
                }
                className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                  focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                  text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
              />
            )}

            {/* Lookback for change */}
            <NumericInput
              placeholder="Lookback (bars)"
              value={value.lookback || 4}
              defaultValue={4}
              min={1}
              onChange={(v) => updateValue(side, { lookback: v })}
              className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
            />
          </>
        )}
      </div>
    );
  };

  return (
    <div className="p-6 rounded-xl border border-slate-800/50 bg-slate-900/60 relative">
      {showRemove && (
        <button
          onClick={onRemove}
          className="absolute top-2 right-2 text-slate-400 text-xs border border-slate-700/50 hover:border-slate-600/80 transition-all duration-200 font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
        >
          X
        </button>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Value */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2.5 tracking-wide uppercase">
            First Value
          </label>
          {renderValueInput("left")}
        </div>

        {/* Operator */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2.5 tracking-wide uppercase text-center">
            Operator
          </label>
          <div className="space-y-2.5">
            <div className="relative">
              <select
                value={condition.type}
                onChange={(e) => {
                  const newType = e.target.value as "cross" | "comparison" | "percentdiff";
                  onChange({
                    ...condition,
                    type: newType,
                    cross: newType === "cross" ? "above" : undefined,
                    comparison: newType === "comparison" ? "greater" : undefined,
                    percentdiff: newType === "percentdiff" ? "greaterby" : undefined,
                    threshold: newType === "percentdiff" ? 5 : undefined,
                  });
                }}
                className="w-full px-4 py-2.5 pr-10 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                  focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                  text-sm font-medium transition-all duration-200 hover:border-slate-600/80
                  appearance-none cursor-pointer"
              >
                <option value="cross" className="bg-slate-900 text-white py-2">Cross</option>
                <option value="comparison" className="bg-slate-900 text-white py-2">Compare</option>
                <option value="percentdiff" className="bg-slate-900 text-white py-2">Percent Diff</option>
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {condition.type === "cross" && (
              <div className="relative">
                <select
                  value={condition.cross}
                  onChange={(e) => onChange({ ...condition, cross: e.target.value as "above" | "below" })}
                  className="w-full px-4 py-2.5 pr-10 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                    focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                    text-sm font-medium transition-all duration-200 hover:border-slate-600/80
                    appearance-none cursor-pointer"
                >
                  <option value="above" className="bg-slate-900 text-white py-2">Above</option>
                  <option value="below" className="bg-slate-900 text-white py-2">Below</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            )}

            {condition.type === "comparison" && (
              <div className="relative">
                <select
                  value={condition.comparison}
                  onChange={(e) =>
                    onChange({ ...condition, comparison: e.target.value as "greater" | "less" | "equals" })
                  }
                  className="w-full px-4 py-2.5 pr-10 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                    focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                    text-sm font-medium transition-all duration-200 hover:border-slate-600/80
                    appearance-none cursor-pointer"
                >
                  <option value="greater" className="bg-slate-900 text-white py-2">&gt;</option>
                  <option value="less" className="bg-slate-900 text-white py-2">&lt;</option>
                  <option value="equals" className="bg-slate-900 text-white py-2">==</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            )}

            {condition.type === "percentdiff" && (
              <>
                <div className="relative">
                  <select
                    value={condition.percentdiff}
                    onChange={(e) =>
                      onChange({ ...condition, percentdiff: e.target.value as "greaterby" | "lessby" | "within" })
                    }
                    className="w-full px-4 py-2.5 pr-10 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                      focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                      text-sm font-medium transition-all duration-200 hover:border-slate-600/80
                      appearance-none cursor-pointer"
                  >
                    <option value="greaterby" className="bg-slate-900 text-white py-2">Greater by %</option>
                    <option value="lessby" className="bg-slate-900 text-white py-2">Less by %</option>
                    <option value="within" className="bg-slate-900 text-white py-2">Within %</option>
                  </select>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
                <NumericInput
                  placeholder="Threshold %"
                  value={condition.threshold || 5}
                  defaultValue={5}
                  min={0}
                  step={0.1}
                  isFloat
                  onChange={(v) => onChange({ ...condition, threshold: v })}
                  className="w-full px-4 py-2.5 bg-slate-900/60 backdrop-blur-sm border border-slate-700/50 text-white rounded-lg
                    focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
                    text-sm font-mono font-medium tabular-nums transition-all duration-200 hover:border-slate-600/80"
                />
              </>
            )}
          </div>
        </div>

        {/* Right Value */}
        <div>
          <label className="block text-xs font-medium text-slate-400 mb-2.5 tracking-wide uppercase">
            Second Value
          </label>
          {renderValueInput("right")}
        </div>
      </div>
    </div>
  );
}

function formatChain(chain: ConditionChain): string {
  const formatSource = (s: SourceValue | undefined): string => {
    if (!s || s.type === "price") return "Price";
    if (s.type === "sma") return `SMA(${s.window})`;
    if (s.type === "ema") return `EMA(${s.window})`;
    if (s.type === "vwma") return `VWMA(${s.window})`;
    if (s.type === "rsi") return `RSI(${s.lookback})`;
    return "Price";
  };

  const formatValue = (v: Value): string => {
    if (v.type === "price") return "Price";
    if (v.type === "const") return `${v.value}`;
    if (v.type === "sma") return `SMA(${v.window})`;
    if (v.type === "ema") return `EMA(${v.window})`;
    if (v.type === "vwma") return `VWMA(${v.window})`;
    if (v.type === "rsi") return `RSI(${v.lookback})`;
    if (v.type === "change") return `${formatSource(v.source)} change in ${v.lookback} bars`;
    if (v.type === "changepct") return `${formatSource(v.source)} change in ${v.lookback} bars`;
    // New indicators
    if (v.type === "macdline") return `MACD Line(${v.fastPeriod},${v.slowPeriod},${v.signalPeriod})`;
    if (v.type === "macdsignal") return `MACD Signal(${v.fastPeriod},${v.slowPeriod},${v.signalPeriod})`;
    if (v.type === "macdhistogram") return `MACD Hist(${v.fastPeriod},${v.slowPeriod},${v.signalPeriod})`;
    if (v.type === "bbUpper") return `BB Upper(${v.window},${v.stdDev})`;
    if (v.type === "bbLower") return `BB Lower(${v.window},${v.stdDev})`;
    if (v.type === "pivotPP") return `Pivot PP(${v.barsPerPeriod})`;
    if (v.type === "pivotS1") return `Pivot S1(${v.barsPerPeriod})`;
    if (v.type === "pivotS2") return `Pivot S2(${v.barsPerPeriod})`;
    if (v.type === "pivotR1") return `Pivot R1(${v.barsPerPeriod})`;
    if (v.type === "pivotR2") return `Pivot R2(${v.barsPerPeriod})`;
    if (v.type === "fib0") return `Fib 0%(${v.lookback})`;
    if (v.type === "fib236") return `Fib 23.6%(${v.lookback})`;
    if (v.type === "fib382") return `Fib 38.2%(${v.lookback})`;
    if (v.type === "fib500") return `Fib 50%(${v.lookback})`;
    if (v.type === "fib618") return `Fib 61.8%(${v.lookback})`;
    if (v.type === "fib786") return `Fib 78.6%(${v.lookback})`;
    if (v.type === "fib1000") return `Fib 100%(${v.lookback})`;
    if (v.type === "atr") return `ATR(${v.lookback})`;
    if (v.type === "adx") return `ADX(${v.lookback})`;
    if (v.type === "plusdi") return `+DI(${v.lookback})`;
    if (v.type === "minusdi") return `-DI(${v.lookback})`;
    if (v.type === "unrealizedPL") return "Unrealized P/L ($)";
    if (v.type === "unrealizedPLPct") return "Unrealized P/L (%)";
    return "?";
  };

  const formatComparison = (comp: string | undefined): string => {
    if (comp === "greater") return "greater than";
    if (comp === "less") return "less than";
    return "equal to";
  };

  const formatPercentDiff = (mode: string | undefined, threshold: number): string => {
    if (mode === "greaterby") return `is at least ${threshold}% greater than`;
    if (mode === "lessby") return `is at least ${threshold}% less than`;
    if (mode === "within") return `is within ±${threshold}% of`;
    return "compared to";
  };

  const formatCondition = (c: SimpleCondition): string => {
    const left = c.left;
    const right = c.right;

    // Special formatting for change/changepct compared to constant
    if ((left.type === "change" || left.type === "changepct") && right.type === "const") {
      const source = formatSource(left.source);
      const unit = left.type === "changepct" ? "%" : " pts";
      const bars = left.lookback || 4;
      const value = right.value || 0;

      if (c.type === "cross") {
        const op = c.cross === "above" ? "crosses above" : "crosses below";
        return `${source} change in ${bars} bars ${op} ${value}${unit}`;
      } else {
        const op = formatComparison(c.comparison);
        return `${source} change in ${bars} bars ${op} ${value}${unit}`;
      }
    }

    // Default formatting
    const leftStr = formatValue(left);
    const rightStr = formatValue(right);

    if (c.type === "cross") {
      const op = c.cross === "above" ? "crosses above" : "crosses below";
      return `${leftStr} ${op} ${rightStr}`;
    } else if (c.type === "percentdiff") {
      const op = formatPercentDiff(c.percentdiff, c.threshold || 5);
      return `${leftStr} ${op} ${rightStr}`;
    } else {
      const op = formatComparison(c.comparison);
      return `${leftStr} ${op} ${rightStr}`;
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
