import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

// Validate required environment variables early
const requiredEnv = ['DATABASE_URL'];
const missing = requiredEnv.filter((v) => !process.env[v]);
if (missing.length > 0) {
  console.error(`[Server] Missing required environment variables: ${missing.join(', ')}`);
  process.exit(1);
}

import marketsRouter from './routes/markets';
import chainRouter from './routes/chain';
import positionsRouter from './routes/positions';
import quoteRouter from './routes/quote';
import { startSettlementCron } from './services/settlement';
import { pool } from './db/client';

const app = express();
const PORT = parseInt(process.env.PORT ?? '3001', 10);

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------

app.use(cors());
app.use(express.json());

// Request logger (dev-friendly, no extra deps)
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/markets', marketsRouter);
app.use('/chain', chainRouter);
app.use('/positions', positionsRouter);
app.use('/quote', quoteRouter);

// ---------------------------------------------------------------------------
// 404 handler
// ---------------------------------------------------------------------------

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

// ---------------------------------------------------------------------------
// Global error handler
// ---------------------------------------------------------------------------

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Server] Unhandled error:', err);

  if (res.headersSent) return;

  const message =
    process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err instanceof Error
      ? err.message
      : String(err);

  res.status(500).json({ error: message });
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  // Verify DB connectivity before accepting traffic
  await pool.query('SELECT 1');
  console.log('[Server] Database connection verified');

  startSettlementCron();

  app.listen(PORT, () => {
    console.log(`[Server] SolOptions backend listening on port ${PORT}`);
  });
}

main().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
