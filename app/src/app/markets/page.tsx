import Link from "next/link";
import { TrendingUp, TrendingDown, BarChart2, ArrowRight } from "lucide-react";
import { formatUSD, formatPercent } from "@/utils/formatters";
import { AssetMarket } from "@/types";

const MARKETS: AssetMarket[] = [
  {
    symbol: "SOL",
    name: "Solana",
    price: 180.42,
    change24h: 3.7,
    volume24h: 215_000,
    activeMarkets: 42,
  },
  {
    symbol: "BTC",
    name: "Bitcoin",
    price: 67_284.5,
    change24h: -1.2,
    volume24h: 180_000,
    activeMarkets: 38,
  },
  {
    symbol: "ETH",
    name: "Ethereum",
    price: 3_512.0,
    change24h: 1.8,
    volume24h: 105_000,
    activeMarkets: 30,
  },
];

const ASSET_COLORS: Record<string, string> = {
  SOL: "from-purple-500/20 to-cyan-500/20 border-purple-500/30",
  BTC: "from-orange-500/20 to-yellow-500/20 border-orange-500/30",
  ETH: "from-blue-500/20 to-indigo-500/20 border-blue-500/30",
};

const ASSET_TEXT: Record<string, string> = {
  SOL: "text-purple-400",
  BTC: "text-orange-400",
  ETH: "text-blue-400",
};

export default function MarketsPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-10">
        <h1 className="text-4xl font-bold text-white mb-2">Options Markets</h1>
        <p className="text-gray-400">
          Select an underlying asset to view its options chain and start trading.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {MARKETS.map((market) => {
          const isPositive = market.change24h >= 0;

          return (
            <Link
              key={market.symbol}
              href={`/trade?asset=${market.symbol}`}
              className={`group bg-gradient-to-br ${ASSET_COLORS[market.symbol]} border rounded-2xl p-6 hover:scale-[1.02] transition-all duration-200 cursor-pointer block`}
            >
              {/* Asset header */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center text-lg font-bold ${ASSET_TEXT[market.symbol]}`}
                  >
                    {market.symbol.charAt(0)}
                  </div>
                  <div>
                    <div className="font-bold text-white text-lg">
                      {market.symbol}
                    </div>
                    <div className="text-sm text-gray-500">{market.name}</div>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-gray-600 group-hover:text-gray-300 transition-colors" />
              </div>

              {/* Price */}
              <div className="mb-4">
                <div className="text-3xl font-bold font-mono text-white mb-1">
                  {formatUSD(market.price, market.price > 1000 ? 0 : 2)}
                </div>
                <div
                  className={`flex items-center gap-1.5 text-sm font-medium ${
                    isPositive ? "text-green-400" : "text-red-400"
                  }`}
                >
                  {isPositive ? (
                    <TrendingUp className="w-4 h-4" />
                  ) : (
                    <TrendingDown className="w-4 h-4" />
                  )}
                  {formatPercent(market.change24h)} 24h
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10">
                <div>
                  <div className="text-xs text-gray-500 mb-1">24h Volume</div>
                  <div className="font-semibold text-gray-200">
                    {formatUSD(market.volume24h, 0)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">Active Markets</div>
                  <div className="font-semibold text-gray-200">
                    {market.activeMarkets}
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Info bar */}
      <div className="mt-8 p-4 bg-gray-900 border border-gray-800 rounded-xl text-sm text-gray-500 flex items-center gap-3">
        <BarChart2 className="w-4 h-4 text-blue-400 shrink-0" />
        Prices sourced from Pyth Network oracles. Options settle automatically
        at expiry using the oracle price.
      </div>
    </div>
  );
}
