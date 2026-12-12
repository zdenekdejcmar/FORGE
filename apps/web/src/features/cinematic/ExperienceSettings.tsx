import { ActionButton, SectionHeading } from '../shell/ui';
import { useEffect,useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useForgeAudio } from '../audio/ForgeAudio';
import { usePrivacyControls } from '../journal/ForgeTools';
import { Emblem } from './Emblem';
import { useExperience } from './LivingExperience';
import { rotationModes, symbols, wallpapers, wallpaperLabels, type Rotation, type SymbolId, type Wallpaper } from './variants';

const rotations:Record<Rotation,string> = {session:'Při nové relaci',refresh:'Při obnovení',daily:'Denně',favorites:'Z oblíbených',fixed:'Pevný výběr'};

export default function ExperienceSettings() {
  const {settings,update,applyPreset,reset,symbol,wallpaper,phase} = useExperience();
  const {audio,configure,preview,previewSoundtrack} = useForgeAudio();
  const {privacy,toggle} = usePrivacyControls();
  const section = useRef<HTMLElement>(null);
  const {hash,key} = useLocation();
  useEffect(()=>{if (hash==='#cinematic') section.current?.scrollIntoView();},[hash,key]);
  const selected = symbols.find(({id})=>id===symbol)!;
  return <section id="cinematic" ref={section} className="panel cinematic-settings">
    <SectionHeading title="Cinematic Experience"/>
    <div className="obs-progress-links">
      <ActionButton primary onClick={()=>{applyPreset();configure({mode:'adaptive',intensity:'grandiose'});}}>Použít preset Obsidian Dragon</ActionButton>
      <ActionButton onClick={reset}>Obnovit výchozí vizuály</ActionButton>
      <ActionButton onClick={preview}>Náhled oslavy</ActionButton>
      <ActionButton onClick={previewSoundtrack} disabled={audio.mode==='off'}>Přehrát nebo pozastavit ukázku hudby</ActionButton>
    </div>
    <div className="cinematic-preview"><Emblem id={symbol}/><p><strong>{selected.name}</strong><br/>{selected.meaning}<br/>{wallpaperLabels[wallpaper]}{phase!=='off'&&' · '+({night:'Noc',morning:'Ráno',day:'Den',evening:'Večer'}[phase])}</p></div>
    <div className="obs-page-grid">
      <label><input type="checkbox" checked={settings.dynamic} onChange={(e)=>update({dynamic:e.target.checked})}/> Dynamické vizuály</label>
      <label>Rotace emblému<select value={settings.symbolMode} onChange={(e)=>update({symbolMode:e.target.value as Rotation})}>
        {rotationModes.map((mode)=><option key={mode} value={mode}>{rotations[mode]}</option>)}</select></label>
      <label>Uzamčený emblém<select value={settings.symbol} onChange={(e)=>update({symbol:e.target.value as SymbolId,symbolMode:'fixed'})}>
        {symbols.map(({id,name})=><option key={id} value={id}>{name}</option>)}</select></label>
      <label>Rotace tapety<select value={settings.wallpaperMode} onChange={(e)=>update({wallpaperMode:e.target.value as Rotation})}>
        {rotationModes.filter((mode)=>mode!=='favorites').map((mode)=><option key={mode} value={mode}>{rotations[mode]}</option>)}</select></label>
      <label>Uzamčená tapeta<select value={settings.wallpaper} onChange={(e)=>update({wallpaper:e.target.value as Wallpaper,wallpaperMode:'fixed'})}>
        {wallpapers.map((value)=><option key={value} value={value}>{wallpaperLabels[value]}</option>)}</select></label>
      <label><input type="checkbox" checked={settings.animations} onChange={(e)=>update({animations:e.target.checked})}/> Dekorativní animace</label>
      <label>Ambientní efekty<select value={settings.ambient} onChange={(e)=>update({ambient:e.target.value as typeof settings.ambient})}>
        <option value="off">Vypnuto</option><option value="subtle">Jemné</option><option value="cinematic">Filmové</option></select></label>
      <label>Materiály<select value={settings.material} onChange={(e)=>update({material:e.target.value as typeof settings.material})}>
        <option value="subtle">Jemné</option><option value="premium">Prémiové</option><option value="cinematic">Filmové</option></select></label>
      <label><input type="checkbox" checked={settings.atmosphere} onChange={(e)=>update({atmosphere:e.target.checked})}/> Atmosféra podle místního času</label>
      <label>Omezení pohybu<select value={settings.motion} onChange={(e)=>update({motion:e.target.value as typeof settings.motion})}>
        <option value="system">Podle systému</option><option value="on">Vždy omezit pohyb</option></select></label>
      <label><input type="checkbox" checked={settings.variation} onChange={(e)=>update({variation:e.target.checked})}/> Hudební a zvukové varianty</label>
      <label>Odezva na úspěch<select value={audio.intensity} onChange={(e)=>configure({intensity:e.target.value as typeof audio.intensity})}>
        <option value="subtle">Jemná</option><option value="standard">Standardní</option><option value="grandiose">Velkolepá</option></select></label>
      <label>Soundtrack<select value={audio.mode} onChange={(e)=>configure({mode:e.target.value as typeof audio.mode})}>
        <option value="adaptive">Adaptivní</option><option value="fixed">Pevný</option><option value="off">Vypnutý</option></select></label>
      <label>Hlasitost hudby<input type="range" min="0" max="100" value={audio.music} onChange={(e)=>configure({music:Number(e.target.value)})}/></label>
      <label>Hlasitost efektů<input type="range" min="0" max="100" value={audio.effects} onChange={(e)=>configure({effects:Number(e.target.value)})}/></label>
      <ActionButton aria-pressed={privacy} onClick={toggle}>Soukromí při sdílení</ActionButton>
    </div>
    <details><summary>Oblíbené emblémy</summary><div className="obs-progress-links">
      {symbols.map(({id,name})=><label key={id}><input type="checkbox" checked={settings.favorites.includes(id)} onChange={(e)=>
        update({favorites:e.target.checked?[...settings.favorites,id]:settings.favorites.filter((item)=>item!==id)})}/> {name}</label>)}
    </div></details>
  </section>;
}
