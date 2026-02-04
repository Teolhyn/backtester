import { useState, useMemo } from "react";
import {
  Combobox,
  ComboboxInput,
  ComboboxButton,
  ComboboxOptions,
  ComboboxOption,
} from "@headlessui/react";

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  disabled?: boolean;
  minSearchChars?: number;
  maxResults?: number;
}

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = "Select...",
  disabled = false,
  minSearchChars = 1,
  maxResults = 50,
}: SearchableSelectProps) {
  const [query, setQuery] = useState("");

  const { filteredOptions, isTruncated } = useMemo(() => {
    if (query.length < minSearchChars) {
      return { filteredOptions: [], isTruncated: false };
    }
    const lowerQuery = query.toLowerCase();
    const matches = options.filter((option) =>
      option.toLowerCase().includes(lowerQuery)
    );
    return {
      filteredOptions: matches.slice(0, maxResults),
      isTruncated: matches.length > maxResults,
    };
  }, [options, query, minSearchChars, maxResults]);

  return (
    <Combobox
      value={value}
      onChange={(val) => {
        if (val !== null) {
          onChange(val);
        }
      }}
      disabled={disabled}
    >
      <div className="relative">
        <ComboboxInput
          className={`w-full px-4 py-3 pr-10 bg-slate-900/60 border border-slate-700/50 text-white rounded-xl
            focus:ring-0.5 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none
            transition-all duration-200 hover:border-slate-600/80 font-medium text-base
            placeholder:text-slate-500
            ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
          displayValue={(val: string) => val || ""}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={options.length === 0 ? "Loading..." : placeholder}
        />
        <ComboboxButton className="absolute right-4 top-1/2 -translate-y-1/2">
          <svg
            className="w-4 h-4 text-slate-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </ComboboxButton>

        <ComboboxOptions
          className="absolute z-50 mt-1 max-h-60 w-full overflow-hidden rounded-xl
            bg-slate-900/80 backdrop-blur-xs border border-slate-700/50 shadow-xl shadow-black/30
            focus:outline-none"
        >
          <div
            className="overflow-y-auto max-h-60 py-1
              [&::-webkit-scrollbar]:w-2
              [&::-webkit-scrollbar-track]:bg-transparent
              [&::-webkit-scrollbar-track]:-my-1.5
              [&::-webkit-scrollbar-thumb]:bg-slate-600
              [&::-webkit-scrollbar-thumb]:rounded-full"
          >
            {query.length < minSearchChars ? (
              <div className="px-4 py-2.5 text-slate-500 text-sm">
                Type to search...
              </div>
            ) : filteredOptions.length === 0 ? (
              <div className="px-4 py-2.5 text-slate-500 text-sm">
                No results found
              </div>
            ) : (
              <>
                {filteredOptions.map((option) => (
                  <ComboboxOption
                    key={option}
                    value={option}
                    className="relative cursor-pointer select-none px-4 py-2.5 text-slate-300 text-base
                      data-[focus]:bg-slate-800 data-[focus]:text-white
                      data-[selected]:text-white
                      transition-colors duration-75"
                  >
                    {option}
                  </ComboboxOption>
                ))}
                {isTruncated && (
                  <div className="px-4 py-2.5 text-slate-500 text-sm border-t border-slate-700/50">
                    Type more to narrow results...
                  </div>
                )}
              </>
            )}
          </div>
        </ComboboxOptions>
      </div>
    </Combobox>
  );
}
