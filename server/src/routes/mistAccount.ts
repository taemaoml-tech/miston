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

function hash(scope: string, value: string, code: string) {
  return crypto.createHmac('sha256', config.JWT_SECRET).update(`${scope}:${value}:${code}`).digest('hex');
}
function code6() { return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0'); }

async function issueSession(user: Record<string, unknown>) {
  const refresh = createRefreshToken();
  await query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at, service) VALUES ($1, $2, $3, $4)', [user.id, refresh.hash, refresh.expiresAt, 'mist']);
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
    [email, phone, hash('mist-email', email, emailCode), hash('mist-sms', phone, smsCode), JSON.stringify({ firstName: input.firstName, lastName: input.lastName, displayName, username, passwordHash })],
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
    `INSERT INTO users (email, username, display_name, password_hash, role, mist_id, service, phone_number, phone_verified)
     VALUES ($1,$2,$3,$4,'user',$5,'mist',$6,true) RETURNING *`,
    [email, payload.username, payload.displayName, payload.passwordHash, `${payload.username}@mist.one`, phone],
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

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const result = await query<Record<string, unknown>>('SELECT * FROM users WHERE id = $1 AND service = $2 LIMIT 1', [req.auth!.userId, 'mist']);
  const user = result.rows[0];
  if (!user) throw new AppError(404, 'NOT_FOUND', 'Account not found.');
  res.json({ user: serializeUser(user) });
}));

router.post('/logout', requireAuth, asyncHandler(async (req, res) => {
  // Keep simple: client drops tokens. Server-side token revocation can be added with refresh token input.
  res.json({ ok: true });
}));

export default router;
