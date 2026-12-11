-- Розділення акаунтів Miston та Vidist: окремі простори користувачів/сесій/кодів.

ALTER TABLE users ADD COLUMN IF NOT EXISTS service TEXT NOT NULL DEFAULT 'miston';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_service_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_service_check CHECK (service IN ('miston', 'vidist'));
  END IF;
END $$;

-- Унікальність у межах сервісу (а не глобально).
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_username_key;
CREATE UNIQUE INDEX IF NOT EXISTS users_service_email_uidx ON users (service, email);
CREATE UNIQUE INDEX IF NOT EXISTS users_service_username_uidx ON users (service, username);
-- Телефон унікальний лише коли вказаний (в межах сервісу).
CREATE UNIQUE INDEX IF NOT EXISTS users_service_phone_uidx ON users (service, phone_number) WHERE phone_number IS NOT NULL;

ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS service TEXT NOT NULL DEFAULT 'miston';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'refresh_tokens_service_check') THEN
    ALTER TABLE refresh_tokens ADD CONSTRAINT refresh_tokens_service_check CHECK (service IN ('miston', 'vidist'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS refresh_tokens_service_user_idx ON refresh_tokens (service, user_id);

ALTER TABLE login_challenges ADD COLUMN IF NOT EXISTS service TEXT NOT NULL DEFAULT 'miston';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'login_challenges_service_check') THEN
    ALTER TABLE login_challenges ADD CONSTRAINT login_challenges_service_check CHECK (service IN ('miston', 'vidist'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS login_challenges_service_user_idx ON login_challenges (service, user_id, consumed_at);

ALTER TABLE phone_verification_codes ADD COLUMN IF NOT EXISTS service TEXT NOT NULL DEFAULT 'miston';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'phone_verification_codes_service_check') THEN
    ALTER TABLE phone_verification_codes ADD CONSTRAINT phone_verification_codes_service_check CHECK (service IN ('miston', 'vidist'));
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS phone_verification_codes_service_user_idx ON phone_verification_codes (service, user_id, consumed_at);

-- Одноразові email-коди для Vidist (реєстрація/підтвердження).
CREATE TABLE IF NOT EXISTS email_verification_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service TEXT NOT NULL DEFAULT 'vidist' CHECK (service IN ('miston', 'vidist')),
  email CITEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_verification_codes_lookup_idx
  ON email_verification_codes (service, email, consumed_at, expires_at DESC);
