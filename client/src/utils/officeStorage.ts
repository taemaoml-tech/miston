const DB_NAME = 'mist-office';
const STORE_NAME = 'workspace';
const KEY = 'records';

export interface OfficeRecord {
  id: string;
  module: string;
  title: string;
  body: string;
  updatedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadOfficeRecords(): Promise<OfficeRecord[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME).objectStore(STORE_NAME).get(KEY);
      request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result as OfficeRecord[] : []);
      request.onerror = () => reject(request.error);
    });
  } catch {
    try { return JSON.parse(localStorage.getItem('mist-office.records') || '[]') as OfficeRecord[]; } catch { return []; }
  }
}

export async function saveOfficeRecords(records: OfficeRecord[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).put(records, KEY);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch { localStorage.setItem('mist-office.records', JSON.stringify(records)); }
}
