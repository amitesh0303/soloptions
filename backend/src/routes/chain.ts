import { Router, Request, Response, NextFunction } from 'express';
import { query } from '../db/client';

const router = Router();

interface Option {
  id: string;
  underlying: string;
  strike: string;
  expiry: Date;
  type: string;
  contract_size: string;
  settled: boolean;
  created_at: Date;
}

/**
 * GET /chain/:underlying/:expiry
 * Returns the options chain — all strikes for a given underlying and expiry date.
 * The :expiry param is an ISO 8601 date string (e.g. 2025-01-17T00:00:00Z).
 */
router.get(
  '/:underlying/:expiry',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { underlying, expiry } = req.params;
      const upperUnderlying = underlying.toUpperCase();

      const expiryDate = new Date(expiry);
      if (isNaN(expiryDate.getTime())) {
        res.status(400).json({ error: 'Invalid expiry date — use ISO 8601 format' });
        return;
      }

      // Match all options whose expiry falls on the same UTC calendar day
      const options = await query<Option>(
        `SELECT id, underlying, strike, expiry, type, contract_size, settled, created_at
         FROM options
         WHERE underlying = $1
           AND DATE_TRUNC('day', expiry AT TIME ZONE 'UTC') = DATE_TRUNC('day', $2::timestamptz AT TIME ZONE 'UTC')
         ORDER BY strike ASC, type ASC`,
        [upperUnderlying, expiryDate]
      );

      res.json({
        underlying: upperUnderlying,
        expiry: expiryDate.toISOString(),
        count: options.length,
        chain: options,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
