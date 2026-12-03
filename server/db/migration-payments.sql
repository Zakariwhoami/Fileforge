-- Run once. Payment records for Premium.
CREATE TABLE IF NOT EXISTS payments (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tx_ref VARCHAR(100) UNIQUE NOT NULL,
    provider_transaction_id VARCHAR(50) UNIQUE,
    provider VARCHAR(20) NOT NULL DEFAULT 'paystack',
    billing_interval VARCHAR(10) NOT NULL CHECK (billing_interval IN ('month', 'year')),
    amount NUMERIC(12, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending, paid or failed
    created_at TIMESTAMPTZ DEFAULT NOW(),
    paid_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON payments (user_id, created_at DESC);
