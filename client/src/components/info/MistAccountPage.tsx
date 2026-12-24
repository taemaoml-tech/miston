import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Check, CircleHelp, LockKeyhole, LogOut, ShieldCheck, Smartphone, Sparkles, ToggleLeft, ToggleRight, UserRound } from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { errorMessage } from '../../utils/format';
import { InfoShell } from './InfoShell';
import { openInfo } from '../../router/infoRoute';

type AccountData = Awaited<ReturnType<typeof api.mistAccount.me>>;
type Mode = 'login' | 'register' | 'verify' | 'forgot' | 'reset' | 'account';
const APP_GROUPS = [
  { id: 'miston', name: 'Miston', hint: 'Повідомлення, дзвінки та спільноти' },
  { id: 'vidist', name: 'Vidist', hint: 'Публікації та соціальна мережа' },
  { id: 'mist2026', name: 'MIST 2026', hint: 'Офісний пакет для Windows' },
  { id: 'write', name: 'MIST Write', hint: 'Документи', parent: 'mist2026' },
  { id: 'grid', name: 'MIST Grid', hint: 'Таблиці', parent: 'mist2026' },
  { id: 'present', name: 'MIST Present', hint: 'Презентації', parent: 'mist2026' },
];

export function MistAccountPage({ variant, initialMode = 'login' }: { variant: 'public' | 'overlay'; initialMode?: 'login' | 'register' }) {
  const { user, applySession, logout } = useAuth();
  const [mode, setMode] = useState<Mode>(user ? 'account' : initialMode);
  const [data, setData] = useState<AccountData | null>(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', birthYear: '', password: '', emailCode: '', smsCode: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadAccount() {
    const current = await api.mistAccount.me();
    setData(current);
    setForm((value) => ({ ...value, firstName: current.account.firstName, lastName: current.account.lastName, birthYear: current.account.birthYear ? String(current.account.birthYear) : '' }));
    setMode('account');
  }
  useEffect(() => {
    if (!user) { setMode(initialMode); return; }
    let active = true;
    void api.mistAccount.me().then((current) => {
      if (!active) return;
      setData(current); setMode('account');
      setForm((value) => ({ ...value, firstName: current.account.firstName, lastName: current.account.lastName, birthYear: current.account.birthYear ? String(current.account.birthYear) : '' }));
    }).catch(() => { if (active) setMode('login'); });
    return () => { active = false; };
  }, [user?.id, initialMode]);

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      if (mode === 'login') {
        applySession(await api.mistAccount.login(form.email, form.password));
        await loadAccount();
      } else if (mode === 'register') {
        await api.mistAccount.register({ firstName: form.firstName, lastName: form.lastName, email: form.email, phone: form.phone, birthYear: Number(form.birthYear), password: form.password });
        setMode('verify'); setNotice('Коди підтвердження надіслано на пошту й телефон.');
      } else if (mode === 'verify') {
        applySession(await api.mistAccount.verify({ email: form.email, phone: form.phone, emailCode: form.emailCode, smsCode: form.smsCode }));
        await loadAccount();
      } else if (mode === 'forgot') {
        const result = await api.mistAccount.requestPasswordReset(form.email, form.password);
        setMode('reset'); setNotice(result.message);
      } else if (mode === 'reset') {
        const result = await api.mistAccount.verifyPasswordReset(form.email, form.emailCode);
        setMode('login'); setNotice(result.message);
      }
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { await api.mistAccount.update({ firstName: form.firstName, lastName: form.lastName, ...(form.birthYear ? { birthYear: Number(form.birthYear) } : {}) }); await loadAccount(); setNotice('Особисті дані збережено.'); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function toggleApp(appId: string, enabled: boolean) {
    setError('');
    try { await api.mistAccount.setAppAccess(appId, enabled); await loadAccount(); }
    catch (cause) { setError(errorMessage(cause)); }
  }

  const inputClass = 'text-input';
  return <InfoShell route="account" variant={variant}>
    <section className="mx-auto max-w-4xl rounded-[30px] border border-slate-200 bg-white/90 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 sm:p-8">
      <header className="mb-7 flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-lg shadow-blue-500/20"><ShieldCheck size={25} /></span>
        <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-600 dark:text-blue-300">Єдиний обліковий запис</p><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">MIST Account</h1></div>
      </header>

      {mode === 'account' && data ? <div className="space-y-7">
        <section className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/60 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-semibold"><UserRound size={18} />Особисті дані</h2><span className="rounded-full bg-white px-3 py-1 text-xs text-slate-600 shadow-sm dark:bg-slate-700 dark:text-slate-200">{data.account.type === 'personal' ? 'Особистий акаунт' : data.account.type}</span></div>
          <form onSubmit={saveProfile} className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Ім’я<input className={inputClass} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></label>
            <label className="text-sm">Прізвище<input className={inputClass} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></label>
            <label className="text-sm">Електронна пошта<input className={inputClass} value={data.user.email} readOnly /></label>
            <label className="text-sm">Рік народження<input className={inputClass} type="number" min="1900" max={new Date().getFullYear() - 13} value={form.birthYear} onChange={(e) => setForm({ ...form, birthYear: e.target.value })} /></label>
            <button className="primary-btn sm:col-span-2" disabled={busy}>Зберегти дані</button>
          </form>
        </section>

        <section><h2 className="mb-3 flex items-center gap-2 font-semibold"><Smartphone size={18} />Доступ до додатків</h2><div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-700">
          {APP_GROUPS.map((item) => {
            const parentOff = item.parent ? data.apps[item.parent] === false : false;
            const enabled = Boolean(data.apps[item.id]) && !parentOff;
            return <div key={item.id} className={`flex items-center justify-between gap-3 px-4 py-3 ${item.parent ? 'pl-8' : ''}`}><div><p className="font-medium">{item.name}</p><p className="text-xs text-slate-500">{item.hint}</p></div><button type="button" aria-label={`${enabled ? 'Вимкнути' : 'Увімкнути'} ${item.name}`} disabled={parentOff} onClick={() => void toggleApp(item.id, !enabled)} className={`${enabled ? 'text-blue-600 dark:text-blue-300' : 'text-slate-400'} disabled:opacity-40`}>{enabled ? <ToggleRight size={34} /> : <ToggleLeft size={34} />}</button></div>;
          })}
        </div><p className="mt-2 flex gap-2 text-xs text-slate-500"><LockKeyhole size={14} />Вимкнений сервіс відхилятиме запити на сервері після поновлення сесії.</p></section>

        <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 dark:border-amber-900/50 dark:from-amber-950/30 dark:to-slate-900"><h2 className="flex items-center gap-2 font-semibold"><Sparkles size={18} className="text-amber-500" />MIST Turbo</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{data.turbo.active ? `Активний тариф ${data.turbo.plan}${data.turbo.endsAt ? ` до ${new Date(data.turbo.endsAt).toLocaleDateString('uk-UA')}` : ''}.` : 'Безкоштовний план. Базові функції MIST залишаються доступними.'}</p><p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><CircleHelp size={14} />Платіжне оформлення ще не підключено.</p></section>
        <button type="button" onClick={() => void logout()} className="secondary-btn"><LogOut size={16} /> Вийти з MIST Account</button>
        <button type="button" onClick={async () => { if (!confirm('Завершити всі активні сеанси MIST?')) return; setBusy(true); setError(''); try { await api.mistAccount.logoutAll(); await logout(); } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); } }} disabled={busy} className="secondary-btn ml-2"><LogOut size={16} /> Вийти з усіх пристроїв</button>
      </div> : <div className="max-w-xl">
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"><button type="button" className={`rounded-lg px-3 py-2 text-sm font-semibold ${mode === 'login' ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'}`} onClick={() => openInfo('login')}>Увійти</button><button type="button" className={`rounded-lg px-3 py-2 text-sm font-semibold ${['register','verify'].includes(mode) ? 'bg-white shadow-sm dark:bg-slate-700' : 'text-slate-500'}`} onClick={() => { setError(''); openInfo('register'); }}>Створити акаунт</button></div>
        <form onSubmit={submit} className="space-y-3">
          {mode === 'register' && <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Ім’я<input className={inputClass} autoComplete="given-name" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></label><label className="text-sm">Прізвище<input className={inputClass} autoComplete="family-name" required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></label></div>}
          <label className="block text-sm">Електронна пошта<input className={inputClass} type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          {mode === 'register' && <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Номер телефону<input className={inputClass} type="tel" autoComplete="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+380…" /></label><label className="text-sm">Рік народження<input className={inputClass} type="number" min="1900" max={new Date().getFullYear() - 13} required value={form.birthYear} onChange={(e) => setForm({ ...form, birthYear: e.target.value })} /></label></div>}
          {mode === 'login' || mode === 'register' || mode === 'forgot' ? <label className="block text-sm">{mode === 'forgot' ? 'Новий пароль' : 'Пароль'}<input className={inputClass} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label> : mode === 'verify' ? <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Код з пошти<input className={inputClass} inputMode="numeric" maxLength={6} required value={form.emailCode} onChange={(e) => setForm({ ...form, emailCode: e.target.value.replace(/\D/g, '').slice(0, 6) })} /></label><label className="text-sm">Код із SMS<input className={inputClass} inputMode="numeric" maxLength={6} required value={form.smsCode} onChange={(e) => setForm({ ...form, smsCode: e.target.value.replace(/\D/g, '').slice(0, 6) })} /></label></div> : <label className="block text-sm">Код з пошти<input className={inputClass} inputMode="numeric" maxLength={6} required value={form.emailCode} onChange={(e) => setForm({ ...form, emailCode: e.target.value.replace(/\D/g, '').slice(0, 6) })} /></label>}
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}{notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{notice}</p>}
          <button className="primary-btn w-full" disabled={busy}>{busy ? 'Зачекайте…' : mode === 'login' ? <>Увійти через MIST <ArrowRight size={17} /></> : mode === 'register' ? <>Надіслати коди <ArrowRight size={17} /></> : mode === 'verify' ? <>Підтвердити акаунт <Check size={17} /></> : mode === 'forgot' ? <>Надіслати код відновлення <ArrowRight size={17} /></> : <>Змінити пароль <Check size={17} /></>}</button>
          {mode === 'login' && <button type="button" className="w-full py-2 text-sm font-medium text-blue-600 dark:text-blue-300" onClick={() => { setMode('forgot'); setError(''); setNotice('Введіть пошту й новий пароль. Ми надішлемо код підтвердження.'); }}>Забули пароль?</button>}
        </form>
      </div>}
    </section>
  </InfoShell>;
}
