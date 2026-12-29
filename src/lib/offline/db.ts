import { openDB, deleteDB, type IDBPDatabase } from 'idb';
import type { AppData, OutboxMutation } from '../../types/models';

const DB_NAME = 'dayledger-offline';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('state')) {
          db.createObjectStore('state');
        }
        if (!db.objectStoreNames.contains('outbox')) {
          db.createObjectStore('outbox', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function loadCachedState(userKey: string): Promise<AppData | null> {
  try {
    const db = await getDb();
    return (await db.get('state', userKey)) ?? null;
  } catch {
    return null;
  }
}

export async function saveCachedState(userKey: string, data: AppData): Promise<void> {
  try {
    const db = await getDb();
    await db.put('state', data, userKey);
  } catch {
    // ignore storage quota errors gracefully
  }
}

export async function queueMutation(m: OutboxMutation): Promise<void> {
  const db = await getDb();
  await db.put('outbox', m);
}

export async function listQueuedMutations(): Promise<OutboxMutation[]> {
  const db = await getDb();
  return db.getAll('outbox');
}

export async function removeQueuedMutation(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('outbox', id);
}

export async function clearOfflineCache(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
  await deleteDB(DB_NAME);
  localStorage.clear();
  sessionStorage.clear();
}
