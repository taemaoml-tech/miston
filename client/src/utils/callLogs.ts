export const CALL_LOG_PREFIX = '__MISTON_CALL_LOG__';

export interface CallLogData {
  kind: 'audio' | 'video';
  result: 'ringing' | 'missed' | 'declined' | 'cancelled' | 'completed';
  durationSeconds: number;
}

export function parseCallLog(content: string | null | undefined): CallLogData | null {
  if (!content?.startsWith(CALL_LOG_PREFIX)) return null;
  try {
    const value = JSON.parse(content.slice(CALL_LOG_PREFIX.length)) as Partial<CallLogData>;
    if ((value.kind !== 'audio' && value.kind !== 'video')
      || !['ringing', 'missed', 'declined', 'cancelled', 'completed'].includes(String(value.result))) return null;
    return {
      kind: value.kind,
      result: value.result as CallLogData['result'],
      durationSeconds: Math.max(0, Math.floor(Number(value.durationSeconds) || 0)),
    };
  } catch {
    return null;
  }
}

export function describeCallLog(log: CallLogData): string {
  const medium = log.kind === 'video' ? 'відеодзвінок' : 'аудіодзвінок';
  if (log.result === 'ringing') return `Виклик · ${medium}`;
  if (log.result === 'missed') return `Пропущений ${medium}`;
  if (log.result === 'declined') return `${medium[0].toLocaleUpperCase('uk-UA')}${medium.slice(1)} · відхилено`;
  if (log.result === 'cancelled') return `${medium[0].toLocaleUpperCase('uk-UA')}${medium.slice(1)} · скасовано`;
  const minutes = Math.floor(log.durationSeconds / 60);
  const seconds = String(log.durationSeconds % 60).padStart(2, '0');
  return `${medium[0].toLocaleUpperCase('uk-UA')}${medium.slice(1)} · ${minutes}:${seconds}`;
}
