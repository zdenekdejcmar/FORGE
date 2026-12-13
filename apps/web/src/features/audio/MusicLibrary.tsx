import { useEffect, useRef, useState, type RefObject } from 'react';
import { isSoundtrackRoom, recordingLicenseUrl, recordings, soundtrackRooms, trackDetails, type LibraryTrack, type Recording, type SoundtrackRoom } from './catalog';
import type { LocalTrack, TrackDetails } from './library';
import { localAudioBlob, playbackMessage, readAudioDuration, releaseAudioUrl } from './playback';

type Props = {
  dialog: RefObject<HTMLDialogElement>;
  open: boolean;
  selected: LibraryTrack;
  playlist: LibraryTrack[];
  installed: Recording[];
  favorites: string[];
  favoritesOnly: boolean;
  preferRecordings: boolean;
  assignments: Partial<Record<SoundtrackRoom, string>>;
  initialRoom: SoundtrackRoom;
  busy: boolean;
  disabled: boolean;
  volume: number;
  error: string;
  select: (id: string) => void;
  toggleFavorite: (id: string) => void;
  changeFavoritesOnly: (enabled: boolean) => void;
  changePreferRecordings: (enabled: boolean) => void;
  assign: (room: SoundtrackRoom, id: string) => void;
  importFiles: (files: File[]) => void;
  remove: (track: LocalTrack) => void;
  saveDetails: (track: LocalTrack, name: string, details: TrackDetails) => void;
  getUrl: (track: LibraryTrack) => string | undefined;
  pauseMain: () => void;
  close: () => void;
};

function durationLabel(duration: number | undefined) {
  if (duration === undefined) return 'Nezjištěna';
  const seconds = Math.round(duration);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export default function MusicLibrary(props: Props) {
  const { selected, installed, favorites, assignments, playlist, initialRoom } = props;
  const [assignmentRoom, setAssignmentRoom] = useState<SoundtrackRoom>();
  const room = assignmentRoom ?? initialRoom;
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [loadedDuration, setDuration] = useState<{trackId: string; seconds: number}>();
  const previewRef = useRef<{ audio: HTMLAudioElement; url: string; timeout: number }>();
  const details = trackDetails(selected);
  const local = playlist.filter((track): track is LocalTrack => 'blob' in track);
  const builtIn = playlist.filter((track) => 'beat' in track && !track.id.endsWith('-echo'));
  const alternates = playlist.filter((track) => 'beat' in track && track.id.endsWith('-echo'));
  const nextDuration = details.duration ?? (loadedDuration?.trackId === selected.id ? loadedDuration.seconds : undefined);
  const selectedRooms = Object.entries(soundtrackRooms).filter(([id]) =>
    isSoundtrackRoom(id) && (assignments[id] === selected.id || (details.room === id && !assignments[id])));

  function stopPreview() {
    const sample = previewRef.current;
    if (!sample) return;
    previewRef.current = undefined;
    sample.audio.onended = null;
    sample.audio.onerror = null;
    window.clearTimeout(sample.timeout);
    sample.audio.pause();
    sample.audio.removeAttribute('src');
    sample.audio.load();
    releaseAudioUrl(sample.url);
    setPreviewing(false);
  }

  useEffect(() => {
    stopPreview();
    setPreviewError('');
  }, [selected.id, props.open, props.disabled]);

  useEffect(() => {
    if (previewRef.current) previewRef.current.audio.volume = props.volume / 100;
  }, [props.volume]);

  useEffect(() => () => stopPreview(), []);

  useEffect(() => {
    if (!props.open || details.duration !== undefined) return;
    const blob = 'blob' in selected && localAudioBlob(selected.name, selected.blob);
    const url = 'src' in selected ? selected.src : blob ? URL.createObjectURL(blob) : undefined;
    if (!url) return;
    const controller = new AbortController();
    void readAudioDuration(url, controller.signal).then((seconds) => {
      if (seconds !== undefined && !controller.signal.aborted) setDuration({ trackId:selected.id, seconds });
    });
    return () => { controller.abort(); releaseAudioUrl(url); };
  }, [props.open, selected, details.duration]);

  function playPreview() {
    if (previewing) { stopPreview(); return; }
    const url = props.getUrl(selected);
    if (!url) { setPreviewError('Ukázku se nepodařilo načíst.'); return; }
    props.pauseMain();
    setPreviewError('');
    const audio = new Audio(url);
    const sample = { audio, url, timeout:window.setTimeout(stopPreview, 15000) };
    previewRef.current = sample;
    audio.volume = props.volume / 100;
    audio.onended = stopPreview;
    audio.onerror = () => {
      if (previewRef.current !== sample) return;
      setPreviewError(playbackMessage(undefined, audio.error?.code));
      stopPreview();
    };
    setPreviewing(true);
    void audio.play().catch((error: unknown) => {
      if (previewRef.current !== sample) return;
      setPreviewError(playbackMessage(error, audio.error?.code));
      stopPreview();
    });
  }

  return <dialog ref={props.dialog} className="audio-library" aria-labelledby="forge-soundtrack-library"
    onClose={() => { stopPreview(); props.close(); }}>
    <header>
      <h2 id="forge-soundtrack-library">Hudební knihovna</h2>
      <form method="dialog"><button>Zavřít</button></form>
    </header>
    {props.open && <>
      <label>Playlist<select value={selected.id} onChange={(event) => props.select(event.target.value)}>
        {installed.length > 0 && <optgroup label="Nahrané skladby">{installed.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}</optgroup>}
        <optgroup label="Originální FORGE motivy">{builtIn.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}</optgroup>
        <optgroup label="Nokturna">{alternates.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}</optgroup>
        {local.length > 0 && <optgroup label="Moje hudba">{local.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}</optgroup>}
      </select></label>
      <section className="audio-track-details" aria-label="Detail skladby">
        <h3>{selected.name}</h3>
        <dl>
          <div><dt>Autor</dt><dd>{details.artist || 'Neuveden'}</dd></div>
          <div><dt>Délka</dt><dd>{durationLabel(nextDuration)}</dd></div>
          <div><dt>Kategorie</dt><dd>{details.category || 'Vlastní hudba'}</dd></div>
          <div><dt>Licence</dt><dd>{'src' in selected
            ? <a href={recordingLicenseUrl} target="_blank" rel="noreferrer">{details.license}</a>
            : details.license || 'Neuvedena'}</dd></div>
          <div><dt>Lokace</dt><dd>{selectedRooms.map(([, label]) => label).join(', ') || 'Bez přiřazení'}</dd></div>
        </dl>
        {'src' in selected && <a href={selected.source} target="_blank" rel="noreferrer">Skladba v knihovně autora</a>}
        <div className="audio-track-actions">
          <button type="button" onClick={playPreview} disabled={props.disabled}>{previewing ? 'Zastavit ukázku' : 'Přehrát ukázku (15 s)'}</button>
          <button type="button" aria-pressed={favorites.includes(selected.id)} onClick={() => props.toggleFavorite(selected.id)}>
            {favorites.includes(selected.id) ? 'Odebrat z oblíbených' : 'Přidat k oblíbeným'}
          </button>
        </div>
        {props.disabled && <p>Ukázku můžeš spustit po zapnutí zvuku a hudby.</p>}
        {previewError && <p role="status">{previewError}</p>}
        {'blob' in selected && <details key={selected.id}>
          <summary>Upravit popis importované skladby</summary>
          <form className="audio-library-form" onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const field = (name: string) => String(data.get(name) ?? '').trim();
            const name = field('name');
            if (name) props.saveDetails(selected, name, { artist:field('artist'), category:field('category'), license:field('license') });
          }}>
            <label>Název<input name="name" defaultValue={selected.name} required maxLength={240} /></label>
            <label>Autor<input name="artist" defaultValue={details.artist} maxLength={160} /></label>
            <label>Kategorie<input name="category" defaultValue={details.category} maxLength={120} /></label>
            <label>Licence<input name="license" defaultValue={details.license} maxLength={240} /></label>
            <button type="submit" disabled={props.busy}>Uložit popis</button>
          </form>
        </details>}
      </section>
      <details>
        <summary>Přehrávání a lokace</summary>
        <div className="audio-library-form">
          <label className="audio-inline"><input type="checkbox" checked={props.favoritesOnly} disabled={!favorites.length}
            onChange={(event) => props.changeFavoritesOnly(event.target.checked)} /> Listovat jen oblíbenými</label>
          <label className="audio-inline"><input type="checkbox" checked={props.preferRecordings} disabled={!installed.length}
            onChange={(event) => props.changePreferRecordings(event.target.checked)} /> V adaptivním režimu použít nahrané skladby podle lokace</label>
          <label>Lokace pro adaptivní hudbu<select value={room} onChange={(event) => {
            if (isSoundtrackRoom(event.target.value)) setAssignmentRoom(event.target.value);
          }}>
            {Object.entries(soundtrackRooms).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select></label>
          <label>Skladba pro tuto lokaci<select value={assignments[room] ?? ''} onChange={(event) => props.assign(room, event.target.value)}>
            <option value="">Výchozí motiv</option>
            {playlist.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}
          </select></label>
        </div>
      </details>
      <details>
        <summary>Licencovaný soundtrack</summary>
        <ul className="audio-library-recordings">
          {recordings.map((track) => <li key={track.id}>
            <strong>{soundtrackRooms[track.room]}</strong>
            <a href={track.source} target="_blank" rel="noreferrer">{track.name} · Scott Buckley</a>
            <span>{installed.some(({ id }) => id === track.id) ? 'Místní nahrávka' : 'Místní soubor není dostupný'} · CC BY 4.0</span>
          </li>)}
        </ul>
      </details>
      <label>Importovat vlastní nebo licencované audio<input type="file" accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a" multiple
        disabled={props.busy} onChange={(event) => {
          if (event.target.files?.length) props.importFiles(Array.from(event.target.files));
          event.target.value = '';
        }} /></label>
      {props.busy && <p role="status">Zpracovávám hudební knihovnu…</p>}
      {local.length > 0 && <details>
        <summary>Správa místních souborů</summary>
        <div className="audio-track-actions">{local.map((track) =>
          <button key={track.id} type="button" disabled={props.busy} onClick={() => props.remove(track)}>Odebrat {track.name}</button>)}</div>
      </details>}
      {props.error && <p role="status">{props.error}</p>}
    </>}
  </dialog>;
}
