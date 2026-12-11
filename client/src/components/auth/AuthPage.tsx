import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, MessageCircle, Moon, ShieldAlert, ShieldCheck, Sun, Users, Video } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api';
import { SESSION_NOTICE_KEY, useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { infoHref } from '../../router/infoRoute';
import { errorMessage } from '../../utils/format';
import { consumeGoogleRedirect, signInWithGoogle } from '../../utils/firebase';
import { INFO_LINKS } from '../info/infoLinks';
import { AppDownload } from '../common/AppDownload';
import { Logo, Mark } from '../common/Logo';
import { Spinner } from '../common/Spinner';

type AuthMode = 'login' | 'register';

export function AuthPage() {
  const { login, applySession, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<AuthMode>('login');
  const [notice, setNotice] = useState('');
  const [savedAccount, setSavedAccount] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ identifier: '', email: '', username: '', displayName: '', phone: '', password: '', confirm: '' });

  useEffect(() => {
    const value = sessionStorage.getItem(SESSION_NOTICE_KEY);
    if (value) {
      sessionStorage.removeItem(SESSION_NOTICE_KEY);
      setNotice(value);
    }
    try {
      const last = localStorage.getItem('relay.lastMistId');
      if (last) {
        setSavedAccount(last);
      } else {
        const previous = localStorage.getItem('relay.lastUsername');
        if (previous) setSavedAccount(previous.includes('@') ? previous : previous);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await consumeGoogleRedirect();
        if (!token || !active) return;
        setGoogleLoading(true);
        applySession(await api.auth.google(token));
      } catch (cause) {
        if (active) setError(errorMessage(cause));
      } finally {
        if (active) setGoogleLoading(false);
      }
    })();
    return () => { active = false; };
  }, [applySession]);

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const switchMode = (next: AuthMode) => { setMode(next); setError(''); };

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (mode === 'register' && form.password !== form.confirm) { setError('РџР°СЂРѕР»С– РЅРµ Р·Р±С–РіР°СЋС‚СЊСЃСЏ.'); return; }
    if (form.password.length < 8) { setError('РџР°СЂРѕР»СЊ РјР°С” РјС–СЃС‚РёС‚Рё С‰РѕРЅР°Р№РјРµРЅС€Рµ 8 СЃРёРјРІРѕР»С–РІ.'); return; }
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(form.identifier.trim(), form.password);
      } else {
        await register(form.email.trim(), form.username.trim(), form.displayName.trim(), form.password, form.phone.trim());
      }
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  async function signInGoogle() {
    setError('');
    setGoogleLoading(true);
    try {
      applySession(await api.auth.google(await signInWithGoogle()));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setGoogleLoading(false);
    }
  }

  const title = mode === 'login' ? 'РЈРІС–Р№С‚Рё' : 'РЎС‚РІРѕСЂРёС‚Рё Р°РєР°СѓРЅС‚';
  const subtitle = mode === 'login'
    ? 'РЈРІС–Р№РґС–С‚СЊ Р·Р° Р»РѕРіС–РЅРѕРј, РїРѕС€С‚РѕСЋ Р°Р±Рѕ С‡РµСЂРµР· Google.'
    : 'Р РµС”СЃС‚СЂР°С†С–СЏ Р·Р° РїРѕС€С‚РѕСЋ Р№ РїР°СЂРѕР»РµРј. РђР±Рѕ СѓРІС–Р№РґС–С‚СЊ С‡РµСЂРµР· Google.';
  const errorBlock = error ? (
    <div role="alert" className="ios-glass rounded-2xl border border-rose-500/25 px-3.5 py-3 text-sm text-rose-600 dark:text-rose-300">{error}</div>
  ) : null;

  return (
    <main className="auth-viewport subtle-scrollbar relative overflow-y-auto bg-ios-bg">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-ios-blue/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-ios-blue/[.07] blur-3xl" />
      <button type="button" onClick={toggleTheme} className="icon-btn ios-glass absolute right-5 top-5 z-10 border shadow-sm" aria-label={`РџРµСЂРµРјРєРЅСѓС‚Рё РЅР° ${theme === 'dark' ? 'СЃРІС–С‚Р»Сѓ' : 'С‚РµРјРЅСѓ'} С‚РµРјСѓ`}>
        {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
      </button>
      <div className="relative mx-auto grid min-h-full max-w-6xl lg:grid-cols-[1.05fr_.95fr]">
        <section className="hidden flex-col justify-between p-12 lg:flex xl:p-16">
          <Logo size={40} />
          <div className="max-w-lg">
            <div className="ios-glass mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold text-ios-blue">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34C759]" /> РЎРїС–Р»РєСѓРІР°РЅРЅСЏ Р·Р°РІР¶РґРё РІ СЃРёРЅС…СЂРѕРЅС–
            </div>
            <h1 className="text-5xl font-bold leading-[1.08] tracking-tight text-ios-label xl:text-6xl">Miston вЂ”<br /><span className="bg-gradient-to-r from-[#4A97FF] to-[#007AFF] bg-clip-text text-transparent">С‚РІС–Р№ СЃСѓС‡Р°СЃРЅРёР№ РјРµСЃРµРЅРґР¶РµСЂ.</span></h1>
            <p className="mt-6 max-w-md text-lg leading-8 text-ios-secondary">РџСЂРѕРґСѓРјР°РЅС– РїРѕРІС–РґРѕРјР»РµРЅРЅСЏ РґР»СЏ РґСЂСѓР·С–РІ, Р·РіСѓСЂС‚РѕРІР°РЅРёС… РєРѕРјР°РЅРґ С– СЃРїС–Р»СЊРЅРѕС‚ Р±СѓРґСЊ-СЏРєРѕРіРѕ СЂРѕР·РјС–СЂСѓ.</p>
            <div className="mt-9 flex flex-wrap gap-x-7 gap-y-3 text-sm text-ios-label">
              <span className="flex items-center gap-2"><ShieldCheck size={18} className="text-ios-blue" /> Р‘РµР·РїРµС‡РЅС– СЃРµСЃС–С—</span>
              <span className="flex items-center gap-2"><MessageCircle size={18} className="text-ios-blue" /> РњРёС‚С‚С”РІРѕ РІ СЂРµР°Р»СЊРЅРѕРјСѓ С‡Р°СЃС–</span>
              <span className="flex items-center gap-2"><Video size={18} className="text-ios-blue" /> Р”Р·РІС–РЅРєРё Р№ РґРµРјРѕРЅСЃС‚СЂР°С†С–СЏ РµРєСЂР°РЅР°</span>
              <span className="flex items-center gap-2"><Users size={18} className="text-ios-blue" /> Р“СЂСѓРїРё С‚Р° РєР°РЅР°Р»Рё</span>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {INFO_LINKS.map((link) => (
                <a key={link.route} href={infoHref(link.route)} className="flex items-center gap-1.5 text-ios-secondary transition hover:text-ios-blue">
                  <link.icon size={15} /> {link.label}
                </a>
              ))}
            </div>
          </div>
          <p className="text-xs text-ios-secondary">РџСЂРѕСЃС‚Рѕ, СЃРїРѕРєС–Р№РЅРѕ Р№ СЃС‚РІРѕСЂРµРЅРѕ РґР»СЏ С”РґРЅР°РЅРЅСЏ.</p>
        </section>

        <section className="flex items-center justify-center p-5 sm:p-8 lg:p-12">
          <div className="w-full max-w-md rounded-[32px] border border-ios-separator/10 bg-ios-glass/80 p-6 shadow-soft backdrop-blur-2xl sm:p-8">
            <div className="mb-6 flex items-center justify-between lg:hidden"><Logo /></div>
            <div className="mb-7 text-center">
              <div className="mx-auto mb-4"><Mark size={56} className="rounded-[18px] shadow-glow" /></div>
              <h2 className="text-[28px] font-bold tracking-tight">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-ios-secondary">{subtitle}</p>
            </div>
            {savedAccount && mode === 'login' && (
              <div className="ios-glass mb-5 flex items-center gap-3 rounded-[22px] border p-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ios-blue text-lg font-bold text-white">{savedAccount.charAt(0).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-ios-secondary">РћСЃС‚Р°РЅРЅС–Р№ Р°РєР°СѓРЅС‚</p>
                  <p className="truncate text-sm font-semibold">{savedAccount}</p>
                </div>
                <button type="button" className="primary-btn px-4 py-2" onClick={() => { setForm((f) => ({ ...f, identifier: savedAccount })); }}>РЈРІС–Р№С‚Рё</button>
              </div>
            )}
            {notice && (
              <div role="status" className="ios-glass mb-5 flex items-start justify-between gap-3 rounded-2xl border border-amber-500/25 px-3.5 py-3 text-sm text-amber-700 dark:text-amber-300">
                <span className="flex min-w-0 items-start gap-2"><ShieldAlert size={16} className="mt-0.5 shrink-0" /><span>{notice}</span></span>
                <button type="button" onClick={() => setNotice('')} className="shrink-0 font-semibold underline">Р—СЂРѕР·СѓРјС–Р»Рѕ</button>
              </div>
            )}
            <div className="mb-6 grid grid-cols-2 rounded-full bg-ios-fill/10 p-1" role="tablist" aria-label="Р РµР¶РёРј Р°РІС‚РµРЅС‚РёС„С–РєР°С†С–С—">
              {([
                { key: 'login' as const, label: 'РЈРІС–Р№С‚Рё' },
                { key: 'register' as const, label: 'Р РµС”СЃС‚СЂР°С†С–СЏ' },
              ]).map((item) => (
                <button key={item.key} type="button" role="tab" aria-selected={mode === item.key} onClick={() => switchMode(item.key)} className={`rounded-full px-2 py-1.5 text-sm font-semibold transition ${mode === item.key ? 'bg-ios-bg text-ios-label shadow-sm' : 'text-ios-secondary hover:text-ios-label'}`}>{item.label}</button>
              ))}
            </div>

            <form onSubmit={submit} className="space-y-4">
              {mode === 'login' ? (
                <label className="block"><span className="field-label">Р›РѕРіС–РЅ Р°Р±Рѕ email</span><input className="text-input" autoComplete="username" required autoFocus value={form.identifier} onChange={(e) => update('identifier', e.target.value)} placeholder="РІР°С€_Р»РѕРіС–РЅ" /></label>
              ) : (
                <>
                  <label className="block"><span className="field-label">РџРѕРєР°Р·СѓРІР°РЅРµ С–Рј'СЏ</span><input className="text-input" autoComplete="name" required maxLength={60} value={form.displayName} onChange={(e) => update('displayName', e.target.value)} placeholder="РћР»РµРЅР° РљРѕРІР°Р»СЊ" /></label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block"><span className="field-label">Р†Рј'СЏ РєРѕСЂРёСЃС‚СѓРІР°С‡Р°</span><input className="text-input" autoComplete="username" required minLength={3} pattern="[a-zA-Z0-9_]+" value={form.username} onChange={(e) => update('username', e.target.value)} placeholder="olena" /></label>
                    <label className="block"><span className="field-label">Р•Р»РµРєС‚СЂРѕРЅРЅР° РїРѕС€С‚Р°</span><input className="text-input" type="email" autoComplete="email" required value={form.email} onChange={(e) => update('email', e.target.value)} placeholder="olena@mail.com" /></label>
                  </div>
                  <label className="block"><span className="field-label">РќРѕРјРµСЂ С‚РµР»РµС„РѕРЅСѓ <span className="font-normal text-ios-secondary">(РЅРµРѕР±РѕРІвЂ™СЏР·РєРѕРІРѕ)</span></span><input className="text-input" type="tel" autoComplete="tel" minLength={8} maxLength={30} value={form.phone} onChange={(e) => update('phone', e.target.value)} placeholder="+380 50 123 45 67" /><span className="mt-1 block text-[11px] text-ios-secondary">РџРѕС‚СЂС–Р±РµРЅ Р»РёС€Рµ РґР»СЏ РїС–РґС‚РІРµСЂРґР¶РµРЅРЅСЏ РІС…РѕРґСѓ РєРѕРґРѕРј С–Р· SMS.</span></label>
                </>
              )}
              <label className="block"><span className="field-label">РџР°СЂРѕР»СЊ</span><span className="relative block"><input className="text-input pr-11" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} value={form.password} onChange={(e) => update('password', e.target.value)} placeholder="Р©РѕРЅР°Р№РјРµРЅС€Рµ 8 СЃРёРјРІРѕР»С–РІ" /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" aria-label={showPassword ? 'РџСЂРёС…РѕРІР°С‚Рё РїР°СЂРѕР»СЊ' : 'РџРѕРєР°Р·Р°С‚Рё РїР°СЂРѕР»СЊ'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
              {mode === 'register' && <label className="block"><span className="field-label">РџС–РґС‚РІРµСЂРґС–С‚СЊ РїР°СЂРѕР»СЊ</span><span className="relative block"><input className="text-input pr-10" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={form.confirm} onChange={(e) => update('confirm', e.target.value)} placeholder="РџРѕРІС‚РѕСЂС–С‚СЊ РїР°СЂРѕР»СЊ" />{form.confirm && form.confirm === form.password && <Check size={17} className="absolute right-3 top-3 text-emerald-500" />}</span></label>}
              {errorBlock}
              <button type="submit" className="primary-btn mt-2 w-full py-3" disabled={loading || googleLoading}>
                {loading ? <Spinner label={mode === 'login' ? 'Р’С…С–РґвЂ¦' : 'РЎС‚РІРѕСЂРµРЅРЅСЏ Р°РєР°СѓРЅС‚Р°вЂ¦'} className="text-white" /> : <>{mode === 'login' ? 'РЈРІС–Р№С‚Рё РґРѕ Miston' : 'РЎС‚РІРѕСЂРёС‚Рё Р°РєР°СѓРЅС‚'}<ArrowRight size={17} /></>}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-ios-separator/20" />
              <span className="text-[11px] font-semibold uppercase tracking-wide text-ios-secondary">Р°Р±Рѕ</span>
              <span className="h-px flex-1 bg-ios-separator/20" />
            </div>
            <button type="button" onClick={() => void signInGoogle()} disabled={googleLoading || loading} className="secondary-btn flex w-full justify-center gap-2.5 py-3" aria-label={mode === 'login' ? 'РЈРІС–Р№С‚Рё С‡РµСЂРµР· Google' : 'Р—Р°СЂРµС”СЃС‚СЂСѓРІР°С‚РёСЃСЏ С‡РµСЂРµР· Google'}>
              <svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true">
                <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.71-1.57 2.68-3.88 2.68-6.62z" />
                <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.81.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.34A9 9 0 0 0 9 18z" />
                <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.94H.96a9 9 0 0 0 0 8.12l3.01-2.34z" />
                <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.43 1.35l2.58-2.58C13.47.89 11.43 0 9 0A9 9 0 0 0 .96 4.94l3.01 2.34C4.68 5.16 6.66 3.58 9 3.58z" />
              </svg>
              {googleLoading ? 'РџС–РґРєР»СЋС‡Р°С”РјРѕвЂ¦' : mode === 'login' ? 'РЈРІС–Р№С‚Рё С‡РµСЂРµР· Google' : 'Р—Р°СЂРµС”СЃС‚СЂСѓРІР°С‚РёСЃСЏ С‡РµСЂРµР· Google'}
            </button>
            <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-ios-secondary"><Mail size={13} /> РџРѕС€С‚Р° Р°РєР°СѓРЅС‚Р° РґРѕСЃС‚СѓРїРЅР° Сѓ РїСЂРѕС„С–Р»С– РїС–СЃР»СЏ РІС…РѕРґСѓ.</p>
            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-ios-secondary"><LockKeyhole size={13} /> Р’Р°С€Р° СЃРµСЃС–СЏ Р±РµР·РїРµС‡РЅРѕ Р·Р±РµСЂС–РіР°С”С‚СЊСЃСЏ РЅР° С†СЊРѕРјСѓ РїСЂРёСЃС‚СЂРѕС—</div>
            <AppDownload />
            <nav className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs" aria-label="РЎС‚РѕСЂС–РЅРєРё РїСЂРѕС”РєС‚Сѓ">
              {INFO_LINKS.map((link) => (
                <a key={link.route} href={infoHref(link.route)} className="flex items-center gap-1.5 text-ios-secondary transition hover:text-ios-blue">
                  <link.icon size={13} /> {link.label}
                </a>
              ))}
            </nav>
          </div>
        </section>
      </div>
      <div className="pointer-events-none absolute bottom-8 left-8 hidden opacity-30 xl:block"><Users size={180} strokeWidth={.5} /></div>
    </main>
  );
}
