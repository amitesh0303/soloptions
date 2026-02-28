# SolOptions

**Decentralized options trading on Solana** — leverage without liquidation, capped downside risk, powered by Black-Scholes pricing and Pyth oracles.

![Landing Page](https://github.com/user-attachments/assets/c12d28a8-59fb-41d4-baa5-0026fd8a9897)

## Overview

SolOptions is a full-stack decentralized options platform built on Solana, enabling leveraged bets on crypto price movements (SOL, BTC, ETH) with capped downside risk.

- **Smart Contracts**: Anchor 0.30.x programs — on-chain option markets and positions
- **Backend**: Node.js Express API + PostgreSQL indexer with Black-Scholes pricing engine
- **Frontend**: Next.js 14, TypeScript, TailwindCSS with real-time options chain UI

## Screenshots

| Trade Page | Trade Panel |
|---|---|
| ![Trade](https://github.com/user-attachments/assets/0a016ff8-9a24-465a-a2df-61a80c3d19d0) | ![Trade Panel](https://github.com/user-attachments/assets/7d3cd7a9-b8b5-4c22-874d-751e691767dc) |

## Project Structure

```
soloptions/
├── programs/soloptions/   # Anchor smart contracts (Rust)
├── tests/                 # TypeScript contract tests
├── backend/               # Node.js indexer & REST API
│   └── src/
│       ├── routes/        # markets, chain, positions, quote
│       ├── services/      # Black-Scholes, settlement cron
│       ├── db/            # PostgreSQL schema + client
│       └── indexer/       # Solana event subscriber
├── app/                   # Next.js 14 frontend
│   └── src/
│       ├── app/           # Pages: /, /markets, /trade, /portfolio, /vaults
│       ├── components/    # OptionsChain, PayoffChart, GreeksDisplay, etc.
│       ├── hooks/         # useOptionsChain, usePositions, useQuote
│       └── utils/         # Black-Scholes, formatters
├── Anchor.toml
└── Cargo.toml
```

## Features

### MVP (implemented)
- ✅ Call/Put options on SOL, BTC, ETH
- ✅ Weekly and monthly expirations
- ✅ Black-Scholes AMM pricing
- ✅ Buy options (long only)
- ✅ Auto-exercise ITM options
- ✅ On-chain settlement

### Phase 2 (UI preview)
- 🔜 Write options (earn premium)
- 🔜 Covered call vaults

## Smart Contracts

### Accounts
| Account | Seeds | Purpose |
|---|---|---|
| `OptionsMarket` | `[market, mint, strike, expiry, type]` | On-chain option series |
| `OptionPosition` | `[position, market, owner]` | Buyer/writer position |

### Instructions
| Instruction | Description |
|---|---|
| `create_market` | Create a new option series with collateral vault |
| `buy_option` | Pay premium, receive position |
| `write_option` | Lock collateral, earn premium |
| `exercise` | Exercise ITM option at/after expiry |
| `settle` | Auto-settle expired markets |

## Backend API

```
GET  /health                          # Health check
GET  /markets/:underlying             # Options for SOL/BTC/ETH
GET  /chain/:underlying/:expiry       # Options chain for expiry date
GET  /positions/:wallet               # User positions by wallet
POST /quote                           # Get Black-Scholes premium quote
```

### Quote Request
```json
{
  "underlying": "SOL",
  "strike": 180,
  "expiry": "2024-03-14T00:00:00Z",
  "optionType": "CALL",
  "size": 1,
  "currentPrice": 180,
  "volatility": 0.85
}
```

## Development

### Prerequisites
- Rust + Anchor CLI 0.30.x
- Node.js 18+
- PostgreSQL

### Smart Contracts
```bash
anchor build
anchor test
```

### Backend
```bash
cd backend
cp .env.example .env   # configure DATABASE_URL, SOLANA_RPC_URL
npm install
npm run dev
```

### Frontend
```bash
cd app
npm install
npm run dev   # http://localhost:3000
```

## Tech Stack

| Layer | Technology |
|---|---|
| Smart Contracts | Anchor 0.30.x, Rust |
| Pricing | Black-Scholes (on-chain + off-chain) |
| Oracle | Pyth Network (production) |
| Frontend | Next.js 14, TypeScript, TailwindCSS |
| Charts | Recharts |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL |
| Blockchain | Solana |

## Pricing Model

```
Premium = Black-Scholes(S, K, T, r, σ)
  S = Current price (Pyth oracle)
  K = Strike price
  T = Time to expiry (years)
  r = Risk-free rate (4%)
  σ = Implied volatility
```

## License

MIT
