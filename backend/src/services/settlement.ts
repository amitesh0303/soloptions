import cron from 'node-cron';
import { query } from '../db/client';

interface ExpiredOption {
  id: string;
  underlying: string;
  strike: string;
  expiry: Date;
  type: string;
}

async function settleExpiredOptions(): Promise<void> {
  const now = new Date();

  const expired = await query<ExpiredOption>(
    `SELECT id, underlying, strike, expiry, type
     FROM options
     WHERE expiry <= $1 AND settled = FALSE`,
    [now]
  );

  if (expired.length === 0) {
    return;
  }

  const ids = expired.map((o) => o.id);

  await query(
    `UPDATE options SET settled = TRUE WHERE id = ANY($1::varchar[])`,
    [ids]
  );

  for (const option of expired) {
    console.log(
      `[Settlement] Settled ${option.type} option ${option.id} — ` +
      `${option.underlying} @ ${option.strike} expired ${option.expiry.toISOString()}`
    );
  }

  console.log(`[Settlement] Settled ${expired.length} option(s) at ${now.toISOString()}`);
}

/** Start the settlement cron job (runs every minute). */
export function startSettlementCron(): void {
  cron.schedule('* * * * *', async () => {
    try {
      await settleExpiredOptions();
    } catch (err) {
      console.error('[Settlement] Error during settlement run:', err);
    }
  });

  console.log('[Settlement] Cron job started — checking for expired options every minute');
}
