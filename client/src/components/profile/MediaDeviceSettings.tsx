import { Camera, Mic, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { getCallDeviceId } from '../../utils/mediaDevices';

type InputKind = 'audioinput' | 'videoinput';
type InputDevice = MediaDeviceInfo & { kind: InputKind };

const storageKeys: Record<InputKind, string> = {
  audioinput: 'miston.call.audioDevice',
  videoinput: 'miston.call.videoDevice',
};

export function MediaDeviceSettings() {
  const [devices, setDevices] = useState<InputDevice[]>([]);
  const [selected, setSelected] = useState<Record<InputKind, string>>({
    audioinput: getCallDeviceId('audioinput') || '',
    videoinput: getCallDeviceId('videoinput') || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async (requestPermission = false) => {
    setLoading(true);
    setError('');
    let stream: MediaStream | undefined;
    try {
      if (!navigator.mediaDevices?.enumerateDevices) throw new Error('Браузер не підтримує вибір пристроїв.');
      if (requestPermission) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      }
      const available = await navigator.mediaDevices.enumerateDevices();
      const inputs = available.filter((item): item is InputDevice => item.kind === 'audioinput' || item.kind === 'videoinput');
      setDevices(inputs);
      setSelected((current) => ({
        audioinput: inputs.some((item) => item.kind === 'audioinput' && item.deviceId === current.audioinput) ? current.audioinput : getCallDeviceId('audioinput') || '',
        videoinput: inputs.some((item) => item.kind === 'videoinput' && item.deviceId === current.videoinput) ? current.videoinput : getCallDeviceId('videoinput') || '',
      }));
    } catch (cause) {
      setError(cause instanceof DOMException && cause.name === 'NotAllowedError'
        ? 'Доступ не надано. Дозволь мікрофон і камеру в браузері, щоб побачити назви пристроїв.'
        : cause instanceof Error ? cause.message : 'Не вдалося отримати список пристроїв.');
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(false); }, [refresh]);

  function choose(kind: InputKind, value: string) {
    setSelected((current) => ({ ...current, [kind]: value }));
    try {
      if (value) localStorage.setItem(storageKeys[kind], value);
      else localStorage.removeItem(storageKeys[kind]);
    } catch { setError('Не вдалося зберегти вибір на цьому пристрої.'); }
  }

  const audioDevices = devices.filter((device) => device.kind === 'audioinput');
  const videoDevices = devices.filter((device) => device.kind === 'videoinput');

  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">Вибрані пристрої використовуватимуться для наступних дзвінків на цьому пристрої. Miston не вмикає камеру чи мікрофон без твоєї дії.</p>
      <DevicePicker icon={<Mic size={17} />} label="Мікрофон" kind="audioinput" devices={audioDevices} value={selected.audioinput} onChange={choose} />
      <DevicePicker icon={<Camera size={17} />} label="Камера" kind="videoinput" devices={videoDevices} value={selected.videoinput} onChange={choose} />
      <button type="button" className="secondary-btn" onClick={() => void refresh(true)} disabled={loading}><RefreshCw size={15} className={loading ? 'animate-spin' : ''} />{loading ? 'Пошук пристроїв…' : 'Оновити список пристроїв'}</button>
      {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{error}</p>}
      <p className="text-xs leading-5 text-ios-secondary">Натискання «Оновити список» запитує дозвіл браузера й одразу вимикає потоки після отримання назв пристроїв.</p>
    </div>
  );
}

function DevicePicker({ icon, label, kind, devices, value, onChange }: {
  icon: ReactNode;
  label: string;
  kind: InputKind;
  devices: InputDevice[];
  value: string;
  onChange: (kind: InputKind, value: string) => void;
}) {
  return (
    <label className="block">
      <span className="field-label flex items-center gap-2">{icon}{label}</span>
      <select className="text-input" value={value} onChange={(event) => onChange(kind, event.target.value)}>
        <option value="">За замовчуванням</option>
        {devices.map((device, index) => <option key={device.deviceId || `${device.kind}-${index}`} value={device.deviceId}>{device.label || `${label} ${index + 1}`}</option>)}
      </select>
    </label>
  );
}
