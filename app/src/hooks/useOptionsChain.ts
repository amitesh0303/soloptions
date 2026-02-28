import { OptionContract } from "@/types";
import { addDays, addWeeks } from "date-fns";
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

function getStrikeStep(spot: number): number {
  if (spot < 500) return Math.round(spot * 0.05) || 5;
  if (spot < 5000) return Math.round(spot / 10) * 10;
  return Math.round(spot / 100) * 100;
}

function generateStrikes(spot: number): number[] {
  const step = getStrikeStep(spot);
  const base = Math.round(spot / step) * step;
  return [
    base - step * 3,
    base - step * 2,
    base - step,
    base,
    base + step,
    base + step * 2,
    base + step * 3,
  ].filter((s) => s > 0);
}

export function generateMockOptionsChain(
  asset: string,
  expiry: Date
): OptionContract[] {
  const spot = SPOT_PRICES[asset] ?? 100;
  const iv = IV_BASE[asset] ?? 0.75;
  const strikes = generateStrikes(spot);
  const now = new Date();
  const T = Math.max((expiry.getTime() - now.getTime()) / (365 * 24 * 3600 * 1000), 0.001);

  const contracts: OptionContract[] = [];

  for (const strike of strikes) {
    for (const type of ["CALL", "PUT"] as const) {
      const ivJitter = iv + (Math.random() - 0.5) * 0.1;
      const bs = blackScholes({ S: spot, K: strike, T, r: 0.05, sigma: ivJitter });
      const mid = type === "CALL" ? bs.call : bs.put;
      const spread = Math.max(mid * 0.05, 0.01);

      const delta = type === "CALL" ? bs.greeks.callDelta : bs.greeks.putDelta;

      contracts.push({
        id: `${asset}-${strike}-${type}-${expiry.toISOString()}`,
        asset,
        strike,
        expiry,
        type,
        bid: Math.max(mid - spread, 0.01),
        ask: mid + spread,
        iv: ivJitter,
        delta,
        gamma: bs.greeks.gamma,
        theta: type === "CALL" ? bs.greeks.callTheta : bs.greeks.putTheta,
        vega: bs.greeks.vega,
        volume: Math.floor(Math.random() * 5000),
        openInterest: Math.floor(Math.random() * 20000),
      });
    }
  }

  return contracts;
}

export function getMockExpiries(asset: string): Date[] {
  const now = new Date();
  return [
    addDays(now, 7),
    addDays(now, 14),
    addWeeks(now, 4),
    addWeeks(now, 8),
    addWeeks(now, 13),
  ];
}

export function getSpotPrice(asset: string): number {
  return SPOT_PRICES[asset] ?? 100;
}
