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
 * GET /markets/:underlying
 * Returns all non-settled options for a given underlying (SOL, BTC, ETH).
 */
router.get(
  '/:underlying',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { underlying } = req.params;
      const upperUnderlying = underlying.toUpperCase();

      const options = await query<Option>(
        `SELECT id, underlying, strike, expiry, type, contract_size, settled, created_at
         FROM options
         WHERE underlying = $1 AND settled = FALSE
         ORDER BY expiry ASC, strike ASC`,
        [upperUnderlying]
      );

      res.json({ underlying: upperUnderlying, count: options.length, options });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
