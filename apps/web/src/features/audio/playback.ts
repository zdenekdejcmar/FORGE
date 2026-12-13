const audioTypes: Record<string, string> = {
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg',
  opus: 'audio/ogg', m4a: 'audio/mp4', flac: 'audio/flac', aac: 'audio/aac',
};

export function localAudioBlob(name: string, blob: Blob) {
  if (!blob.size) return undefined;
  if (blob.type.startsWith('audio/')) return blob;
  const type = audioTypes[name.split('.').at(-1)?.toLowerCase() ?? ''];
  return type ? blob.slice(0, blob.size, type) : undefined;
}

export function releaseAudioUrl(url: string) {
  if (url.startsWith('blob:')) URL.revokeObjectURL(url);
}

export function readAudioDuration(url: string, signal?: AbortSignal): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (signal?.aborted) { resolve(undefined); return; }
    const sample = new Audio();
    const timer = window.setTimeout(() => finish(), 8000);
    const abort = () => finish();
    function finish(duration?: number) {
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      sample.onloadedmetadata = null;
      sample.onerror = null;
      sample.removeAttribute('src');
      sample.load();
      resolve(duration);
    }
    sample.preload = 'metadata';
    sample.onloadedmetadata = () => finish(Number.isFinite(sample.duration) && sample.duration > 0 ? sample.duration : undefined);
    sample.onerror = () => finish();
    signal?.addEventListener('abort', abort, { once:true });
    sample.src = url;
  });
}

export function playbackMessage(failure: unknown, mediaCode?: number) {
  const name = failure instanceof Error ? failure.name : undefined;
  if (name === 'AbortError' || mediaCode === 1) return '';
  if (name === 'NotAllowedError') return 'Prohlížeč čeká na tvoji volbu. Stiskni Přehrát.';
  if (mediaCode === 2) return 'Přístup ke zdroji zvuku byl při načítání přerušen.';
  if (mediaCode === 3) return 'Zvuková data se nepodařilo dekódovat. Zkontroluj soubor nebo zkus jiný kodek.';
  if (mediaCode === 4 || name === 'NotSupportedError') {
    return 'Prohlížeč nerozpoznal audio formát. Zkus platný MP3, OGG nebo WAV.';
  }
  return 'Přehrávání selhalo. Zkus jinou skladbu.';
}
