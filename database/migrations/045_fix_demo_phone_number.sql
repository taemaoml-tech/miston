UPDATE users AS demo
SET phone_number = '+1111111111',
    phone_verified_at = COALESCE(demo.phone_verified_at, now())
WHERE demo.id = '00000000-0000-4000-8000-000000000044'
  AND demo.service = 'miston'
  AND NOT EXISTS (
    SELECT 1 FROM users AS other
    WHERE other.service = 'miston'
      AND other.phone_number = '+1111111111'
      AND other.id <> demo.id
  );
