-- MIST.one central account (separate service scope)
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_service_check;
ALTER TABLE users ADD CONSTRAINT users_service_check CHECK (service IN ('miston', 'vidist', 'mist'));

CREATE TABLE IF NOT EXISTS mist_account_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('register')),
  email_code_hash TEXT NOT NULL,
  sms_code_hash TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mist_account_codes_email ON mist_account_codes(email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mist_account_codes_phone ON mist_account_codes(phone_number, created_at DESC);
