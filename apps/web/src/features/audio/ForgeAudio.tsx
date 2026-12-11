import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { importLocalTracks, listLocalTracks, removeLocalTrack, type LocalTrack } from './library';
import { audioProfiles, effectNotes, synthesizeMusic, type Effect } from './synthesis';
import './audio.css';

type Settings = { muted: boolean; focus: boolean; loop: boolean; music: number; effects: number; mystic: boolean; track: string };
const defaults: Settings = { muted: true, focus: false, loop: true, music: 35, effects: 50, mystic: false, track: 'obsidian' };
type Feedback = { effect: Effect; title: string; xp?: number; level?: number; extraEffect?: Effect };
type AudioActions = { effect: (name: Effect) => void; feedback: (event: Feedback) => void };
const AudioContextValue = createContext<AudioActions>({ effect: () => undefined, feedback: () => undefined });

function readSettings(key: string) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Settings>;
    const getVolume = (candidate: unknown, fallback: number) =>
      typeof candidate === 'number' && Number.isFinite(candidate) ? Math.min(100, Math.max(0, candidate)) : fallback;
    return {
      muted: raw.muted !== false, focus: raw.focus === true, loop: raw.loop !== false,
      music: getVolume(raw.music, defaults.music), effects: getVolume(raw.effects, defaults.effects),
      mystic: raw.mystic === true, track: typeof raw.track === 'string' ? raw.track : defaults.track,
    };
  } catch { return defaults; }
}

export function useForgeAudio() {
  return useContext(AudioContextValue);
}

export function ForgeAudio({ children }: { children: ReactNode }) {
  const { user, token } = useAuth();
  if (!user || !token) return <>{children}</>;
  return <AccountAudio key={user.id} owner={user.id}>{children}</AccountAudio>;
}

function AccountAudio({ owner, children }: { owner: string; children: ReactNode }) {
  const storageKey = `forge-audio:${owner}`;
  const [settings, setSettings] = useState(() => readSettings(storageKey));
  const [local, setLocal] = useState<LocalTrack[]>([]);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<Feedback>();
  const [libraryBusy, setLibraryBusy] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const source = useRef<{ id: string; url: string }>();
  const context = useRef<AudioContext>();
  const output = useRef<GainNode>();
  const playingUntil = useRef(0);
  const mounted = useRef(false);
  const playlist = [...audioProfiles, ...local];
  const selected = playlist.find((track) => track.id === settings.track) ?? audioProfiles[1];

  useEffect(() => {
    mounted.current = true;
    void listLocalTracks(owner).then((tracks) => { if (mounted.current) setLocal(tracks); }).catch(() => undefined);
    return () => {
      mounted.current = false;
      if (source.current) URL.revokeObjectURL(source.current.url);
      source.current = undefined;
      void context.current?.close().catch(() => undefined);
      context.current = undefined;
      output.current = undefined;
      playingUntil.current = 0;
    };
  }, [owner]);

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* In-memory settings remain active. */ }
    if (audio.current) {
      audio.current.muted = settings.muted || settings.focus;
      audio.current.volume = settings.music / 100;
      audio.current.loop = settings.loop;
      if (settings.focus) audio.current.pause();
    }
    if (output.current) output.current.gain.value = settings.muted || settings.focus ? 0 : settings.effects / 100;
  }, [settings, storageKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(undefined), notice.level ? 8500 : 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function unlock() {
    try {
      if (!context.current) {
        context.current = new AudioContext();
        output.current = context.current.createGain();
        output.current.gain.value = settings.effects / 100;
        output.current.connect(context.current.destination);
      }
      if (context.current.state === 'suspended') void context.current.resume().catch(() => undefined);
    } catch { /* A missing or restricted audio system does not interrupt gameplay. */ }
  }

  function playEffects(names: Effect[]) {
    if (settings.muted || settings.focus) return;
    try {
      const engine = context.current;
      const master = output.current;
      if (!engine || !master || engine.state !== 'running' || engine.currentTime < playingUntil.current) return;
      const tones = names.filter((name) => name !== 'mystic' || settings.mystic).flatMap((name) => effectNotes[name]);
      const start = engine.currentTime;
      const duration = tones.length > 1 ? 0.15 : 0.09;
      playingUntil.current = start + tones.length * duration;
      tones.forEach((frequency, index) => {
        const begins = start + index * duration;
        const oscillator = engine.createOscillator();
        const envelope = engine.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        envelope.gain.setValueAtTime(0.001, begins);
        envelope.gain.exponentialRampToValueAtTime(0.23, begins + 0.018);
        envelope.gain.exponentialRampToValueAtTime(0.001, begins + duration);
        oscillator.connect(envelope).connect(master);
        oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
        oscillator.start(begins);
        oscillator.stop(begins + duration);
      });
    } catch { /* Feedback remains visible if sound playback fails. */ }
  }

  function effect(name: Effect) {
    playEffects([name]);
  }

  function feedback(event: Feedback) {
    setNotice(event);
    const sounds: Effect[] = [event.effect];
    if (event.extraEffect) sounds.push(event.extraEffect);
    if (event.xp) sounds.push('xp');
    if (event.level) sounds.push('level');
    playEffects(sounds);
  }

  function select(id: string, start: boolean) {
    const track = playlist.find((item) => item.id === id);
    const element = audio.current;
    if (!track || !element) return;
    setError('');
    setSettings((state) => ({ ...state, track: id }));
    try {
      if (source.current?.id !== id) {
        const blob = 'blob' in track ? track.blob : synthesizeMusic(track);
        const url = URL.createObjectURL(blob);
        const previous = source.current;
        element.src = url;
        source.current = { id, url };
        if (previous) URL.revokeObjectURL(previous.url);
      }
      if (start && !settings.focus) void element.play().catch((failure: unknown) => {
        if (!(failure instanceof Error && failure.name === 'AbortError')) setError('Hudbu se nepodařilo přehrát.');
      });
    } catch {
      setError('Hudbu se nepodařilo načíst.');
    }
  }

  function skip(direction: number, start = playing) {
    const index = playlist.findIndex(({ id }) => id === selected.id);
    select(playlist[(index + direction + playlist.length) % playlist.length].id, start);
  }

  async function importFiles(files: FileList) {
    setError('');
    const tracks = Array.from(files, (file) => ({ id: crypto.randomUUID(), name: file.name, blob: file, owner }));
    if (tracks.some(({ blob, name }) => !blob.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|flac|aac|opus)$/i.test(name))) {
      setError('Vyberte podporované audio soubory.');
      return;
    }
    setLibraryBusy(true);
    try {
      await importLocalTracks(tracks);
      setLocal((previous) => [...previous, ...tracks]);
    } catch { setError('Soubory se nepodařilo uložit do knihovny tohoto prohlížeče.'); }
    finally { setLibraryBusy(false); }
  }

  async function removeTrack(track: LocalTrack) {
    setLibraryBusy(true);
    setError('');
    try {
      await removeLocalTrack(track.id);
      if (selected.id === track.id) select(defaults.track, playing);
      setLocal((previous) => previous.filter(({ id }) => id !== track.id));
    } catch { setError('Skladbu se nepodařilo odstranit.'); }
    finally { setLibraryBusy(false); }
  }

  return <AudioContextValue.Provider value={{ effect, feedback }}>
    <div className="forge-experience" onPointerDownCapture={() => { if (!settings.muted && !settings.focus) unlock(); }}
      onKeyDownCapture={(event) => {
        if (!settings.muted && !settings.focus) unlock();
        if (event.key === 'Escape') setNotice(undefined);
      }}>
      {children}
      {notice && <aside className={`forge-feedback${notice.level ? ' level-up' : ''}`} aria-label="Herní odměna">
        <div role="status"><strong>{notice.level ? `Nová úroveň ${notice.level}` : notice.title}</strong>
          {typeof notice.xp === 'number' && notice.xp > 0 && <span>+{notice.xp} XP</span>}
        </div>
        <button type="button" onClick={() => setNotice(undefined)}>Přeskočit</button>
      </aside>}
      <footer className="forge-audio" lang="cs" aria-label="Ovládání zvuku">
        <audio ref={audio} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onEnded={() => { if (!settings.loop) skip(1, true); }}
          onError={() => { setPlaying(false); setError('Skladbu se nepodařilo přehrát.'); }} />
        <div className="audio-transport">
          <button type="button" onClick={() => skip(-1)} aria-label="Předchozí skladba">‹</button>
          <button type="button" disabled={settings.focus} onClick={() => {
            if (playing) audio.current?.pause();
            else select(selected.id, true);
          }}>{playing ? 'Pozastavit' : 'Přehrát'}</button>
          <button type="button" onClick={() => skip(1)} aria-label="Další skladba">›</button>
          <button type="button" aria-pressed={settings.muted} onClick={() => {
            if (settings.muted && !settings.focus) unlock();
            setSettings((state) => ({ ...state, muted: !state.muted }));
          }}>{settings.muted ? 'Zapnout zvuk' : 'Ztlumit'}</button>
          <details className="audio-settings">
            <summary>{selected.name}</summary>
            <div className="audio-options">
              <label>Playlist<select value={selected.id} onChange={(event) => select(event.target.value, playing)}>
                {playlist.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}
              </select></label>
              <label>Hudba<input type="range" min="0" max="100" value={settings.music}
                onChange={(event) => setSettings({ ...settings, music: Number(event.target.value) })} /></label>
              <label>Efekty<input type="range" min="0" max="100" value={settings.effects}
                onChange={(event) => setSettings({ ...settings, effects: Number(event.target.value) })} /></label>
              <label><input type="checkbox" checked={settings.focus}
                onChange={(event) => setSettings({ ...settings, focus: event.target.checked })} /> Režim soustředění</label>
              <label><input type="checkbox" checked={settings.loop}
                onChange={(event) => setSettings({ ...settings, loop: event.target.checked })} /> Opakovat skladbu</label>
              <label><input type="checkbox" checked={settings.mystic}
                onChange={(event) => setSettings({ ...settings, mystic: event.target.checked })} /> Zvuk soukromých milníků</label>
              <label>Importovat vlastní nebo licencované audio<input type="file" accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a" multiple
                disabled={libraryBusy} onChange={(event) => {
                  if (event.target.files?.length) void importFiles(event.target.files);
                  event.target.value = '';
                }} /></label>
              {local.map((track) => <button key={track.id} type="button" disabled={libraryBusy}
                onClick={() => void removeTrack(track)}>Odebrat {track.name}</button>)}
            </div>
          </details>
        </div>
        {error && <p role="status" className="audio-error">{error}</p>}
      </footer>
    </div>
  </AudioContextValue.Provider>;
}
