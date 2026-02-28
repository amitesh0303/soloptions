import { Connection, PublicKey } from '@solana/web3.js';
import { AnchorProvider, Program, Idl, BorshCoder, EventParser } from '@coral-xyz/anchor';
import { query } from '../db/client';
import dotenv from 'dotenv';

dotenv.config();

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------

const SOLANA_RPC_URL = process.env.SOLANA_RPC_URL ?? 'http://127.0.0.1:8899';
const PROGRAM_ID_STR = process.env.PROGRAM_ID ?? 'So1optionsXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX';
const COMMITMENT = 'confirmed' as const;

// ---------------------------------------------------------------------------
// Minimal IDL stub — replace with the real generated IDL at build time
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const IDL: Idl = ((): any => {
  try {
    // Attempt to load the generated IDL produced by `anchor build`
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('../../target/idl/soloptions.json');
  } catch {
    // Fall back to a minimal stub so the indexer can start without a built IDL
    return {
      version: '0.1.0',
      name: 'soloptions',
      instructions: [],
      events: [
        {
          name: 'OptionCreated',
          fields: [
            { name: 'optionId', type: 'publicKey', index: false },
            { name: 'underlying', type: 'string', index: false },
            { name: 'strike', type: 'u64', index: false },
            { name: 'expiry', type: 'i64', index: false },
            { name: 'optionType', type: 'u8', index: false },
            { name: 'contractSize', type: 'u64', index: false },
          ],
        },
        {
          name: 'PositionOpened',
          fields: [
            { name: 'positionId', type: 'publicKey', index: false },
            { name: 'wallet', type: 'publicKey', index: false },
            { name: 'marketId', type: 'publicKey', index: false },
            { name: 'size', type: 'u64', index: false },
            { name: 'premiumPaid', type: 'u64', index: false },
          ],
        },
        {
          name: 'OptionExercised',
          fields: [
            { name: 'positionId', type: 'publicKey', index: false },
            { name: 'wallet', type: 'publicKey', index: false },
          ],
        },
      ],
      accounts: [],
      errors: [],
    };
  }
})();

// ---------------------------------------------------------------------------
// Event types
// ---------------------------------------------------------------------------

interface OptionCreatedEvent {
  optionId: PublicKey;
  underlying: string;
  strike: bigint;
  expiry: bigint;
  optionType: number;
  contractSize: bigint;
}

interface PositionOpenedEvent {
  positionId: PublicKey;
  wallet: PublicKey;
  marketId: PublicKey;
  size: bigint;
  premiumPaid: bigint;
}

interface OptionExercisedEvent {
  positionId: PublicKey;
  wallet: PublicKey;
}

// ---------------------------------------------------------------------------
// DB upsert helpers
// ---------------------------------------------------------------------------

const LAMPORTS = 1_000_000_000n; // 1 SOL in lamports

async function upsertOption(event: OptionCreatedEvent): Promise<void> {
  const id = event.optionId.toBase58();
  const strike = (Number(event.strike) / Number(LAMPORTS)).toString();
  const expiry = new Date(Number(event.expiry) * 1000).toISOString();
  const type = event.optionType === 0 ? 'CALL' : 'PUT';
  const contractSize = (Number(event.contractSize) / Number(LAMPORTS)).toString();

  await query(
    `INSERT INTO options (id, underlying, strike, expiry, type, contract_size)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (id) DO UPDATE
       SET underlying = EXCLUDED.underlying,
           strike = EXCLUDED.strike,
           expiry = EXCLUDED.expiry,
           type = EXCLUDED.type,
           contract_size = EXCLUDED.contract_size`,
    [id, event.underlying.toUpperCase(), strike, expiry, type, contractSize]
  );

  console.log(`[Indexer] Upserted option ${id} (${type} ${event.underlying} @ ${strike})`);
}

async function upsertPosition(event: PositionOpenedEvent): Promise<void> {
  const id = event.positionId.toBase58();
  const wallet = event.wallet.toBase58();
  const marketId = event.marketId.toBase58();
  const size = (Number(event.size) / Number(LAMPORTS)).toString();
  const premiumPaid = (Number(event.premiumPaid) / Number(LAMPORTS)).toString();

  await query(
    `INSERT INTO positions (id, wallet, market_id, size, premium_paid)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (id) DO UPDATE
       SET size = EXCLUDED.size,
           premium_paid = EXCLUDED.premium_paid`,
    [id, wallet, marketId, size, premiumPaid]
  );

  console.log(`[Indexer] Upserted position ${id} for wallet ${wallet}`);
}

async function markExercised(event: OptionExercisedEvent): Promise<void> {
  const id = event.positionId.toBase58();
  await query(`UPDATE positions SET exercised = TRUE WHERE id = $1`, [id]);
  console.log(`[Indexer] Marked position ${id} as exercised`);
}

// ---------------------------------------------------------------------------
// Indexer
// ---------------------------------------------------------------------------

export async function startIndexer(): Promise<void> {
  const programId = new PublicKey(PROGRAM_ID_STR);
  const connection = new Connection(SOLANA_RPC_URL, COMMITMENT);

  console.log(`[Indexer] Connecting to ${SOLANA_RPC_URL}`);
  console.log(`[Indexer] Watching program ${PROGRAM_ID_STR}`);

  const coder = new BorshCoder(IDL);
  const eventParser = new EventParser(programId, coder);

  // Subscribe to all confirmed transactions that mention our program
  connection.onLogs(
    programId,
    async ({ logs, err, signature }) => {
      if (err) {
        console.error(`[Indexer] Transaction error (${signature}):`, err);
        return;
      }

      try {
        const events = eventParser.parseLogs(logs);
        for (const event of events) {
          switch (event.name) {
            case 'OptionCreated':
              await upsertOption(event.data as unknown as OptionCreatedEvent);
              break;
            case 'PositionOpened':
              await upsertPosition(event.data as unknown as PositionOpenedEvent);
              break;
            case 'OptionExercised':
              await markExercised(event.data as unknown as OptionExercisedEvent);
              break;
            default:
              console.log(`[Indexer] Unknown event: ${event.name}`);
          }
        }
      } catch (parseErr) {
        console.error(`[Indexer] Failed to parse logs for ${signature}:`, parseErr);
      }
    },
    COMMITMENT
  );

  console.log('[Indexer] Listening for program events…');
}

// Allow running the indexer as a standalone process
if (require.main === module) {
  // DATABASE_URL is validated by the db/client module on import
  startIndexer().catch((err) => {
    console.error('[Indexer] Fatal error:', err);
    process.exit(1);
  });
}
