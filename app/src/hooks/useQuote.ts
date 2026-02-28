import { Quote, TradeParams, OptionType } from "@/types";
import { blackScholes } from "@/utils/blackScholes";

const SPOT_PRICES: Record<string, number> = {
  SOL: 180,
  BTC: 67000,
  ETH: 3500,
};

const IV_BASE: Record<string, number> = {
  SOL: 0.85,
  BTC: 0.65,
  ETH: 0.75,
};

export function getQuote(params: TradeParams): Quote {
  const spot = SPOT_PRICES[params.asset] ?? 100;
  const iv = IV_BASE[params.asset] ?? 0.75;
  const now = new Date();
  const T = Math.max(
    (params.expiry.getTime() - now.getTime()) / (365 * 24 * 3600 * 1000),
    0.001
  );

  const bs = blackScholes({ S: spot, K: params.strike, T, r: 0.05, sigma: iv });

  const isCall = params.type === "CALL";
  const premium = isCall ? bs.call : bs.put;
  const delta = isCall ? bs.greeks.callDelta : bs.greeks.putDelta;
  const theta = isCall ? bs.greeks.callTheta : bs.greeks.putTheta;

  const breakeven = isCall
    ? params.strike + premium
    : params.strike - premium;

  return {
    premium,
    greeks: {
      delta,
      gamma: bs.greeks.gamma,
      theta,
      vega: bs.greeks.vega,
    },
    iv,
    breakeven,
  };
}
