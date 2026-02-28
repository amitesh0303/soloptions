import { Router, Request, Response, NextFunction } from 'express';
import { query } from '../db/client';

const router = Router();

interface Position {
  id: string;
  wallet: string;
  market_id: string;
  size: string;
  premium_paid: string;
  exercised: boolean;
  created_at: Date;
  // Joined fields from options
  underlying: string;
  strike: string;
  expiry: Date;
  type: string;
  contract_size: string;
  settled: boolean;
}

/**
 * GET /positions/:wallet
 * Returns all positions for a given wallet address, joined with option details.
 */
router.get(
  '/:wallet',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { wallet } = req.params;

      // Basic base-58 wallet address sanity check (32–44 alphanumeric chars)
      if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(wallet)) {
        res.status(400).json({ error: 'Invalid wallet address' });
        return;
      }

      const positions = await query<Position>(
        `SELECT
           p.id, p.wallet, p.market_id, p.size, p.premium_paid, p.exercised, p.created_at,
           o.underlying, o.strike, o.expiry, o.type, o.contract_size, o.settled
         FROM positions p
         JOIN options o ON o.id = p.market_id
         WHERE p.wallet = $1
         ORDER BY p.created_at DESC`,
        [wallet]
      );

      res.json({ wallet, count: positions.length, positions });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
