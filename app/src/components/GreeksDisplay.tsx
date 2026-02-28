"use client";

import { Greeks } from "@/types";
import { formatGreek } from "@/utils/formatters";

interface GreeksDisplayProps {
  greeks: Greeks;
  compact?: boolean;
}

interface GreekItem {
  label: string;
  key: keyof Greeks;
  description: string;
  format?: (v: number) => string;
  colorize?: boolean;
}

const GREEK_META: GreekItem[] = [
  {
    label: "Delta",
    key: "delta",
    description: "Price sensitivity to $1 move",
    colorize: true,
  },
  {
    label: "Gamma",
    key: "gamma",
    description: "Delta sensitivity to $1 move",
    format: (v) => v.toFixed(6),
    colorize: false,
  },
  {
    label: "Theta",
    key: "theta",
    description: "Daily time decay",
    colorize: true,
  },
  {
    label: "Vega",
    key: "vega",
    description: "Sensitivity to 1% IV change",
    colorize: false,
  },
];

function greekColor(value: number, colorize: boolean): string {
  if (!colorize) return "text-white";
  if (value > 0) return "text-green-400";
  if (value < 0) return "text-red-400";
  return "text-gray-400";
}

export function GreeksDisplay({ greeks, compact = false }: GreeksDisplayProps) {
  if (compact) {
    return (
      <div className="grid grid-cols-4 gap-2">
        {GREEK_META.map(({ label, key, colorize, format }) => {
          const value = greeks[key] ?? 0;
          return (
            <div key={key} className="bg-gray-800 rounded-lg px-2 py-1.5 text-center">
              <div className="text-xs text-gray-500 mb-0.5">{label}</div>
              <div className={`text-sm font-mono font-medium ${greekColor(value, colorize ?? false)}`}>
                {format ? format(value) : formatGreek(value)}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
      <h3 className="text-sm font-semibold text-gray-300 mb-3">Greeks</h3>
      <div className="grid grid-cols-2 gap-3">
        {GREEK_META.map(({ label, key, description, colorize, format }) => {
          const value = greeks[key] ?? 0;
          return (
            <div key={key} className="bg-gray-800/60 rounded-lg p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-gray-400">{label}</span>
                <span
                  className={`text-base font-mono font-semibold ${greekColor(
                    value,
                    colorize ?? false
                  )}`}
                >
                  {format ? format(value) : formatGreek(value)}
                </span>
              </div>
              <p className="text-xs text-gray-600">{description}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
