import Link from "next/link";
import { ArrowRight, TrendingUp, Shield, Clock, BarChart2 } from "lucide-react";
import { OptionsChain } from "@/components/OptionsChain";
import { PnLCalculator } from "@/components/PnLCalculator";
import { generateMockOptionsChain, getMockExpiries } from "@/hooks/useOptionsChain";

const FEATURES = [
  {
    icon: TrendingUp,
    title: "Call & Put Options",
    description:
      "Buy calls to profit from price increases, puts to hedge or speculate on downside. Full option strategies supported.",
    color: "text-green-400",
    bg: "bg-green-500/10",
  },
  {
    icon: Clock,
    title: "Weekly / Monthly Expiries",
    description:
      "Choose from 7-day, 14-day, 30-day, and quarterly expirations to match your trading timeframe.",
    color: "text-blue-400",
    bg: "bg-blue-500/10",
  },
  {
    icon: Shield,
    title: "Auto-Settlement",
    description:
      "Options settle automatically at expiry using Pyth oracle prices. No manual exercise required.",
    color: "text-purple-400",
    bg: "bg-purple-500/10",
  },
  {
    icon: BarChart2,
    title: "Fair Black-Scholes Pricing",
    description:
      "Premiums calculated via Black-Scholes model with on-chain IV feeds. Always get a fair price.",
    color: "text-yellow-400",
    bg: "bg-yellow-500/10",
  },
];

const STATS = [
  { label: "Volume", value: "$500K" },
  { label: "Markets", value: "100+" },
  { label: "Traders", value: "500+" },
];

export default function HomePage() {
  const expiries = getMockExpiries("SOL");
  const previewContracts = generateMockOptionsChain("SOL", expiries[1]).slice(0, 8);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Hero */}
      <section className="pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-500/10 border border-blue-500/20 rounded-full text-blue-400 text-xs font-medium mb-6">
          <span className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse" />
          Live on Solana Devnet
        </div>

        <h1 className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight mb-6">
          Trade Crypto Options
          <br />
          <span className="bg-gradient-to-r from-blue-400 via-blue-500 to-cyan-400 bg-clip-text text-transparent">
            on Solana
          </span>
        </h1>

        <p className="text-xl text-gray-400 max-w-2xl mx-auto mb-10">
          Leverage without liquidation. Capped downside risk. Powered by
          Black-Scholes pricing and Pyth oracles.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/markets"
            className="inline-flex items-center gap-2 px-8 py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl transition-all shadow-xl shadow-blue-500/25 hover:shadow-blue-500/40"
          >
            Start Trading
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/portfolio"
            className="inline-flex items-center gap-2 px-8 py-3.5 bg-gray-800 hover:bg-gray-700 text-gray-200 font-semibold rounded-xl transition-all border border-gray-700"
          >
            View Portfolio
          </Link>
        </div>
      </section>

      {/* Stats bar */}
      <section className="grid grid-cols-3 gap-px bg-gray-800 rounded-xl overflow-hidden mb-16 border border-gray-800">
        {STATS.map((stat) => (
          <div
            key={stat.label}
            className="bg-gray-900 px-6 py-5 text-center"
          >
            <div className="text-2xl font-bold text-white mb-1">{stat.value}</div>
            <div className="text-sm text-gray-500">{stat.label}</div>
          </div>
        ))}
      </section>

      {/* Features */}
      <section className="mb-20">
        <h2 className="text-2xl font-bold text-center mb-10 text-gray-200">
          Everything You Need to Trade Options
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-gray-700 transition-colors"
            >
              <div className={`inline-flex p-2.5 rounded-lg ${f.bg} mb-4`}>
                <f.icon className={`w-5 h-5 ${f.color}`} />
              </div>
              <h3 className="font-semibold text-gray-100 mb-2">{f.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                {f.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Live options chain preview */}
      <section className="mb-20">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-200">SOL Options Chain</h2>
            <p className="text-gray-500 text-sm mt-1">
              Live preview – current market at spot ~$180
            </p>
          </div>
          <Link
            href="/trade?asset=SOL"
            className="text-sm text-blue-400 hover:text-blue-300 flex items-center gap-1"
          >
            Trade SOL <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <OptionsChain contracts={previewContracts} spotPrice={180} />
      </section>

      {/* P&L calculator widget */}
      <section className="mb-20">
        <div className="max-w-md mx-auto">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-gray-200 mb-2">
              Interactive P&L Calculator
            </h2>
            <p className="text-gray-500 text-sm">
              See your potential payoff for a SOL $180 call at various spot prices
            </p>
          </div>
          <PnLCalculator
            strike={180}
            premium={8.5}
            type="CALL"
            defaultSpot={180}
          />
        </div>
      </section>
    </div>
  );
}
