import { useEffect, useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { BarChart3, BriefcaseBusiness, CheckSquare, ChevronLeft, Database, FolderKanban, FormInput, Mail, Network, Palette, PenLine, Presentation, Send, StickyNote, Table2, UsersRound, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { publicAsset } from '../../api/client';
import { loadOfficeRecords, saveOfficeRecords } from '../../utils/officeStorage';
import type { OfficeRecord } from '../../utils/officeStorage';

interface Module { id: string; name: string; description: string; color: string; icon: LucideIcon; image?: string; }

const modules: Module[] = [
  { id: 'write', name: 'MIST Write', description: 'Документи та форматований текст', color: '#2563eb', icon: PenLine, image: 'icons/mist-write.png' },
  { id: 'present', name: 'MIST Present', description: 'Презентації та слайди', color: '#f97316', icon: Presentation },
  { id: 'grid', name: 'MIST Grid', description: 'Таблиці та розрахунки', color: '#16a34a', icon: Table2, image: 'icons/mist-grid.png' },
  { id: 'mail', name: 'MIST Mail', description: 'Пошта та чернетки', color: '#0891b2', icon: Mail },
  { id: 'notes', name: 'MIST Notes', description: 'Нотатки та папки', color: '#eab308', icon: StickyNote },
  { id: 'base', name: 'MIST Base', description: 'Записи та бази даних', color: '#1d4ed8', icon: Database },
  { id: 'publish', name: 'MIST Publish', description: 'Публікації та макети', color: '#7c3aed', icon: Send },
  { id: 'diagram', name: 'MIST Diagram', description: 'Схеми та зв’язки', color: '#3b82f6', icon: Network },
  { id: 'connect', name: 'MIST Connect', description: 'Команди та спільна робота', color: '#14b8a6', icon: UsersRound },
  { id: 'forms', name: 'MIST Forms', description: 'Форми та опитування', color: '#0d9488', icon: FormInput },
  { id: 'space', name: 'MIST Space', description: 'Проєкти та матеріали', color: '#8b5cf6', icon: FolderKanban },
  { id: 'tasks', name: 'MIST Tasks', description: 'Завдання та дедлайни', color: '#2563eb', icon: CheckSquare },
  { id: 'studio', name: 'MIST Studio', description: 'Дизайн та зображення', color: '#9333ea', icon: Palette },
  { id: 'analytics', name: 'MIST Analytics', description: 'Звіти та статистика', color: '#0f766e', icon: BarChart3 },
];

export function MistOffice({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const [activeId, setActiveId] = useState('write');
  const [records, setRecords] = useState<OfficeRecord[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [saved, setSaved] = useState(false);
  const active = modules.find((item) => item.id === activeId) || modules[0];
  const Icon = active.icon;
  const currentRecords = useMemo(() => records.filter((record) => record.module === active.id), [active.id, records]);

  useEffect(() => { void loadOfficeRecords().then(setRecords); }, []);
  useEffect(() => { setTitle(''); setBody(''); setSaved(false); }, [activeId]);

  async function saveRecord() {
    if (!title.trim() && !body.trim()) return;
    const record: OfficeRecord = { id: crypto.randomUUID(), module: active.id, title: title.trim() || 'Без назви', body, updatedAt: new Date().toISOString() };
    const next = [record, ...records];
    setRecords(next); await saveOfficeRecords(next); setSaved(true);
  }

  return (
    <div className="fixed inset-0 z-[80] flex overflow-hidden bg-slate-50 text-slate-900" role="dialog" aria-modal="true" aria-label="MIST Office">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-4 md:block">
        <div className="mb-5 flex items-center gap-2 px-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white"><BriefcaseBusiness size={19} /></span><div><p className="font-bold">MIST Office</p><p className="text-[11px] text-slate-400">Create. Work. Achieve.</p></div></div>
        <button type="button" onClick={onClose} className="mb-3 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-500 hover:bg-slate-100"><ChevronLeft size={16} /> До Miston</button>
        <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">Застосунки</p>
        <nav className="space-y-1">{modules.map((item) => { const ItemIcon = item.icon; return <button key={item.id} type="button" onClick={() => item.id === 'grid' ? window.location.assign(publicAsset('mist-office/grid/index.html')) : setActiveId(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm ${active.id === item.id ? 'bg-blue-50 font-semibold text-blue-700' : 'text-slate-600 hover:bg-slate-100'}`}>{item.image ? <img src={publicAsset(item.image)} alt="" className="h-[17px] w-[17px] rounded-[4px] object-cover" /> : <ItemIcon size={17} style={{ color: item.color }} />}<span>{item.name.replace('MIST ', '')}</span></button>; })}</nav>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-8"><div className="flex items-center gap-3"><button type="button" onClick={onClose} className="icon-btn md:hidden" aria-label="Закрити MIST Office"><X size={19} /></button>{active.image ? <img src={publicAsset(active.image)} alt="" className="h-10 w-10 rounded-xl object-cover shadow-sm" /> : <span className="flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ backgroundColor: active.color }}><Icon size={21} /></span>}<div><h1 className="font-bold">{active.name}</h1><p className="text-xs text-slate-500">{active.description}</p></div></div><div className="flex items-center gap-3"><span className="hidden text-sm text-slate-500 sm:inline">{user?.displayName}</span><button type="button" onClick={onClose} className="secondary-btn">Закрити</button></div></header>
        <div className="flex min-h-0 flex-1 flex-col overflow-auto p-4 sm:p-8">
          <div className="mx-auto grid w-full max-w-6xl gap-5 lg:grid-cols-[1fr_320px]">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-bold">Новий запис</h2><p className="mt-1 text-sm text-slate-500">Зберігається локально на цьому пристрої в IndexedDB.</p></div>{active.image ? <img src={publicAsset(active.image)} alt="" className="h-8 w-8 rounded-lg object-cover" /> : <Icon size={24} style={{ color: active.color }} />}</div><input className="mb-3 w-full rounded-xl border border-slate-200 px-4 py-3 text-lg font-semibold outline-none focus:border-blue-500" placeholder="Назва документа" value={title} onChange={(event) => setTitle(event.target.value)} /><textarea className="min-h-[280px] w-full resize-y rounded-xl border border-slate-200 px-4 py-3 leading-7 outline-none focus:border-blue-500" placeholder={active.id === 'tasks' ? 'Опишіть завдання, дедлайн і пріоритет…' : 'Почніть писати…'} value={body} onChange={(event) => setBody(event.target.value)} /><div className="mt-4 flex items-center justify-between"><span className="text-sm text-emerald-600">{saved ? 'Збережено' : 'Є автоматичне локальне збереження записів'}</span><button type="button" onClick={() => void saveRecord()} className="primary-btn">Зберегти</button></div></section>
            <aside className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-bold">Останні записи</h2><div className="mt-4 space-y-2">{currentRecords.length ? currentRecords.slice(0, 8).map((record) => <button key={record.id} type="button" onClick={() => { setTitle(record.title); setBody(record.body); setSaved(true); }} className="w-full rounded-xl bg-slate-50 p-3 text-left hover:bg-blue-50"><p className="truncate text-sm font-semibold">{record.title}</p><p className="mt-1 truncate text-xs text-slate-500">{record.body || 'Порожній запис'}</p></button>) : <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">У цьому модулі ще немає записів.</div>}</div></aside>
          </div>
        </div>
      </main>
    </div>
  );
}
