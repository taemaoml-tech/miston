-- Shared public demo account. Its phone is reserved for the demo login flow.
INSERT INTO users (
  id, email, username, display_name, password_hash, role, mist_id,
  service, phone_number, phone_verified_at
)
VALUES (
  '00000000-0000-4000-8000-000000000044',
  'miston-demo@phone.miston.local',
  'miston_demo',
  'Miston Demo',
  '!demo-login-only',
  'user',
  'miston_demo@mist.id',
  'miston',
  '+1111111111',
  now()
)
ON CONFLICT (service, phone_number) WHERE phone_number IS NOT NULL DO NOTHING;

INSERT INTO user_wallets (user_id)
SELECT id FROM users WHERE id = '00000000-0000-4000-8000-000000000044'
ON CONFLICT DO NOTHING;
