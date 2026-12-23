import { ArrowRight, Check, ChevronDown, Phone, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api';
import { SESSION_NOTICE_KEY, useAuth } from '../../contexts/AuthContext';
import { errorMessage } from '../../utils/format';
import { confirmFirebasePhone, resetFirebasePhone, startFirebasePhone } from '../../utils/firebase';
import { Mark } from '../common/Logo';
import { Spinner } from '../common/Spinner';
import { openInfo } from '../../router/infoRoute';

type Step = 'phone' | 'code';

const COUNTRIES = [
  { code: 'UA', name: 'Ukraine', dial: '+380', flag: '🇺🇦', placeholder: '50 123 45 67' },
  { code: 'PL', name: 'Poland', dial: '+48', flag: '🇵🇱', placeholder: '501 234 567' },
  { code: 'DE', name: 'Germany', dial: '+49', flag: '🇩🇪', placeholder: '1512 3456789' },
  { code: 'US', name: 'United States', dial: '+1', flag: '🇺🇸', placeholder: '201 555 0123' },
  { code: 'GB', name: 'United Kingdom', dial: '+44', flag: '🇬🇧', placeholder: '7400 123456' },
];

export function AuthPage() {
  const { applySession } = useAuth();
  const [step, setStep] = useState<Step>('phone');
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [localNumber, setLocalNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const value = sessionStorage.getItem(SESSION_NOTICE_KEY);
    if (value) { sessionStorage.removeItem(SESSION_NOTICE_KEY); setNotice(value); }
  }, []);

  const fullPhone = useMemo(() => {
    const digits = localNumber.replace(/[^\d]/g, '').replace(/^0+/, '');
    return `${country.dial}${digits}`;
  }, [country, localNumber]);

  async function start(event: FormEvent) {
    event.preventDefault();
    setError('');
    const digits = localNumber.replace(/[^\d]/g, '');
    if (digits.length < 6) { setError('Введіть номер телефону.'); return; }
    setLoading(true);
    try {
      if (fullPhone === '+1111111111') {
        const res = await api.auth.demoLogin(fullPhone);
        applySession({ token: res.token, refreshToken: res.refreshToken, user: res.user });
        return;
      }
      await startFirebasePhone(fullPhone, 'recaptcha-container');
      setPhone(fullPhone);
      setStep('code');
      setNotice('Код підтвердження надіслано по SMS.');
    } catch (cause) {
      setError(errorMessage(cause));
      resetFirebasePhone();
    } finally {
      setLoading(false);
    }
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (code.trim().length < 6) { setError('Введіть код з SMS.'); return; }
    setLoading(true);
    try {
      const idToken = await confirmFirebasePhone(code.trim());
      const res = await api.auth.mistonPhoneFirebase({
        idToken,
        ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
      });
      applySession({ token: res.token, refreshToken: res.refreshToken, user: res.user });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-viewport subtle-scrollbar relative overflow-y-auto bg-ios-bg">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[28rem] w-[28rem] rounded-full bg-ios-blue/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-ios-blue/[.07] blur-3xl" />
      <div className="relative mx-auto flex min-h-full max-w-lg items-center justify-center p-5 sm:p-8">
        <div className="w-full rounded-[32px] border border-ios-separator/10 bg-ios-glass/80 p-6 shadow-soft backdrop-blur-2xl sm:p-8">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex justify-center"><Mark size={72} /></div>
            <h1 className="text-[28px] font-bold tracking-tight">Miston</h1>
            <p className="mt-2 text-sm leading-6 text-ios-secondary">
              {step === 'phone' ? 'Введіть номер телефону для входу або реєстрації' : `Код підтвердження для ${phone}`}
            </p>
          </div>

          {notice && (
            <div role="status" className="ios-glass mb-5 flex items-start justify-between gap-3 rounded-2xl border border-amber-500/25 px-3.5 py-3 text-sm text-amber-700 dark:text-amber-300">
              <span className="flex min-w-0 items-start gap-2"><ShieldAlert size={16} className="mt-0.5 shrink-0" /><span>{notice}</span></span>
              <button type="button" onClick={() => setNotice('')} className="shrink-0 font-semibold underline">Ок</button>
            </div>
          )}

          {step === 'phone' ? (
            <form onSubmit={start} className="space-y-4">
              <label className="block">
                <span className="field-label">Країна</span>
                <div className="relative">
                  <select className="text-input appearance-none pr-10" value={country.code} onChange={(e) => setCountry(COUNTRIES.find((c) => c.code === e.target.value) || COUNTRIES[0])}>
                    {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.flag} {c.name} ({c.dial})</option>)}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ios-secondary" />
                </div>
              </label>
              <label className="block">
                <span className="field-label">Номер телефону</span>
                <div className="flex gap-2">
                  <div className="text-input flex w-24 shrink-0 items-center justify-center font-semibold text-ios-label">{country.dial}</div>
                  <input className="text-input" type="tel" autoComplete="tel" required value={localNumber} onChange={(e) => setLocalNumber(e.target.value)} placeholder={country.placeholder} />
                </div>
              </label>
              {error && <div role="alert" className="ios-glass rounded-2xl border border-rose-500/25 px-3.5 py-3 text-sm text-rose-600 dark:text-rose-300">{error}</div>}
              <div id="recaptcha-container" />
              <button type="submit" className="primary-btn mt-2 w-full py-3" disabled={loading}>
                {loading ? <Spinner label={fullPhone === '+1111111111' ? 'Входимо…' : 'Надсилаємо код…'} className="text-white" /> : <>{fullPhone === '+1111111111' ? 'Увійти в тестовий акаунт' : 'Далі'} <ArrowRight size={17} /></>}
              </button>
              <div className="rounded-2xl border border-ios-blue/15 bg-ios-blue/[.04] p-3 text-center text-xs text-ios-secondary">
                <p><strong className="text-ios-label">Тестовий акаунт: +1 111111111</strong></p>
                <p className="mt-1">Спільний демопрофіль. Не використовуйте його для приватних даних.</p>
                <button type="button" className="mt-2 font-semibold text-ios-blue underline" onClick={() => { setCountry(COUNTRIES.find((item) => item.code === 'US') || COUNTRIES[0]); setLocalNumber('111111111'); }}>
                  Заповнити номер
                </button>
              </div>
              <div className="flex items-center justify-center gap-2 text-xs text-ios-secondary"><ShieldCheck size={13} /> Код підтвердження прийде по SMS (Firebase)</div>
              <button type="button" className="secondary-btn w-full" onClick={() => openInfo('account')}>Увійти через MIST Account</button>
            </form>
          ) : (
            <form onSubmit={confirm} className="space-y-4">
              <div className="ios-glass flex items-start gap-3 rounded-[20px] border p-4 text-sm text-ios-secondary">
                <Phone size={20} className="mt-0.5 shrink-0 text-ios-blue" />
                <p>Введіть код з SMS. Якщо номер вже зареєстрований — ви увійдете. Якщо ні — акаунт буде створено.</p>
              </div>
              <label className="block">
                <span className="field-label">Код з SMS</span>
                <input className="text-input text-center text-lg tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" />
              </label>
              <label className="block">
                <span className="field-label">Ваше імʼя (необовʼязково)</span>
                <input className="text-input" autoComplete="name" maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Як вас називати" />
              </label>
              {error && <div role="alert" className="ios-glass rounded-2xl border border-rose-500/25 px-3.5 py-3 text-sm text-rose-600 dark:text-rose-300">{error}</div>}
              <button type="submit" className="primary-btn mt-2 w-full py-3" disabled={loading || code.trim().length < 6}>
                {loading ? <Spinner label="Перевіряємо…" className="text-white" /> : <>Далі <Check size={17} /></>}
              </button>
              <button type="button" className="secondary-btn w-full" disabled={loading} onClick={() => { resetFirebasePhone(); setStep('phone'); setCode(''); setError(''); setNotice(''); }}>Змінити номер</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
