import { BriefcaseBusiness, LifeBuoy, MessageCircle, Settings, ShieldCheck, X } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useMessenger } from '../../contexts/MessengerContext';
import { useAndroidBack } from '../../utils/androidBack';
import { openInfo } from '../../router/infoRoute';
import { Avatar } from '../common/Avatar';
import { Logo } from '../common/Logo';

interface MobileMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  onCreateServer: () => void;
  onProfile: () => void;
  onAdmin: () => void;
  onOffice: () => void;
}

export function MobileMenuDrawer({ open, onClose, onProfile, onOffice }: MobileMenuDrawerProps) {
  const { user } = useAuth();
  const { selectHome } = useMessenger();

  useAndroidBack(() => {
    if (!open) return false;
    onClose();
    return true;
  }, 130);

  if (!open || !user) return null;

  const safeStyle = {
    paddingTop: 'calc(var(--miston-safe-top-adjusted) + 12px)',
    paddingBottom: 'calc(var(--miston-safe-bottom-adjusted) + 12px)',
  } as CSSProperties;

  const run = (action: () => void) => {
    onClose();
    action();
  };

  return (
    <div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-modal="true" aria-label="Меню Miston">
      <button type="button" className="absolute inset-0 bg-black/45 animate-fade-in" onClick={onClose} aria-label="Закрити меню" />
      <nav className="ios-glass absolute inset-y-0 left-0 flex w-[86%] max-w-xs flex-col overflow-hidden border-r shadow-2xl animate-fade-in" style={safeStyle}>
        <div className="flex items-center justify-between px-3 pb-3">
          <Logo size={32} />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрити меню"><X size={20} /></button>
        </div>

        <div className="px-2 space-y-1">
          <button type="button" onClick={() => run(selectHome)} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left text-sm transition hover:bg-ios-fill/10 text-ios-label">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ios-fill/10"><MessageCircle size={19} /></span>
            <span className="min-w-0 flex-1 truncate font-medium">Усі чати</span>
          </button>
          <button type="button" onClick={() => run(onProfile)} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left text-sm transition hover:bg-ios-fill/10 text-ios-label">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ios-fill/10"><Settings size={19} /></span>
            <span className="min-w-0 flex-1 truncate font-medium">Налаштування</span>
          </button>
          <button type="button" onClick={() => run(onOffice)} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left text-sm transition hover:bg-ios-fill/10 text-ios-label">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-600"><BriefcaseBusiness size={19} /></span>
            <span className="min-w-0 flex-1 truncate font-medium">MIST Office</span>
          </button>
          <button type="button" onClick={() => run(() => openInfo('account'))} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left text-sm transition hover:bg-ios-fill/10 text-ios-label">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-600"><ShieldCheck size={19} /></span>
            <span className="min-w-0 flex-1 truncate font-medium">MIST Account</span>
          </button>
          <button type="button" onClick={() => run(() => openInfo('support'))} className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-left text-sm transition hover:bg-ios-fill/10 text-ios-label">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ios-fill/10"><LifeBuoy size={19} /></span>
            <span className="min-w-0 flex-1 truncate font-medium">Підтримка</span>
          </button>
        </div>

        <div className="mt-auto border-t px-2 pt-2">
          <button type="button" onClick={() => run(onProfile)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-ios-fill/10">
            <Avatar name={user.displayName} src={user.avatarUrl} size="sm" online={user.statusMode !== 'offline'} statusMode={user.statusMode} cosmetics={user.cosmetics} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user.displayName}</span>
              <span className="block truncate text-xs text-ios-secondary">@{user.username}</span>
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}
