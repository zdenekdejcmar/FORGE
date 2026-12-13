import { lazy, Suspense, useEffect, useState, type ComponentProps, type ComponentType } from 'react';
import CharacterViewer from './CharacterViewer';
import { hairStyles, readAppearance, readLocalPortrait, type Appearance } from './characterAppearance';
import type { Stance } from './characterRig';
import type { CameraAction, CharacterSceneProps, GraphicsQuality } from './CharacterScene';
import './ascension-character.css';

function UnavailableScene({onUnavailable}: CharacterSceneProps) {
  useEffect(onUnavailable, [onUnavailable]);
  return null;
}

const Scene = lazy<ComponentType<CharacterSceneProps>>(() => import('./CharacterScene').catch(() => ({ default: UnavailableScene })));
const LocalPortrait = lazy(() => import('./LocalPortrait'));
type Props = ComponentProps<typeof CharacterViewer> & { owner: string; dashboard?: boolean };
type Mode = 'character' | 'equipment' | 'appearance' | 'companion' | 'animation';
const modes: {id: Mode; label: string}[] = [
  {id:'character',label:'Postava'}, {id:'equipment',label:'Výbava'}, {id:'appearance',label:'Vzhled'},
  {id:'companion',label:'Společník'}, {id:'animation',label:'Animace'},
];

const qualityLabels: Record<GraphicsQuality,string> = { auto:'Automatická', low:'Nízká', medium:'Střední', high:'Vysoká' };
const hairLabels: Record<Appearance['hairStyle'],string> = { cropped:'Krátký', swept:'Sčesaný', long:'Dlouhý' };

export default function CharacterChamber({ owner, dashboard = false, ...portrait }: Props) {
  const key = 'forge-appearance:' + owner;
  const [appearance, setAppearance] = useState(() => readAppearance(key));
  const [localPortrait, setLocalPortrait] = useState(() => readLocalPortrait(owner));
  const [mode, setMode] = useState<Mode>('character');
  const [stance, setStance] = useState<Stance>('idle');
  const [quality, setQuality] = useState<GraphicsQuality>('auto');
  const [enabled, setEnabled] = useState(!dashboard);
  const [unavailable, setUnavailable] = useState(false);
  const [motion, setMotion] = useState(true);
  const [aura, setAura] = useState(false);
  const [action, setAction] = useState<{kind: CameraAction; revision: number} | null>(null);
  const equipped = portrait.inventory?.equipped;
  const loadout = { necklace:equipped?.title === 'forge-warden', shield:equipped?.emblem === 'forged-shield',
    sigil:equipped?.emblem === 'boss-victory-sigil', companion:equipped?.companion === 'obsidian-whelp', aura };

  function change<K extends keyof Appearance>(field: K, value: Appearance[K]) {
    const next = {...appearance, [field]:value};
    setAppearance(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* The preview remains usable. */ }
  }
  const move = (kind: CameraAction) => setAction(previous => ({ kind, revision:(previous?.revision ?? 0) + 1 }));

  return <section className={dashboard ? 'ascension-chamber ascension-compact' : 'ascension-chamber'}
    aria-label={dashboard ? 'Náhled postavy' : 'Character Chamber'}>
    <div className="ascension-model-stage" data-preview={enabled && !unavailable ? '3d' : 'portrait'}>
      {enabled && !unavailable ? <Suspense fallback={<CharacterViewer {...portrait} localPortrait={localPortrait} />}>
        <Scene appearance={appearance} loadout={loadout} stance={stance} quality={quality} motion={!dashboard && motion} action={action}
          onUnavailable={() => setUnavailable(true)} />
      </Suspense> : <CharacterViewer {...portrait} localPortrait={localPortrait} />}
    </div>
    <div className="ascension-viewer-toolbar" aria-label="Ovládání kamery">
      {enabled && !unavailable && <>
        <button type="button" onClick={() => move('left')} aria-label="Otočit doleva">↶</button>
        <button type="button" onClick={() => move('right')} aria-label="Otočit doprava">↷</button>
        <button type="button" onClick={() => move('near')} aria-label="Přiblížit">＋</button>
        <button type="button" onClick={() => move('far')} aria-label="Oddálit">−</button>
        {!dashboard && <button type="button" onClick={() => move('face')}>Obličej</button>}
        <button type="button" onClick={() => move('reset')}>Obnovit kameru</button>
      </>}
      {!unavailable && <button type="button" onClick={() => { setEnabled(!enabled); setAction(null); }}>{enabled ? 'Vypnout 3D' : 'Zapnout 3D'}</button>}
    </div>
    {unavailable && <p role="status">WebGL není dostupné. Zobrazuji portrét.</p>}
    {!dashboard && <><div className="ascension-viewer-toolbar" role="group" aria-label="Režim prohlížení">
      {modes.map(({id,label}) => <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>)}
    </div>
    {mode === 'character' && <div className="ascension-options">
      <label>Kvalita 3D<select value={quality} onChange={event => {
        const {value} = event.target;
        if (Object.prototype.hasOwnProperty.call(qualityLabels, value)) setQuality(value as GraphicsQuality);
      }}>{Object.entries(qualityLabels).map(([id,label]) => <option value={id} key={id}>{label}</option>)}</select></label>
      <label><input type="checkbox" checked={aura} onChange={event => setAura(event.target.checked)} /> Aura v náhledu</label>
    </div>}
    {mode === 'appearance' && <Suspense fallback={<p role="status">Načítám editor fotografií…</p>}>
      <LocalPortrait owner={owner} onPortraitChange={setLocalPortrait} />
    </Suspense>}
    {mode === 'equipment' && <div className="ascension-options">
      <p>Strážce výhně · {loadout.necklace ? 'nasazený náhrdelník' : 'nenasazený náhrdelník'}</p>
      <p>Kovaný štít · {loadout.shield ? 'nasazený štít' : 'nenasazený štít'}</p>
      {loadout.sigil && <p>Pečeť poraženého bosse · nasazený emblém</p>}
    </div>}
    {mode === 'appearance' && <div className="ascension-options">
      <label>Pokožka<input type="color" value={appearance.skin} onChange={event => change('skin', event.target.value)} /></label>
      <label>Vlasy<input type="color" value={appearance.hair} onChange={event => change('hair', event.target.value)} /></label>
      <label>Účes<select value={appearance.hairStyle} onChange={event => {
        const style = hairStyles.find(item => item === event.target.value);
        if (style) change('hairStyle', style);
      }}>{hairStyles.map(id => <option key={id} value={id}>{hairLabels[id]}</option>)}</select></label>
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
    </div>}</>}
  </section>;
}
