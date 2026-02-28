-- SolOptions PostgreSQL Schema

CREATE TABLE options (
    id VARCHAR(44) PRIMARY KEY,
    underlying VARCHAR(10) NOT NULL,
    strike NUMERIC NOT NULL,
    expiry TIMESTAMP NOT NULL,
    type VARCHAR(4) NOT NULL CHECK (type IN ('CALL', 'PUT')),
    contract_size NUMERIC DEFAULT 1,
    settled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE positions (
    id VARCHAR(44) PRIMARY KEY,
    wallet VARCHAR(44) NOT NULL,
    market_id VARCHAR(44) NOT NULL REFERENCES options(id),
    size NUMERIC NOT NULL,
    premium_paid NUMERIC NOT NULL,
    exercised BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_positions_wallet ON positions(wallet);
CREATE INDEX idx_options_underlying ON options(underlying);
CREATE INDEX idx_options_expiry ON options(expiry);
