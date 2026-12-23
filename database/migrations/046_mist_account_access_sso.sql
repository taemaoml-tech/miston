ALTER TABLE users
  ADD COLUMN IF NOT EXISTS birth_year SMALLINT,
  ADD COLUMN IF NOT EXISTS mist_account_type TEXT NOT NULL DEFAULT 'personal';

ALTER TABLE mist_account_codes DROP CONSTRAINT IF EXISTS mist_account_codes_purpose_check;
ALTER TABLE mist_account_codes ADD CONSTRAINT mist_account_codes_purpose_check CHECK (purpose IN ('register', 'password_reset'));

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_mist_account_type_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_mist_account_type_check
      CHECK (mist_account_type IN ('personal', 'work', 'education'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS mist_account_app_access (
  account_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL CHECK (app_id IN ('miston', 'vidist', 'mist2026', 'write', 'grid', 'present')),
  enabled BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (account_user_id, app_id)
);

CREATE TABLE IF NOT EXISTS mist_account_links (
  account_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  service TEXT NOT NULL CHECK (service IN ('miston', 'vidist')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (account_user_id, service),
  UNIQUE (account_user_id, service_user_id)
);

CREATE TABLE IF NOT EXISTS mist_account_sso_codes (
  code_hash TEXT PRIMARY KEY,
  account_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service TEXT NOT NULL CHECK (service IN ('miston', 'vidist', 'mist')),
  redirect_uri TEXT NOT NULL,
  code_challenge TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mist_account_sso_codes_expiry_idx ON mist_account_sso_codes(expires_at);

CREATE TABLE IF NOT EXISTS mist_account_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_type TEXT NOT NULL CHECK (account_type IN ('work', 'education')),
  name VARCHAR(180) NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  document_url TEXT,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'rejected')),
  review_note TEXT NOT NULL DEFAULT '',
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mist_account_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL CHECK (plan IN ('monthly', 'yearly', 'organization')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'organization', 'payment')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mist_account_subscriptions_user_idx ON mist_account_subscriptions(user_id, ends_at DESC);

CREATE TABLE IF NOT EXISTS mist_account_audit (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  target_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mist_account_audit_created_idx ON mist_account_audit(created_at DESC);

CREATE OR REPLACE FUNCTION mist_account_seed_access() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.service = 'mist' THEN
    INSERT INTO mist_account_app_access (account_user_id, app_id)
    VALUES (NEW.id, 'miston'), (NEW.id, 'vidist'), (NEW.id, 'mist2026'), (NEW.id, 'write'), (NEW.id, 'grid'), (NEW.id, 'present')
    ON CONFLICT (account_user_id, app_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS mist_account_seed_access_trigger ON users;
CREATE TRIGGER mist_account_seed_access_trigger AFTER INSERT ON users
  FOR EACH ROW EXECUTE FUNCTION mist_account_seed_access();

INSERT INTO mist_account_app_access (account_user_id, app_id)
SELECT id, app_id
FROM users CROSS JOIN (VALUES ('miston'), ('vidist'), ('mist2026'), ('write'), ('grid'), ('present')) AS apps(app_id)
WHERE service = 'mist'
ON CONFLICT (account_user_id, app_id) DO NOTHING;
