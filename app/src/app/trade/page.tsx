"use client";

import { useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { OptionsChain } from "@/components/OptionsChain";
import { PayoffChart } from "@/components/PayoffChart";
import { GreeksDisplay } from "@/components/GreeksDisplay";
import { ExpiryCountdown } from "@/components/ExpiryCountdown";
import {
  generateMockOptionsChain,
  getMockExpiries,
  getSpotPrice,
} from "@/hooks/useOptionsChain";
import { getQuote } from "@/hooks/useQuote";
import { OptionContract } from "@/types";
import { formatUSD, formatDateShort } from "@/utils/formatters";

const ASSETS = ["SOL", "BTC", "ETH"];

function TradePageInner() {
  const searchParams = useSearchParams();
  const initialAsset = searchParams.get("asset") ?? "SOL";

  const [asset, setAsset] = useState(initialAsset);
  const [expiryIdx, setExpiryIdx] = useState(1);
  const [selected, setSelected] = useState<OptionContract | null>(null);
  const [size, setSize] = useState(1);

  const spotPrice = getSpotPrice(asset);
  const expiries = getMockExpiries(asset);
  const expiry = expiries[expiryIdx];

  const contracts = useMemo(
    () => generateMockOptionsChain(asset, expiry),
    [asset, expiry]
  );

  const quote = useMemo(() => {
    if (!selected) return null;
    return getQuote({
      asset: selected.asset,
      strike: selected.strike,
      expiry: selected.expiry,
      type: selected.type,
      size,
    });
  }, [selected, size]);

  const totalCost = quote ? quote.premium * size : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Trade Options</h1>
          <p className="text-gray-400 text-sm mt-1">
            Spot:{" "}
            <span className="text-white font-mono font-semibold">
              {formatUSD(spotPrice, asset === "BTC" ? 0 : 2)}
            </span>
          </p>
        </div>

        {/* Asset selector */}
        <div className="flex gap-1 bg-gray-800 rounded-xl p-1">
          {ASSETS.map((a) => (
            <button
              key={a}
              onClick={() => {
                setAsset(a);
                setSelected(null);
              }}
              className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
                asset === a
                  ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {/* Expiry selector */}
      <div className="flex gap-2 mb-6 flex-wrap">
        {expiries.map((exp, idx) => (
          <button
            key={idx}
            onClick={() => {
              setExpiryIdx(idx);
              setSelected(null);
            }}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
              expiryIdx === idx
                ? "bg-gray-700 text-white border border-gray-600"
                : "text-gray-500 hover:text-gray-300 border border-gray-800 hover:border-gray-700"
            }`}
          >
            {formatDateShort(exp)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Options chain */}
        <div className="lg:col-span-2">
          <OptionsChain
            contracts={contracts}
            spotPrice={spotPrice}
            onSelect={setSelected}
            selectedId={selected?.id}
          />
        </div>

        {/* Trade panel */}
        <div className="space-y-4">
          {selected && quote ? (
            <>
              {/* Selected contract info */}
              <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-bold mr-2 ${
                        selected.type === "CALL"
                          ? "bg-green-500/15 text-green-400"
                          : "bg-red-500/15 text-red-400"
                      }`}
                    >
                      {selected.type}
                    </span>
                    <span className="font-mono font-bold text-white text-lg">
                      {formatUSD(selected.strike, 0)}
                    </span>
                  </div>
                  <ExpiryCountdown expiry={selected.expiry} compact />
                </div>

                {/* Bid/Ask */}
                <div className="grid grid-cols-2 gap-2 mb-4">
                  <div className="bg-gray-800 rounded-lg p-2 text-center">
                    <div className="text-xs text-gray-500 mb-0.5">Bid</div>
                    <div className="font-mono font-semibold text-gray-300">
                      {formatUSD(selected.bid)}
                    </div>
                  </div>
                  <div className="bg-gray-800 rounded-lg p-2 text-center">
                    <div className="text-xs text-gray-500 mb-0.5">Ask</div>
                    <div className="font-mono font-semibold text-white">
                      {formatUSD(selected.ask)}
                    </div>
                  </div>
                </div>

                {/* Size input */}
                <div className="mb-4">
                  <label className="block text-xs text-gray-400 mb-2">
                    Contracts
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={size}
                    onChange={(e) => setSize(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>

                {/* Premium */}
                <div className="bg-gray-800/60 rounded-lg p-3 mb-4">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-500">Premium per contract</span>
                    <span className="font-mono text-gray-300">
                      {formatUSD(quote.premium)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400 font-medium">Total cost</span>
                    <span className="font-mono font-bold text-white">
                      {formatUSD(totalCost)}
                    </span>
                  </div>
                </div>

                {/* Buy button */}
                <button
                  className={`w-full py-3 rounded-xl font-bold text-white transition-all ${
                    selected.type === "CALL"
                      ? "bg-green-600 hover:bg-green-500 shadow-lg shadow-green-500/20"
                      : "bg-red-600 hover:bg-red-500 shadow-lg shadow-red-500/20"
                  }`}
                >
                  Buy {selected.type} – {formatUSD(totalCost)}
                </button>

                <p className="text-xs text-gray-600 text-center mt-2">
                  Max loss limited to premium paid
                </p>
              </div>

              {/* Greeks */}
              <GreeksDisplay
                greeks={{
                  delta: quote.greeks.delta,
                  gamma: quote.greeks.gamma,
                  theta: quote.greeks.theta,
                  vega: quote.greeks.vega,
                }}
              />
            </>
          ) : (
            <div className="bg-gray-900 rounded-xl border border-gray-800 p-8 text-center">
              <div className="text-gray-600 text-4xl mb-3">↑</div>
              <p className="text-gray-400 text-sm">
                Select a strike from the options chain to see details and place a trade.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Payoff chart */}
      {selected && quote && (
        <div className="mt-6">
          <PayoffChart
            strike={selected.strike}
            premium={quote.premium}
            type={selected.type}
            spotPrice={spotPrice}
            size={size}
          />
        </div>
      )}
    </div>
  );
}

export default function TradePage() {
  return (
    <Suspense fallback={
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="h-9 w-48 bg-gray-800 rounded-lg animate-pulse mb-2" />
        <div className="h-4 w-32 bg-gray-800 rounded animate-pulse mb-8" />
        <div className="flex gap-2 mb-6">
          {[1,2,3,4,5].map(i => (
            <div key={i} className="h-8 w-20 bg-gray-800 rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-gray-900 rounded-xl border border-gray-800 h-96 animate-pulse" />
          <div className="bg-gray-900 rounded-xl border border-gray-800 h-96 animate-pulse" />
        </div>
      </div>
    }>
      <TradePageInner />
    </Suspense>
  );
}
