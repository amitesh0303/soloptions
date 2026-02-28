import { Router, Request, Response, NextFunction } from 'express';
import { calculatePremium, blackScholes, OptionType } from '../services/blackScholes';

const router = Router();

interface QuoteRequestBody {
  underlying: string;
  strike: number;
  expiry: string;
  optionType: OptionType;
  size: number;
  currentPrice: number;
  volatility: number;
  riskFreeRate?: number;
}

/**
 * POST /quote
 * Returns a Black-Scholes premium estimate for an option.
 *
 * Body: { underlying, strike, expiry, optionType, size, currentPrice, volatility, riskFreeRate? }
 */
router.post(
  '/',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const {
        underlying,
        strike,
        expiry,
        optionType,
        size,
        currentPrice,
        volatility,
        riskFreeRate = 0.05,
      }: QuoteRequestBody = req.body;

      // --- Validation ---
      const missing: string[] = [];
      if (!underlying) missing.push('underlying');
      if (strike == null) missing.push('strike');
      if (!expiry) missing.push('expiry');
      if (!optionType) missing.push('optionType');
      if (size == null) missing.push('size');
      if (currentPrice == null) missing.push('currentPrice');
      if (volatility == null) missing.push('volatility');

      if (missing.length > 0) {
        res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
        return;
      }

      if (!['CALL', 'PUT'].includes(optionType)) {
        res.status(400).json({ error: 'optionType must be CALL or PUT' });
        return;
      }

      const expiryDate = new Date(expiry);
      if (isNaN(expiryDate.getTime())) {
        res.status(400).json({ error: 'Invalid expiry date — use ISO 8601 format' });
        return;
      }

      const now = new Date();
      const T = (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 365);
      if (T <= 0) {
        res.status(400).json({ error: 'Expiry must be in the future' });
        return;
      }

      if (currentPrice <= 0 || strike <= 0 || volatility <= 0 || size <= 0) {
        res.status(400).json({
          error: 'currentPrice, strike, volatility and size must be positive',
        });
        return;
      }

      // --- Pricing ---
      const unitPremium = calculatePremium(currentPrice, strike, T, riskFreeRate, volatility, optionType);
      const totalPremium = unitPremium * size;
      const { call, put } = blackScholes(currentPrice, strike, T, riskFreeRate, volatility);

      res.json({
        underlying: underlying.toUpperCase(),
        strike,
        expiry: expiryDate.toISOString(),
        optionType,
        size,
        timeToExpiryYears: parseFloat(T.toFixed(6)),
        unitPremium: parseFloat(unitPremium.toFixed(6)),
        totalPremium: parseFloat(totalPremium.toFixed(6)),
        callPremium: parseFloat(call.toFixed(6)),
        putPremium: parseFloat(put.toFixed(6)),
        inputs: {
          currentPrice,
          strike,
          volatility,
          riskFreeRate,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
