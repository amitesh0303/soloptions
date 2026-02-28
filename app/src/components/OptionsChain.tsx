"use client";

import { useState, useMemo } from "react";
import { OptionContract, OptionType } from "@/types";
import { formatUSD, formatNumber, formatIV, formatDateShort } from "@/utils/formatters";
import { ArrowUpDown } from "lucide-react";

interface OptionsChainProps {
  contracts: OptionContract[];
  spotPrice: number;
  onSelect?: (contract: OptionContract) => void;
  selectedId?: string;
}

export function OptionsChain({
  contracts,
  spotPrice,
  onSelect,
  selectedId,
}: OptionsChainProps) {
  const [filter, setFilter] = useState<"ALL" | "CALL" | "PUT">("ALL");

  const filtered = contracts.filter(
    (c) => filter === "ALL" || c.type === filter
  );

  // Find ATM strike (memoized to avoid recomputing on every render)
  const atmStrike = useMemo(() => {
    const strikes = Array.from(new Set(contracts.map((c) => c.strike)));
    return strikes.reduce((prev, curr) =>
      Math.abs(curr - spotPrice) < Math.abs(prev - spotPrice) ? curr : prev
    );
  }, [contracts, spotPrice]);

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
      {/* Filter tabs */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800">
        <span className="text-sm font-medium text-gray-300">Options Chain</span>
        <div className="flex gap-1 bg-gray-800 rounded-lg p-0.5">
          {(["ALL", "CALL", "PUT"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                filter === t
                  ? t === "CALL"
                    ? "bg-green-500/20 text-green-400"
                    : t === "PUT"
                    ? "bg-red-500/20 text-red-400"
                    : "bg-gray-700 text-white"
                  : "text-gray-500 hover:text-gray-300"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-800 text-xs text-gray-500 uppercase tracking-wider">
              <th className="px-4 py-3 text-left">Strike</th>
              <th className="px-4 py-3 text-left">Type</th>
              <th className="px-4 py-3 text-right">Bid</th>
              <th className="px-4 py-3 text-right">Ask</th>
              <th className="px-4 py-3 text-right">IV</th>
              <th className="px-4 py-3 text-right">Delta</th>
              <th className="px-4 py-3 text-right">Volume</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((contract) => {
              const isCall = contract.type === "CALL";
              const isATM = contract.strike === atmStrike;
              const isSelected = contract.id === selectedId;

              return (
                <tr
                  key={contract.id}
                  onClick={() => onSelect?.(contract)}
                  className={`border-b border-gray-800/50 cursor-pointer transition-colors ${
                    isSelected
                      ? isCall
                        ? "bg-green-500/15"
                        : "bg-red-500/15"
                      : isCall
                      ? "hover:bg-green-500/8"
                      : "hover:bg-red-500/8"
                  } ${isATM ? "border-l-2 border-l-yellow-500/60" : ""}`}
                >
                  <td className="px-4 py-3 font-mono font-medium">
                    {formatUSD(contract.strike, 0)}
                    {isATM && (
                      <span className="ml-2 text-xs text-yellow-500/80 font-normal">
                        ATM
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-semibold ${
                        isCall
                          ? "bg-green-500/15 text-green-400"
                          : "bg-red-500/15 text-red-400"
                      }`}
                    >
                      {contract.type}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-gray-300">
                    {formatUSD(contract.bid)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-white font-medium">
                    {formatUSD(contract.ask)}
                  </td>
                  <td className="px-4 py-3 text-right text-gray-400">
                    {formatIV(contract.iv)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono ${
                      contract.delta >= 0 ? "text-green-400" : "text-red-400"
                    }`}
                  >
                    {contract.delta.toFixed(3)}
                  </td>
                  <td className="px-4 py-3 text-right text-gray-500">
                    {contract.volume.toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
