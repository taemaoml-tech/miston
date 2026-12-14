import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool';
import { config } from '../config/env';
import { asyncHandler } from '../utils/http';
import { AppError } from '../utils/errors';
import { normalizePhone } from '../utils/phone';
import { password } from '../utils/validation';
import { createRefreshToken, hashRefreshToken, signAccessToken } from '../utils/tokens';
import { serializeUser } from '../utils/serializers';
import { sendSms, smsConfigured } from '../services/sms';
import { verifyFirebasePhoneToken } from '../services/googleAuth';
import { sendEmail, emailConfigured } from '../services/email';
import { sendBotMessage } from '../services/bot';
import { isUserOnline } from '../sockets/presence';

const router = Router();

const vidistContinueSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});
const vidistVerifySchema = z.object({
  email: z.string().trim().email().max(254),
  code: z.string().trim().regex(/^\d{6}$/),
  password: password,
  displayName: z.string().trim().min(1).max(80).optional(),
  username: z.string().trim().regex(/^[A-Za-z0-9_]{3,30}$/).optional(),
});
const mistonPhoneStartSchema = z.object({ phone: z.string().trim().min(5).max(30) });
const mistonPhoneConfirmSchema = z.object({
  phone: z.string().trim().min(5).max(30),
  code: z.string().trim().regex(/^\d{6}$/),
  displayName: z.string().trim().min(1).max(80).optional(),
  username: z.string().trim().regex(/^[A-Za-z0-9_]{3,30}$/).optional(),
});
const MISTON_DEMO_PHONE = '+1111111111';
const MISTON_DEMO_USER_ID = '00000000-0000-4000-8000-000000000044';

function codeHash(scope: string, value: string, code: string): string {
  return crypto.createHmac('sha256', config.JWT_SECRET).update(`${scope}:${value}:${code}`).digest('hex');
}
function newCode6(): string { return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0'); }

function authPayload(user: Record<string, unknown>, refreshToken: string) {
  const serialized = serializeUser(user);
  return { token: signAccessToken(serialized.id, serialized.role), refreshToken, user: serialized };
}

async function createSession(client: { query: typeof query }, userId: string, service: 'miston' | 'vidist') {
  const refresh = createRefreshToken();
  await client.query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, service) VALUES ($1, $2, $3, $4)', [userId, refresh.hash, refresh.expiresAt, service]);
  return refresh.token;
}

function assertNotBlocked(row: Record<string, unknown>): void {
  const blockedAt = row.blocked_at as Date | null | undefined;
  const blockedUntil = row.blocked_until as Date | null | undefined;
  if (!blockedAt || (blockedUntil && blockedUntil.getTime() <= Date.now())) return;
  throw new AppError(403, 'ACCOUNT_BLOCKED', 'Акаунт заблоковано.');
}

async function uniqueUsername(service: 'miston' | 'vidist', baseRaw: string): Promise<string> {
  const base = baseRaw.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^_+|_+$/g, '').slice(0, 24) || 'user';
  const padded = base.length < 3 ? `${base}user`.slice(0, 3) : base;
  for (let i = 0; i < 10; i += 1) {
    const candidate = i === 0 ? padded : `${padded.slice(0, 22)}_${crypto.randomBytes(2).toString('hex')}`.slice(0, 30);
    const taken = await query('SELECT 1 FROM users WHERE service = $1 AND username = $2', [service, candidate]);
    if (!taken.rowCount) return candidate;
  }
  throw new AppError(409, 'USERNAME_TAKEN', 'Не вдалося підібрати імʼя користувача.');
}

async function ensureMistId(client: { query: typeof query }, userId: string, username: string) {
  const mistId = `${username}@mist.id`;
  await client.query('UPDATE users SET mist_id = COALESCE(mist_id, $2) WHERE id = $1', [userId, mistId]);
  return mistId;
}

// --- Vidist: email + password, single form ---
router.post('/vidist/continue', asyncHandler(async (req, res) => {
  const { email, password: rawPassword } = vidistContinueSchema.parse(req.body);
  const normalizedEmail = email.toLowerCase();
  const found = await query<Record<string, unknown>>('SELECT * FROM users WHERE service = $1 AND email = $2', ['vidist', normalizedEmail]);
  const user = found.rows[0];

  if (user) {
    assertNotBlocked(user);
    const ok = await bcrypt.compare(rawPassword, String(user.password_hash ?? ''));
    if (!ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Невірний email або пароль.');
    const refresh = createRefreshToken();
    await query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, service) VALUES ($1, $2, $3, $4)', [user.id, refresh.hash, refresh.expiresAt, 'vidist']);
    res.json({ status: 'ok', ...authPayload(user, refresh.token) });
    return;
  }

  if (!emailConfigured() && !config.SMS_DEBUG_SHOW_CODE) {
    throw new AppError(503, 'EMAIL_NOT_CONFIGURED', 'Підтвердження email ще не налаштовано на сервері.');
  }

  const code = newCode6();
  const passwordHash = await bcrypt.hash(rawPassword, config.BCRYPT_ROUNDS);
  await query(
    `UPDATE email_verification_codes SET consumed_at = now()
     WHERE service = 'vidist' AND email = $1 AND consumed_at IS NULL`, [normalizedEmail],
  );
  await query(
    `INSERT INTO email_verification_codes (service, email, payload, code_hash, expires_at)
     VALUES ('vidist', $1, $2, $3, now() + interval '10 minutes')`,
    [normalizedEmail, JSON.stringify({ passwordHash }), codeHash('vidist-email', normalizedEmail, code)],
  );

  let debugCode: string | undefined;
  if (emailConfigured()) {
    await sendEmail(
      normalizedEmail,
      'Vidist — код підтвердження',
      `Ваш код підтвердження Vidist: ${code}\n\nКод дійсний 10 хвилин. Якщо це були не ви — ігноруйте лист.`,
    );
  } else {
    debugCode = code;
  }
  res.json({ status: 'verify_email', email: normalizedEmail, expiresInMinutes: 10, ...(debugCode ? { debugCode } : {}) });
}));

router.post('/vidist/verify-email', asyncHandler(async (req, res) => {
  const input = vidistVerifySchema.parse(req.body);
  const email = input.email.toLowerCase();
  const result = await query<{ id: string; code_hash: string; payload: any; attempts: number; expires_at: Date; consumed_at: Date | null }>(
    `SELECT * FROM email_verification_codes
     WHERE service = 'vidist' AND email = $1 AND consumed_at IS NULL
     ORDER BY created_at DESC LIMIT 1`,
    [email],
  );
  const row = result.rows[0];
  if (!row) throw new AppError(400, 'CODE_NOT_FOUND', 'Код не знайдено. Спробуйте ще раз.');
  if (new Date(row.expires_at).getTime() < Date.now()) throw new AppError(400, 'CODE_EXPIRED', 'Код прострочений.');
  if (row.attempts >= 5) throw new AppError(429, 'CODE_ATTEMPTS', 'Забагато спроб. Запросіть новий код.');
  const ok = codeHash('vidist-email', email, input.code) === String(row.code_hash);
  if (!ok) {
    await query('UPDATE email_verification_codes SET attempts = attempts + 1 WHERE id = $1', [row.id]);
    throw new AppError(400, 'INVALID_CODE', 'Невірний код.');
  }

  const existing = await query<Record<string, unknown>>('SELECT * FROM users WHERE service = $1 AND email = $2', ['vidist', email]);
  if (existing.rows[0]) {
    await query('UPDATE email_verification_codes SET consumed_at = now() WHERE id = $1', [row.id]);
    const refresh = createRefreshToken();
    await query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, service) VALUES ($1, $2, $3, $4)', [existing.rows[0].id, refresh.hash, refresh.expiresAt, 'vidist']);
    res.json({ status: 'ok', ...authPayload(existing.rows[0], refresh.token) });
    return;
  }

  const payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : (row.payload ?? {});
  const passwordHash = String(payload.passwordHash || await bcrypt.hash(input.password, config.BCRYPT_ROUNDS));
  const username = input.username ? input.username : await uniqueUsername('vidist', email.split('@')[0] || 'user');
  const displayName = input.displayName?.trim() || username;

  const session = await withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('vidist:register:' || $1))", [email]);
    const taken = await client.query('SELECT 1 FROM users WHERE service = $1 AND (email = $2 OR username = $3)', ['vidist', email, username]);
    if (taken.rowCount) throw new AppError(409, 'ALREADY_EXISTS', 'Акаунт уже існує. Увійдіть.');
    const inserted = await client.query<Record<string, unknown>>(
      `INSERT INTO users (email, username, display_name, password_hash, role, mist_id, service)
       VALUES ($1, $2, $3, $4, 'user', $5, 'vidist') RETURNING *`,
      [email, username, displayName, passwordHash, `${username}@vidist.local`],
    );
    const user = inserted.rows[0]!;
    await client.query('INSERT INTO user_wallets (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [user.id]);
    await client.query('UPDATE email_verification_codes SET consumed_at = now() WHERE id = $1', [row.id]);
    const refreshToken = await createSession(client as any, String(user.id), 'vidist');
    return authPayload(user, refreshToken);
  });

  res.status(201).json({ status: 'ok', ...session });
}));

// --- Miston: phone-first ---
router.post('/miston/demo/login', asyncHandler(async (req, res) => {
  const { phone: raw } = mistonPhoneStartSchema.parse(req.body);
  if (normalizePhone(raw) !== MISTON_DEMO_PHONE) {
    throw new AppError(400, 'INVALID_DEMO_NUMBER', 'Для тестового входу використайте +1 111111111.');
  }
  const result = await query<Record<string, unknown>>(
    'SELECT * FROM users WHERE id = $1 AND service = $2', [MISTON_DEMO_USER_ID, 'miston'],
  );
  const user = result.rows[0];
  if (!user) throw new AppError(503, 'DEMO_ACCOUNT_UNAVAILABLE', 'Тестовий акаунт ще не створено. Спробуйте пізніше.');
  assertNotBlocked(user);
  const refresh = createRefreshToken();
  await query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, service) VALUES ($1, $2, $3, $4)', [user.id, refresh.hash, refresh.expiresAt, 'miston']);
  res.json({ status: 'ok', ...authPayload(user, refresh.token) });
}));

router.post('/miston/phone/start', asyncHandler(async (req, res) => {
  const { phone: raw } = mistonPhoneStartSchema.parse(req.body);
  const phone = normalizePhone(raw);
  if (!phone) throw new AppError(400, 'INVALID_PHONE', 'Введіть номер телефону у форматі +380...');

  const found = await query<Record<string, unknown>>('SELECT * FROM users WHERE service = $1 AND phone_number = $2', ['miston', phone]);
  const user = found.rows[0];
  const code = newCode6();
  const ttl = 10;

  if (user) {
    assertNotBlocked(user);
    // Existing Miston user: code via bot if online, otherwise SMS.
    await query(`UPDATE login_challenges SET consumed_at = now() WHERE service='miston' AND user_id=$1 AND consumed_at IS NULL`, [user.id]);
    const inserted = await query<{ id: string; expires_at: Date }>(
      `INSERT INTO login_challenges (user_id, code_hash, delivery, phone_number, expires_at, service)
       VALUES ($1, $2, $3, $4, now() + make_interval(mins => $5), 'miston') RETURNING id, expires_at`,
      [user.id, codeHash('miston-login', String(user.id), code), isUserOnline(String(user.id)) ? 'miston' : 'sms', phone, ttl],
    );
    const challengeId = inserted.rows[0]!.id;
    let delivery: 'bot' | 'sms' = 'sms';
    let deliveryError: string | undefined;
    const online = isUserOnline(String(user.id));
    if (online) {
      try {
        const sent = await sendBotMessage(String(user.id), `🔐 Код для входу в Miston: ${code}\n\nДійсний ${ttl} хв.`);
        if (sent) delivery = 'bot';
      } catch { /* fallback */ }
    }
    if (delivery !== 'bot') {
      if (smsConfigured() || config.SMS_DEBUG_SHOW_CODE) {
        try {
          if (smsConfigured()) await sendSms(phone, `Miston: код входу ${code}. Дійсний ${ttl} хв.`);
          delivery = 'sms';
        } catch (e) {
          deliveryError = e instanceof Error ? e.message : 'SMS error';
          if (!config.SMS_DEBUG_SHOW_CODE) throw new AppError(503, 'SMS_SEND_FAILED', 'Не вдалося надіслати SMS.');
        }
      } else {
        throw new AppError(503, 'CODE_DELIVERY_UNAVAILABLE', 'Немає доступного каналу доставки коду.');
      }
    }
    res.json({ status: 'existing', delivery, challengeId, phone, expiresAt: inserted.rows[0]!.expires_at, ...(config.SMS_DEBUG_SHOW_CODE ? { debugCode: code } : {}), ...(deliveryError ? { deliveryError } : {}) });
    return;
  }

  // New phone: send SMS code for registration.
  if (!smsConfigured() && !config.SMS_DEBUG_SHOW_CODE) {
    throw new AppError(503, 'SMS_NOT_CONFIGURED', 'SMS не налаштовано на сервері.');
  }
  await query(`UPDATE phone_verification_codes SET consumed_at = now() WHERE service='miston' AND phone_number=$1 AND consumed_at IS NULL`, [phone]);
  const inserted = await query<{ id: string; expires_at: Date }>(
    `INSERT INTO phone_verification_codes (user_id, phone_number, code_hash, expires_at, service)
     VALUES (NULL, $1, $2, now() + make_interval(mins => $3), 'miston') RETURNING id, expires_at`,
    [phone, codeHash('miston-signup', phone, code), ttl],
  );
  let debugCode: string | undefined;
  if (smsConfigured()) {
    await sendSms(phone, `Miston: код підтвердження ${code}. Дійсний ${ttl} хв.`);
  } else {
    debugCode = code;
  }
  res.json({ status: 'new_user', delivery: 'sms', phone, expiresAt: inserted.rows[0]!.expires_at, ...(debugCode ? { debugCode } : {}) });
}));

router.post('/miston/phone/confirm', asyncHandler(async (req, res) => {
  const input = mistonPhoneConfirmSchema.parse(req.body);
  const phone = normalizePhone(input.phone);
  if (!phone) throw new AppError(400, 'INVALID_PHONE', 'Введіть номер телефону у форматі +380...');

  const existing = await query<Record<string, unknown>>('SELECT * FROM users WHERE service = $1 AND phone_number = $2', ['miston', phone]);
  const user = existing.rows[0];

  if (user) {
    const ch = await query<{ id: string; code_hash: string; attempts: number; expires_at: Date; consumed_at: Date | null }>(
      `SELECT * FROM login_challenges WHERE service='miston' AND user_id=$1 AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`,
      [user.id],
    );
    const row = ch.rows[0];
    if (!row) throw new AppError(400, 'CODE_NOT_FOUND', 'Код не знайдено. Запросіть новий.');
    if (new Date(row.expires_at).getTime() < Date.now()) throw new AppError(400, 'CODE_EXPIRED', 'Код прострочений.');
    if (row.attempts >= 5) throw new AppError(429, 'CODE_ATTEMPTS', 'Забагато спроб.');
    if (codeHash('miston-login', String(user.id), input.code) !== String(row.code_hash)) {
      await query('UPDATE login_challenges SET attempts = attempts + 1 WHERE id = $1', [row.id]);
      throw new AppError(400, 'INVALID_CODE', 'Невірний код.');
    }
    await query('UPDATE login_challenges SET consumed_at = now() WHERE id = $1', [row.id]);
    assertNotBlocked(user);
    const refresh = createRefreshToken();
    await query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, service) VALUES ($1, $2, $3, $4)', [user.id, refresh.hash, refresh.expiresAt, 'miston']);
    res.json({ status: 'ok', ...authPayload(user, refresh.token) });
    return;
  }

  // New signup
  const codeRow = await query<{ id: string; code_hash: string; attempts: number; expires_at: Date }>(
    `SELECT * FROM phone_verification_codes WHERE service='miston' AND phone_number=$1 AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`,
    [phone],
  );
  const row = codeRow.rows[0];
  if (!row) throw new AppError(400, 'CODE_NOT_FOUND', 'Код не знайдено. Запросіть новий.');
  if (new Date(row.expires_at).getTime() < Date.now()) throw new AppError(400, 'CODE_EXPIRED', 'Код прострочений.');
  if (row.attempts >= 5) throw new AppError(429, 'CODE_ATTEMPTS', 'Забагато спроб.');
  if (codeHash('miston-signup', phone, input.code) !== String(row.code_hash)) {
    await query('UPDATE phone_verification_codes SET attempts = attempts + 1 WHERE id = $1', [row.id]);
    throw new AppError(400, 'INVALID_CODE', 'Невірний код.');
  }

  const username = input.username || await uniqueUsername('miston', `u${phone.replace(/\D/g, '').slice(-8)}`);
  const displayName = input.displayName?.trim() || username;
  const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), config.BCRYPT_ROUNDS);
  const email = `${username}@phone.miston.local`;

  const session = await withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('miston:phone:' || $1))", [phone]);
    const taken = await client.query('SELECT 1 FROM users WHERE service=$1 AND (phone_number=$2 OR username=$3)', ['miston', phone, username]);
    if (taken.rowCount) throw new AppError(409, 'ALREADY_EXISTS', 'Акаунт уже існує.');
    const inserted = await client.query<Record<string, unknown>>(
      `INSERT INTO users (email, username, display_name, password_hash, role, mist_id, service, phone_number, phone_verified_at)
       VALUES ($1,$2,$3,$4,'user',$5,'miston',$6,now()) RETURNING *`,
      [email, username, displayName, randomPasswordHash, `${username}@mist.id`, phone],
    );
    const u = inserted.rows[0]!;
    await client.query('INSERT INTO user_wallets (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [u.id]);
    await client.query('UPDATE phone_verification_codes SET consumed_at = now() WHERE id = $1', [row.id]);
    const refreshToken = await createSession(client as any, String(u.id), 'miston');
    return authPayload(u, refreshToken);
  });

  res.status(201).json({ status: 'ok', ...session });
}));



router.post('/miston/phone/firebase', asyncHandler(async (req, res) => {
  const body = z.object({ idToken: z.string().min(10).max(4096), displayName: z.string().trim().min(1).max(80).optional(), username: z.string().trim().regex(/^[A-Za-z0-9_]{3,30}$/).optional() }).parse(req.body);
  const identity = await verifyFirebasePhoneToken(body.idToken);
  const phone = normalizePhone(identity.phoneNumber) || identity.phoneNumber;
  const existing = await query<Record<string, unknown>>('SELECT * FROM users WHERE service = $1 AND phone_number = $2', ['miston', phone]);
  const user = existing.rows[0];
  if (user) {
    assertNotBlocked(user);
    const refresh = createRefreshToken();
    await query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, service) VALUES ($1, $2, $3, $4)', [user.id, refresh.hash, refresh.expiresAt, 'miston']);
    res.json({ status: 'ok', ...authPayload(user, refresh.token) });
    return;
  }
  const username = body.username || await uniqueUsername('miston', `u${phone.replace(/\D/g, '').slice(-8)}`);
  const displayName = body.displayName?.trim() || username;
  const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), config.BCRYPT_ROUNDS);
  const email = `${username}@phone.miston.local`;
  const session = await withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('miston:phonefb:' || $1))", [phone]);
    const taken = await client.query('SELECT 1 FROM users WHERE service=$1 AND (phone_number=$2 OR username=$3)', ['miston', phone, username]);
    if (taken.rowCount) {
      const u = (await client.query('SELECT * FROM users WHERE service=$1 AND phone_number=$2', ['miston', phone])).rows[0] as Record<string, unknown> | undefined;
      if (u) {
        const refreshToken = await createSession(client as any, String(u.id), 'miston');
        return authPayload(u, refreshToken);
      }
      throw new AppError(409, 'ALREADY_EXISTS', 'Акаунт уже існує.');
    }
    const inserted = await client.query<Record<string, unknown>>(
      "INSERT INTO users (email, username, display_name, password_hash, role, mist_id, service, phone_number, phone_verified_at) VALUES ($1,$2,$3,$4,'user',$5,'miston',$6,now()) RETURNING *",
      [email, username, displayName, randomPasswordHash, `${username}@mist.id`, phone],
    );
    const u = inserted.rows[0]!;
    await client.query('INSERT INTO user_wallets (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [u.id]);
    const refreshToken = await createSession(client as any, String(u.id), 'miston');
    return authPayload(u, refreshToken);
  });
  res.status(201).json({ status: 'ok', ...session });
}));

export default router;
