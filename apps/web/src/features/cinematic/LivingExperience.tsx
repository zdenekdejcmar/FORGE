import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { calendarIndex, dayAtmosphere, rotationChoice, rotationModes, symbolIds, wallpapers, type Rotation, type SymbolId, type Wallpaper } from './variants';
import './cinematic.css';

type Settings = {
  dynamic:boolean; symbolMode:Rotation; wallpaperMode:Rotation; symbol:SymbolId; wallpaper:Wallpaper;
  favorites:SymbolId[]; animations:boolean; ambient:'off'|'subtle'|'cinematic'; material:'subtle'|'premium'|'cinematic';
  atmosphere:boolean; variation:boolean; motion:'system'|'on';
};
const defaults:Settings = {dynamic:false,symbolMode:'refresh',wallpaperMode:'daily',symbol:'forge',wallpaper:'realm',
  favorites:[],animations:true,ambient:'subtle',material:'premium',atmosphere:false,variation:false,motion:'system'};
const preset:Partial<Settings> = {dynamic:true,symbolMode:'refresh',wallpaperMode:'daily',animations:true,
  ambient:'cinematic',material:'cinematic',atmosphere:true,variation:true};
const styles = ['gold','ruby','violet'] as const;
type Context = {
  settings:Settings; update:(patch:Partial<Settings>)=>void; reset:()=>void; applyPreset:()=>void;
  symbol:SymbolId; wallpaper:Wallpaper; phase:'off'|ReturnType<typeof dayAtmosphere>; variant:number; motion:boolean; active:boolean;
};
const fallback:Context = {settings:defaults,update:()=>undefined,reset:()=>undefined,applyPreset:()=>undefined,
  symbol:'forge',wallpaper:'realm',phase:'off',variant:0,motion:true,active:true};
const Experience = createContext(fallback);
export const useExperience = () => useContext(Experience);

function read(storage: Storage, key: string) {
  try { return storage.getItem(key); } catch { return null; }
}
function write(storage: Storage, key: string, value: string) {
  try { storage.setItem(key,value); } catch { /* Preferences still work in memory. */ }
}
function settingsFor(owner: string): Settings {
  const legacy = read(localStorage,'forge-mystic-symbol:' + owner);
  const former = { ...defaults, symbol: legacy === 'circle' ? 'ouroboros' as const : legacy === 'sun' ? 'sun' as const : 'forge' as const };
  try {
    const saved = JSON.parse(read(localStorage,'forge-cinematic:' + owner) ?? 'null') as Partial<Settings> | null;
    if (!saved) return former;
    const valid = <T,>(options: readonly T[], value: T | undefined, defaultValue:T) =>
      value !== undefined && options.includes(value) ? value : defaultValue;
    return {...former,
      dynamic:saved.dynamic === true, animations:saved.animations !== false, atmosphere:saved.atmosphere === true, variation:saved.variation === true,
      symbolMode:valid(rotationModes,saved.symbolMode,defaults.symbolMode),
      wallpaperMode:valid(rotationModes,saved.wallpaperMode,defaults.wallpaperMode),
      symbol:valid(symbolIds,saved.symbol,former.symbol), wallpaper:valid(wallpapers,saved.wallpaper,defaults.wallpaper),
      favorites:Array.isArray(saved.favorites) ? symbolIds.filter((id) => saved.favorites?.includes(id)) : [],
      ambient:valid(['off','subtle','cinematic'],saved.ambient,defaults.ambient),
      material:valid(['subtle','premium','cinematic'],saved.material,defaults.material),
      motion:valid(['system','on'],saved.motion,defaults.motion)};
  } catch { return former; }
}

export function LivingExperience({children}:{children:ReactNode}) {
  const {user,token} = useAuth();
  return user && token ? <AccountExperience key={user.id} owner={user.id}>{children}</AccountExperience> : <>{children}</>;
}

function AccountExperience({owner,children}:{owner:string;children:ReactNode}) {
  const [settings,setSettings] = useState(()=>settingsFor(owner));
  const [time,setTime] = useState(()=>new Date());
  const [active,setActive] = useState(()=>!document.hidden);
  const [osMotion,setOsMotion] = useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [seed] = useState(()=>Math.floor(Math.random()*1000000));
  const key = 'forge-cinematic:' + owner;
  const [history] = useState(()=>({
    symbol:read(localStorage,key+':last-symbol'), wallpaper:read(localStorage,key+':last-wallpaper'),
    sessionSymbol:read(sessionStorage,key+':session-symbol'), sessionWallpaper:read(sessionStorage,key+':session-wallpaper'),
    style:read(localStorage,key+':last-style'),sessionStyle:read(sessionStorage,key+':session-style'),
  }));
  useEffect(()=>{
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const visibility = () => {setActive(!document.hidden); if (!document.hidden) setTime(new Date());};
    const motion = () => setOsMotion(media.matches);
    document.addEventListener('visibilitychange',visibility);
    media.addEventListener('change',motion);
    const timer = window.setInterval(()=>{if (!document.hidden) setTime(new Date());},30000);
    return ()=>{document.removeEventListener('visibilitychange',visibility);media.removeEventListener('change',motion);window.clearInterval(timer);};
  },[]);
  const day = calendarIndex(time);
  function choose<T extends string>(mode:Rotation, library:readonly T[], fixed:T, previous:string|null, cached:string|null, offset:number, favorites:readonly T[] = []) {
    if (!settings.dynamic || mode === 'fixed') return fixed;
    if (mode === 'session' && cached && library.some((item)=>item===cached)) return cached as T;
    if (mode === 'daily') return rotationChoice(library,day+offset);
    return rotationChoice(mode==='favorites' && favorites.length ? favorites : library,seed+offset,previous);
  }
  const symbol = choose(settings.symbolMode,symbolIds,settings.symbol,history.symbol,history.sessionSymbol,13,settings.favorites);
  const wallpaper = choose(settings.wallpaperMode,wallpapers,settings.wallpaper,history.wallpaper,history.sessionWallpaper,27);
  const style = choose(settings.symbolMode,styles,'gold',history.style,history.sessionStyle,49);
  useEffect(()=>{
    write(localStorage,key,JSON.stringify(settings));
    if (!settings.dynamic) return;
    write(localStorage,key+':last-symbol',symbol);
    write(localStorage,key+':last-wallpaper',wallpaper);
    write(localStorage,key+':last-style',style);
    if (settings.symbolMode==='session') write(sessionStorage,key+':session-symbol',symbol);
    if (settings.symbolMode==='session') write(sessionStorage,key+':session-style',style);
    if (settings.wallpaperMode==='session') write(sessionStorage,key+':session-wallpaper',wallpaper);
  },[key,settings,style,symbol,wallpaper]);
  return <Experience.Provider value={{
    settings,update:(patch)=>setSettings((value)=>({...value,...patch})),reset:()=>setSettings(defaults),
    applyPreset:()=>setSettings((value)=>({...value,...preset})),symbol,wallpaper,active,
    motion:settings.animations && settings.motion!=='on' && !osMotion,
    phase:settings.atmosphere ? dayAtmosphere(time.getHours()) : 'off',
    variant:styles.indexOf(style),
  }}>{children}</Experience.Provider>;
}
