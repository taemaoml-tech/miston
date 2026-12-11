import {
  BatteryCharging, BellRing, Bot, Camera, Check, CheckCircle2, ChevronLeft, ChevronRight, Copy, Database,
  Folder, Languages, LockKeyhole, LogOut, Mail, MessageSquare, MonitorSmartphone, Palette, Pencil, Plus,
  ShieldCheck, Smartphone, Trash2, UserRound,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { useEnergy } from '../../contexts/EnergyContext';
import { useFolders } from '../../contexts/FoldersContext';
import { LANGUAGES, useLanguage } from '../../contexts/LanguageContext';
import { useMessenger } from '../../contexts/MessengerContext';
import { useTheme } from '../../contexts/ThemeContext';
import { infoHref } from '../../router/infoRoute';
import { errorMessage } from '../../utils/format';
import { configStringArray } from '../../utils/star';
import type { BotAccount, LoginSession } from '../../types/models';
import { Avatar } from '../common/Avatar';
import { INFO_LINKS } from '../info/infoLinks';
import { Modal } from '../common/Modal';
import { E2eeSettings } from './E2eeSettings';
import { NotificationSettings } from './NotificationSettings';
import { ProfileCustomization } from './ProfileCustomization';
import { MistIdCard } from './MistIdCard';
import { MistIdInbox } from './MistIdInbox';
import { StarDisplayName } from '../star/StarDisplayName';

type Section =
  | 'root' | 'account' | 'appearance' | 'chats' | 'privacy' | 'encryption' | 'notifications'
  | 'data' | 'folders' | 'devices' | 'energy' | 'language' | 'bots' | 'mistInbox';

const SECTION_TITLES: Record<Section, string> = {
  root: 'РќР°Р»Р°С€С‚СѓРІР°РЅРЅСЏ',
  account: 'РђРєР°СѓРЅС‚',
  appearance: 'РљР°СЃС‚РѕРјС–Р·Р°С†С–СЏ РїСЂРѕС„С–Р»СЋ',
  chats: 'РќР°Р»Р°С€С‚СѓРІР°РЅРЅСЏ С‡Р°С‚С–РІ',
  privacy: 'РџСЂРёРІР°С‚РЅС–СЃС‚СЊ С– Р±РµР·РїРµРєР°',
  encryption: 'РќР°СЃРєСЂС–Р·РЅРµ С€РёС„СЂСѓРІР°РЅРЅСЏ',
  notifications: 'РЎРїРѕРІС–С‰РµРЅРЅСЏ',
  data: 'Р”Р°РЅС– С‚Р° СЃС…РѕРІРёС‰Рµ',
  folders: 'РџР°РїРєРё РґР»СЏ С‡Р°С‚С–РІ',
  devices: 'РџСЂРёСЃС‚СЂРѕС—',
  energy: 'Р•РєРѕРЅРѕРјС–СЏ РµРЅРµСЂРіС–С—',
  language: 'РњРѕРІР°',
  bots: 'Р‘РѕС‚Рё',
  mistInbox: 'РџРѕС€С‚Р° Mist ID',
};

const SECTION_I18N_KEYS: Record<Section, string> = {
  root: 'settings', account: 'account', appearance: 'appearance', chats: 'chats',
  privacy: 'privacy', encryption: 'encryption', notifications: 'notifications', data: 'data', folders: 'folders',
  devices: 'devices', energy: 'energy', language: 'language', bots: 'bots',
  mistInbox: 'mistInbox',
};

const FOLDER_COLOR_OPTIONS = [
  { value: 'blue', label: 'Р‘Р»Р°РєРёС‚РЅРёР№', hex: '#007AFF' },
  { value: 'green', label: 'Р—РµР»РµРЅРёР№', hex: '#34C759' },
  { value: 'purple', label: 'Р¤С–РѕР»РµС‚РѕРІРёР№', hex: '#AF52DE' },
  { value: 'amber', label: 'РћСЂР°РЅР¶РµРІРёР№', hex: '#FF9F0A' },
  { value: 'rose', label: 'Р РѕР¶РµРІРёР№', hex: '#FF2D55' },
  { value: 'cyan', label: 'Р‘С–СЂСЋР·РѕРІРёР№', hex: '#32ADE6' },
];

function maskPhone(phone: string): string {
  if (phone.length <= 6) return phone;
  return `${phone.slice(0, 3)} вЂўвЂўвЂў вЂўвЂў ${phone.slice(-2)}`;
}

function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return 'РќРµРІС–РґРѕРјРёР№ РїСЂРёСЃС‚СЂС–Р№';
  const os = /Android/i.test(userAgent) ? 'Android'
    : /iPhone|iPad|iPod/i.test(userAgent) ? 'iPhone / iPad'
      : /Windows/i.test(userAgent) ? 'Windows'
        : /Mac OS X|Macintosh/i.test(userAgent) ? 'macOS'
          : /Linux/i.test(userAgent) ? 'Linux' : 'РџСЂРёСЃС‚СЂС–Р№';
  const browser = /Edg\//i.test(userAgent) ? 'Edge'
    : /Chrome\//i.test(userAgent) ? 'Chrome'
      : /Firefox\//i.test(userAgent) ? 'Firefox'
        : /Safari\//i.test(userAgent) ? 'Safari' : '';
  return browser ? `${os} В· ${browser}` : os;
}

function SettingsRow({
  icon, color, title, subtitle, onClick,
}: {
  icon: ReactNode;
  color: string;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition hover:bg-ios-fill/10"
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${color}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium text-ios-label">{title}</span>
        <span className="block truncate text-xs text-ios-secondary">{subtitle}</span>
      </span>
      <ChevronRight size={17} className="shrink-0 text-ios-secondary" />
    </button>
  );
}

function BackButton({ onClick, label = 'РќР°Р»Р°С€С‚СѓРІР°РЅРЅСЏ' }: { onClick: () => void; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-ios-blue transition hover:text-accent-500"
    >
      <ChevronLeft size={17} /> {label}
    </button>
  );
}

export function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, updateUser, logout } = useAuth();
  const { conversations, selectConversation } = useMessenger();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { energySaving, setEnergySaving } = useEnergy();
  const { folders, loading: foldersLoading, error: foldersError, refresh: refreshFolders, createFolder, renameFolder, deleteFolder, addConversation, removeConversation } = useFolders();
  const fileRef = useRef<HTMLInputElement>(null);
  const [section, setSection] = useState<Section>('root');
  const [form, setForm] = useState({ displayName: '', username: '', bio: '' });
  const [preview, setPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [sessions, setSessions] = useState<LoginSession[] | null>(null);
  const [sessionsError, setSessionsError] = useState('');
  const [cache, setCache] = useState('');
  const [myBots, setMyBots] = useState<BotAccount[]>([]);
  const [botsError, setBotsError] = useState('');
  const [botsLoading, setBotsLoading] = useState(false);
  const [botToken, setBotToken] = useState('');
  const [botsBusy, setBotsBusy] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [folderColor, setFolderColor] = useState('blue');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderBusy, setFolderBusy] = useState(false);
  const [folderError, setFolderError] = useState('');
  const [tfStatus, setTfStatus] = useState<{ enabled: boolean; hint: string | null } | null>(null);
  const [tfCurrent, setTfCurrent] = useState('');
  const [tfNew, setTfNew] = useState('');
  const [tfHint, setTfHint] = useState('');
  const [tfDisablePass, setTfDisablePass] = useState('');
  const [tfError, setTfError] = useState('');
  const [tfBusy, setTfBusy] = useState(false);

  useEffect(() => {
    if (user && open) {
      setForm({ displayName: user.displayName ?? '', username: user.username ?? '', bio: user.bio ?? '' });
      setPreview(null); setAvatarFile(null); setError(''); setSaved(false); setSection('root');
    }
  }, [user, open]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => {
    if (!open || section !== 'privacy') return;
    let active = true;
    setTfError('');
    api.auth.twoFactor.status()
      .then((result) => { if (active) setTfStatus(result); })
      .catch((cause) => { if (active) setTfError(errorMessage(cause)); });
    return () => { active = false; };
  }, [open, section]);
  useEffect(() => {
    if (!open || section !== 'devices') return;
    let active = true;
    setSessions(null);
    setSessionsError('');
    api.auth.sessions()
      .then((result) => { if (active) setSessions(result.sessions); })
      .catch((cause) => { if (active) setSessionsError(errorMessage(cause)); });
    return () => { active = false; };
  }, [open, section]);

  useEffect(() => {
    if (!open || section !== 'folders') return;
    void refreshFolders();
  }, [open, section, refreshFolders]);

  useEffect(() => {
    if (!open || section !== 'bots') return;
    let active = true;
    setBotsLoading(true);
    setBotsError('');
    api.bots.mine()
      .then((result) => { if (active) setMyBots(result.bots); })
      .catch((cause) => { if (active) setBotsError(errorMessage(cause)); })
      .finally(() => { if (active) setBotsLoading(false); });
    return () => { active = false; };
  }, [open, section]);

  useEffect(() => {
    if (!open || section !== 'data') return;
    let active = true;
    void navigator.storage?.estimate?.()
      .then((estimate) => {
        if (!active) return;
        const used = estimate.usage ?? 0;
        setCache(used > 1024 * 1024 ? `${(used / 1024 / 1024).toFixed(1)} РњР‘` : `${Math.max(1, Math.round(used / 1024))} РљР‘`);
      })
      .catch(() => { if (active) setCache('РЅРµРІС–РґРѕРјРѕ'); });
    return () => { active = false; };
  }, [open, section]);

  async function submitFolder(event: FormEvent) {
    event.preventDefault();
    const name = folderName.trim();
    if (!name) return;
    setFolderBusy(true);
    setFolderError('');
    try {
      if (editingFolderId) await renameFolder(editingFolderId, { name, color: folderColor });
      else await createFolder(name, folderColor);
      setFolderName('');
      setFolderColor('blue');
      setEditingFolderId(null);
    } catch (cause) {
      setFolderError(errorMessage(cause));
    } finally {
      setFolderBusy(false);
    }
  }

  async function connectBot(event: FormEvent) {
    event.preventDefault();
    const token = botToken.trim();
    if (!token) return;
    setBotsBusy(true);
    setBotsError('');
    try {
      const result = await api.bots.connect(token);
      setMyBots((current) => [...current.filter((bot) => bot.id !== result.bot.id), result.bot]);
      setBotToken('');
    } catch (cause) {
      setBotsError(errorMessage(cause));
    } finally {
      setBotsBusy(false);
    }
  }

  if (!user) return null;

  const backgroundGradient = user.cosmetics?.profile_background
    ? configStringArray(user.cosmetics.profile_background.config, 'gradient')
    : [];
  const phoneVerified = user.phoneVerified === true;

  const chooseAvatar = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Р’РёР±РµСЂС–С‚СЊ С„Р°Р№Р» Р·РѕР±СЂР°Р¶РµРЅРЅСЏ.'); return; }
    if (file.size > 8 * 1024 * 1024) { setError('РђРІР°С‚Р°СЂ РјР°С” Р±СѓС‚Рё РјРµРЅС€РёРј Р·Р° 8 РњР‘.'); return; }
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(file)); setAvatarFile(file); setError(''); setSaved(false);
  };

  async function saveAccount(event: FormEvent) {
    event.preventDefault();
    setSaving(true); setError(''); setSaved(false);
    try {
      let updated = user!;
      if (avatarFile) updated = (await api.users.avatar(avatarFile)).user;
      const result = await api.users.update({
        ...form,
        displayName: form.displayName.trim(),
        username: form.username.trim(),
        bio: form.bio.trim(),
      });
      updateUser({ ...updated, ...result.user });
      setAvatarFile(null); setPreview(null); setSaved(true);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setSaving(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title={t(SECTION_I18N_KEYS[section], SECTION_TITLES[section])} wide={section !== 'root'}>
      {section === 'root' ? (
        <>
          <div className="flex flex-col items-center pb-5">
            <div className="relative">
              <Avatar name={user.displayName} src={user.avatarUrl} size="xl" cosmetics={user.cosmetics} />
              <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-4 border-ios-bg bg-ios-blue text-white">
                <Camera size={14} />
              </span>
            </div>
            <p className="mt-3 text-xl font-bold text-ios-label">
              <StarDisplayName name={user.displayName} cosmetics={user.cosmetics} verified={user.isVerified} />
            </p>
            <p className="mt-1 text-sm text-ios-secondary">
              {user.mistId || `${user.username}@mist.id`}
            </p>
          </div>

          <div className="divide-y divide-ios-separator/10 overflow-hidden rounded-[22px] border border-ios-separator/10 bg-ios-bg/70">
            <SettingsRow icon={<Mail size={19} />} color="bg-indigo-500" title={t('mistInbox', 'РџРѕС€С‚Р° Mist ID')} subtitle={t('mistInboxSub', 'РЎРёСЃС‚РµРјРЅС– РїРѕРІС–РґРѕРјР»РµРЅРЅСЏ Р°РєР°СѓРЅС‚Сѓ')} onClick={() => setSection('mistInbox')} />
            <SettingsRow icon={<UserRound size={19} />} color="bg-sky-500" title={t('account', 'РђРєР°СѓРЅС‚')} subtitle={t('accountSub', 'РќРѕРјРµСЂ, С–Рј\'СЏ РєРѕСЂРёСЃС‚СѓРІР°С‡Р°, В«РџСЂРѕ СЃРµР±РµВ»')} onClick={() => setSection('account')} />
            <SettingsRow icon={<Palette size={19} />} color="bg-pink-500" title={t('appearance', 'РљР°СЃС‚РѕРјС–Р·Р°С†С–СЏ РїСЂРѕС„С–Р»СЋ')} subtitle={t('appearanceSub', 'Р Р°РјРєРё, РєРѕР»С–СЂ С–РјРµРЅС–, Р·РЅР°С‡РєРё вЂ” Р±РµР·РєРѕС€С‚РѕРІРЅРѕ')} onClick={() => setSection('appearance')} />
            <SettingsRow icon={<MessageSquare size={19} />} color="bg-orange-500" title={t('chats', 'РќР°Р»Р°С€С‚СѓРІР°РЅРЅСЏ С‡Р°С‚С–РІ')} subtitle={t('chatsSub', 'РўРµРјР°, Р°РЅС–РјР°С†С–С—, РІРёРіР»СЏРґ РїРѕРІС–РґРѕРјР»РµРЅСЊ')} onClick={() => setSection('chats')} />
            <SettingsRow icon={<LockKeyhole size={19} />} color="bg-emerald-500" title={t('privacy', 'РџСЂРёРІР°С‚РЅС–СЃС‚СЊ С– Р±РµР·РїРµРєР°')} subtitle={t('privacySub', 'РџС–РґС‚РІРµСЂРґР¶РµРЅРЅСЏ РІС…РѕРґСѓ, РЅРѕРјРµСЂ С‚РµР»РµС„РѕРЅСѓ, СЃРµСЃС–С—')} onClick={() => setSection('privacy')} />
            <SettingsRow icon={<ShieldCheck size={19} />} color="bg-teal-500" title={t('encryption', 'РќР°СЃРєСЂС–Р·РЅРµ С€РёС„СЂСѓРІР°РЅРЅСЏ')} subtitle={t('encryptionSub', 'РљР»СЋС‡С–, СЂРµР·РµСЂРІРЅР° РєРѕРїС–СЏ, РІС–РґРЅРѕРІР»РµРЅРЅСЏ')} onClick={() => setSection('encryption')} />
            <SettingsRow icon={<BellRing size={19} />} color="bg-rose-500" title={t('notifications', 'РЎРїРѕРІС–С‰РµРЅРЅСЏ')} subtitle={t('notificationsSub', 'SMS РїСЂРѕ РЅРѕРІС– РїРѕРІС–РґРѕРјР»РµРЅРЅСЏ')} onClick={() => setSection('notifications')} />
            <SettingsRow icon={<Database size={19} />} color="bg-indigo-500" title={t('data', 'Р”Р°РЅС– С‚Р° СЃС…РѕРІРёС‰Рµ')} subtitle={t('dataSub', 'РљРµС€ Р·Р°СЃС‚РѕСЃСѓРЅРєСѓ С‚Р° РјРµРґС–Р°')} onClick={() => setSection('data')} />
            <SettingsRow icon={<Folder size={19} />} color="bg-blue-500" title={t('folders', 'РџР°РїРєРё РґР»СЏ С‡Р°С‚С–РІ')} subtitle={t('foldersSub', 'РЎРѕСЂС‚СѓРІР°РЅРЅСЏ С‡Р°С‚С–РІ РїРѕ РїР°РїРєР°С…')} onClick={() => setSection('folders')} />
            <SettingsRow icon={<MonitorSmartphone size={19} />} color="bg-cyan-500" title={t('devices', 'РџСЂРёСЃС‚СЂРѕС—')} subtitle={t('devicesSub', 'РљРµСЂСѓРІР°РЅРЅСЏ РїС–Рґ\'С”РґРЅР°РЅРёРјРё СЃРµСЃС–СЏРјРё')} onClick={() => setSection('devices')} />
            <SettingsRow icon={<Bot size={19} />} color="bg-purple-500" title={t('bots', 'Р‘РѕС‚Рё')} subtitle={t('botsSub', 'РЎС‚РІРѕСЂРµРЅРЅСЏ С‚Р° РєРµСЂСѓРІР°РЅРЅСЏ Р±РѕС‚Р°РјРё С‡РµСЂРµР· BotFather')} onClick={() => setSection('bots')} />
            <SettingsRow icon={<BatteryCharging size={19} />} color="bg-amber-500" title={t('energy', 'Р•РєРѕРЅРѕРјС–СЏ РµРЅРµСЂРіС–С—')} subtitle={t('energySub', 'РњРµРЅС€Рµ Р°РЅС–РјР°С†С–Р№ Р·Р° РЅРёР·СЊРєРѕРіРѕ Р·Р°СЂСЏРґСѓ')} onClick={() => setSection('energy')} />
            <SettingsRow icon={<Languages size={19} />} color="bg-violet-500" title={t('language', 'РњРѕРІР°')} subtitle={LANGUAGES.find((item) => item.code === language)?.label || 'РЈРєСЂР°С—РЅСЃСЊРєР°'} onClick={() => setSection('language')} />
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 border-t pt-5">
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              onClick={() => void logout()}
            >
              <LogOut size={17} /> Р’РёР№С‚Рё Р· Р°РєР°СѓРЅС‚Р°
            </button>
            <span className="text-xs text-ios-secondary">Miston 1.0.0</span>
          </div>
        </>
      ) : (
        <div>
          <BackButton onClick={() => setSection('root')} label={t('settings', 'РќР°Р»Р°С€С‚СѓРІР°РЅРЅСЏ')} />
          {section === 'account' && (
            <>
              <div className="mb-4">
                <MistIdCard mistId={user.mistId || `${user.username}@mist.id`} displayName={user.displayName} avatarUrl={user.avatarUrl} />
              </div>
              <form onSubmit={saveAccount}>
              <div
                className="mb-4 rounded-2xl border"
                style={backgroundGradient.length >= 2 ? { backgroundImage: `linear-gradient(135deg, ${backgroundGradient.join(', ')})` } : undefined}
              >
                <div className="flex items-center gap-5 p-4">
                  <button type="button" onClick={() => fileRef.current?.click()} className="group relative rounded-full" aria-label="Р—РјС–РЅРёС‚Рё С„РѕС‚Рѕ РїСЂРѕС„С–Р»СЋ">
                    <Avatar name={form.displayName || user.displayName} src={preview || user.avatarUrl} size="xl" cosmetics={user.cosmetics} />
                    <span className="absolute inset-0 flex items-center justify-center rounded-full bg-slate-950/45 text-white opacity-0 transition group-hover:opacity-100"><Camera size={23} /></span>
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-bold"><StarDisplayName name={form.displayName || user.displayName} cosmetics={user.cosmetics} verified={user.isVerified} /></p>
                    <button type="button" onClick={() => fileRef.current?.click()} className="secondary-btn mt-2">Р—РјС–РЅРёС‚Рё С„РѕС‚Рѕ</button>
                    <p className="mt-2 text-xs text-slate-400">JPG, PNG Р°Р±Рѕ GIF, РґРѕ 8 РњР‘</p>
                  </div>
                </div>
              </div>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => chooseAvatar(event.target.files?.[0])} />
              <div className="space-y-4">
                <label className="block"><span className="field-label">РџРѕРєР°Р·СѓРІР°РЅРµ С–Рј'СЏ</span><input required maxLength={60} className="text-input" value={form.displayName} onChange={(e) => { setForm({ ...form, displayName: e.target.value }); setSaved(false); }} /></label>
                <label className="block"><span className="field-label">Р†Рј'СЏ РєРѕСЂРёСЃС‚СѓРІР°С‡Р°</span><div className="relative"><span className="absolute left-3.5 top-2.5 text-sm text-slate-400">@</span><input required minLength={3} pattern="[a-zA-Z0-9_]+" className="text-input pl-8" value={form.username} onChange={(e) => { setForm({ ...form, username: e.target.value }); setSaved(false); }} /></div></label>
                <label className="block"><span className="field-label">РџСЂРѕ СЃРµР±Рµ</span><textarea className="text-input min-h-24 resize-none" maxLength={240} value={form.bio} onChange={(e) => { setForm({ ...form, bio: e.target.value }); setSaved(false); }} placeholder="РўСЂРѕС…Рё РїСЂРѕ СЃРµР±РµвЂ¦" /><span className="mt-1 block text-right text-xs text-slate-400">{form.bio.length}/240</span></label>
                <div><span className="field-label">Mist ID</span><div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">{user.mistId || `${user.username}@mist.id`}</div></div>
                <div><span className="field-label">Р•Р»РµРєС‚СЂРѕРЅРЅР° РїРѕС€С‚Р°</span><div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">{user.email}</div></div>
                <div>
                  <span className="field-label">РќРѕРјРµСЂ С‚РµР»РµС„РѕРЅСѓ</span>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm dark:bg-slate-800/70">
                    <span className="text-slate-600 dark:text-slate-300">{user.phoneNumber ? maskPhone(user.phoneNumber) : 'РЅРµ РІРєР°Р·Р°РЅРѕ'}</span>
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${phoneVerified ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      <ShieldCheck size={13} /> {phoneVerified ? 'РїС–РґС‚РІРµСЂРґР¶РµРЅРѕ' : 'РЅРµ РїС–РґС‚РІРµСЂРґР¶РµРЅРѕ'}
                    </span>
                  </div>
                </div>
              </div>
              {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>}
              {saved && <p className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"><CheckCircle2 size={17} /> РџСЂРѕС„С–Р»СЊ СѓСЃРїС–С€РЅРѕ РѕРЅРѕРІР»РµРЅРѕ.</p>}
              <div className="mt-5 flex justify-end border-t pt-4">
                <button type="submit" className="primary-btn" disabled={saving || !form.displayName.trim() || !form.username.trim()}>{saving ? 'Р—Р±РµСЂРµР¶РµРЅРЅСЏвЂ¦' : 'Р—Р±РµСЂРµРіС‚Рё Р·РјС–РЅРё'}</button>
              </div>
            </form>
            </>
          )}

          {section === 'appearance' && <ProfileCustomization />}

          {section === 'chats' && (
            <div className="space-y-4">
              <div className="rounded-2xl border p-4 dark:border-slate-800">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">РўРµРјРЅР° С‚РµРјР°</p>
                    <p className="mt-1 text-xs text-slate-400">Р—Р°СЂР°Р· СѓРІС–РјРєРЅРµРЅРѕ: {theme === 'dark' ? 'С‚РµРјРЅР°' : 'СЃРІС–С‚Р»Р°'}.</p>
                  </div>
                  <button type="button" role="switch" aria-checked={theme === 'dark'} onClick={toggleTheme} className={`relative h-6 w-11 shrink-0 rounded-full transition ${theme === 'dark' ? 'bg-ios-blue' : 'bg-ios-fill/30'}`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${theme === 'dark' ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </div>
              </div>
              <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                РђРЅС–РјР°С†С–С—, СЂРѕР·РјС–СЂ С‚РµРєСЃС‚Сѓ С‚Р° РІРёРіР»СЏРґ Р±СѓР»СЊР±Р°С€РѕРє РЅР°Р»Р°С€С‚РѕРІСѓСЋС‚СЊСЃСЏ Р°РІС‚РѕРјР°С‚РёС‡РЅРѕ Р·Р° СЃРёСЃС‚РµРјРЅРёРјРё РїР°СЂР°РјРµС‚СЂР°РјРё РїСЂРёСЃС‚СЂРѕСЋ.
              </p>
            </div>
          )}

          {section === 'privacy' && (
            <div className="space-y-4">
              <div className="rounded-2xl border p-4 dark:border-slate-800">
                <p className="flex items-center gap-2 text-sm font-semibold"><Smartphone size={16} /> РќРѕРјРµСЂ С‚РµР»РµС„РѕРЅСѓ</p>
                {phoneVerified ? (
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                    {user.phoneNumber ? maskPhone(user.phoneNumber) : 'РЅРѕРјРµСЂ РЅРµ РІРєР°Р·Р°РЅРѕ'} вЂ” РїС–РґС‚РІРµСЂРґР¶РµРЅРѕ.
                  </p>
                ) : (
                  <>
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                      Р”РѕРґР°Р№С‚Рµ РЅРѕРјРµСЂ, С‰РѕР± РѕС‚СЂРёРјСѓРІР°С‚Рё РєРѕРґРё РІС…РѕРґСѓ С‚Р° SMS-СЃРїРѕРІС–С‰РµРЅРЅСЏ, РєРѕР»Рё Miston Р·Р°РєСЂРёС‚РёР№.
                    </p>
                    <button
                      type="button"
                      className="secondary-btn mt-3"
                      onClick={() => updateUser({ ...user, phoneVerified: false })}
                    >
                      <Smartphone size={14} /> РџС–РґС‚РІРµСЂРґРёС‚Рё РЅРѕРјРµСЂ
                    </button>
                  </>
                )}
              </div>
              <div className="rounded-2xl border p-4 dark:border-slate-800">
                <p className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck size={16} /> РџС–РґС‚РІРµСЂРґР¶РµРЅРЅСЏ РІС…РѕРґСѓ</p>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  РџС–СЃР»СЏ РІРІРµРґРµРЅРЅСЏ РїР°СЂРѕР»СЏ Miston РЅР°РґСЃРёР»Р°С” 8-Р·РЅР°С‡РЅРёР№ РєРѕРґ Сѓ С‡Р°С‚ С–Р· Р±РѕС‚РѕРј <span className="font-semibold">Miston</span>.
                  РЇРєС‰Рѕ РґРѕСЃС‚СѓРїСѓ РґРѕ Р·Р°СЃС‚РѕСЃСѓРЅРєСѓ РЅРµРјР°С”, РєРѕРґ РїСЂРёС…РѕРґРёС‚СЊ SMS РЅР° РїС–РґС‚РІРµСЂРґР¶РµРЅРёР№ РЅРѕРјРµСЂ.
                </p>
              </div>

              <div className="rounded-2xl border p-4 dark:border-slate-800">
                <p className="flex items-center gap-2 text-sm font-semibold"><LockKeyhole size={16} /> Р”РІРѕРµС‚Р°РїРЅР° РїРµСЂРµРІС–СЂРєР°</p>
                {tfStatus?.enabled ? (
                  <>
                    <p className="mt-2 text-sm text-emerald-600 dark:text-emerald-400">РЈРІС–РјРєРЅРµРЅРѕ{tfStatus.hint ? ` В· РїС–РґРєР°Р·РєР°: ${tfStatus.hint}` : ''}.</p>
                    <p className="mt-1 text-xs text-slate-400">РџСЂРё РІС…РѕРґС– Р· РЅРѕРІРѕРіРѕ РїСЂРёСЃС‚СЂРѕСЋ РїС–СЃР»СЏ SMS-РєРѕРґСѓ РїРѕС‚СЂС–Р±РµРЅ С†РµР№ РїР°СЂРѕР»СЊ.</p>
                    <label className="mt-3 block"><span className="field-label">РџР°СЂРѕР»СЊ РґРІРѕРµС‚Р°РїРЅРѕС— РїРµСЂРµРІС–СЂРєРё</span>
                      <input type="password" className="text-input" value={tfDisablePass} onChange={(e) => setTfDisablePass(e.target.value)} placeholder="Р’РІРµРґС–С‚СЊ, С‰РѕР± РІРёРјРєРЅСѓС‚Рё" />
                    </label>
                    {tfError && <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{tfError}</p>}
                    <button
                      type="button"
                      className="secondary-btn mt-3"
                      disabled={tfBusy || !tfDisablePass}
                      onClick={() => {
                        setTfBusy(true); setTfError('');
                        api.auth.twoFactor.disable(tfDisablePass)
                          .then((r) => { setTfStatus({ enabled: r.enabled, hint: null }); setTfDisablePass(''); })
                          .catch((cause) => setTfError(errorMessage(cause)))
                          .finally(() => setTfBusy(false));
                      }}
                    >Р’РёРјРєРЅСѓС‚Рё РґРІРѕРµС‚Р°РїРЅСѓ РїРµСЂРµРІС–СЂРєСѓ</button>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                      Р”РѕРґР°С‚РєРѕРІРёР№ РїР°СЂРѕР»СЊ, СЏРєРёР№ Р·Р°РїРёС‚СѓС”С‚СЊСЃСЏ РїСЂРё РІС…РѕРґС– Р· РЅРѕРІРѕРіРѕ РїСЂРёСЃС‚СЂРѕСЋ РїС–СЃР»СЏ РєРѕРґСѓ РїС–РґС‚РІРµСЂРґР¶РµРЅРЅСЏ.
                    </p>
                    <label className="mt-3 block"><span className="field-label">РџРѕС‚РѕС‡РЅРёР№ РїР°СЂРѕР»СЊ Р°РєР°СѓРЅС‚Р°</span>
                      <input type="password" className="text-input" value={tfCurrent} onChange={(e) => setTfCurrent(e.target.value)} />
                    </label>
                    <label className="mt-3 block"><span className="field-label">РќРѕРІРёР№ РїР°СЂРѕР»СЊ РґРІРѕРµС‚Р°РїРЅРѕС— РїРµСЂРµРІС–СЂРєРё</span>
                      <input type="password" className="text-input" value={tfNew} onChange={(e) => setTfNew(e.target.value)} placeholder="РјС–РЅС–РјСѓРј 6 СЃРёРјРІРѕР»С–РІ" />
                    </label>
                    <label className="mt-3 block"><span className="field-label">РџС–РґРєР°Р·РєР° (РЅРµРѕР±РѕРІ'СЏР·РєРѕРІРѕ)</span>
                      <input className="text-input" value={tfHint} onChange={(e) => setTfHint(e.target.value)} placeholder="РќР°РїСЂ. СѓР»СЋР±Р»РµРЅРµ РјС–СЃС‚Рѕ" />
                    </label>
                    {tfError && <p className="mt-2 text-sm text-rose-600 dark:text-rose-400">{tfError}</p>}
                    <button
                      type="button"
                      className="primary-btn mt-3"
                      disabled={tfBusy || !tfCurrent || tfNew.length < 6}
                      onClick={() => {
                        setTfBusy(true); setTfError('');
                        api.auth.twoFactor.setup(tfCurrent, tfNew, tfHint || undefined)
                          .then((r) => { setTfStatus({ enabled: r.enabled, hint: tfHint || null }); setTfCurrent(''); setTfNew(''); setTfHint(''); })
                          .catch((cause) => setTfError(errorMessage(cause)))
                          .finally(() => setTfBusy(false));
                      }}
                    >РЈРІС–РјРєРЅСѓС‚Рё РґРІРѕРµС‚Р°РїРЅСѓ РїРµСЂРµРІС–СЂРєСѓ</button>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSection('devices')}
                className="flex w-full items-center justify-between rounded-2xl border p-4 text-left transition hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60"
              >
                <span>
                  <span className="block text-sm font-semibold">РђРєС‚РёРІРЅС– РїСЂРёСЃС‚СЂРѕС—</span>
                  <span className="mt-1 block text-xs text-slate-400">РџРµСЂРµРіР»СЏРЅСѓС‚Рё С‚Р° Р·Р°РІРµСЂС€РёС‚Рё СЃРµСЃС–С—</span>
                </span>
                <ChevronRight size={17} className="text-slate-300 dark:text-slate-600" />
              </button>
            </div>
          )}

          {section === 'encryption' && <E2eeSettings />}
          {section === 'notifications' && <NotificationSettings />}
          {section === 'mistInbox' && <MistIdInbox />}

          {section === 'data' && (
            <div className="space-y-4">
              <div className="rounded-2xl border p-4 dark:border-slate-800">
                <p className="flex items-center gap-2 text-sm font-semibold"><Database size={16} /> РљРµС€ Р·Р°СЃС‚РѕСЃСѓРЅРєСѓ</p>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Р’РёРєРѕСЂРёСЃС‚Р°РЅРѕ: {cache || 'СЂР°С…СѓС”РјРѕвЂ¦'}. РњРµРґС–Р° Р·Р±РµСЂС–РіР°СЋС‚СЊСЃСЏ РЅР° СЃРµСЂРІРµСЂС–, С‚РѕРјСѓ РєРµС€ РјРѕР¶РЅР° Р±РµР·РїРµС‡РЅРѕ РѕС‡РёСЃС‚РёС‚Рё.</p>
                <button
                  type="button"
                  className="secondary-btn mt-3"
                  onClick={() => {
                    if (!window.confirm('РћС‡РёСЃС‚РёС‚Рё Р»РѕРєР°Р»СЊРЅРёР№ РєРµС€ С– РїРµСЂРµР·Р°РІР°РЅС‚Р°Р¶РёС‚Рё Miston?')) return;
                    for (const key of Object.keys(localStorage)) {
                      if (key.startsWith('miston.') && key !== 'miston.energySaver' && key !== 'miston.activeFolder') localStorage.removeItem(key);
                    }
                    window.location.reload();
                  }}
                >
                  РћС‡РёСЃС‚РёС‚Рё РєРµС€
                </button>
              </div>
              <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                Р¤РѕС‚Рѕ, РІС–РґРµРѕ С‚Р° С„Р°Р№Р»Рё Р·Р±РµСЂС–РіР°СЋС‚СЊСЃСЏ РЅР° СЃРµСЂРІРµСЂС– Miston. Р›РѕРєР°Р»СЊРЅРѕ Р»РёС€Р°СЋС‚СЊСЃСЏ Р»РёС€Рµ РЅР°Р»Р°С€С‚СѓРІР°РЅРЅСЏ С‚Р° РєРµС€ РїРµСЂРµРіР»СЏРґСѓ.
              </p>
            </div>
          )}

          {section === 'folders' && (
            <div className="space-y-4">
              <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                {t('foldersIntro', 'РЎС‚РІРѕСЂСЋР№С‚Рµ РїР°РїРєРё Р№ СЂРѕР·РєР»Р°РґР°Р№С‚Рµ С‡Р°С‚Рё, С‰РѕР± С€РІРёРґРєРѕ Р·РЅР°С…РѕРґРёС‚Рё РїРѕС‚СЂС–Р±РЅС– СЂРѕР·РјРѕРІРё.')}
              </p>
              <form onSubmit={(event) => { void submitFolder(event); }} className="space-y-3 rounded-2xl border border-ios-separator/15 p-4">
                <div>
                  <label className="field-label" htmlFor="folder-name">{t('folderName', 'РќР°Р·РІР° РїР°РїРєРё')}</label>
                  <input id="folder-name" value={folderName} onChange={(event) => setFolderName(event.target.value)} maxLength={60} className="text-input" placeholder={t('folderName', 'РќР°Р·РІР° РїР°РїРєРё')} />
                </div>
                <div>
                  <p className="field-label">{t('folderColor', 'РљРѕР»С–СЂ')}</p>
                  <div className="flex flex-wrap gap-2">
                    {FOLDER_COLOR_OPTIONS.map((option) => (
                      <button type="button" key={option.value} onClick={() => setFolderColor(option.value)} aria-label={option.label} aria-pressed={folderColor === option.value} className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition ${folderColor === option.value ? 'border-ios-label scale-110' : 'border-transparent'}`} style={{ backgroundColor: option.hex }}>
                        {folderColor === option.value && <Check size={15} className="text-white" />}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={folderBusy || !folderName.trim()} className="primary-btn">
                    {editingFolderId ? <Check size={16} /> : <Plus size={16} />}
                    {editingFolderId ? t('saved', 'Р—Р±РµСЂРµРіС‚Рё') : t('createFolder', 'РЎС‚РІРѕСЂРёС‚Рё РїР°РїРєСѓ')}
                  </button>
                  {editingFolderId && <button type="button" className="secondary-btn" onClick={() => { setEditingFolderId(null); setFolderName(''); setFolderColor('blue'); }}>{t('cancel', 'РЎРєР°СЃСѓРІР°С‚Рё')}</button>}
                </div>
                {(folderError || foldersError) && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{folderError || foldersError}</p>}
              </form>
              <div className="space-y-2">
                {foldersLoading && <p className="text-sm text-ios-secondary">Р—Р°РІР°РЅС‚Р°Р¶РµРЅРЅСЏвЂ¦</p>}
                {!foldersLoading && folders.length === 0 && (
                  <p className="rounded-2xl border border-dashed p-5 text-center text-sm text-ios-secondary">{t('noFolders', 'РџР°РїРѕРє С‰Рµ РЅРµРјР°С”. РЎС‚РІРѕСЂС–С‚СЊ РїРµСЂС€Сѓ, С‰РѕР± РІС–РґСЃРѕСЂС‚СѓРІР°С‚Рё С‡Р°С‚Рё.')}</p>
                )}
                {folders.map((folder) => {
                  const assignedIds = folder.conversationIds;
                  return (
                    <div key={folder.id} className="rounded-2xl border border-ios-separator/15 p-4">
                      <div className="flex items-center gap-3">
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: FOLDER_COLOR_OPTIONS.find((item) => item.value === folder.color)?.hex || '#007AFF' }} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ios-label">{folder.name}</p>
                          <p className="text-xs text-ios-secondary">{assignedIds.length} {t('chatsCount', 'С‡Р°С‚С–РІ')}</p>
                        </div>
                        <button type="button" className="icon-btn !h-8 !w-8" aria-label={t('rename', 'РџРµСЂРµР№РјРµРЅСѓРІР°С‚Рё')} onClick={() => { setEditingFolderId(folder.id); setFolderName(folder.name); setFolderColor(folder.color); }}><Pencil size={15} /></button>
                        <button type="button" className="icon-btn !h-8 !w-8 text-rose-600 dark:text-rose-400" aria-label={t('delete', 'Р’РёРґР°Р»РёС‚Рё')} onClick={() => { void deleteFolder(folder.id).catch((cause) => setFolderError(errorMessage(cause))); }}><Trash2 size={15} /></button>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {conversations.filter((conversation) => conversation.kind !== 'saved' && conversation.kind !== 'channel').map((conversation) => {
                          const assigned = assignedIds.includes(conversation.id);
                          return (
                            <button type="button" key={conversation.id} onClick={() => { void (assigned ? removeConversation(folder.id, conversation.id) : addConversation(folder.id, conversation.id)).catch((cause) => setFolderError(errorMessage(cause))); }} className={`inline-flex max-w-[180px] items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition ${assigned ? 'bg-ios-blue/15 text-ios-blue' : 'bg-ios-fill/10 text-ios-secondary hover:bg-ios-fill/20'}`}>
                              <span className="truncate">{conversation.title}</span>
                              {assigned && <Check size={12} className="shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-xs leading-5 text-ios-secondary">
                {t('assign', 'Р”РѕРґР°С‚Рё РґРѕ РїР°РїРєРё')}: {t('allChats', 'РЈСЃС– С‡Р°С‚Рё')} в†’ {t('folders', 'РџР°РїРєРё РґР»СЏ С‡Р°С‚С–РІ')}.
              </p>
            </div>
          )}

          {section === 'devices' && (
            <div className="space-y-3">
              {sessions === null && !sessionsError && <p className="text-sm text-slate-400">Р—Р°РІР°РЅС‚Р°Р¶СѓС”РјРѕ СЃРµСЃС–С—вЂ¦</p>}
              {sessionsError && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{sessionsError}</p>}
              {sessions?.length === 0 && <p className="text-sm text-slate-400">РђРєС‚РёРІРЅРёС… СЃРµСЃС–Р№ РЅРµРјР°С”.</p>}
              {sessions?.map((session) => (
                <div key={session.id} className="flex items-center gap-3 rounded-2xl border p-4 dark:border-slate-800">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-white"><MonitorSmartphone size={19} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{deviceLabel(session.userAgent)}</p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Р’С…С–Рґ: {new Date(session.createdAt).toLocaleString('uk-UA')}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                    onClick={() => {
                      void api.auth.revokeSession(session.id)
                        .then(() => setSessions((current) => current?.filter((item) => item.id !== session.id) ?? null))
                        .catch((cause) => setSessionsError(errorMessage(cause)));
                    }}
                  >
                    Р—Р°РІРµСЂС€РёС‚Рё
                  </button>
                </div>
              ))}
              <p className="text-xs leading-5 text-slate-400">
                Р—Р°РІРµСЂС€РµРЅРЅСЏ СЃРµСЃС–С— СЃРєР°СЃРѕРІСѓС” С—С— С‚РѕРєРµРЅ РѕРЅРѕРІР»РµРЅРЅСЏ. РџРѕС‚РѕС‡РЅРёР№ РїСЂРёСЃС‚СЂС–Р№ РјРѕР¶Рµ Р·Р°Р»РёС€Р°С‚РёСЃСЏ РІ РјРµСЂРµР¶С– РґРѕ РєС–РЅС†СЏ С‚РµСЂРјС–РЅСѓ РґС–С— С‚РѕРєРµРЅР°.
              </p>
            </div>
          )}

          {section === 'bots' && (
            <div className="space-y-4">
              <button
                type="button"
                className="primary-btn w-full"
                onClick={() => {
                  void api.bots.father().then((result) => {
                    return api.conversations.create({ kind: 'direct', userId: result.user.id }).then((conv) => {
                      selectConversation(conv.conversation.id);
                      onClose();
                    });
                  }).catch((cause) => setBotsError(errorMessage(cause)));
                }}
              >
                <Bot size={16} /> {t('openBotFather', 'Р’С–РґРєСЂРёС‚Рё BotFather')}
              </button>
              <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                {t('botsIntro', 'РЎС‚РІРѕСЂСЋР№С‚Рµ Р±РѕС‚С–РІ Сѓ С‡Р°С‚С– Р· BotFather Р°Р±Рѕ РїС–РґРєР»СЋС‡С–С‚СЊ РіРѕС‚РѕРІРёР№ Р±РѕС‚ Р·Р° С‚РѕРєРµРЅРѕРј.')}
                {' '}{t('botCommand', 'РЈ С‡Р°С‚С– Р· BotFather РЅР°РїРёС€С–С‚СЊ /newbot РќР°Р·РІР° usernamebot, С‰РѕР± СЃС‚РІРѕСЂРёС‚Рё Р±РѕС‚Р°.')}
              </p>
              <form onSubmit={(event) => { void connectBot(event); }} className="space-y-2 rounded-2xl border border-ios-separator/15 p-4">
                <label className="field-label" htmlFor="bot-token">{t('botToken', 'РўРѕРєРµРЅ Р±РѕС‚Р°')}</label>
                <input id="bot-token" value={botToken} onChange={(event) => setBotToken(event.target.value)} className="text-input font-mono text-xs" placeholder={t('tokenPlaceholder', 'Р’СЃС‚Р°РІС‚Рµ С‚РѕРєРµРЅ РІС–Рґ BotFather')} />
                <button type="submit" disabled={botsBusy || !botToken.trim()} className="primary-btn">
                  <Plus size={16} /> {t('connect', 'РџС–РґРєР»СЋС‡РёС‚Рё')}
                </button>
              </form>
              {botsLoading && <p className="text-sm text-ios-secondary">Р—Р°РІР°РЅС‚Р°Р¶СѓС”РјРѕ Р±РѕС‚С–РІвЂ¦</p>}
              {botsError && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{botsError}</p>}
              {!botsLoading && myBots.length === 0 && (
                <p className="rounded-2xl border border-dashed p-5 text-center text-sm text-ios-secondary">{t('noBots', 'РЈ РІР°СЃ С‰Рµ РЅРµРјР°С” Р±РѕС‚С–РІ. РЎС‚РІРѕСЂС–С‚СЊ Р±РѕС‚Р° С‡РµСЂРµР· BotFather Р°Р±Рѕ РїС–РґРєР»СЋС‡С–С‚СЊ Р·Р° С‚РѕРєРµРЅРѕРј.')}</p>
              )}
              {myBots.length > 0 && <p className="text-sm font-semibold text-ios-label">{t('myBots', 'РњРѕС— Р±РѕС‚Рё')}</p>}
              {myBots.map((bot) => (
                <div key={bot.id} className="rounded-2xl border border-ios-separator/15 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">@{bot.username}</p>
                      <p className="mt-0.5 truncate text-xs text-ios-secondary">{bot.displayName}{bot.funMode ? ` В· рџЋ‰ ${t('funMode', 'Р’РµСЃРµР»СѓРЅ')}` : ''}</p>
                    </div>
                    <button
                      type="button"
                      className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                      onClick={() => {
                        void api.bots.remove(bot.username)
                          .then(() => setMyBots((current) => current.filter((item) => item.id !== bot.id)))
                          .catch((cause) => setBotsError(errorMessage(cause)));
                      }}
                    >
                      {t('delete', 'Р’РёРґР°Р»РёС‚Рё')}
                    </button>
                  </div>
                  <label className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-ios-fill/10 px-3 py-2">
                    <span className="text-xs font-medium text-ios-label">рџЋ‰ {t('funMode', 'Р’РµСЃРµР»СѓРЅ')}</span>
                    <input type="checkbox" checked={bot.funMode} onChange={(event) => {
                      void api.bots.update(bot.username, { funMode: event.target.checked })
                        .then((result) => setMyBots((current) => current.map((item) => item.id === bot.id ? result.bot : item)))
                        .catch((cause) => setBotsError(errorMessage(cause)));
                    }} className="h-5 w-5 accent-ios-blue" aria-label={t('funMode', 'Р’РµСЃРµР»СѓРЅ')} />
                  </label>
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-ios-fill/10 px-3 py-2">
                    <code className="min-w-0 flex-1 truncate text-xs text-slate-600 dark:text-slate-300">{bot.token}</code>
                    <button
                      type="button"
                      className="shrink-0 text-ios-secondary hover:text-accent-600"
                      onClick={() => { void navigator.clipboard?.writeText(bot.token); }}
                      aria-label={t('copyToken', 'РЎРєРѕРїС–СЋРІР°С‚Рё С‚РѕРєРµРЅ')}
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {section === 'energy' && (
            <div className="space-y-4">
              <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                {t('energyIntro', 'Р РµР¶РёРј РµРєРѕРЅРѕРјС–С— РІРёРјРёРєР°С” Р°РЅС–РјР°С†С–С— С‚Р° СЃРєР»СЏРЅС– РµС„РµРєС‚Рё, С‰РѕР± Р·Р±РµСЂРµРіС‚Рё Р·Р°СЂСЏРґ Р±Р°С‚Р°СЂРµС—.')}
              </p>
              <div className="rounded-2xl border border-ios-separator/15 p-4">
                <label className="flex items-center justify-between gap-4">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ios-label">{t('energy', 'Р•РєРѕРЅРѕРјС–СЏ РµРЅРµСЂРіС–С—')}</span>
                    <span className="mt-1 block text-xs leading-5 text-ios-secondary">{t('energyHint', 'РђРЅС–РјР°С†С–С— С‚Р° СЂРѕР·РјРёС‚С‚СЏ Р»РёС€Р°С‚РёРјСѓС‚СЊСЃСЏ РІРёРјРєРЅРµРЅРёРјРё, РґРѕРєРё РІРё РЅРµ РІРёРјРєРЅРµС‚Рµ С†РµР№ СЂРµР¶РёРј.')}</span>
                  </span>
                  <input type="checkbox" checked={energySaving} onChange={(event) => setEnergySaving(event.target.checked)} className="h-6 w-6 shrink-0 accent-ios-blue" aria-label={t('energy', 'Р•РєРѕРЅРѕРјС–СЏ РµРЅРµСЂРіС–С—')} />
                </label>
              </div>
              <ul className="space-y-2 rounded-2xl bg-ios-fill/10 p-4 text-sm text-ios-secondary">
                <li className="flex items-center gap-2"><Check size={15} className="shrink-0 text-emerald-500" />{t('energyEffect1', 'Р‘РµР· Р°РЅС–РјР°С†С–Р№ РїРµСЂРµС…РѕРґС–РІ')}</li>
                <li className="flex items-center gap-2"><Check size={15} className="shrink-0 text-emerald-500" />{t('energyEffect2', 'Р‘РµР· СЃРєР»СЏРЅРѕРіРѕ СЂРѕР·РјРёС‚С‚СЏ')}</li>
                <li className="flex items-center gap-2"><Check size={15} className="shrink-0 text-emerald-500" />{t('energyEffect3', 'РњРµРЅС€Рµ РѕРЅРѕРІР»РµРЅСЊ РµРєСЂР°РЅР°')}</li>
              </ul>
              <p className="text-xs leading-5 text-ios-secondary">РќР°Р»Р°С€С‚СѓРІР°РЅРЅСЏ Р·Р±РµСЂС–РіР°С”С‚СЊСЃСЏ РЅР° С†СЊРѕРјСѓ РїСЂРёСЃС‚СЂРѕС—.</p>
            </div>
          )}

          {section === 'language' && (
            <div className="space-y-3">
              <p className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                {t('languageIntro', 'РћР±РµСЂС–С‚СЊ РјРѕРІСѓ С–РЅС‚РµСЂС„РµР№СЃСѓ. РќРµРїРµСЂРµРєР»Р°РґРµРЅС– РїРѕРІС–РґРѕРјР»РµРЅРЅСЏ Р»РёС€Р°СЋС‚СЊСЃСЏ СѓРєСЂР°С—РЅСЃСЊРєРѕСЋ.')}
              </p>
              <div className="divide-y divide-ios-separator/10 overflow-hidden rounded-2xl border border-ios-separator/15">
                {LANGUAGES.map((item) => (
                  <button type="button" key={item.code} onClick={() => setLanguage(item.code)} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-ios-fill/10" aria-pressed={language === item.code}>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ios-label">{item.label}</span>
                      <span className="mt-0.5 block text-xs text-ios-secondary">{t('interfaceLanguage', 'РњРѕРІР° С–РЅС‚РµСЂС„РµР№СЃСѓ Miston')}</span>
                    </span>
                    {language === item.code && <CheckCircle2 size={20} className="shrink-0 text-emerald-500" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {section === 'account' && (
            <nav className="mt-6 border-t pt-5" aria-label="РЎС‚РѕСЂС–РЅРєРё Miston">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-400">РЎС‚РѕСЂС–РЅРєРё Miston</p>
              <div className="flex flex-wrap gap-2">
                {INFO_LINKS.map((link) => (
                  <a key={link.route} href={infoHref(link.route)} className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-accent-300 hover:text-accent-700 dark:text-slate-300 dark:hover:text-accent-300">
                    <link.icon size={13} /> {link.label}
                  </a>
                ))}
              </div>
            </nav>
          )}
        </div>
      )}
    </Modal>
  );
}

