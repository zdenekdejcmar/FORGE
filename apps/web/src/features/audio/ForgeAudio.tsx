import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { importLocalTracks, listLocalTracks, removeLocalTrack, type LocalTrack } from './library';
import { alternateProfiles, audioProfiles, effectNotes, synthesizeMusic, type Effect } from './synthesis';
import { useExperience } from '../cinematic/LivingExperience';
import { Emblem } from '../cinematic/Emblem';
import AnimatedXp from '../cinematic/AnimatedXp';
import './audio.css';

const modes = ['adaptive','fixed','off'] as const;
const intensity = ['subtle','standard','grandiose'] as const;
type Settings = { muted: boolean; focus: boolean; loop: boolean; shuffle: boolean; music: number; effects: number;
  mystic: boolean; track: string; rockstarTrack: string; mode: typeof modes[number]; intensity: typeof intensity[number] };
const defaults: Settings = { muted:true, focus:false, loop:true, shuffle:false, music:35, effects:50, mystic:false,
  track:'obsidian', rockstarTrack:'', mode:'adaptive', intensity:'standard' };
type Feedback = { effect: Effect; title: string; xp?: number; level?: number; extraEffect?: Effect; rewards?: string[]; preview?: boolean; delay?:number };
type AudioPreferences = Pick<Settings,'mode'|'intensity'|'music'|'effects'>;
type AudioActions = { effect: (name: Effect) => void; feedback: (event: Feedback) => void; silencePrivate: () => void;
  audio:AudioPreferences; configure:(patch:Partial<AudioPreferences>)=>void; preview:()=>void; previewSoundtrack:()=>void };
const AudioContextValue = createContext<AudioActions>({ effect: () => undefined, feedback: () => undefined,
  silencePrivate: () => undefined,audio:defaults,configure:()=>undefined,preview:()=>undefined,previewSoundtrack:()=>undefined });

function readSettings(key: string) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Settings>;
    const getVolume = (candidate: unknown, fallback: number) =>
      typeof candidate === 'number' && Number.isFinite(candidate) ? Math.min(100, Math.max(0, candidate)) : fallback;
    return {
      muted: raw.muted !== false, focus: raw.focus === true, loop: raw.loop !== false, shuffle:raw.shuffle === true,
      music: getVolume(raw.music, defaults.music), effects: getVolume(raw.effects, defaults.effects),
      mystic: raw.mystic === true, track: typeof raw.track === 'string' ? raw.track : defaults.track,
      rockstarTrack: typeof raw.rockstarTrack === 'string' ? raw.rockstarTrack : '',
      mode: raw.mode && modes.includes(raw.mode) ? raw.mode : defaults.mode,
      intensity: raw.intensity && intensity.includes(raw.intensity) ? raw.intensity : defaults.intensity,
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
  const { pathname } = useLocation();
  const experience = useExperience();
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
  const privateVoices = useRef(new Set<OscillatorNode>());
  const resume = useRef<Promise<void>>();
  const playingUntil = useRef(0);
  const latest = useRef(settings);
  const musicGain = useRef(1);
  const fade = useRef<{ outgoing: HTMLAudioElement; frame: number; timer: number; url: string; progress: number }>();
  const duckTimer = useRef<number>();
  const blobs = useRef(new Map<string, Blob>());
  const mounted = useRef(false);
  const playlist = [...audioProfiles, ...alternateProfiles, ...local];
  const room = pathname.split('/')[1] === 'realms' ? pathname.split('/')[2] : pathname.split('/')[1];
  const roomTracks: Record<string,string> = {mystic:'sanctuary',warrior:'warrior',developer:'workshop',rockstar:'asiru',
    sovereign:'citadel',discipline:'monastery',inventory:'tavern',hunt:'hunt'};
  const roomTrack = roomTracks[room] ?? 'obsidian';
  const phaseShift = experience.phase === 'night' || experience.phase === 'evening' ? 1 : 0;
  const echo = experience.settings.variation && (experience.variant+phaseShift)%2!==0;
  const adaptiveId = room === 'rockstar' && local.some(({id}) => id === settings.rockstarTrack)
    ? settings.rockstarTrack : roomTrack + (echo ? '-echo' : '');
  const selected = playlist.find((track) => track.id === (settings.mode === 'adaptive' ? adaptiveId : settings.track)) ?? audioProfiles[1];
  const silencePrivate = useCallback(() => {
    for (const voice of privateVoices.current) voice.stop();
    privateVoices.current.clear();
  }, []);

  function stopFade() {
    if (!fade.current) return;
    const transition = fade.current;
    fade.current = undefined;
    window.cancelAnimationFrame(transition.frame);
    window.clearTimeout(transition.timer);
    transition.outgoing.pause();
    transition.outgoing.removeAttribute('src');
    transition.outgoing.load();
    URL.revokeObjectURL(transition.url);
  }

  function updateMusicVolume() {
    const volume = latest.current.music / 100 * musicGain.current;
    if (audio.current) audio.current.volume = volume * (fade.current?.progress ?? 1);
    if (fade.current) fade.current.outgoing.volume = volume * (1 - fade.current.progress);
  }

  useEffect(() => {
    mounted.current = true;
    void listLocalTracks(owner).then((tracks) => { if (mounted.current) setLocal(tracks); }).catch(() => undefined);
    return () => {
      mounted.current = false;
      stopFade();
      window.clearTimeout(duckTimer.current);
      if (source.current) URL.revokeObjectURL(source.current.url);
      source.current = undefined;
      void context.current?.close().catch(() => undefined);
      context.current = undefined;
      output.current = undefined;
      playingUntil.current = 0;
      resume.current = undefined;
    };
  }, [owner]);

  useEffect(() => {
    latest.current = settings;
    try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* In-memory settings remain active. */ }
    if (audio.current) {
      audio.current.muted = settings.muted || settings.focus;
      audio.current.loop = settings.loop;
      if (settings.focus || settings.mode === 'off') audio.current.pause();
    }
    if (fade.current) fade.current.outgoing.muted = settings.muted || settings.focus || settings.mode === 'off';
    if (settings.focus || settings.mode === 'off') stopFade();
    updateMusicVolume();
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
      if (context.current.state === 'suspended' && !resume.current) {
        resume.current = context.current.resume().catch(() => undefined).finally(() => { resume.current = undefined; });
      }
    } catch { /* A missing or restricted audio system does not interrupt gameplay. */ }
  }

  function playEffects(names: Effect[], priority = false) {
    if (latest.current.muted || latest.current.focus) return;
    try {
      const engine = context.current;
      const master = output.current;
      if (!engine || !master) return;
      if (engine.state !== 'running') {
        if (priority && resume.current) void resume.current.then(() => {
          if (engine.state === 'running') playEffects(names,priority);
        });
        return;
      }
      if (!priority && engine.currentTime < playingUntil.current) return;
      const tones = names.filter((name) => name !== 'mystic' || latest.current.mystic).flatMap((name) => {
        if (experience.settings.variation && (name==='quest'||name==='level') && experience.variant!==0) {
          return experience.variant===1 ? [effectNotes[name][0],...effectNotes[name].slice(1).reverse(),783.99]
            : [effectNotes[name][0],293.66,493.88,587.33,880];
        }
        return effectNotes[name];
      });
      if (!tones.length) return;
      const start = priority ? Math.max(engine.currentTime,playingUntil.current) : engine.currentTime;
      const style = latest.current.intensity;
      const duration = priority ? style === 'grandiose' ? .19 : style === 'subtle' ? .10 : .14 : .10;
      if (priority) {
        musicGain.current = .42;
        updateMusicVolume();
        window.clearTimeout(duckTimer.current);
        duckTimer.current = window.setTimeout(() => { musicGain.current = 1; updateMusicVolume(); },
          (start - engine.currentTime + tones.length * duration + .12) * 1000);
      }
      playingUntil.current = start + tones.length * duration;
      tones.forEach((frequency, index) => {
        const begins = start + index * duration;
        const oscillator = engine.createOscillator();
        const envelope = engine.createGain();
        oscillator.type = priority && style !== 'subtle' ? 'triangle' : 'sine';
        oscillator.frequency.value = frequency;
        envelope.gain.setValueAtTime(0.001, begins);
        envelope.gain.exponentialRampToValueAtTime(priority ? .29 : .19, begins + 0.018);
        envelope.gain.exponentialRampToValueAtTime(0.001, begins + duration);
        oscillator.connect(envelope).connect(master);
        if (names.includes('mystic')) privateVoices.current.add(oscillator);
        oscillator.onended = () => {
          privateVoices.current.delete(oscillator);
          oscillator.disconnect(); envelope.disconnect();
        };
        oscillator.start(begins);
        oscillator.stop(begins + duration);
      });
      return Math.max(0,start-engine.currentTime);
    } catch { /* Feedback remains visible if sound playback fails. */ }
  }

  function effect(name: Effect) {
    playEffects([name]);
  }

  function feedback(event: Feedback) {
    const sounds: Effect[] = [event.effect];
    if (event.extraEffect) sounds.push(event.extraEffect);
    if (event.xp && event.effect !== 'quest') sounds.push('xp');
    if (event.level) sounds.push('level');
    const delay = playEffects(sounds,event.effect !== 'accepted');
    setNotice({...event,delay});
  }

  function select(id: string, start: boolean, manual = true) {
    const track = playlist.find((item) => item.id === id);
    const element = audio.current;
    if (!track || !element) return;
    setError('');
    if (manual) setSettings((state) => ({ ...state, track:id, mode:'fixed' }));
    try {
      if (source.current?.id !== id) {
        let blob = 'blob' in track ? track.blob : blobs.current.get(id);
        if (!blob && !('blob' in track)) {
          blob = synthesizeMusic(track);
          blobs.current.set(id, blob);
        }
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const previous = source.current;
        stopFade();
        if (previous && start && !element.paused && !settings.muted && !settings.focus) {
          const outgoing = new Audio(previous.url);
          outgoing.currentTime = element.currentTime;
          outgoing.loop = settings.loop;
          const transition = {outgoing,frame:0,timer:0,url:previous.url,progress:0};
          fade.current = transition;
          void outgoing.play().catch(() => undefined);
          const began = performance.now();
          const tick = (now: number) => {
            if (fade.current !== transition) return;
            transition.progress = Math.max(0,Math.min(1,(now - began) / 850));
            updateMusicVolume();
            if (transition.progress >= 1) stopFade();
            else transition.frame = window.requestAnimationFrame(tick);
          };
          transition.frame = window.requestAnimationFrame(tick);
          transition.timer = window.setTimeout(() => {
            if (fade.current === transition) { stopFade(); updateMusicVolume(); }
          }, 950);
        } else if (previous) URL.revokeObjectURL(previous.url);
        element.src = url;
        source.current = { id, url };
        updateMusicVolume();
      }
      if (start && !settings.focus) void element.play().catch((failure: unknown) => {
        if (!(failure instanceof Error && failure.name === 'AbortError')) setError('Hudbu se nepodařilo přehrát.');
      });
    } catch {
      setError('Hudbu se nepodařilo načíst.');
    }
  }

  useEffect(() => {
    if (settings.mode !== 'adaptive' || !playing || source.current?.id === selected.id) return;
    const timer = window.setTimeout(() => select(selected.id, true, false), 180);
    return () => window.clearTimeout(timer);
  }, [selected.id, settings.mode, playing]);

  function skip(direction: number, start = playing) {
    const index = playlist.findIndex(({ id }) => id === selected.id);
    const step = settings.shuffle && playlist.length > 1 ? 1 + Math.floor(Math.random() * (playlist.length - 1)) : direction;
    select(playlist[(index + step + playlist.length) % playlist.length].id, start);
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

  return <AudioContextValue.Provider value={{ effect, feedback, silencePrivate, audio:settings,
    configure:(patch)=>setSettings((state)=>({...state,...patch,track:patch.mode==='fixed'?selected.id:state.track})),
    preview:()=>feedback({effect:'quest',title:'Náhled oslavy',preview:true}),
    previewSoundtrack:()=>{ if (playing) {stopFade();audio.current?.pause();} else select(selected.id,true,false); },
  }}>
    <div className="forge-experience" data-decor-motion={experience.motion&&experience.active}
      onPointerDownCapture={() => { if (!settings.muted && !settings.focus) unlock(); }}
      onKeyDownCapture={(event) => {
        if (!settings.muted && !settings.focus) unlock();
        if (event.key === 'Escape') setNotice(undefined);
      }}>
      {children}
      {notice && <aside className={`forge-feedback${notice.level ? ' level-up' : ''}`} data-intensity={settings.intensity} data-effect={notice.effect} data-victory={experience.variant}
        style={{'--victory-delay':(notice.delay??0)+'s'} as CSSProperties} aria-label="Herní odměna">
        {['quest','opponent','record','achievement'].includes(notice.effect) && <Emblem id={(['sun','dragon','forge'] as const)[experience.variant]}/>}
        <div role="status"><strong>{notice.level ? `Nová úroveň ${notice.level}` : notice.title}</strong>
          {typeof notice.xp === 'number' && notice.xp > 0 && <AnimatedXp xp={notice.xp} delay={notice.delay} motion={experience.motion&&experience.active}/>}
          {notice.preview && <span>Ukázka bez odměny</span>}
          {!!notice.rewards?.length && <span>Odemčeno · {notice.rewards.join(', ')}</span>}
        </div>
        <button type="button" onClick={() => setNotice(undefined)}>Přeskočit</button>
      </aside>}
      <footer className="forge-audio" lang="cs" aria-label="Ovládání zvuku">
        <audio ref={audio} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onEnded={() => {
            if (!settings.loop && settings.mode === 'fixed') skip(1,true);
            else setPlaying(false);
          }}
          onError={() => { setPlaying(false); setError('Skladbu se nepodařilo přehrát.'); }} />
        <div className="audio-transport">
          <button type="button" onClick={() => skip(-1)} aria-label="Předchozí skladba">‹</button>
          <button type="button" disabled={settings.focus || settings.mode === 'off'} onClick={() => {
            if (playing) { stopFade(); audio.current?.pause(); }
            else select(selected.id, true, false);
          }}>{playing ? 'Pozastavit' : 'Přehrát'}</button>
          <button type="button" onClick={() => skip(1)} aria-label="Další skladba">›</button>
          <button type="button" aria-pressed={settings.muted} onClick={() => {
            if (settings.muted && !settings.focus) unlock();
            setSettings((state) => ({ ...state, muted: !state.muted }));
          }}>{settings.muted ? 'Zapnout zvuk' : 'Ztlumit'}</button>
          <details className="audio-settings">
            <summary>{selected.name}</summary>
            <div className="audio-options">
              <label>Režim hudby<select value={settings.mode} onChange={(event) => {
                const mode = event.target.value as Settings['mode'];
                setSettings((state) => ({...state,mode,track:mode === 'fixed' ? selected.id : state.track}));
              }}><option value="adaptive">Adaptivní podle lokace</option><option value="fixed">Uzamknout soundtrack</option><option value="off">Hudba vypnutá</option></select></label>
              <label>Playlist<select value={selected.id} onChange={(event) => select(event.target.value, playing)}>
                {playlist.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}
              </select></label>
              {local.length > 0 && <label>Vlastní hudba v Rockstar<select value={settings.rockstarTrack} onChange={(event) =>
                setSettings({...settings,rockstarTrack:event.target.value})}><option value="">Původní Rockstar motiv</option>
                {local.map(({id,name}) => <option value={id} key={id}>{name}</option>)}</select></label>}
              <label>Intenzita oslav<select value={settings.intensity} onChange={(event) => setSettings({...settings,intensity:event.target.value as Settings['intensity']})}>
                <option value="subtle">Jemná</option><option value="standard">Standardní</option><option value="grandiose">Velkolepá</option>
              </select></label>
              <label>Hudba<input type="range" min="0" max="100" value={settings.music}
                onChange={(event) => setSettings({ ...settings, music: Number(event.target.value) })} /></label>
              <label>Efekty<input type="range" min="0" max="100" value={settings.effects}
                onChange={(event) => setSettings({ ...settings, effects: Number(event.target.value) })} /></label>
              <label><input type="checkbox" checked={settings.focus}
                onChange={(event) => setSettings({ ...settings, focus: event.target.checked })} /> Režim soustředění</label>
              <label><input type="checkbox" checked={settings.loop}
                onChange={(event) => setSettings({ ...settings, loop: event.target.checked })} /> Opakovat skladbu</label>
              <label><input type="checkbox" checked={settings.shuffle}
                onChange={(event) => setSettings({ ...settings, shuffle: event.target.checked })} /> Náhodné pořadí</label>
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
