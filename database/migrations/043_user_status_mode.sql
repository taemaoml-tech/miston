-- Режим статусу користувача (видимість/стан)
ALTER TABLE users ADD COLUMN IF NOT EXISTS status_mode TEXT NOT NULL DEFAULT 'online';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_status_mode_check') THEN
    ALTER TABLE users ADD CONSTRAINT users_status_mode_check CHECK (status_mode IN ('online', 'dnd', 'offline'));
  END IF;
END $$;
