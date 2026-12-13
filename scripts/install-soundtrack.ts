import { access, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { recordings } from '../apps/web/src/features/audio/catalog';

const publicRoot = new URL('../apps/web/public/', import.meta.url);
const target = new URL('soundtrack/', publicRoot);
const maximumBytes = 32 * 1024 * 1024;
const requested = process.argv.slice(2);
const tracks = requested.length
  ? recordings.filter((track) => requested.includes(track.id.replace(/^recording-/, '')))
  : recordings;

async function install() {
  if (requested.some((id) => !recordings.some((track) => track.id === 'recording-' + id))) {
    throw new Error('Zadej známý identifikátor skladby nebo spusť příkaz bez argumentů.');
  }
  await mkdir(target, { recursive:true });
  let failures = 0;
  for (const track of tracks) {
    const file = new URL(track.src.slice(1), publicRoot);
    try {
      await access(file);
      console.log(track.name + ' · již místně dostupná');
      continue;
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }

    try {
      const response = await fetch(track.download, { redirect:'error', signal:AbortSignal.timeout(60000) });
      if (!response.ok || response.headers.get('content-type')?.split(';')[0] !== 'audio/mpeg' || !response.body) {
        await response.body?.cancel();
        throw new Error('Zdroj neposkytl MP3');
      }
      const parts: Uint8Array[] = [];
      let size = 0;
      const reader = response.body.getReader();
      try {
        for (;;) {
          const entry = await reader.read();
          if (entry.done) break;
          size += entry.value.length;
          if (size > maximumBytes) {
            await reader.cancel();
            throw new Error('Soubor překročil velikost 32 MB');
          }
          parts.push(entry.value);
        }
      } finally { reader.releaseLock(); }
      const audio = Buffer.concat(parts, size);
      const header = audio.subarray(0, 3).toString('ascii');
      if (audio.length < 4096 || (header !== 'ID3' && !(audio[0] === 255 && (audio[1] & 224) === 224))) {
        throw new Error('Soubor neobsahuje platnou hlavičku MP3');
      }
      await writeFile(fileURLToPath(file), audio, { flag:'wx' });
      console.log(track.name + ' · staženo · ' + (size / (1024 * 1024)).toFixed(1) + ' MiB');
    } catch (error) {
      failures++;
      console.error(track.name + ' · ' + (error instanceof Error ? error.message : 'instalace selhala'));
    }
  }
  if (failures) process.exitCode = 1;
}

void install().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Instalace soundtracku selhala.');
  process.exitCode = 1;
});
