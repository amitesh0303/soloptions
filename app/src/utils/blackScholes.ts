/**
 * Black-Scholes option pricing model (client-side)
 */

function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.sqrt(2);

  const t = 1.0 / (1.0 + p * absX);
  const y =
    1.0 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);

  return 0.5 * (1.0 + sign * y);
}

function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

export interface BSInputs {
  S: number; // spot price
  K: number; // strike price
  T: number; // time to expiry in years
  r: number; // risk-free rate (e.g. 0.05 = 5%)
  sigma: number; // implied volatility (e.g. 0.8 = 80%)
}

export interface BSOutput {
  call: number;
  put: number;
  d1: number;
  d2: number;
  greeks: {
    callDelta: number;
    putDelta: number;
    gamma: number;
    callTheta: number;
    putTheta: number;
    vega: number;
    callRho: number;
    putRho: number;
  };
}

export function blackScholes(inputs: BSInputs): BSOutput {
  const { S, K, T, r, sigma } = inputs;

  if (T <= 0) {
    const intrinsicCall = Math.max(S - K, 0);
    const intrinsicPut = Math.max(K - S, 0);
    return {
      call: intrinsicCall,
      put: intrinsicPut,
      d1: 0,
      d2: 0,
      greeks: {
        callDelta: S > K ? 1 : 0,
        putDelta: S > K ? 0 : -1,
        gamma: 0,
        callTheta: 0,
        putTheta: 0,
        vega: 0,
        callRho: 0,
        putRho: 0,
      },
    };
  }

  const d1 =
    (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) /
    (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);

  const call = S * normalCDF(d1) - K * Math.exp(-r * T) * normalCDF(d2);
  const put = K * Math.exp(-r * T) * normalCDF(-d2) - S * normalCDF(-d1);

  const gamma = normalPDF(d1) / (S * sigma * Math.sqrt(T));
  const vega = (S * normalPDF(d1) * Math.sqrt(T)) / 100; // per 1% IV move

  const callTheta =
    (-(S * normalPDF(d1) * sigma) / (2 * Math.sqrt(T)) -
      r * K * Math.exp(-r * T) * normalCDF(d2)) /
    365;
  const putTheta =
    (-(S * normalPDF(d1) * sigma) / (2 * Math.sqrt(T)) +
      r * K * Math.exp(-r * T) * normalCDF(-d2)) /
    365;

  return {
    call,
    put,
    d1,
    d2,
    greeks: {
      callDelta: normalCDF(d1),
      putDelta: normalCDF(d1) - 1,
      gamma,
      callTheta,
      putTheta,
      vega,
      callRho: (K * T * Math.exp(-r * T) * normalCDF(d2)) / 100,
      putRho: (-K * T * Math.exp(-r * T) * normalCDF(-d2)) / 100,
    },
  };
}

export function impliedVolatility(
  marketPrice: number,
  inputs: Omit<BSInputs, "sigma">,
  optionType: "call" | "put",
  tolerance = 1e-5,
  maxIterations = 100
): number {
  let sigma = 0.5;

  for (let i = 0; i < maxIterations; i++) {
    const result = blackScholes({ ...inputs, sigma });
    const price = optionType === "call" ? result.call : result.put;
    const vega = result.greeks.vega * 100;

    const diff = price - marketPrice;
    if (Math.abs(diff) < tolerance) break;
    if (vega < 1e-10) break;

    sigma -= diff / vega;
    sigma = Math.max(0.001, Math.min(sigma, 10));
  }

  return sigma;
}

export function calculatePayoff(
  spotAtExpiry: number,
  strike: number,
  type: "CALL" | "PUT",
  premium: number,
  size: number,
  position: "long" | "short" = "long"
): number {
  let intrinsic = 0;
  if (type === "CALL") {
    intrinsic = Math.max(spotAtExpiry - strike, 0);
  } else {
    intrinsic = Math.max(strike - spotAtExpiry, 0);
  }

  const grossPayoff = intrinsic * size;
  const netPayoff =
    position === "long"
      ? grossPayoff - premium * size
      : premium * size - grossPayoff;

  return netPayoff;
}
