"use client";

import { useState, useMemo } from "react";
import { getMockPositions } from "@/hooks/usePositions";
import { Position, OptionType, OptionStatus } from "@/types";
import {
  formatUSD,
  formatDate,
  formatPercent,
  pnlColor,
  pnlPrefix,
} from "@/utils/formatters";
import { ExpiryCountdown } from "@/components/ExpiryCountdown";
import { Filter } from "lucide-react";

const STATUS_COLORS: Record<OptionStatus, string> = {
  ACTIVE: "bg-green-500/15 text-green-400",
  EXPIRED: "bg-gray-700 text-gray-400",
  EXERCISED: "bg-blue-500/15 text-blue-400",
  SETTLED: "bg-purple-500/15 text-purple-400",
};

export default function PortfolioPage() {
  const all = getMockPositions();
  const [assetFilter, setAssetFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | OptionType>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | OptionStatus>("ALL");

  const assets = useMemo(
    () => ["ALL", ...Array.from(new Set(all.map((p) => p.asset)))],
    [all]
  );

  const positions = all.filter((p) => {
    if (assetFilter !== "ALL" && p.asset !== assetFilter) return false;
    if (typeFilter !== "ALL" && p.type !== typeFilter) return false;
    if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
    return true;
  });

  const totalPnl = positions
    .filter((p) => p.status === "ACTIVE")
    .reduce((acc, p) => acc + p.pnl, 0);

  const totalValue = positions
    .filter((p) => p.status === "ACTIVE")
    .reduce((acc, p) => acc + p.currentValue * p.size, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-white mb-2">Portfolio</h1>
        <p className="text-gray-400">Your active and historical options positions</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="text-xs text-gray-500 mb-1">Total Positions</div>
          <div className="text-2xl font-bold text-white">{all.length}</div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="text-xs text-gray-500 mb-1">Active</div>
          <div className="text-2xl font-bold text-white">
            {all.filter((p) => p.status === "ACTIVE").length}
          </div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="text-xs text-gray-500 mb-1">Portfolio Value</div>
          <div className="text-2xl font-bold font-mono text-white">
            {formatUSD(totalValue)}
          </div>
        </div>
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <div className="text-xs text-gray-500 mb-1">Unrealized P&L</div>
          <div className={`text-2xl font-bold font-mono ${pnlColor(totalPnl)}`}>
            {pnlPrefix(totalPnl)}
            {formatUSD(totalPnl)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Filter className="w-4 h-4 text-gray-500" />

        {/* Asset filter */}
        <div className="flex gap-1 bg-gray-800 rounded-lg p-0.5">
          {assets.map((a) => (
            <button
              key={a}
              onClick={() => setAssetFilter(a)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                assetFilter === a
                  ? "bg-gray-600 text-white"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              {a}
            </button>
          ))}
        </div>

        {/* Type filter */}
        <div className="flex gap-1 bg-gray-800 rounded-lg p-0.5">
          {(["ALL", "CALL", "PUT"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                typeFilter === t
                  ? t === "CALL"
                    ? "bg-green-500/20 text-green-400"
                    : t === "PUT"
                    ? "bg-red-500/20 text-red-400"
                    : "bg-gray-600 text-white"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Status filter */}
        <div className="flex gap-1 bg-gray-800 rounded-lg p-0.5">
          {(["ALL", "ACTIVE", "EXPIRED", "EXERCISED"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                statusFilter === s
                  ? "bg-gray-600 text-white"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-xs text-gray-500 uppercase tracking-wider">
                <th className="px-4 py-3 text-left">Asset</th>
                <th className="px-4 py-3 text-left">Type</th>
                <th className="px-4 py-3 text-right">Strike</th>
                <th className="px-4 py-3 text-right">Expiry</th>
                <th className="px-4 py-3 text-right">Size</th>
                <th className="px-4 py-3 text-right">Premium Paid</th>
                <th className="px-4 py-3 text-right">Current Value</th>
                <th className="px-4 py-3 text-right">P&L</th>
                <th className="px-4 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {positions.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-12 text-center text-gray-500"
                  >
                    No positions found
                  </td>
                </tr>
              ) : (
                positions.map((pos) => (
                  <tr
                    key={pos.id}
                    className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors"
                  >
                    <td className="px-4 py-3 font-semibold text-white">
                      {pos.asset}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-bold ${
                          pos.type === "CALL"
                            ? "bg-green-500/15 text-green-400"
                            : "bg-red-500/15 text-red-400"
                        }`}
                      >
                        {pos.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-gray-200">
                      {formatUSD(pos.strike, 0)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {pos.status === "ACTIVE" ? (
                        <ExpiryCountdown expiry={pos.expiry} compact />
                      ) : (
                        <span className="text-gray-500 text-xs">
                          {formatDate(pos.expiry)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-gray-300">
                      {pos.size}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-gray-400">
                      {formatUSD(pos.premiumPaid * pos.size)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-gray-300">
                      {pos.status === "ACTIVE"
                        ? formatUSD(pos.currentValue * pos.size)
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className={`font-mono font-semibold ${pnlColor(pos.pnl)}`}>
                        {pnlPrefix(pos.pnl)}
                        {formatUSD(pos.pnl)}
                      </div>
                      <div className={`text-xs ${pnlColor(pos.pnlPercent)}`}>
                        {formatPercent(pos.pnlPercent)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${
                          STATUS_COLORS[pos.status]
                        }`}
                      >
                        {pos.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
