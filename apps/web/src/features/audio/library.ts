export type LocalTrack = { id: string; name: string; blob: Blob; owner: string };

function openLibrary(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('forge-local-audio', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('tracks', { keyPath: 'id' }).createIndex('owner', 'owner');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function listLocalTracks(owner: string): Promise<LocalTrack[]> {
  const database = await openLibrary();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction('tracks').objectStore('tracks').index('owner').getAll(owner);
      request.onsuccess = () => resolve(request.result as LocalTrack[]);
      request.onerror = () => reject(request.error);
    });
  } finally { database.close(); }
}

async function updateLibrary(action: (store: IDBObjectStore) => void) {
  const database = await openLibrary();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('tracks', 'readwrite');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
      action(transaction.objectStore('tracks'));
    });
  } finally { database.close(); }
}

export function importLocalTracks(tracks: LocalTrack[]) {
  return updateLibrary((store) => { for (const track of tracks) store.add(track); });
}

export function removeLocalTrack(id: string) {
  return updateLibrary((store) => { store.delete(id); });
}
