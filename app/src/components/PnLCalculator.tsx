"use client";

import { useState, useMemo } from "react";
import { OptionType } from "@/types";
import { calculatePayoff } from "@/utils/blackScholes";
import { formatUSD, formatPercent } from "@/utils/formatters";
import { Calculator } from "lucide-react";

interface PnLCalculatorProps {
  strike: number;
  premium: number;
  type: OptionType;
  defaultSpot?: number;
}

export function PnLCalculator({
  strike,
  premium,
  type,
  defaultSpot = 180,
}: PnLCalculatorProps) {
  const [spotAtExpiry, setSpotAtExpiry] = useState(defaultSpot);
  const [size, setSize] = useState(1);

  const { pnl, breakeven, maxLoss, roi } = useMemo(() => {
    const pnl = calculatePayoff(spotAtExpiry, strike, type, premium, size);
    const breakeven = type === "CALL" ? strike + premium : strike - premium;
    const maxLoss = -premium * size;
    const roi = maxLoss !== 0 ? (pnl / Math.abs(maxLoss)) * 100 : 0;
    return { pnl, breakeven, maxLoss, roi };
  }, [spotAtExpiry, size, strike, premium, type]);

  const isCall = type === "CALL";
  const minSpot = Math.floor(strike * 0.5);
  const maxSpot = Math.ceil(strike * 1.5);

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <div className="flex items-center gap-2 mb-4">
        <Calculator className="w-4 h-4 text-blue-400" />
        <h3 className="text-sm font-semibold text-gray-200">P&L Calculator</h3>
      </div>

      <div className="space-y-4">
        {/* Spot at expiry slider */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs text-gray-400">Spot at Expiry</label>
            <span className="text-sm font-mono font-medium text-white">
              {formatUSD(spotAtExpiry, 0)}
            </span>
          </div>
          <input
            type="range"
            min={minSpot}
            max={maxSpot}
            step={1}
            value={spotAtExpiry}
            onChange={(e) => setSpotAtExpiry(Number(e.target.value))}
            className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-gray-700 accent-blue-500"
          />
          <div className="flex justify-between text-xs text-gray-600 mt-1">
            <span>{formatUSD(minSpot, 0)}</span>
            <span>{formatUSD(maxSpot, 0)}</span>
          </div>
        </div>

        {/* Size */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs text-gray-400">Contracts</label>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSize((s) => Math.max(1, s - 1))}
              className="w-7 h-7 bg-gray-800 rounded border border-gray-700 text-gray-300 hover:bg-gray-700 transition-colors text-sm"
            >
              −
            </button>
            <input
              type="number"
              min={1}
              max={1000}
              value={size}
              onChange={(e) => setSize(Math.max(1, Number(e.target.value)))}
              className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-1.5 text-center text-sm font-mono text-white focus:outline-none focus:border-blue-500"
            />
            <button
              onClick={() => setSize((s) => s + 1)}
              className="w-7 h-7 bg-gray-800 rounded border border-gray-700 text-gray-300 hover:bg-gray-700 transition-colors text-sm"
            >
              +
            </button>
          </div>
        </div>

        {/* Results */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="bg-gray-800/60 rounded-lg p-3">
            <div className="text-xs text-gray-500 mb-1">P&L at Expiry</div>
            <div
              className={`text-lg font-bold font-mono ${
                pnl >= 0 ? "text-green-400" : "text-red-400"
              }`}
            >
              {pnl >= 0 ? "+" : ""}
              {formatUSD(pnl)}
            </div>
          </div>
          <div className="bg-gray-800/60 rounded-lg p-3">
            <div className="text-xs text-gray-500 mb-1">ROI</div>
            <div
              className={`text-lg font-bold font-mono ${
                roi >= 0 ? "text-green-400" : "text-red-400"
              }`}
            >
              {formatPercent(roi)}
            </div>
          </div>
          <div className="bg-gray-800/60 rounded-lg p-3">
            <div className="text-xs text-gray-500 mb-1">Max Loss</div>
            <div className="text-base font-semibold font-mono text-red-400">
              {formatUSD(maxLoss)}
            </div>
          </div>
          <div className="bg-gray-800/60 rounded-lg p-3">
            <div className="text-xs text-gray-500 mb-1">Breakeven</div>
            <div className="text-base font-semibold font-mono text-yellow-400">
              {formatUSD(breakeven, 0)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
