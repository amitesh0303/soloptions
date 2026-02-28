export type OptionType = "CALL" | "PUT";
export type OptionStatus = "ACTIVE" | "EXPIRED" | "EXERCISED" | "SETTLED";

export interface OptionContract {
  id: string;
  asset: string;
  strike: number;
  expiry: Date;
  type: OptionType;
  bid: number;
  ask: number;
  iv: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  volume: number;
  openInterest: number;
}

export interface Position {
  id: string;
  asset: string;
  type: OptionType;
  strike: number;
  expiry: Date;
  size: number;
  premiumPaid: number;
  currentValue: number;
  pnl: number;
  pnlPercent: number;
  status: OptionStatus;
}

export interface AssetMarket {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume24h: number;
  activeMarkets: number;
}

export interface Greeks {
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho?: number;
}

export interface Quote {
  premium: number;
  greeks: Greeks;
  iv: number;
  breakeven: number;
}

export interface TradeParams {
  asset: string;
  strike: number;
  expiry: Date;
  type: OptionType;
  size: number;
}
