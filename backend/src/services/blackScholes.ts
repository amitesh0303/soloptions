/**
 * Black-Scholes option pricing model.
 *
 * Reference: https://en.wikipedia.org/wiki/Black%E2%80%93Scholes_model
 */

export type OptionType = 'CALL' | 'PUT';

export interface BSResult {
  call: number;
  put: number;
}

/**
 * Rational approximation of the standard normal CDF (Abramowitz & Stegun 26.2.17).
 * Max error: |ε(x)| ≤ 7.5×10⁻⁸
 */
export function normalCDF(x: number): number {
  if (x < -8) return 0;
  if (x > 8) return 1;

  const a1 =  0.254829592;
  const a2 = -0.284496736;
  const a3 =  1.421413741;
  const a4 = -1.453152027;
  const a5 =  1.061405429;
  const p  =  0.3275911;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const poly = t * (a1 + t * (a2 + t * (a3 + t * (a4 + t * a5))));
  const cdf = 1.0 - poly * Math.exp(-absX * absX / 2) / Math.sqrt(2 * Math.PI);

  return 0.5 * (1.0 + sign * (2 * cdf - 1));
}

/**
 * Compute Black-Scholes call and put premiums.
 *
 * @param S     Current underlying price
 * @param K     Strike price
 * @param T     Time to expiry in years (must be > 0)
 * @param r     Risk-free interest rate (annualised, e.g. 0.05 = 5%)
 * @param sigma Implied volatility (annualised, e.g. 0.8 = 80%)
 * @returns     BSResult containing both call and put premiums
 */
export function blackScholes(S: number, K: number, T: number, r: number, sigma: number): BSResult {
  if (S <= 0 || K <= 0 || T <= 0 || sigma <= 0) {
    throw new Error('S, K, T and sigma must all be positive');
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;

  const call = S * normalCDF(d1) - K * Math.exp(-r * T) * normalCDF(d2);
  const put  = K * Math.exp(-r * T) * normalCDF(-d2) - S * normalCDF(-d1);

  return { call, put };
}

/**
 * Convenience wrapper that returns the premium for a single option type.
 *
 * @param S           Current underlying price
 * @param K           Strike price
 * @param T           Time to expiry in years
 * @param r           Risk-free rate (annualised)
 * @param sigma       Implied volatility (annualised)
 * @param optionType  'CALL' or 'PUT'
 */
export function calculatePremium(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number,
  optionType: OptionType
): number {
  const { call, put } = blackScholes(S, K, T, r, sigma);
  return optionType === 'CALL' ? call : put;
}
