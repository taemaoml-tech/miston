import type { CSSProperties } from 'react';
import { assetUrl } from '../../api/client';
import type { StarCosmetics } from '../../types/models';
import { initials } from '../../utils/format';
import { configString, configStringArray, hexToRgb } from '../../utils/star';
import { activeProCosmetic } from '../../utils/pro';

interface AvatarProps {
  name: string | null;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  online?: boolean;
  statusMode?: 'online' | 'dnd' | 'offline';
  square?: boolean;
  cosmetics?: StarCosmetics | null;
}

const sizes = { sm: 'h-8 w-8 text-[11px]', md: 'h-11 w-11 text-sm', lg: 'h-14 w-14 text-lg', xl: 'h-24 w-24 text-2xl', '2xl': 'h-32 w-32 text-3xl' };

export function Avatar({ name, src, size = 'md', online, statusMode, square = false, cosmetics }: AvatarProps) {
  const url = assetUrl(src);
  const frame = activeProCosmetic(cosmetics?.frame, cosmetics);
  const effect = activeProCosmetic(cosmetics?.avatar_effect, cosmetics);
  const gradient = frame ? configStringArray(frame.config, 'gradient') : [];
  const frameRgb = frame ? hexToRgb(configString(frame.config, 'glow') ?? gradient[0] ?? '') : null;
  const animated = frame?.config?.animated === true;
  const effectName = effect ? configString(effect.config, 'effect') : undefined;
  const effectRgb = effect ? hexToRgb(configString(effect.config, 'color') ?? '') : null;
  const radius = square ? 'rounded-2xl' : 'rounded-full';
  const hasFrame = gradient.length >= 2;
  const style = {
    ...(effectRgb ? { '--effect-rgb': effectRgb } : {}),
    ...(hasFrame ? { background: `linear-gradient(135deg, ${gradient.join(', ')})` } : {}),
    ...(frameRgb && !hasFrame ? { boxShadow: `0 0 0 2px rgb(${frameRgb} / .75)` } : {}),
  } as CSSProperties;

  const mode = statusMode ?? (online ? 'online' : 'offline');
  const dotColor = mode === 'dnd' ? 'bg-rose-500' : mode === 'online' && online ? 'bg-[#34C759]' : 'bg-ios-secondary';
  const dotLabel = mode === 'dnd' ? 'Не турбувати' : mode === 'online' && online ? 'У мережі' : 'Не в мережі';

  return (
    <div
      className={`relative shrink-0 ${sizes[size]} ${effectName === 'pulse' ? 'avatar-effect-pulse' : ''} ${effectName === 'orbit' ? 'avatar-effect-orbit' : ''}`}
      style={style}
    >
      <div className={`h-full w-full ${radius} ${hasFrame ? 'p-[2px]' : ''} ${animated ? 'avatar-frame-animated' : ''}`} style={hasFrame ? { backgroundSize: animated ? '200% 200%' : undefined } : undefined}>
        <div className={`flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#4A97FF] to-[#007AFF] font-semibold text-white ${radius}`}>
          {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : initials(name)}
        </div>
      </div>
      {online !== undefined && (
        <span className={`absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-black ${dotColor}`} aria-label={dotLabel} title={dotLabel} />
      )}
    </div>
  );
}
