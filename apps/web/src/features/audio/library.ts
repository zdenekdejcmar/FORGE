export type TrackDetails = { artist: string; category: string; license: string };
export type LocalTrack = { id: string; name: string; blob: Blob; owner: string; duration?: number; details?: TrackDetails };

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

function changeLocalTrack(owner: string, id: string, change: (store: IDBObjectStore, track: LocalTrack) => void) {
  return updateLibrary((store) => {
    const request = store.get(id);
    request.onsuccess = () => {
      const current = request.result as LocalTrack | undefined;
      if (!current || current.owner !== owner) {
        store.transaction.abort();
        return;
      }
      change(store, current);
    };
  });
}

export function saveLocalTrackDetails(owner: string, id: string, name: string, details: TrackDetails) {
  return changeLocalTrack(owner, id, (store, track) => { store.put({ ...track, name, details }); });
}

export function removeLocalTrack(owner: string, id: string) {
  return changeLocalTrack(owner, id, (store) => { store.delete(id); });
}
