import { createContext, useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { importLocalTracks, listLocalTracks, removeLocalTrack, type LocalTrack } from './library';
import { localAudioBlob, playbackMessage } from './playback';
import { alternateProfiles, audioProfiles, effectNotes, synthesizeMusic, type Effect } from './synthesis';
import { useExperience } from '../cinematic/LivingExperience';
import { Emblem } from '../cinematic/Emblem';
import AnimatedXp from '../cinematic/AnimatedXp';
import './audio.css';

const modes = ['adaptive','fixed','off'] as const;
const intensity = ['subtle','standard','grandiose'] as const;
type Settings = { muted: boolean; focus: boolean; loop: boolean; shuffle: boolean; music: number; effects: number;
  mystic: boolean; alertSiren: boolean; alertVolume: number; track: string; rockstarTrack: string; mode: typeof modes[number]; intensity: typeof intensity[number] };
const defaults: Settings = { muted:true, focus:false, loop:true, shuffle:false, music:35, effects:50, mystic:false,
  alertSiren:false, alertVolume:25,
  track:'obsidian', rockstarTrack:'', mode:'adaptive', intensity:'standard' };
type Feedback = { effect: Effect; title: string; xp?: number; level?: number; extraEffect?: Effect; rewardEffect?: 'rareItem'|'companion';
  rewards?: string[]; preview?: boolean; delay?:number };
type AudioPreferences = Pick<Settings,'mode'|'intensity'|'music'|'effects'>;
type AlertAudio = { enabled: boolean; volume: number; playing: boolean; silent: boolean;
  configure: (enabled: boolean, volume: number) => void; play: () => void; stop: () => void };
type AudioActions = { effect: (name: Effect) => void; feedback: (event: Feedback) => void; silencePrivate: () => void; alert: AlertAudio;
  audio:AudioPreferences; configure:(patch:Partial<AudioPreferences>)=>void; preview:()=>void; previewSoundtrack:()=>void;
  openLibrary:()=>void; entryPrompt?:ReactNode };
const AudioContextValue = createContext<AudioActions>({ effect: () => undefined, feedback: () => undefined,
  silencePrivate: () => undefined, alert:{enabled:false,volume:25,playing:false,silent:true,configure:()=>undefined,play:()=>undefined,stop:()=>undefined},
  audio:defaults,configure:()=>undefined,preview:()=>undefined,previewSoundtrack:()=>undefined,openLibrary:()=>undefined });

function readSettings(key: string) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}') as Partial<Settings>;
    const getVolume = (candidate: unknown, fallback: number) =>
      typeof candidate === 'number' && Number.isFinite(candidate) ? Math.min(100, Math.max(0, candidate)) : fallback;
    return {
      muted: raw.muted !== false, focus: raw.focus === true, loop: raw.loop !== false, shuffle:raw.shuffle === true,
      music: getVolume(raw.music, defaults.music), effects: getVolume(raw.effects, defaults.effects),
      mystic: raw.mystic === true, track: typeof raw.track === 'string' ? raw.track : defaults.track,
      alertSiren: raw.alertSiren === true, alertVolume: getVolume(raw.alertVolume, defaults.alertVolume),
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
  const entryKey = storageKey + ':entry';
  const [entry, setEntry] = useState(() => {
    try { return sessionStorage.getItem(entryKey); } catch { return null; }
  });
  const [settings, setSettings] = useState(() => readSettings(storageKey));
  const [local, setLocal] = useState<LocalTrack[]>([]);
  const [playing, setPlaying] = useState(false);
  const [alertPlaying, setAlertPlaying] = useState(false);
  const alertTone = useRef<{ oscillator:OscillatorNode; volume:GainNode }>();
  const playRequest = useRef(0);
  const [trackId, setTrackId] = useState<string>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<Feedback>();
  const [libraryBusy, setLibraryBusy] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const dock = useRef<HTMLElement>(null);
  const library = useRef<HTMLDialogElement>(null);
  const resumeOnGesture = useRef(entry === 'playing');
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
  const currentTrack = (playing && playlist.find(({id}) => id === trackId)) || selected;

  function rememberEntry(value: 'playing' | 'silent' | 'seen') {
    setEntry(value);
    try { sessionStorage.setItem(entryKey, value); } catch { /* Audio remains available without storage. */ }
  }
  const silencePrivate = useCallback(() => {
    for (const voice of privateVoices.current) voice.stop();
    privateVoices.current.clear();
  }, []);

  const stopAlert = useCallback(() => {
    const tone = alertTone.current;
    if (!tone) return;
    alertTone.current = undefined;
    tone.oscillator.stop();
    tone.volume.disconnect();
    setAlertPlaying(false);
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
      stopAlert();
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
  }, [owner, stopAlert]);

  useEffect(() => {
    const element = dock.current;
    const parent = element?.parentElement;
    if (!element || !parent) return;
    const measure = () => parent.style.setProperty('--audio-dock-height', `${Math.ceil(element.getBoundingClientRect().height)}px`);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    latest.current = settings;
    try { localStorage.setItem(storageKey, JSON.stringify(settings)); } catch { /* In-memory settings remain active. */ }
    if (audio.current) {
      audio.current.muted = settings.muted || settings.focus;
      audio.current.loop = settings.loop;
      if (settings.focus || settings.mode === 'off') {
        resumeOnGesture.current = false;
        audio.current.pause();
      }
    }
    if (fade.current) fade.current.outgoing.muted = settings.muted || settings.focus || settings.mode === 'off';
    if (settings.focus || settings.mode === 'off') stopFade();
    if (settings.muted || settings.focus || !settings.alertSiren || settings.alertVolume === 0) stopAlert();
    if (alertTone.current) alertTone.current.volume.gain.value = settings.alertVolume / 100;
    updateMusicVolume();
    if (output.current) output.current.gain.value = settings.muted || settings.focus ? 0 : settings.effects / 100;
  }, [settings, storageKey, stopAlert]);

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

  function playAlert() {
    const options = latest.current;
    if (!options.alertSiren || options.muted || options.focus || options.alertVolume === 0) return;
    unlock();
    const engine = context.current;
    if (!engine) return;
    stopAlert();
    const start = engine.currentTime;
    const oscillator = engine.createOscillator();
    const envelope = engine.createGain();
    const volume = engine.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(330, start);
    oscillator.frequency.linearRampToValueAtTime(610, start + .35);
    oscillator.frequency.linearRampToValueAtTime(380, start + .8);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(.17, start + .10);
    envelope.gain.linearRampToValueAtTime(0, start + .85);
    volume.gain.value = options.alertVolume / 100;
    oscillator.connect(envelope).connect(volume).connect(engine.destination);
    const tone = {oscillator,volume};
    alertTone.current = tone;
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
      volume.disconnect();
      if (alertTone.current === tone) {
        alertTone.current = undefined;
        setAlertPlaying(false);
      }
    };
    oscillator.start(start);
    oscillator.stop(start + .85);
    setAlertPlaying(true);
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
    if (event.rewardEffect) sounds.push(event.rewardEffect);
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
        let blob = 'blob' in track ? localAudioBlob(track.name, track.blob) : blobs.current.get(id);
        if (!blob && !('blob' in track)) {
          blob = synthesizeMusic(track);
          blobs.current.set(id, blob);
        }
        if (!blob) { setError('Soubor je prázdný nebo jeho audio formát chybí.'); return; }
        const url = URL.createObjectURL(blob);
        const previous = source.current;
        stopFade();
        if (previous && start && !element.paused && !latest.current.muted && !latest.current.focus) {
          const outgoing = new Audio(previous.url);
          const previousTime = element.currentTime;
          outgoing.addEventListener('loadedmetadata', () => {
            if (fade.current?.outgoing === outgoing && Number.isFinite(previousTime)) outgoing.currentTime = previousTime;
          }, { once:true });
          outgoing.loop = latest.current.loop;
          outgoing.volume = latest.current.music / 100 * musicGain.current;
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
        setTrackId(id);
        updateMusicVolume();
      }
      const request = ++playRequest.current;
      if (start && !latest.current.focus && latest.current.mode !== 'off') void element.play().catch((failure: unknown) => {
        const message = playbackMessage(failure, element.error?.code);
        if (request === playRequest.current && message) {
          stopFade();
          setPlaying(false);
          setError(message);
        }
      });
    } catch {
      setError('Hudbu se nepodařilo načíst.');
    }
  }

  useEffect(() => {
    if (settings.mode !== 'adaptive' || !playing || source.current?.id === selected.id) return;
    const timer = window.setTimeout(() => {
      if (!audio.current?.paused && latest.current.mode === 'adaptive' && !latest.current.focus) select(selected.id, true, false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [selected.id, settings.mode, playing]);

  function pauseMusic() {
    playRequest.current++;
    resumeOnGesture.current = false;
    rememberEntry('seen');
    stopFade();
    audio.current?.pause();
  }

  function enterWithSound() {
    unlock();
    rememberEntry('seen');
    if (audio.current) audio.current.muted = false;
    latest.current = {...latest.current,muted:false};
    updateMusicVolume();
    setSettings((state) => ({...state,muted:false}));
    select(selected.id,true,false);
  }

  function unlockFromGesture(target: EventTarget | null) {
    if (settings.muted || settings.focus) return;
    unlock();
    if (!resumeOnGesture.current || settings.mode === 'off' || (target instanceof Element && target.closest('.forge-audio'))) return;
    resumeOnGesture.current = false;
    select(selected.id,true,false);
  }

  function skip(direction: number, start = playing) {
    const index = playlist.findIndex(({ id }) => id === selected.id);
    const step = settings.shuffle && playlist.length > 1 ? 1 + Math.floor(Math.random() * (playlist.length - 1)) : direction;
    select(playlist[(index + step + playlist.length) % playlist.length].id, start);
  }

  async function importFiles(files: FileList) {
    setError('');
    const tracks = Array.from(files).flatMap((file) => {
      const blob = localAudioBlob(file.name, file);
      return blob ? [{ id: crypto.randomUUID(), name: file.name, blob, owner }] : [];
    });
    if (tracks.length !== files.length) {
      setError('Vyberte neprázdné audio soubory, například MP3, OGG nebo WAV.');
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
      setSettings((state) => state.rockstarTrack === track.id ? {...state,rockstarTrack:''} : state);
      setLocal((previous) => previous.filter(({ id }) => id !== track.id));
    } catch { setError('Skladbu se nepodařilo odstranit.'); }
    finally { setLibraryBusy(false); }
  }

  return <AudioContextValue.Provider value={{ effect, feedback, silencePrivate, audio:settings,
    openLibrary:()=>library.current?.showModal(),
    alert:{ enabled:settings.alertSiren, volume:settings.alertVolume, playing:alertPlaying, silent:settings.muted || settings.focus,
      configure:(enabled,volume)=>setSettings(state=>({...state,alertSiren:enabled,alertVolume:volume})), play:playAlert, stop:stopAlert },
    configure:(patch)=>setSettings((state)=>({...state,...patch,track:patch.mode==='fixed'?selected.id:state.track})),
    preview:()=>feedback({effect:'quest',title:'Náhled oslavy',preview:true}),
    previewSoundtrack:()=>{ if (playing) pauseMusic(); else select(selected.id,true,false); },
    entryPrompt:!entry && !settings.focus && settings.mode !== 'off' && <section className="audio-entry" aria-label="Enter the Realm">
      <strong>Enter the Realm</strong>
      <button type="button" className="forge-button forge-button-primary" onClick={enterWithSound}>Vstoupit se zvukem</button>
      <button type="button" className="forge-button" onClick={() => {
        pauseMusic();
        rememberEntry('silent');
        setSettings((state) => ({...state,muted:true}));
      }}>Vstoupit potichu</button>
    </section>,
  }}>
    <div className="forge-experience" data-decor-motion={experience.motion&&experience.active}
      onPointerDownCapture={(event) => unlockFromGesture(event.target)}
      onKeyDownCapture={(event) => {
        if (event.key === 'Enter' || event.key === ' ') unlockFromGesture(event.target);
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
      <footer ref={dock} className="forge-audio" lang="cs" aria-label="Ovládání zvuku">
        <audio ref={audio} preload="none" onPlaying={() => {setPlaying(true);rememberEntry('playing');}} onPause={() => setPlaying(false)}
          onEnded={() => {
            if (!settings.loop && settings.mode === 'fixed') skip(1,true);
            else { setPlaying(false); rememberEntry('seen'); }
          }}
          onError={(event) => {
            setPlaying(false);
            stopFade();
            setError(playbackMessage(undefined, event.currentTarget.error?.code));
          }} />
        <div className="audio-transport">
          <button type="button" onClick={() => skip(-1)} aria-label="Předchozí skladba">‹</button>
          <button type="button" disabled={settings.focus || settings.mode === 'off'} onClick={() => {
            if (playing) pauseMusic();
            else select(selected.id, true, false);
          }}>{playing ? 'Pozastavit' : 'Přehrát'}</button>
          <button type="button" onClick={() => skip(1)} aria-label="Další skladba">›</button>
          <button type="button" aria-pressed={settings.muted} onClick={() => {
            if (settings.muted && !settings.focus) unlock();
            if (!playing) resumeOnGesture.current = false;
            rememberEntry(playing ? 'playing' : 'seen');
            setSettings((state) => ({ ...state, muted: !state.muted }));
          }}>{settings.muted ? 'Zapnout zvuk' : 'Ztlumit'}</button>
          <label className="audio-volume">Hudba<input type="range" min="0" max="100" value={settings.music}
            onChange={(event) => setSettings({ ...settings, music: Number(event.target.value) })} /></label>
          <button type="button" className="audio-mode" disabled={settings.mode === 'off'} aria-pressed={settings.mode === 'fixed'}
            aria-label={settings.mode === 'fixed' ? 'Přepnout na adaptivní hudbu' : 'Uzamknout aktuální skladbu'}
            onClick={() => setSettings((state) => ({...state, mode:state.mode === 'fixed'?'adaptive':'fixed', track:currentTrack.id}))}>
            {settings.mode === 'fixed' ? 'Uzamčeno' : settings.mode === 'off' ? 'Hudba vypnutá' : 'Adaptivní'}
          </button>
          <button type="button" onClick={() => library.current?.showModal()}>Hudební knihovna</button>
          <details className="audio-settings">
            <summary aria-label={`Nastavení zvuku · ${currentTrack.name}`}>{currentTrack.name}</summary>
            <div className="audio-options">
              <label>Režim hudby<select value={settings.mode} onChange={(event) => {
                const mode = event.target.value as Settings['mode'];
                setSettings((state) => ({...state,mode,track:mode === 'fixed' ? selected.id : state.track}));
              }}><option value="adaptive">Adaptivní podle lokace</option><option value="fixed">Uzamknout soundtrack</option><option value="off">Hudba vypnutá</option></select></label>
              <label>Intenzita oslav<select value={settings.intensity} onChange={(event) => setSettings({...settings,intensity:event.target.value as Settings['intensity']})}>
                <option value="subtle">Jemná</option><option value="standard">Standardní</option><option value="grandiose">Velkolepá</option>
              </select></label>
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
            </div>
          </details>
        </div>
        {error && <p role="status" className="audio-error">{error}</p>}
        <dialog ref={library} className="audio-library" aria-labelledby="forge-soundtrack-library">
          <header><h2 id="forge-soundtrack-library">Hudební knihovna</h2><form method="dialog"><button>Zavřít</button></form></header>
          <label>Playlist<select value={selected.id} onChange={(event) => select(event.target.value, playing)}>
            <optgroup label="Originální FORGE motivy">{audioProfiles.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}</optgroup>
            <optgroup label="Nokturna">{alternateProfiles.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}</optgroup>
            {local.length > 0 && <optgroup label="Moje hudba">{local.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}</optgroup>}
          </select></label>
          {local.length > 0 && <label>Vlastní hudba v Rockstar<select value={settings.rockstarTrack} onChange={(event) =>
            setSettings({...settings,rockstarTrack:event.target.value})}><option value="">Původní Rockstar motiv</option>
            {local.map(({id,name}) => <option value={id} key={id}>{name}</option>)}</select></label>}
          <label>Importovat vlastní nebo licencované audio<input type="file" accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a" multiple
            disabled={libraryBusy} onChange={(event) => {
              if (event.target.files?.length) void importFiles(event.target.files);
              event.target.value = '';
            }} /></label>
          {local.map((track) => <button key={track.id} type="button" disabled={libraryBusy}
            onClick={() => void removeTrack(track)}>Odebrat {track.name}</button>)}
          {error && <p role="status">{error}</p>}
        </dialog>
      </footer>
    </div>
  </AudioContextValue.Provider>;
}
