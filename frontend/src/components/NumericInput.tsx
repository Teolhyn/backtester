import { useState, useEffect, useRef } from "react";

interface NumericInputProps {
  value: number;
  onChange: (value: number) => void;
  defaultValue: number;
  min?: number;
  step?: number;
  placeholder?: string;
  className?: string;
  isFloat?: boolean;
}

export default function NumericInput({
  value,
  onChange,
  defaultValue,
  min,
  step,
  placeholder,
  className,
  isFloat = false,
}: NumericInputProps) {
  const [localValue, setLocalValue] = useState(String(value));
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Sync from parent when not focused
  useEffect(() => {
    if (!isFocused) {
      setLocalValue(String(value));
    }
  }, [value, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalValue(e.target.value);
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = isFloat ? parseFloat(localValue) : parseInt(localValue, 10);
    if (isNaN(parsed)) {
      setLocalValue(String(defaultValue));
      onChange(defaultValue);
    } else {
      const finalValue = min !== undefined && parsed < min ? min : parsed;
      setLocalValue(String(finalValue));
      onChange(finalValue);
    }
  };

  const handleFocus = () => {
    setIsFocused(true);
  };

  return (
    <input
      ref={inputRef}
      type="number"
      value={localValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      min={min}
      step={step}
      placeholder={placeholder}
      className={className}
    />
  );
}
