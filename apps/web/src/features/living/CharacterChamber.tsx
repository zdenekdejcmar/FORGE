import { lazy, Suspense, useState, type ComponentProps } from 'react';
import CharacterViewer from './CharacterViewer';
import LocalPortrait, { readLocalPortrait } from './LocalPortrait';
import type { Appearance, Stance } from './characterRig';
import type { CameraAction } from './CharacterScene';
import './ascension-character.css';

const Scene = lazy(() => import('./CharacterScene'));
const defaults: Appearance = { skin:'#b67e59', hair:'#30241f', eyes:'#7faff0', beard:true, stature:1, hood:true };
type Props = ComponentProps<typeof CharacterViewer> & { owner: string };
type Mode = 'character' | 'equipment' | 'appearance' | 'companion' | 'animation';
const modes: {id: Mode; label: string}[] = [
  {id:'character',label:'Postava'}, {id:'equipment',label:'Výbava'}, {id:'appearance',label:'Vzhled'},
  {id:'companion',label:'Společník'}, {id:'animation',label:'Animace'},
];

function appearanceFromStorage(key: string) {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Appearance> | null;
    if (!value) return defaults;
    const color = (input: unknown, fallback: string) => typeof input === 'string' && /^#[0-9a-f]{6}$/i.test(input) ? input : fallback;
    return { skin:color(value.skin, defaults.skin), hair:color(value.hair, defaults.hair), eyes:color(value.eyes, defaults.eyes),
      beard:typeof value.beard === 'boolean' ? value.beard : defaults.beard, hood:typeof value.hood === 'boolean' ? value.hood : defaults.hood,
      stature:typeof value.stature === 'number' && value.stature >= .85 && value.stature <= 1.15 ? value.stature : defaults.stature };
  } catch { return defaults; }
}

export default function CharacterChamber({ owner, ...portrait }: Props) {
  const key = 'forge-appearance:' + owner;
  const [appearance, setAppearance] = useState(() => appearanceFromStorage(key));
  const [localPortrait, setLocalPortrait] = useState(() => readLocalPortrait(owner));
  const [mode, setMode] = useState<Mode>('character');
  const [stance, setStance] = useState<Stance>('idle');
  const [quality, setQuality] = useState<'low' | 'medium' | 'high'>(() => matchMedia('(max-width: 700px)').matches ? 'low' : 'medium');
  const [enabled, setEnabled] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [motion, setMotion] = useState(true);
  const [aura, setAura] = useState(false);
  const [action, setAction] = useState<{kind: CameraAction; revision: number} | null>(null);
  const equipped = portrait.inventory?.equipped;
  const loadout = { necklace:equipped?.title === 'forge-warden', shield:equipped?.emblem === 'forged-shield',
    companion:equipped?.companion === 'obsidian-whelp', aura };

  function change<K extends keyof Appearance>(field: K, value: Appearance[K]) {
    const next = {...appearance, [field]:value};
    setAppearance(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* The preview remains usable. */ }
  }
  const move = (kind: CameraAction) => setAction(previous => ({ kind, revision:(previous?.revision ?? 0) + 1 }));

  return <section className="ascension-chamber" aria-label="Character Chamber">
    <div className="ascension-model-stage">
      {enabled && !unavailable ? <Suspense fallback={<CharacterViewer {...portrait} localPortrait={localPortrait} />}>
        <Scene appearance={appearance} loadout={loadout} stance={stance} quality={quality} motion={motion} action={action}
          onUnavailable={() => setUnavailable(true)} />
      </Suspense> : <CharacterViewer {...portrait} localPortrait={localPortrait} />}
    </div>
    <div className="ascension-viewer-toolbar" aria-label="Ovládání kamery">
      {enabled && !unavailable && <>
        <button type="button" onClick={() => move('left')} aria-label="Otočit doleva">↶</button>
        <button type="button" onClick={() => move('right')} aria-label="Otočit doprava">↷</button>
        <button type="button" onClick={() => move('near')} aria-label="Přiblížit">＋</button>
        <button type="button" onClick={() => move('far')} aria-label="Oddálit">−</button>
        <button type="button" onClick={() => move('reset')}>Obnovit kameru</button>
      </>}
      {!unavailable && <button type="button" onClick={() => { setEnabled(!enabled); setAction(null); }}>{enabled ? 'Vypnout 3D' : 'Zapnout 3D'}</button>}
    </div>
    {unavailable && <p role="status">WebGL není dostupné. Zobrazuji portrét.</p>}
    <div className="ascension-viewer-toolbar" role="group" aria-label="Režim prohlížení">
      {modes.map(({id,label}) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>)}
    </div>
    {mode === 'character' && <div className="ascension-options">
      <label>Kvalita 3D<select value={quality} onChange={event => {
        const {value} = event.target;
        if (value === 'low' || value === 'medium' || value === 'high') setQuality(value);
      }}><option value="low">Nízká</option><option value="medium">Střední</option><option value="high">Vysoká</option></select></label>
      <label><input type="checkbox" checked={aura} onChange={event => setAura(event.target.checked)} /> Aura v náhledu</label>
    </div>}
    {mode === 'appearance' && <LocalPortrait owner={owner} onPortraitChange={setLocalPortrait} />}
    {mode === 'equipment' && <div className="ascension-options">
      <p>Strážce výhně · {loadout.necklace ? 'nasazený náhrdelník' : 'nenasazený náhrdelník'}</p>
      <p>Kovaný štít · {loadout.shield ? 'nasazený štít' : 'nenasazený štít'}</p>
    </div>}
    {mode === 'appearance' && <div className="ascension-options">
      <label>Pokožka<input type="color" value={appearance.skin} onChange={event => change('skin', event.target.value)} /></label>
      <label>Vlasy<input type="color" value={appearance.hair} onChange={event => change('hair', event.target.value)} /></label>
      <label>Oči<input type="color" value={appearance.eyes} onChange={event => change('eyes', event.target.value)} /></label>
      <label>Postava<input type="range" min=".85" max="1.15" step=".01" value={appearance.stature} onChange={event => change('stature', Number(event.target.value))} /></label>
      <label><input type="checkbox" checked={appearance.beard} onChange={event => change('beard', event.target.checked)} /> Vousy</label>
      <label><input type="checkbox" checked={appearance.hood} onChange={event => change('hood', event.target.checked)} /> Kapuce</label>
    </div>}
    {mode === 'companion' && <p>{!equipped?.companion ? 'Není vybraný společník.' : loadout.companion ? 'Obsidiánový dráček je viditelný vedle postavy.' : 'Vybraný společník má portrét v kolekci.'}</p>}
    {mode === 'animation' && <div className="ascension-options">
      <label>Postoj<select value={stance} onChange={event => {
        const {value} = event.target;
        if (value === 'idle' || value === 'guard' || value === 'channel') setStance(value);
      }}><option value="idle">Klid</option><option value="guard">Obrana</option><option value="channel">Soustředění</option></select></label>
      <label><input type="checkbox" checked={motion} onChange={event => setMotion(event.target.checked)} /> Pohyb v klidu</label>
    </div>}
  </section>;
}
