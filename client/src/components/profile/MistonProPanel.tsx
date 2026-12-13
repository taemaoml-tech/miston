import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import { BadgeCheck, Check, Crown, Palette, Sparkles, SlidersHorizontal, WandSparkles } from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import type { StarCosmetic, StarCosmetics } from '../../types/models';
import { Avatar } from '../common/Avatar';
import { Modal } from '../common/Modal';
import { paletteFromColor } from '../../utils/pro';
import { StarDisplayName } from '../star/StarDisplayName';

type PanelId = 'profile' | 'badges' | 'effects' | 'themes' | 'personalize' | 'demo';
type Slot = 'frame' | 'profile_background' | 'badge' | 'message_effect' | 'theme' | 'nickname' | 'avatar_effect';
type Option = { slot: Slot; id: string; name: string; icon: string; type: StarCosmetic['type']; config: Record<string, unknown>; description?: string };

const frames: Option[] = [
  ['gold', 'Золотиста', '👑', ['#fbbf24', '#f97316']], ['neon', 'Неонова', '💠', ['#22d3ee', '#a855f7']],
  ['fire', 'Вогняна', '🔥', ['#fb7185', '#f97316']], ['ice', 'Крижана', '❄️', ['#7dd3fc', '#6366f1']],
  ['cosmos', 'Космічна', '🌌', ['#8b5cf6', '#ec4899']], ['rainbow', 'Веселкова', '🌈', ['#f43f5e', '#8b5cf6', '#06b6d4']],
  ['diamond', 'Діамантова', '💎', ['#67e8f9', '#818cf8']], ['animated', 'Анімована', '✨', ['#f472b6', '#818cf8', '#34d399']],
].map(([id, name, icon, gradient]) => ({ slot: 'frame' as const, id: `pro-frame-${id}`, name: String(name), icon: String(icon), type: 'profile_frame' as const, config: { gradient, glow: (gradient as string[])[0], animated: id === 'animated', proOnly: true } }));

const backgrounds: Option[] = [
  ['cosmos', 'Космічний', ['#111827', '#4338ca', '#7e22ce']], ['city', 'Нічне місто', ['#0f172a', '#1d4ed8', '#312e81']],
  ['aurora', 'Полярне сяйво', ['#064e3b', '#0e7490', '#312e81']], ['neon', 'Неоновий', ['#18181b', '#be185d', '#6d28d9']],
  ['gradient', 'Градієнтний', ['#2563eb', '#7c3aed', '#db2777']], ['abstract', 'Абстрактний', ['#0f766e', '#2563eb', '#9333ea']],
  ['motion', 'Преміум-анімований', ['#7c3aed', '#db2777', '#ea580c']],
].map(([id, name, gradient]) => ({ slot: 'profile_background' as const, id: `pro-bg-${id}`, name: String(name), icon: '🪄', type: 'profile_background' as const, config: { gradient, animated: id === 'motion', proOnly: true } }));

const badges: Option[] = [
  ['pro', 'Золотий Pro', '✦'], ['diamond', 'Діамант', '💎'], ['crown', 'Корона', '👑'], ['flame', 'Полум’я', '🔥'],
  ['star', 'Зірка', '⭐'], ['bolt', 'Блискавка', '⚡'], ['cosmos', 'Космос', '🌌'], ['sparkle', 'Анімований блиск', '✨'],
].map(([id, name, emoji]) => ({ slot: 'badge', id: `pro-badge-${id}`, name: String(name), icon: String(emoji), type: 'badge' as const, config: { emoji, label: name, animated: id === 'sparkle', proOnly: true } }));

const effects: Option[] = [
  ['smooth', 'Плавна поява', '🌊'], ['neon', 'Неонове сяйво', '💡'], ['shimmer', 'Блиск', '✨'],
  ['particles', 'Частинки', '✳️'], ['gradient', 'Градієнтна анімація', '🌈'], ['reactions', 'Анімація реакцій', '💬'],
].map(([kind, name, icon]) => ({ slot: 'message_effect', id: `pro-effect-${kind}`, name: String(name), icon: String(icon), type: 'message_effect' as const, config: { kind, intensity: 0.5, enabled: true, proOnly: true } }));

const themes: Option[] = [
  ['cosmos', 'Космічна', '#312e81', '#7c3aed'], ['neon', 'Неонова', '#18181b', '#d946ef'], ['gold', 'Золота', '#422006', '#d97706'],
  ['dark', 'Темна преміум', '#111827', '#64748b'], ['ice', 'Крижана', '#0c4a6e', '#0ea5e9'], ['fire', 'Вогняна', '#7f1d1d', '#f97316'],
  ['aurora', 'Полярна', '#064e3b', '#14b8a6'], ['violet', 'Фіолетова', '#3b0764', '#a855f7'],
  ['abstract', 'Абстрактна', '#164e63', '#0891b2'], ['gradient', 'Градієнтна', '#1d4ed8', '#db2777'],
].map(([id, name, background, accent]) => ({ slot: 'theme' as const, id: `pro-theme-${id}`, name: String(name), icon: '🎨', type: 'theme' as const, config: { background: `linear-gradient(135deg, ${background}, ${accent})`, surfaceColor: background, bubbleColor: accent, accent, palette: paletteFromColor(String(accent)), textColor: '#ffffff', proOnly: true } }));

const cards: Array<{ id: PanelId; title: string; text: string; Icon: typeof Crown }> = [
  { id: 'profile', title: 'Рамки та фони профілю', text: 'Ексклюзивні рамки, градієнти та власне зображення.', Icon: Sparkles },
  { id: 'badges', title: 'Ексклюзивні значки', text: 'Pro, діамант, корона й інші значки біля імені.', Icon: BadgeCheck },
  { id: 'effects', title: 'Ефекти повідомлень', text: 'Легкі ефекти з налаштуванням інтенсивності.', Icon: WandSparkles },
  { id: 'themes', title: 'Pro-теми чатів', text: 'Фон, бульбашки та акцентні кольори.', Icon: Palette },
  { id: 'personalize', title: 'Персоналізація', text: 'Кольори профілю, стиль імені, аватар і бульбашки.', Icon: SlidersHorizontal },
  { id: 'demo', title: 'Miston Pro DEMO', text: '7 днів демонстраційного доступу без оплати.', Icon: Crown },
];

function toCosmetic(option: Option, extra: Record<string, unknown> = {}): StarCosmetic {
  return { itemId: option.id, name: option.name, icon: option.icon, type: option.type, config: { ...option.config, ...extra, proOnly: true } };
}

function readableTextColor(background: unknown, preferred: unknown): string {
  if (typeof background !== 'string' || !/^#[\da-f]{6}$/i.test(background)) return '#ffffff';
  const relativeLuminance = (color: string) => {
    const channels = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16) / 255)
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
  };
  const bgLuminance = relativeLuminance(background);
  const ratio = (fg: number) => (Math.max(bgLuminance, fg) + 0.05) / (Math.min(bgLuminance, fg) + 0.05);
  if (typeof preferred === 'string' && /^#[\da-f]{6}$/i.test(preferred) && ratio(relativeLuminance(preferred)) >= 4.5) return preferred;
  return bgLuminance > 0.179 ? '#111827' : '#ffffff';
}

function accessibleCosmetic(value: StarCosmetic | null): StarCosmetic | null {
  if (!value || value.type !== 'theme' || typeof value.config.bubbleColor !== 'string') return value;
  const suggested = readableTextColor(value.config.bubbleColor, value.config.textColor);
  return { ...value, config: { ...value.config, textColor: suggested } };
}

function isDemoActive(cosmetics: StarCosmetics | undefined) {
  const demo = cosmetics?.proDemo;
  return Boolean(demo && 'expiresAt' in demo && Date.parse(demo.expiresAt) > Date.now());
}

async function imageAsDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) throw new Error('Оберіть зображення до 8 МБ.');
  const image = await createImageBitmap(file);
  if (!image.width || !image.height) { image.close(); throw new Error('Це зображення не вдалося прочитати.'); }
  const scale = Math.min(1, 960 / image.width, 600 / image.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext('2d');
  if (!context) { image.close(); throw new Error('Браузер не може обробити це зображення.'); }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const value = canvas.toDataURL('image/jpeg', 0.72);
  if (value.length > 400_000) throw new Error('Зменшене зображення завелике. Оберіть інше фото.');
  return value;
}

export function MistonProPanel() {
  const { user, updateUser } = useAuth();
  const [activePanel, setActivePanel] = useState<PanelId | null>(null);
  const [selected, setSelected] = useState<Option | null>(null);
  const [customImage, setCustomImage] = useState<Option | null>(null);
  const [intensity, setIntensity] = useState(0.5);
  const [customGradient, setCustomGradient] = useState(['#38bdf8', '#a78bfa']);
  const [effectsEnabled, setEffectsEnabled] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDemo, setConfirmDemo] = useState(false);
  const cosmetics = user?.cosmetics;
  const active = isDemoActive(cosmetics);
  const demo = cosmetics?.proDemo && 'expiresAt' in cosmetics.proDemo ? cosmetics.proDemo : null;

  const previewCosmetics = useMemo(() => {
    if (!selected) return cosmetics;
    return { ...cosmetics, proDemo: active ? cosmetics?.proDemo : { activatedAt: new Date().toISOString(), expiresAt: '9999-12-31T23:59:59.999Z' }, [selected.slot]: toCosmetic(selected, selected.slot === 'message_effect' ? { intensity, enabled: effectsEnabled } : {}) } as StarCosmetics;
  }, [cosmetics, selected, intensity, effectsEnabled]);

  async function persist(slot: Slot, value: StarCosmetic | null) {
    if (!active) { setError('Спочатку активуйте безкоштовний Miston Pro DEMO.'); setActivePanel('demo'); return; }
    if (!user) return;
    setBusy(true); setError('');
    try {
      let valueToSave = value;
      const image = valueToSave?.config.image;
      if (slot === 'profile_background' && valueToSave && typeof image === 'string' && image.startsWith('data:image/')) {
        const blob = await (await fetch(image)).blob();
        const backgroundFile = new File([blob], 'miston-profile-background.jpg', { type: 'image/jpeg' });
        const uploaded = await api.users.uploadProBackground(backgroundFile);
        valueToSave = { ...valueToSave, config: { ...valueToSave.config, image: uploaded.imageUrl } };
      }
      const response = await api.users.updateProCosmetics({ [slot]: accessibleCosmetic(valueToSave) } as Partial<StarCosmetics>);
      updateUser(response.user);
      setSelected(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не вдалося зберегти персоналізацію.');
    } finally { setBusy(false); }
  }

  async function activateDemo() {
    setBusy(true); setError('');
    try { const response = await api.users.activateProDemo(); updateUser(response.user); setConfirmDemo(false); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Не вдалося активувати демо.'); }
    finally { setBusy(false); }
  }

  async function uploadBackground(file?: File) {
    if (!file) return;
    setBusy(true); setError('');
    try {
      const image = await imageAsDataUrl(file);
      const option: Option = { slot: 'profile_background', id: 'pro-bg-custom', name: 'Власне зображення', icon: '🖼️', type: 'profile_background', config: { image, proOnly: true } };
      setCustomImage(option); setSelected(option);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Не вдалося прочитати зображення.'); }
    finally { setBusy(false); }
  }

  const optionGrid = (items: Option[]) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {items.map((option) => {
        const gradient = option.config.gradient as string[] | undefined;
        const bg = typeof option.config.background === 'string' ? option.config.background : gradient ? `linear-gradient(135deg, ${gradient.join(', ')})` : undefined;
        const image = typeof option.config.image === 'string' ? option.config.image : undefined;
        return <button key={option.id} type="button" onClick={() => { setSelected(option); setError(''); }} className={`overflow-hidden rounded-2xl border text-left transition ${selected?.id === option.id ? 'border-ios-blue ring-2 ring-ios-blue/30' : 'border-ios-separator/15 hover:border-ios-blue/50'}`}>
          <span className="flex h-16 items-center justify-center text-2xl" style={{ background: bg, backgroundImage: image ? `url(${image})` : undefined, backgroundSize: 'cover' }}>{option.slot === 'frame' ? <span className="rounded-full border-4 p-2" style={{ borderImage: gradient ? `linear-gradient(135deg,${gradient.join(',')}) 1` : undefined }}>👤</span> : option.icon}</span>
          <span className="block truncate px-2.5 py-2 text-xs font-semibold">{option.name}</span>
        </button>;
      })}
    </div>
  );

  if (!user) return null;
  const panelItems = activePanel === 'profile' ? [...frames, ...backgrounds, ...(customImage ? [customImage] : [])]
    : activePanel === 'badges' ? badges : activePanel === 'effects' ? effects : activePanel === 'themes' ? themes
      : activePanel === 'personalize' ? [
        { slot: 'nickname' as const, id: 'pro-name-gradient', name: 'Градієнт імені', icon: 'Aa', type: 'nickname_color' as const, config: { gradient: ['#38bdf8', '#a78bfa', '#f472b6'], animated: true, proOnly: true } },
        { slot: 'nickname' as const, id: 'pro-name-gold', name: 'Золотий стиль імені', icon: 'Aa', type: 'nickname_color' as const, config: { gradient: ['#fde68a', '#f59e0b'], proOnly: true } },
        { slot: 'avatar_effect' as const, id: 'pro-avatar-orbit', name: 'Космічна орбіта', icon: '🪐', type: 'avatar_effect' as const, config: { effect: 'orbit', color: '#8b5cf6', proOnly: true } },
        { slot: 'avatar_effect' as const, id: 'pro-avatar-pulse', name: 'Неоновий пульс', icon: '💫', type: 'avatar_effect' as const, config: { effect: 'pulse', color: '#06b6d4', proOnly: true } },
        { slot: 'theme' as const, id: 'pro-custom-palette', name: 'Власні кольори', icon: '🎨', type: 'theme' as const, config: { background: 'linear-gradient(135deg,#0f172a,#334155)', surfaceColor: '#0f172a', bubbleColor: '#0ea5e9', accent: '#38bdf8', palette: paletteFromColor('#38bdf8'), textColor: '#ffffff', proOnly: true } },
        { slot: 'theme' as const, id: 'pro-bubble-outline', name: 'Контурна бульбашка', icon: '▢', type: 'theme' as const, config: { background: 'linear-gradient(135deg,#0f172a,#334155)', surfaceColor: '#0f172a', bubbleColor: '#1e293b', accent: '#38bdf8', palette: paletteFromColor('#38bdf8'), textColor: '#ffffff', bubbleStyle: 'outline', proOnly: true } },
        { slot: 'theme' as const, id: 'pro-bubble-gradient', name: 'Градієнтна бульбашка', icon: '◒', type: 'theme' as const, config: { background: 'linear-gradient(135deg,#0f172a,#334155)', surfaceColor: '#0f172a', bubbleColor: '#7c3aed', accent: '#a78bfa', palette: paletteFromColor('#a78bfa'), textColor: '#ffffff', bubbleStyle: 'gradient', proOnly: true } },
      ] : [];

  return <div className="space-y-4">
    <div className="relative overflow-hidden rounded-[26px] border border-amber-400/25 bg-gradient-to-br from-amber-500/15 via-violet-500/10 to-cyan-500/10 p-5">
      <div className="absolute -right-8 -top-12 h-40 w-40 rounded-full bg-amber-400/15 blur-3xl" />
      <div className="relative flex items-center gap-3"><Avatar name={user.displayName} src={user.avatarUrl} size="lg" cosmetics={previewCosmetics} /><div className="min-w-0"><p className="flex flex-wrap items-center gap-2 text-lg font-bold"><StarDisplayName name={user.displayName} cosmetics={previewCosmetics} verified={user.isVerified} />{active && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white">PRO</span>}</p><p className="text-xs text-ios-secondary">Попередній перегляд персоналізації</p></div></div>
      {previewCosmetics?.profile_background && <div className="mt-3 h-10 rounded-xl border border-white/10" style={{ background: (previewCosmetics.profile_background.config.background as string) || `linear-gradient(135deg, ${((previewCosmetics.profile_background.config.gradient as string[]) || []).join(',')})`, backgroundImage: typeof previewCosmetics.profile_background.config.image === 'string' ? `url(${previewCosmetics.profile_background.config.image})` : undefined, backgroundSize: 'cover' }} />}
      {selected?.slot === 'theme' && <div className="mt-3 overflow-hidden rounded-2xl border border-white/15 shadow-lg" style={{ background: String(selected.config.background ?? '#111827') }}><div className="flex items-center gap-2 border-b border-white/15 bg-black/15 px-3 py-2"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: String(selected.config.accent ?? '#38bdf8') }} /><span className="text-xs font-bold text-white">Miston · Усі розділи</span></div><div className="space-y-2 p-3"><div className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs text-white"><span className="h-6 w-6 rounded-full bg-white/20" />Чати, профіль і налаштування</div><div className="flex justify-end"><span className={`rounded-2xl px-3 py-2 text-xs font-semibold text-white shadow ${selected.config.bubbleStyle === 'outline' ? 'pro-bubble-outline' : selected.config.bubbleStyle === 'gradient' ? 'pro-bubble-gradient' : ''}`} style={{ backgroundColor: String(selected.config.bubbleColor ?? '#2563eb'), color: readableTextColor(selected.config.bubbleColor, selected.config.textColor), '--pro-bubble-color': String(selected.config.bubbleColor ?? '#2563eb') } as CSSProperties}>Привіт! Тема змінює весь Miston.</span></div></div></div>}
      {selected?.slot === 'message_effect' && <div className="mt-3 flex justify-end"><span className={`rounded-2xl bg-ios-blue px-3 py-2 text-xs font-semibold text-white ${effectsEnabled ? `pro-message-${String(selected.config.kind)}` : ''}`} style={{ '--pro-effect-intensity': intensity, '--pro-effect-glow': `${Math.round(intensity * 16)}px` } as CSSProperties}>Приклад ефекту повідомлення</span></div>}
      {selected?.slot === 'message_effect' && <label className="mt-4 flex items-center gap-3 text-xs">Інтенсивність <input className="flex-1 accent-amber-500" type="range" min="0" max="1" step="0.05" value={intensity} onChange={(event) => setIntensity(Number(event.target.value))} /><span>{Math.round(intensity * 100)}%</span></label>}
      {selected?.slot === 'message_effect' && <label className="mt-2 flex items-center gap-2 text-xs"><input type="checkbox" checked={effectsEnabled} onChange={(event) => setEffectsEnabled(event.target.checked)} />Ефекти увімкнено</label>}
    </div>
    {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    {selected && <div className="flex flex-wrap gap-2"><button type="button" className="primary-btn" disabled={busy || !active} onClick={() => void persist(selected.slot, toCosmetic(selected, selected.slot === 'message_effect' ? { intensity, enabled: effectsEnabled } : {}))}><Check size={15} /> Застосувати</button><button type="button" className="secondary-btn" disabled={busy || !active} onClick={() => void persist(selected.slot, null)}>Прибрати</button>{!active && <button type="button" className="secondary-btn" onClick={() => setActivePanel('demo')}>Активувати DEMO</button>}</div>}
    <div className="grid gap-3 sm:grid-cols-2">
      {cards.map(({ id, title, text, Icon }) => <article key={id} className="rounded-2xl border border-ios-separator/15 bg-ios-bg/50 p-4">
        <div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/20 to-violet-500/20 text-amber-500"><Icon size={19} /></span><h3 className="text-sm font-bold">{title}</h3></div>
        <p className="mt-2 min-h-9 text-xs leading-5 text-ios-secondary">{text}</p>
        <button type="button" onClick={() => { setActivePanel(id); setSelected(null); setError(''); }} className="secondary-btn mt-3 min-h-9 w-full justify-center">Переглянути</button>
      </article>)}
    </div>
    {activePanel && activePanel !== 'demo' && <section className="rounded-2xl border border-ios-separator/15 p-4">
      <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-sm font-bold">{cards.find((card) => card.id === activePanel)?.title}</h3><button type="button" className="secondary-btn min-h-8 px-3" onClick={() => setActivePanel(null)}>Готово</button></div>
      {active && <div className="mb-3 flex flex-wrap gap-2">{(activePanel === 'profile' ? [{ slot: 'frame' as Slot, label: 'Прибрати рамку' }, { slot: 'profile_background' as Slot, label: 'Прибрати фон' }] : activePanel === 'badges' ? [{ slot: 'badge' as Slot, label: 'Прибрати значок' }] : activePanel === 'effects' ? [{ slot: 'message_effect' as Slot, label: 'Вимкнути ефекти' }] : activePanel === 'themes' ? [{ slot: 'theme' as Slot, label: 'Стандартна тема' }] : [{ slot: 'nickname' as Slot, label: 'Стандартне ім’я' }, { slot: 'avatar_effect' as Slot, label: 'Прибрати ефект аватара' }, { slot: 'theme' as Slot, label: 'Стандартні кольори' }]).map(({ slot, label }) => <button key={slot} type="button" className="secondary-btn min-h-8 px-3 text-xs" disabled={busy || !cosmetics?.[slot]} onClick={() => void persist(slot, null)}>{label}</button>)}</div>}
      {activePanel === 'profile' && <label className="mb-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-ios-blue/40 p-3 text-sm font-semibold text-ios-blue">Завантажити власне зображення<input type="file" className="sr-only" accept="image/*" onChange={(event) => void uploadBackground(event.target.files?.[0])} /></label>}
      {activePanel === 'personalize' && <div className="mb-3 grid gap-2 sm:grid-cols-2"><label className="text-xs">Градієнт імені · колір 1<input type="color" value={customGradient[0]} className="mt-1 block h-10 w-full cursor-pointer rounded-lg" onChange={(event) => { const next = [event.target.value, customGradient[1]!]; setCustomGradient(next); setSelected({ slot: 'nickname', id: 'pro-custom-gradient', name: 'Власний градієнт імені', icon: 'Aa', type: 'nickname_color', config: { gradient: next, proOnly: true } }); }} /></label><label className="text-xs">Градієнт імені · колір 2<input type="color" value={customGradient[1]} className="mt-1 block h-10 w-full cursor-pointer rounded-lg" onChange={(event) => { const next = [customGradient[0]!, event.target.value]; setCustomGradient(next); setSelected({ slot: 'nickname', id: 'pro-custom-gradient', name: 'Власний градієнт імені', icon: 'Aa', type: 'nickname_color', config: { gradient: next, proOnly: true } }); }} /></label><label className="text-xs">Акцентний колір<input type="color" className="mt-1 block h-10 w-full cursor-pointer rounded-lg" onChange={(event) => setSelected({ slot: 'theme', id: 'pro-custom-accent', name: 'Власний акцент', icon: '🎨', type: 'theme', config: { background: 'linear-gradient(135deg,#0f172a,#334155)', surfaceColor: '#0f172a', bubbleColor: event.target.value, accent: event.target.value, palette: paletteFromColor(event.target.value), textColor: '#ffffff', proOnly: true } })} /></label><label className="text-xs">Колір тексту бульбашки<input type="color" defaultValue="#ffffff" className="mt-1 block h-10 w-full cursor-pointer rounded-lg" onChange={(event) => setSelected((current) => current?.slot === 'theme' ? { ...current, config: { ...current.config, textColor: event.target.value } } : current)} /></label></div>}
      {optionGrid(panelItems)}
    </section>}
    {activePanel === 'demo' && <section className="rounded-2xl border border-amber-400/30 bg-amber-500/5 p-4">
      <div className="flex items-center gap-2"><Crown size={20} className="text-amber-500" /><h3 className="font-bold">Miston Pro DEMO</h3><span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-white">DEMO</span></div>
      {active && demo ? <div className="mt-3 space-y-2 text-sm"><p className="font-semibold text-emerald-600">Демо-доступ активний</p><p>Активовано: {new Date(demo.activatedAt).toLocaleString()}</p><p>Діє до: {new Date(demo.expiresAt).toLocaleString()}</p><p className="text-xs text-ios-secondary">Реальну оплату не виконано. Дані картки не потрібні.</p></div>
        : <><p className="mt-2 text-sm text-ios-secondary">7 днів доступу до всіх преміум-налаштувань. Це демонстрація: кошти не списуються і платіжні дані не запитуються.</p><button type="button" className="primary-btn mt-4 w-full justify-center" disabled={busy || Boolean(demo)} onClick={() => setConfirmDemo(true)}><Crown size={16} /> Активувати Pro DEMO</button>{demo && <p className="mt-2 text-xs text-ios-secondary">Цей демодоступ уже завершився; повторна активація недоступна.</p>}</>}
    </section>}
    <Modal open={confirmDemo} onClose={() => setConfirmDemo(false)} title="Активувати Miston Pro DEMO?" description="Демо триватиме 7 днів. Це не покупка: оплата та платіжні дані не використовуються."><div className="mt-5 flex justify-end gap-2"><button type="button" className="secondary-btn" onClick={() => setConfirmDemo(false)}>Скасувати</button><button type="button" className="primary-btn" disabled={busy} onClick={() => void activateDemo()}>Підтвердити демо</button></div></Modal>
  </div>;
}
