import { ArrowRight, Check, ChevronDown, MessageCircle, Phone, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api';
import { SESSION_NOTICE_KEY, useAuth } from '../../contexts/AuthContext';
import { errorMessage } from '../../utils/format';
import { Mark } from '../common/Logo';
import { Spinner } from '../common/Spinner';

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
  const [status, setStatus] = useState<'existing' | 'new_user' | null>(null);
  const [delivery, setDelivery] = useState<'bot' | 'sms' | null>(null);
  const [debugCode, setDebugCode] = useState<string | null>(null);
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
      const res = await api.auth.mistonPhoneStart(fullPhone);
      setPhone(res.phone || fullPhone);
      setStatus(res.status);
      setDelivery(res.delivery);
      setDebugCode(res.debugCode ?? null);
      setStep('code');
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  async function confirm(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (code.trim().length !== 6) { setError('Введіть 6-значний код.'); return; }
    setLoading(true);
    try {
      const res = await api.auth.mistonPhoneConfirm({
        phone,
        code: code.trim(),
        ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
      });
      applySession({ token: res.token, refreshToken: res.refreshToken, user: res.user });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setLoading(false);
    }
  }

  async function resendSms() {
    setError('');
    setLoading(true);
    try {
      const res = await api.auth.mistonPhoneStart(phone);
      setDelivery(res.delivery);
      setDebugCode(res.debugCode ?? null);
      setNotice('Код надіслано ще раз.');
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
            <div className="mx-auto mb-4"><Mark size={56} className="rounded-[18px] shadow-glow" /></div>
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
              <button type="submit" className="primary-btn mt-2 w-full py-3" disabled={loading}>
                {loading ? <Spinner label="Перевіряємо…" className="text-white" /> : <>Далі <ArrowRight size={17} /></>}
              </button>
              <div className="flex items-center justify-center gap-2 text-xs text-ios-secondary"><ShieldCheck size={13} /> Код підтвердження надійде на телефон або в бот</div>
            </form>
          ) : (
            <form onSubmit={confirm} className="space-y-4">
              <div className="ios-glass flex items-start gap-3 rounded-[20px] border p-4 text-sm text-ios-secondary">
                {delivery === 'bot' ? <MessageCircle size={20} className="mt-0.5 shrink-0 text-ios-blue" /> : <Phone size={20} className="mt-0.5 shrink-0 text-ios-blue" />}
                <p>
                  {status === 'existing'
                    ? (delivery === 'bot' ? 'Номер вже зареєстрований. Код надіслано в бот Miston.' : 'Номер вже зареєстрований. Код надіслано в SMS.')
                    : 'Цей номер ще не зареєстрований. Ми надіслали код у SMS — після підтвердження акаунт буде створено.'}
                </p>
              </div>
              {debugCode && <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-3 text-sm text-amber-700 dark:text-amber-300">Тестовий код: <b>{debugCode}</b></div>}
              <label className="block">
                <span className="field-label">Код підтвердження</span>
                <input className="text-input text-center text-lg tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" required pattern="\d{6}" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" />
              </label>
              {status === 'new_user' && (
                <label className="block">
                  <span className="field-label">Ваше імʼя (необовʼязково)</span>
                  <input className="text-input" autoComplete="name" maxLength={80} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Як вас називати" />
                </label>
              )}
              {error && <div role="alert" className="ios-glass rounded-2xl border border-rose-500/25 px-3.5 py-3 text-sm text-rose-600 dark:text-rose-300">{error}</div>}
              <button type="submit" className="primary-btn mt-2 w-full py-3" disabled={loading || code.length !== 6}>
                {loading ? <Spinner label="Перевіряємо…" className="text-white" /> : <>Далі <Check size={17} /></>}
              </button>
              <button type="button" className="secondary-btn w-full" disabled={loading} onClick={() => void resendSms()}>Надіслати код в SMS</button>
              <button type="button" className="secondary-btn w-full" onClick={() => { setStep('phone'); setCode(''); setError(''); setDebugCode(null); }}>Змінити номер</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
