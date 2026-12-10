-- Fresh FileForge database. Run once on an empty Neon database.
-- Existing local databases should keep using schema.sql and the migration files.

CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    firebase_uid TEXT UNIQUE NOT NULL,
    email TEXT NOT NULL,
    display_name TEXT,
    plan VARCHAR(20) NOT NULL DEFAULT 'free',
    plan_expires_at TIMESTAMPTZ,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jobs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    guest_id VARCHAR(64),
    ip VARCHAR(64),
    country VARCHAR(2),
    city VARCHAR(100),
    counted BOOLEAN NOT NULL DEFAULT TRUE,
    tool VARCHAR(50) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    output_name VARCHAR(255),
    stored_name VARCHAR(100),
    input_bytes BIGINT NOT NULL,
    output_bytes BIGINT,
    status VARCHAR(20) NOT NULL DEFAULT 'done',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT jobs_owner_check CHECK (user_id IS NOT NULL OR guest_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_jobs_user_created ON jobs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_guest ON jobs (guest_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_ip ON jobs (ip, created_at DESC);

CREATE TABLE IF NOT EXISTS payments (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tx_ref VARCHAR(100) UNIQUE NOT NULL,
    provider_transaction_id VARCHAR(50) UNIQUE,
    provider VARCHAR(20) NOT NULL DEFAULT 'paystack',
    billing_interval VARCHAR(10) NOT NULL CHECK (billing_interval IN ('month', 'year')),
    amount NUMERIC(12, 2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    paid_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON payments (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS blocks (
    id BIGSERIAL PRIMARY KEY,
    kind VARCHAR(10) NOT NULL CHECK (kind IN ('guest', 'ip')),
    value VARCHAR(64) NOT NULL,
    reason VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (kind, value)
);

CREATE TABLE IF NOT EXISTS admin_actions (
    id BIGSERIAL PRIMARY KEY,
    admin_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    target VARCHAR(255),
    detail TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
