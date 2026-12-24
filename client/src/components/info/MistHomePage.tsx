import { ArrowRight, FileText, Grid2X2, MessageCircle, Presentation, Users } from 'lucide-react';
import { openInfo } from '../../router/infoRoute';
import { useAuth } from '../../contexts/AuthContext';
import { Mark } from '../common/Logo';

const base = import.meta.env.BASE_URL;
const apps = [
  { name: 'Miston', detail: 'Повідомлення, дзвінки та спільноти', Icon: MessageCircle, href: base, color: 'from-blue-500 to-indigo-600' },
  { name: 'Vidist', detail: 'Публікації та соціальна мережа', Icon: Users, href: 'https://taemaoml-tech.github.io/miston-feed/', color: 'from-fuchsia-500 to-violet-600' },
  { name: 'MIST 2026', detail: 'Офісний простір і документи', Icon: Grid2X2, href: `${base}mist-office/`, color: 'from-cyan-500 to-blue-600' },
  { name: 'MIST Write', detail: 'Створюйте й редагуйте документи', Icon: FileText, href: `${base}mist-office/workspace.html?app=write`, color: 'from-blue-500 to-sky-600' },
  { name: 'MIST Grid', detail: 'Таблиці, формули та обчислення', Icon: Grid2X2, href: `${base}mist-office/grid/`, color: 'from-emerald-500 to-green-600' },
  { name: 'MIST Present', detail: 'Презентації та слайди', Icon: Presentation, href: `${base}mist-office/present/`, color: 'from-orange-500 to-red-500' },
];

export function MistHomePage() {
  const { user } = useAuth();
  return <div className="min-h-full overflow-y-auto bg-[#f5f9ff] text-slate-950 dark:bg-[#080f1d] dark:text-white">
    <header className="sticky top-0 z-20 border-b border-blue-100/80 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85">
      <div className="mx-auto flex h-[68px] max-w-6xl items-center gap-3 px-5 sm:px-8">
        <a href="#/mist" className="flex items-center gap-2.5 font-bold tracking-tight"><Mark size={36} className="rounded-xl" /><span className="text-xl">MIST</span></a>
        <a className="ml-5 hidden text-sm text-slate-600 hover:text-blue-700 sm:block dark:text-slate-300" href="#apps">Застосунки</a>
        <a className="hidden text-sm text-slate-600 hover:text-blue-700 sm:block dark:text-slate-300" href="#about-mist">Про MIST</a>
        <div className="ml-auto flex items-center gap-2">
          <button className="rounded-xl px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-slate-800" onClick={() => openInfo(user ? 'account' : 'login')}>{user ? 'Мій акаунт' : 'Увійти'}</button>
          {!user && <button className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700" onClick={() => openInfo('register')}>Створити акаунт</button>}
        </div>
      </div>
    </header>

    <main className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
      <section className="relative mt-7 overflow-hidden rounded-[30px] border border-blue-100 bg-gradient-to-br from-white via-blue-50 to-sky-100 px-6 py-12 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/50 sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full bg-sky-300/30 blur-3xl dark:bg-blue-500/15" />
        <div className="relative max-w-2xl"><p className="text-sm font-bold uppercase tracking-[.18em] text-blue-700 dark:text-blue-300">Єдина екосистема</p><h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-6xl">Усі інструменти MIST — в одному місці.</h1><p className="mt-5 max-w-xl text-lg leading-8 text-slate-600 dark:text-slate-300">Спілкуйтеся, створюйте документи, працюйте з таблицями та готуйте презентації з єдиним MIST Account.</p><div className="mt-8 flex flex-wrap gap-3"><button onClick={() => openInfo(user ? 'account' : 'register')} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700">{user ? 'Відкрити акаунт' : 'Створити MIST Account'}<ArrowRight size={18} /></button><a href="#apps" className="rounded-xl border border-slate-200 bg-white/75 px-5 py-3 font-semibold text-slate-800 hover:bg-white dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100">Переглянути застосунки</a></div></div>
      </section>

      <section id="apps" className="scroll-mt-24 py-12"><div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-600 dark:text-blue-300">Застосунки MIST</p><h2 className="mt-2 text-3xl font-bold tracking-tight">Оберіть, що потрібно зараз</h2></div><button className="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300" onClick={() => openInfo(user ? 'account' : 'register')}>Керування акаунтом <ArrowRight className="ml-1 inline" size={16} /></button></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{apps.map(({ name, detail, Icon, href, color }) => <a key={name} href={href} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"><span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${color} text-white shadow-sm`}><Icon size={23} /></span><div className="mt-4 flex items-start justify-between gap-3"><div><h3 className="text-lg font-bold">{name}</h3><p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">{detail}</p></div><ArrowRight size={18} className="mt-1 shrink-0 text-blue-600 transition group-hover:translate-x-1 dark:text-blue-300" /></div></a>)}</div>
      </section>

      <section id="about-mist" className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-8"><div><h2 className="text-xl font-bold">Один акаунт для всієї екосистеми</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">Створіть MIST Account окремо від входу в Miston. Тут ви зможете зареєструватися, увійти та керувати доступом до підключених застосунків.</p></div><button onClick={() => openInfo(user ? 'account' : 'register')} className="mt-5 inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 sm:mt-0">{user ? 'Мій MIST Account' : 'Реєстрація MIST Account'}<ArrowRight size={17} /></button></section>
    </main>
    <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">© {new Date().getFullYear()} MIST · Єдина екосистема застосунків</footer>
  </div>;
}
