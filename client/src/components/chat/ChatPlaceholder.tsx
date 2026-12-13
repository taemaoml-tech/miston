import { ArrowRight, Hash, MessageCircle, Plus, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useMessenger } from '../../contexts/MessengerContext';

export function ChatPlaceholder({ onNewChat, onCreateChannel }: { onNewChat: () => void; onCreateChannel: () => void }) {
  const { activeServer } = useMessenger();
  const cards = [
    { icon: ShieldCheck, title: 'Приватність', text: 'Контроль видимості та захист даних' },
    { icon: Users, title: 'Спільноти', text: 'Групи й канали з ролями доступу' },
    { icon: Sparkles, title: 'Персоналізація', text: 'Теми, стікери та живі аватари' },
  ];

  return (
    <section className="chat-backdrop hidden h-full min-w-0 flex-1 items-center justify-center overflow-y-auto p-6 md:flex lg:p-10">
      <div className="w-full max-w-2xl">
        <div className="mb-8 flex items-center gap-3 text-sm font-semibold text-ios-secondary"><span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_5px_rgb(52_199_89_/_0.14)]" />Miston працює синхронно</div>
        <div className="relative overflow-hidden rounded-[32px] border border-white/70 bg-white/70 p-7 shadow-[0_24px_80px_rgb(0_0_0_/_0.08)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/70 lg:p-10">
          <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-ios-blue/15 blur-3xl" />
          <div className="relative max-w-xl">
            <div className="relative mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-ios-blue text-white shadow-[0_12px_30px_rgb(0_122_255_/_0.28)]">{activeServer ? <Hash size={30} /> : <MessageCircle size={30} />}<Sparkles size={14} className="absolute -right-1 -top-1 text-ios-blue" /></div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-ios-blue">{activeServer ? 'Спільнота' : 'Особисті повідомлення'}</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{activeServer ? `Вітаємо в ${activeServer.name}` : 'Твої розмови — в одному місці'}</h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-ios-secondary">{activeServer ? 'Обери канал зліва або створи новий простір для спільноти.' : 'Обери чат зі списку або почни нову розмову. Повідомлення, файли й дзвінки синхронізуються в реальному часі.'}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" className="primary-btn" onClick={activeServer ? onCreateChannel : onNewChat}><Plus size={17} />{activeServer ? 'Створити канал' : 'Нова розмова'}</button>
              {!activeServer && <button type="button" className="secondary-btn" onClick={onNewChat}><Users size={17} />Знайти людей<ArrowRight size={15} /></button>}
            </div>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">{cards.map(({ icon: Icon, title, text }) => <div key={title} className="rounded-2xl border border-ios-separator/10 bg-ios-surface/65 p-4 shadow-sm"><Icon size={18} className="mb-3 text-ios-blue" /><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-xs leading-5 text-ios-secondary">{text}</p></div>)}</div>
      </div>
    </section>
  );
}
