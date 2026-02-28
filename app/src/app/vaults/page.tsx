import { Lock, TrendingUp, Percent, Shield } from "lucide-react";

const VAULT_PREVIEWS = [
  {
    name: "SOL Covered Call Vault",
    asset: "SOL",
    description:
      "Deposit SOL, automatically write weekly covered calls. Earn premium income while holding.",
    estimatedAPY: "18–32%",
    tvl: "$120K",
    status: "coming_soon",
    color: "from-purple-500/10 to-cyan-500/10 border-purple-500/20",
    tag: "text-purple-400",
  },
  {
    name: "BTC Cash-Secured Put Vault",
    asset: "BTC",
    description:
      "Deposit USDC, write cash-secured puts on BTC. Get paid to buy BTC at lower prices.",
    estimatedAPY: "12–20%",
    tvl: "$240K",
    status: "coming_soon",
    color: "from-orange-500/10 to-yellow-500/10 border-orange-500/20",
    tag: "text-orange-400",
  },
  {
    name: "ETH Straddle Vault",
    asset: "ETH",
    description:
      "Write straddles on ETH, profit from low-volatility periods. Balanced risk/reward.",
    estimatedAPY: "22–40%",
    tvl: "$80K",
    status: "coming_soon",
    color: "from-blue-500/10 to-indigo-500/10 border-blue-500/20",
    tag: "text-blue-400",
  },
];

const HOW_IT_WORKS = [
  {
    icon: Shield,
    title: "Deposit Collateral",
    description:
      "Deposit your SOL or USDC into the vault smart contract. Funds are non-custodial.",
  },
  {
    icon: TrendingUp,
    title: "Options Auto-Written",
    description:
      "Each Friday, the vault automatically writes covered call options at optimal strikes.",
  },
  {
    icon: Percent,
    title: "Earn Premium Income",
    description:
      "Collected premiums are distributed to vault depositors weekly as yield.",
  },
];

export default function VaultsPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="text-center mb-14">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-yellow-500/10 border border-yellow-500/20 rounded-full text-yellow-400 text-xs font-medium mb-6">
          <Lock className="w-3.5 h-3.5" />
          Phase 2 – Coming Soon
        </div>
        <h1 className="text-5xl font-extrabold text-white mb-4">
          Options Yield Vaults
        </h1>
        <p className="text-xl text-gray-400 max-w-2xl mx-auto">
          Put your crypto to work. Write covered calls and cash-secured puts
          automatically to earn consistent premium income.
        </p>
      </div>

      {/* How it works */}
      <section className="mb-14">
        <h2 className="text-xl font-bold text-gray-200 text-center mb-8">
          How Vaults Work
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {HOW_IT_WORKS.map((step, i) => (
            <div
              key={step.title}
              className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-center relative"
            >
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-7 h-7 bg-gray-800 border border-gray-700 rounded-full flex items-center justify-center text-xs font-bold text-gray-400">
                {i + 1}
              </div>
              <div className="inline-flex p-3 bg-blue-500/10 rounded-xl mb-4 mt-2">
                <step.icon className="w-5 h-5 text-blue-400" />
              </div>
              <h3 className="font-semibold text-gray-100 mb-2">{step.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Vault cards */}
      <section className="mb-14">
        <h2 className="text-xl font-bold text-gray-200 mb-6">Available Vaults</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {VAULT_PREVIEWS.map((vault) => (
            <div
              key={vault.name}
              className={`bg-gradient-to-br ${vault.color} border rounded-2xl p-6 relative overflow-hidden`}
            >
              {/* Coming soon overlay */}
              <div className="absolute inset-0 backdrop-blur-[1px] flex items-center justify-center z-10">
                <div className="bg-gray-900/80 border border-gray-700 px-5 py-2.5 rounded-xl flex items-center gap-2">
                  <Lock className="w-4 h-4 text-yellow-400" />
                  <span className="text-yellow-400 font-semibold text-sm">
                    Coming Soon
                  </span>
                </div>
              </div>

              {/* Card content (blurred behind overlay) */}
              <div className="select-none">
                <div className={`text-xs font-bold mb-1 ${vault.tag}`}>
                  {vault.asset}
                </div>
                <h3 className="font-bold text-white text-lg mb-2">
                  {vault.name}
                </h3>
                <p className="text-sm text-gray-400 mb-5 leading-relaxed">
                  {vault.description}
                </p>
                <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10">
                  <div>
                    <div className="text-xs text-gray-500 mb-1">Est. APY</div>
                    <div className="font-bold text-green-400">
                      {vault.estimatedAPY}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-500 mb-1">Target TVL</div>
                    <div className="font-bold text-gray-200">{vault.tvl}</div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Notify CTA */}
      <section className="bg-gray-900 border border-gray-800 rounded-2xl p-8 text-center">
        <h3 className="text-2xl font-bold text-white mb-3">
          Get Notified When Vaults Launch
        </h3>
        <p className="text-gray-400 mb-6 max-w-md mx-auto">
          Be the first to deposit and earn boosted APY rewards during the
          launch period.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-sm mx-auto">
          <input
            type="email"
            placeholder="your@email.com"
            className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition-colors text-sm"
          />
          <button className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl transition-all text-sm whitespace-nowrap">
            Notify Me
          </button>
        </div>
      </section>
    </div>
  );
}
