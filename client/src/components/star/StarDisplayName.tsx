import { BadgeCheck, Crown } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { StarCosmetics } from '../../types/models';
import { configString, configStringArray } from '../../utils/star';
import { activeProCosmetic, isProDemoActive } from '../../utils/pro';

interface StarDisplayNameProps {
  name: string | null;
  cosmetics?: StarCosmetics | null;
  verified?: boolean;
  className?: string;
}

export function StarDisplayName({ name, cosmetics, verified, className = '' }: StarDisplayNameProps) {
  const nickname = activeProCosmetic(cosmetics?.nickname, cosmetics);
  const badge = activeProCosmetic(cosmetics?.badge, cosmetics);
  const color = nickname ? configString(nickname.config, 'color') : undefined;
  const gradient = nickname ? configStringArray(nickname.config, 'gradient') : [];
  const animated = nickname?.config?.animated === true;
  const badgeEmoji = badge ? configString(badge.config, 'emoji') ?? badge.icon : undefined;
  const badgeLabel = badge ? configString(badge.config, 'label') ?? badge.name : undefined;
  const style: CSSProperties | undefined = gradient.length >= 2
    ? { backgroundImage: `linear-gradient(90deg, ${gradient.join(', ')})`, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }
    : color ? { color } : undefined;

  return (
    <span className={`inline-flex min-w-0 items-center gap-1 ${className}`}>
      <span className={`truncate ${gradient.length >= 2 && animated ? 'avatar-frame-animated' : ''}`} style={style}>{name ?? ''}</span>
      {verified && <BadgeCheck size={14} className="shrink-0 text-sky-500" aria-label="Верифікований акаунт" role="img" />}
      {isProDemoActive(cosmetics) && <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-black leading-none text-amber-600 dark:text-amber-300" title="Miston Pro DEMO" aria-label="Miston Pro DEMO"><Crown size={11} />PRO</span>}
      {badgeEmoji && <span title={badgeLabel} aria-label={badgeLabel} className={`shrink-0 text-[0.95em] leading-none ${badge?.config.animated === true ? 'pro-badge-animated' : ''}`}>{badgeEmoji}</span>}
    </span>
  );
}
