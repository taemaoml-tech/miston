import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db/pool';
import { config } from '../config/env';
import { asyncHandler } from '../utils/http';
import { AppError } from '../utils/errors';
import { normalizePhone } from '../utils/phone';
import { password } from '../utils/validation';
import { createRefreshToken, signAccessToken } from '../utils/tokens';
import { serializeUser } from '../utils/serializers';
import { sendSms, smsConfigured } from '../services/sms';
import { sendEmail, emailConfigured } from '../services/email';
import { requireAuth } from '../middleware/auth';

const router = Router();

const registerSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(5).max(30),
  birthYear: z.coerce.number().int().min(1900).max(new Date().getFullYear() - 13),
  password,
});
const verifySchema = z.object({
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(5).max(30),
  emailCode: z.string().trim().regex(/^\d{6}$/),
  smsCode: z.string().trim().regex(/^\d{6}$/),
});
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});
const accountPatchSchema = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  birthYear: z.number().int().min(1900).max(new Date().getFullYear() - 13).nullable().optional(),
});
const appIds = ['miston', 'vidist', 'mist2026', 'write', 'grid', 'present'] as const;
const ssoIssueSchema = z.object({ appId: z.enum(appIds), codeChallenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
const ssoExchangeSchema = z.object({ code: z.string().min(32).max(128), codeVerifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/) });
const resetRequestSchema = z.object({ email: z.string().trim().email().max(254), password });
const resetVerifySchema = z.object({ email: z.string().trim().email().max(254), emailCode: z.string().trim().regex(/^\d{6}$/) });

function hash(scope: string, value: string, code: string) {
  return crypto.createHmac('sha256', config.JWT_SECRET).update(`${scope}:${value}:${code}`).digest('hex');
}
function code6() { return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0'); }

async function issueSession(user: Record<string, unknown>) {
  const refresh = createRefreshToken();
  await query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, service) VALUES ($1, $2, $3, $4)', [user.id, refresh.hash, refresh.expiresAt, user.service ?? 'mist']);
  const serialized = serializeUser(user);
  return { token: signAccessToken(serialized.id, serialized.role), refreshToken: refresh.token, user: serialized };
}

router.post('/register', asyncHandler(async (req, res) => {
  const input = registerSchema.parse(req.body);
  const email = input.email.toLowerCase();
  const phone = normalizePhone(input.phone);
  if (!phone) throw new AppError(400, 'INVALID_PHONE', 'Invalid phone number.');
  if (!emailConfigured()) throw new AppError(503, 'EMAIL_NOT_CONFIGURED', 'SMTP is not configured.');
  if (!smsConfigured()) throw new AppError(503, 'SMS_NOT_CONFIGURED', 'SMS provider is not configured.');

  const exists = await query('SELECT id FROM users WHERE service = $1 AND (email = $2 OR phone_number = $3) LIMIT 1', ['mist', email, phone]);
  if (exists.rowCount) throw new AppError(409, 'ALREADY_EXISTS', 'Account with this email or phone already exists.');

  const passwordHash = await bcrypt.hash(input.password, config.BCRYPT_ROUNDS);
  const emailCode = code6();
  const smsCode = code6();
  const displayName = `${input.firstName} ${input.lastName}`.trim();
  const usernameBase = (email.split('@')[0] || 'mist').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 20) || 'mist';
  const username = `${usernameBase}_${crypto.randomBytes(2).toString('hex')}`.slice(0, 30);

  await query(`UPDATE mist_account_codes SET consumed_at = now() WHERE email = $1 AND phone_number = $2 AND consumed_at IS NULL`, [email, phone]);
  await query(
    `INSERT INTO mist_account_codes (email, phone_number, purpose, email_code_hash, sms_code_hash, payload, expires_at)
     VALUES ($1,$2,'register',$3,$4,$5, now() + interval '10 minutes')`,
    [email, phone, hash('mist-email', email, emailCode), hash('mist-sms', phone, smsCode), JSON.stringify({ firstName: input.firstName, lastName: input.lastName, displayName, username, passwordHash, birthYear: input.birthYear })],
  );

  await sendEmail(email, 'MIST Account verification code', `Your MIST Account email verification code: ${emailCode}\n\nThis code expires in 10 minutes.`);
  await sendSms(phone, `MIST: your phone verification code is ${smsCode}. Expires in 10 minutes.`);

  res.json({ status: 'verification_sent', email, phone, expiresInMinutes: 10 });
}));

router.post('/verify', asyncHandler(async (req, res) => {
  const input = verifySchema.parse(req.body);
  const email = input.email.toLowerCase();
  const phone = normalizePhone(input.phone);
  if (!phone) throw new AppError(400, 'INVALID_PHONE', 'Invalid phone number.');

  const found = await query<{ id:string; email_code_hash:string; sms_code_hash:string; payload:any; attempts:number; max_attempts:number; expires_at:Date; consumed_at:Date|null }>(
    `SELECT * FROM mist_account_codes WHERE email=$1 AND phone_number=$2 AND purpose='register' AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1`,
    [email, phone],
  );
  const row = found.rows[0];
  if (!row) throw new AppError(400, 'CODE_NOT_FOUND', 'Verification code not found.');
  if (new Date(row.expires_at).getTime() < Date.now()) throw new AppError(400, 'CODE_EXPIRED', 'Code expired.');
  if (row.attempts >= row.max_attempts) throw new AppError(429, 'CODE_ATTEMPTS', 'Too many attempts.');

  const emailOk = hash('mist-email', email, input.emailCode) === row.email_code_hash;
  const smsOk = hash('mist-sms', phone, input.smsCode) === row.sms_code_hash;
  if (!emailOk || !smsOk) {
    await query('UPDATE mist_account_codes SET attempts = attempts + 1 WHERE id = $1', [row.id]);
    throw new AppError(400, 'INVALID_CODE', 'Invalid verification code.');
  }

  const exists = await query('SELECT id FROM users WHERE service = $1 AND (email = $2 OR phone_number = $3) LIMIT 1', ['mist', email, phone]);
  if (exists.rowCount) throw new AppError(409, 'ALREADY_EXISTS', 'Account already exists.');

  const payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload;
  const inserted = await query<Record<string, unknown>>(
    `INSERT INTO users (email, username, display_name, password_hash, role, mist_id, service, phone_number, phone_verified_at, is_verified, verified_at, birth_year)
     VALUES ($1,$2,$3,$4,'user',$5,'mist',$6,now(),true,now(),$7) RETURNING *`,
    [email, payload.username, payload.displayName, payload.passwordHash, `${payload.username}@mist.one`, phone, payload.birthYear],
  );
  const user = inserted.rows[0]!;
  await query('INSERT INTO user_wallets (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [user.id]);
  await query('UPDATE mist_account_codes SET consumed_at = now() WHERE id = $1', [row.id]);
  const session = await issueSession(user);
  res.status(201).json({ status: 'ok', ...session });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const input = loginSchema.parse(req.body);
  const email = input.email.toLowerCase();
  const found = await query<Record<string, unknown>>('SELECT * FROM users WHERE service = $1 AND email = $2 LIMIT 1', ['mist', email]);
  const user = found.rows[0];
  if (!user) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  const ok = await bcrypt.compare(input.password, String(user.password_hash ?? ''));
  if (!ok) throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  const session = await issueSession(user);
  res.json({ status: 'ok', ...session });
}));

router.post('/password/request', asyncHandler(async (req, res) => {
  const input = resetRequestSchema.parse(req.body);
  const email = input.email.toLowerCase();
  const found = await query<{ id: string; phone_number: string | null }>('SELECT id, phone_number FROM users WHERE service = \'mist\' AND email = $1 LIMIT 1', [email]);
  if (found.rows[0] && emailConfigured()) {
    const code = code6();
    const passwordHash = await bcrypt.hash(input.password, config.BCRYPT_ROUNDS);
    const phone = found.rows[0].phone_number || '+0000000000';
    await query("UPDATE mist_account_codes SET consumed_at = now() WHERE email = $1 AND purpose = 'password_reset' AND consumed_at IS NULL", [email]);
    await query(
      `INSERT INTO mist_account_codes (email, phone_number, purpose, email_code_hash, sms_code_hash, payload, expires_at)
       VALUES ($1,$2,'password_reset',$3,$4,$5,now() + interval '10 minutes')`,
      [email, phone, hash('mist-email', email, code), hash('mist-reset-unused', email, code), JSON.stringify({ passwordHash })],
    );
    await sendEmail(email, 'Відновлення пароля MIST Account', `Код для зміни пароля: ${code}\n\nКод діє 10 хвилин. Якщо ви не запитували зміну, проігноруйте лист.`);
  }
  res.json({ status: 'verification_sent', message: 'Якщо акаунт існує, код надіслано на його електронну пошту.' });
}));

router.post('/password/verify', asyncHandler(async (req, res) => {
  const input = resetVerifySchema.parse(req.body);
  const email = input.email.toLowerCase();
  const found = await query<{ id: string; email_code_hash: string; payload: { passwordHash?: string } | string; attempts: number; max_attempts: number; expires_at: Date }>(
    "SELECT * FROM mist_account_codes WHERE email = $1 AND purpose = 'password_reset' AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1", [email]);
  const row = found.rows[0];
  if (!row || row.expires_at.getTime() <= Date.now() || row.attempts >= row.max_attempts || hash('mist-email', email, input.emailCode) !== row.email_code_hash) {
    if (row) await query('UPDATE mist_account_codes SET attempts = attempts + 1 WHERE id = $1', [row.id]);
    throw new AppError(400, 'INVALID_RESET_CODE', 'Код неправильний або протермінований.');
  }
  const payload = typeof row.payload === 'string' ? JSON.parse(row.payload) as { passwordHash?: string } : row.payload;
  if (!payload.passwordHash) throw new AppError(400, 'INVALID_RESET', 'Не вдалося застосувати новий пароль.');
  const updated = await query<{ id: string }>('UPDATE users SET password_hash = $2, updated_at = now() WHERE service = \'mist\' AND email = $1 RETURNING id', [email, payload.passwordHash]);
  const linked = await query<{ service_user_id: string }>('SELECT service_user_id FROM mist_account_links WHERE account_user_id = $1', [updated.rows[0]?.id]);
  await query('DELETE FROM refresh_tokens WHERE user_id = $1 OR user_id = ANY($2::uuid[])', [updated.rows[0]?.id, linked.rows.map((item) => item.service_user_id)]);
  await query('UPDATE mist_account_codes SET consumed_at = now() WHERE id = $1', [row.id]);
  res.json({ status: 'ok', message: 'Пароль змінено. Увійдіть із новим паролем.' });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const result = await query<Record<string, unknown>>('SELECT * FROM users WHERE id = $1 AND service = $2 LIMIT 1', [req.auth!.userId, 'mist']);
  const user = result.rows[0];
  if (!user) throw new AppError(404, 'NOT_FOUND', 'Account not found.');
  const [access, subscription, organization] = await Promise.all([
    query<{ app_id: string; enabled: boolean }>('SELECT app_id, enabled FROM mist_account_app_access WHERE account_user_id = $1 ORDER BY app_id', [user.id]),
    query<{ plan: string; status: string; started_at: Date; ends_at: Date | null; source: string }>(
      `SELECT plan, status, started_at, ends_at, source FROM mist_account_subscriptions
       WHERE user_id = $1 AND status = 'active' AND (ends_at IS NULL OR ends_at > now())
       ORDER BY ends_at DESC NULLS FIRST LIMIT 1`, [user.id]),
    query<{ id: string; account_type: string; name: string; review_status: string; review_note: string }>(
      'SELECT id, account_type, name, review_status, review_note FROM mist_account_organizations WHERE owner_user_id = $1 ORDER BY created_at DESC LIMIT 1', [user.id]),
  ]);
  res.json({
    user: serializeUser(user),
    account: { firstName: String(user.display_name).split(/\s+/)[0] ?? '', lastName: String(user.display_name).split(/\s+/).slice(1).join(' '), birthYear: user.birth_year ?? null, type: user.mist_account_type ?? 'personal' },
    apps: Object.fromEntries(access.rows.map((row) => [row.app_id, row.enabled])),
    turbo: subscription.rows[0] ? { active: true, plan: subscription.rows[0].plan, startedAt: subscription.rows[0].started_at, endsAt: subscription.rows[0].ends_at, source: subscription.rows[0].source } : { active: false, plan: 'free', startedAt: null, endsAt: null, source: null },
    organization: organization.rows[0] ?? null,
  });
}));

router.patch('/me', requireAuth, asyncHandler(async (req, res) => {
  const input = accountPatchSchema.parse(req.body);
  const current = await query<Record<string, unknown>>('SELECT * FROM users WHERE id = $1 AND service = \'mist\'', [req.auth!.userId]);
  const user = current.rows[0];
  if (!user) throw new AppError(404, 'NOT_FOUND', 'MIST Account не знайдено.');
  const firstName = input.firstName ?? String(user.display_name).split(/\s+/)[0] ?? '';
  const lastName = input.lastName ?? String(user.display_name).split(/\s+/).slice(1).join(' ');
  const updated = await query<Record<string, unknown>>(
    'UPDATE users SET display_name = $2, birth_year = COALESCE($3, birth_year), updated_at = now() WHERE id = $1 RETURNING *',
    [user.id, `${firstName} ${lastName}`.trim(), input.birthYear ?? null],
  );
  res.json({ user: serializeUser(updated.rows[0]!) });
}));

router.patch('/apps/:appId', requireAuth, asyncHandler(async (req, res) => {
  const appId = z.enum(appIds).parse(req.params.appId);
  const enabled = z.object({ enabled: z.boolean() }).parse(req.body).enabled;
  if (['write', 'grid', 'present'].includes(appId)) {
    const office = await query<{ enabled: boolean }>('SELECT enabled FROM mist_account_app_access WHERE account_user_id = $1 AND app_id = \'mist2026\'', [req.auth!.userId]);
    if (enabled && office.rows[0]?.enabled === false) throw new AppError(409, 'PARENT_APP_DISABLED', 'Спершу ввімкніть MIST 2026.');
  }
  await query(
    `INSERT INTO mist_account_app_access (account_user_id, app_id, enabled, updated_at)
     VALUES ($1,$2,$3,now()) ON CONFLICT (account_user_id, app_id)
     DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()`,
    [req.auth!.userId, appId, enabled],
  );
  if (appId === 'mist2026' && !enabled) {
    await query("UPDATE mist_account_app_access SET enabled = false, updated_at = now() WHERE account_user_id = $1 AND app_id IN ('write','grid','present')", [req.auth!.userId]);
  }
  await query('INSERT INTO mist_account_audit (actor_user_id, target_user_id, action, details) VALUES ($1,$1,$2,$3)', [req.auth!.userId, 'app_access_changed', JSON.stringify({ appId, enabled })]);
  res.json({ appId, enabled });
}));

router.post('/sso/issue', requireAuth, asyncHandler(async (req, res) => {
  const input = ssoIssueSchema.parse(req.body);
  const account = await query<{ id: string; service: string }>('SELECT id, service FROM users WHERE id = $1', [req.auth!.userId]);
  if (account.rows[0]?.service !== 'mist') throw new AppError(403, 'MIST_ACCOUNT_REQUIRED', 'Увійдіть через MIST Account.');
  const grant = await query<{ enabled: boolean }>('SELECT enabled FROM mist_account_app_access WHERE account_user_id = $1 AND app_id = $2', [req.auth!.userId, input.appId]);
  if (grant.rows[0]?.enabled !== true) throw new AppError(403, 'APP_ACCESS_DISABLED', 'Доступ до цієї програми вимкнено в MIST Account.');
  const code = crypto.randomBytes(32).toString('base64url');
  await query('INSERT INTO mist_account_sso_codes (code_hash, account_user_id, service, redirect_uri, code_challenge, expires_at) VALUES ($1,$2,$3,$4,$5,now() + interval \'90 seconds\')', [
    crypto.createHash('sha256').update(code).digest('hex'), req.auth!.userId, ['write', 'grid', 'present', 'mist2026'].includes(input.appId) ? 'mist' : input.appId, input.appId, input.codeChallenge,
  ]);
  res.status(201).json({ code, expiresInSeconds: 90, appId: input.appId });
}));

router.post('/sso/exchange', asyncHandler(async (req, res) => {
  const input = ssoExchangeSchema.parse(req.body);
  const codeHash = crypto.createHash('sha256').update(input.code).digest('hex');
  const verifierChallenge = crypto.createHash('sha256').update(input.codeVerifier).digest('base64url');
  const found = await query<{ account_user_id: string; service: 'miston' | 'vidist' | 'mist'; redirect_uri: string; code_challenge: string }>(
    `UPDATE mist_account_sso_codes SET consumed_at = now()
     WHERE code_hash = $1 AND consumed_at IS NULL AND expires_at > now() AND code_challenge = $2
     RETURNING account_user_id, service, redirect_uri, code_challenge`, [codeHash, verifierChallenge]);
  const grant = found.rows[0];
  if (!grant) throw new AppError(401, 'SSO_CODE_INVALID', 'Код входу недійсний або вже використаний.');
  const appGrant = await query<{ enabled: boolean }>('SELECT enabled FROM mist_account_app_access WHERE account_user_id = $1 AND app_id = $2', [grant.account_user_id, grant.redirect_uri]);
  if (appGrant.rows[0]?.enabled !== true) throw new AppError(403, 'APP_ACCESS_DISABLED', 'Доступ до цієї програми вже вимкнено.');
  let user: Record<string, unknown> | undefined;
  if (grant.service === 'mist') {
    const account = await query<Record<string, unknown>>('SELECT * FROM users WHERE id = $1 AND service = \'mist\'', [grant.account_user_id]);
    user = account.rows[0];
  } else {
    const linked = await query<{ service_user_id: string }>('SELECT service_user_id FROM mist_account_links WHERE account_user_id = $1 AND service = $2', [grant.account_user_id, grant.service]);
    if (linked.rows[0]) {
      user = (await query<Record<string, unknown>>('SELECT * FROM users WHERE id = $1 AND service = $2', [linked.rows[0].service_user_id, grant.service])).rows[0];
    } else {
      const central = (await query<Record<string, unknown>>('SELECT * FROM users WHERE id = $1 AND service = \'mist\'', [grant.account_user_id])).rows[0];
      if (!central) throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'MIST Account не знайдено.');
      const match = await query<Record<string, unknown>>('SELECT * FROM users WHERE service = $1 AND (lower(email::text) = lower($2) OR ($3::text IS NOT NULL AND phone_number = $3)) ORDER BY is_verified DESC LIMIT 1', [grant.service, central.email, central.phone_number ?? null]);
      if (match.rows[0]) user = match.rows[0];
      else {
        const base = String(central.username).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 24) || 'mistuser';
        const username = `${base}_${grant.service === 'vidist' ? 'v' : 'm'}${crypto.randomBytes(3).toString('hex')}`.slice(0, 30);
        user = (await query<Record<string, unknown>>(
          `INSERT INTO users (email, username, display_name, password_hash, role, mist_id, service, phone_number, phone_verified_at, is_verified, verified_at, birth_year)
           VALUES ($1,$2,$3,$4,'user',$5,$6,$7,$8,true,now(),$9) RETURNING *`,
          [central.email, username, central.display_name, central.password_hash, `${username}@mist.id`, grant.service, central.phone_number ?? null, central.phone_verified_at ?? null, central.birth_year ?? null],
        )).rows[0];
        await query('INSERT INTO user_wallets (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [user!.id]);
      }
      await query('INSERT INTO mist_account_links (account_user_id, service_user_id, service) VALUES ($1,$2,$3) ON CONFLICT (account_user_id, service) DO UPDATE SET service_user_id = EXCLUDED.service_user_id', [grant.account_user_id, user!.id, grant.service]);
    }
  }
  if (!user) throw new AppError(404, 'ACCOUNT_NOT_FOUND', 'Обліковий запис сервісу не знайдено.');
  const session = await issueSession(user);
  res.json({ ...session, appId: grant.redirect_uri });
}));

router.post('/logout-all', requireAuth, asyncHandler(async (req, res) => {
  const account = await query<{ id: string }>('SELECT id FROM users WHERE id = $1 AND service = \'mist\'', [req.auth!.userId]);
  if (!account.rows[0]) throw new AppError(403, 'MIST_ACCOUNT_REQUIRED', 'Потрібен MIST Account.');
  const linked = await query<{ service_user_id: string }>('SELECT service_user_id FROM mist_account_links WHERE account_user_id = $1', [req.auth!.userId]);
  await query('DELETE FROM refresh_tokens WHERE user_id = $1 OR user_id = ANY($2::uuid[])', [req.auth!.userId, linked.rows.map((item) => item.service_user_id)]);
  await query('INSERT INTO mist_account_audit (actor_user_id, target_user_id, action) VALUES ($1,$1,$2)', [req.auth!.userId, 'logout_all']);
  res.json({ ok: true });
}));

router.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  // Keep simple: client drops tokens. Server-side token revocation can be added with refresh token input.
  res.json({ ok: true });
}));

export default router;
