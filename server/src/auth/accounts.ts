import { query } from '../db/pool';
import type { UserRole } from '../types/domain';
import { AppError } from '../utils/errors';

export interface AccountRow {
  id: string;
  role: UserRole;
  is_verified: boolean;
  is_blocked: boolean;
  blocked_until: Date | null;
  blocked_reason: string;
}

const SELECT = `
  SELECT id,
         role,
         is_verified,
         (blocked_at IS NOT NULL AND (blocked_until IS NULL OR blocked_until > now())) AS is_blocked,
         CASE WHEN blocked_at IS NOT NULL AND (blocked_until IS NULL OR blocked_until > now())
              THEN blocked_until ELSE NULL END AS blocked_until,
         CASE WHEN blocked_at IS NOT NULL AND (blocked_until IS NULL OR blocked_until > now())
              THEN blocked_reason ELSE '' END AS blocked_reason
  FROM users
  WHERE id = $1`;

export async function loadAccount(userId: string): Promise<AccountRow | null> {
  const result = await query<AccountRow>(SELECT, [userId]);
  return result.rows[0] ?? null;
}

/** Linked MIST Account permissions are checked on every protected service API request. */
export async function assertLinkedServiceEnabled(userId: string, routeBase: string): Promise<void> {
  if (routeBase === '/api/mist-account' || routeBase === '/api/auth') return;
  const service = routeBase === '/api/feed' ? 'vidist' : 'miston';
  const result = await query<{ enabled: boolean }>(
    `SELECT access.enabled
     FROM mist_account_links link
     JOIN mist_account_app_access access ON access.account_user_id = link.account_user_id AND access.app_id = $2
     WHERE link.service_user_id = $1 AND link.service = $3
     LIMIT 1`,
    [userId, service, service],
  );
  if (result.rows[0]?.enabled === false) {
    throw new AppError(403, 'MIST_APP_ACCESS_DISABLED', `Доступ до ${service === 'vidist' ? 'Vidist' : 'Miston'} вимкнено в MIST Account.`);
  }
}

export function blockMessage(row: AccountRow): string {
  const reason = row.blocked_reason ? `. Причина: ${row.blocked_reason}` : '';
  const until = row.blocked_until ? ` до ${row.blocked_until.toISOString().slice(0, 16)} UTC` : '';
  return `Акаунт заблоковано${until}${reason}`;
}
