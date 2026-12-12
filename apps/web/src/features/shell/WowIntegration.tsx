import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api, type WowGameKind, type WowProfileKind } from '../../lib/api';
import { ActionButton } from './ui';

const kinds: Record<WowGameKind,string> = {
  item:'Předmět', 'item-media':'Obrázek předmětu', appearance:'Vzhled předmětu', creature:'Kreatura',
  'creature-media':'Obrázek kreatury (ID vzhledu)', achievement:'Achievement','achievement-media':'Obrázek achievementu',
};
const diagnostics: Record<string,string> = {
  CONNECTED:'Data jsou dostupná.', NOT_CONFIGURED:'Připojení není nastavené.', NOT_FOUND:'Battle.net položku v tomto regionu nenašel.',
  INSUFFICIENT_PERMISSIONS:'Zkontroluj oprávnění klienta nebo dostupnost profilu.', RATE_LIMITED:'Battle.net požádal o pauzu. Zkus to později.',
  ERROR:'Battle.net tuto položku nyní neposkytl.',
};

type Entry = {kind:WowGameKind;id:number;label?:string};
type Lookup = (Entry|{profile:WowProfileKind}) & {refresh:boolean};
const samples: Entry[] = [
  {kind:'item-media',id:19019,label:'Kovárna · ikona předmětu'},
  {kind:'creature-media',id:11121,label:'Bestiář · portrét kreatury'},
  {kind:'achievement-media',id:6,label:'Kronika · ikona achievementu'},
];
function WowMedia({url,index}:{url:string;index:number}) {
  const [unavailable,setUnavailable] = useState(false);
  return <a href={url} rel="noreferrer" className="cinematic-wow-media">
    {!unavailable && <img src={url} alt="" width="90" height="90" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setUnavailable(true)}/>}
    <span>{unavailable?'Otevřít u Blizzardu':'Oficiální obrázek '+(index+1)}</span>
  </a>;
}
export default function WowIntegration({token,privacy,owner}: {token:string;privacy:boolean;owner:string}) {
  const config = useQuery({queryKey:['wow-configuration',token],queryFn:() => api.wowConfiguration(token),enabled:!privacy,retry:false});
  const [kind,setKind] = useState<WowGameKind>('item');
  const [id,setId] = useState('19019');
  const favoriteKey='forge-wow-favorites:'+owner;
  const [favorites,setFavorites] = useState<Entry[]>(()=>{
    try {
      const saved = JSON.parse(localStorage.getItem(favoriteKey)??'[]') as Entry[];
      return Array.isArray(saved) ? saved.filter((entry)=>entry && Object.prototype.hasOwnProperty.call(kinds,entry.kind) && Number.isSafeInteger(entry.id) && entry.id>0).slice(0,20) : [];
    } catch {return [];}
  });
  const load = useMutation({mutationFn:(selection:Lookup)=>api.wowResource(token,selection,selection.refresh)});
  const result = load.data;
  const current=load.variables && 'kind' in load.variables ? load.variables : undefined;
  const favorite = current && favorites.some((item)=>item.kind===current.kind&&item.id===current.id);
  function toggle(entry:Entry) {
    const updated=favorite ? favorites.filter((item)=>item.kind!==entry.kind || item.id!==entry.id)
      : [...favorites,{kind:entry.kind,id:entry.id,label:result?.data?.name}].slice(-20);
    setFavorites(updated);
    try {localStorage.setItem(favoriteKey,JSON.stringify(updated));} catch { /* In-memory collection remains available. */ }
  }
  return <article className="panel obs-integration-card" id="wow">
    <h2>Battle.net · World of Warcraft</h2>
    {!privacy && config.isPending && <p role="status">Načítám stav…</p>}
    {!privacy && config.isError && <p role="alert">Stav se nepodařilo načíst. <ActionButton onClick={() => void config.refetch()}>Načíst znovu</ActionButton></p>}
    {!privacy && config.data?.enabled === false && <p>Připojení je vypnuté. Originální výbava a bestiář jsou dostupné v plném rozsahu.</p>}
    {!privacy && config.data?.enabled && <>
      <form className="obs-progress-links" onSubmit={(event) => {event.preventDefault(); load.mutate({kind,id:Number(id),refresh:false});}}>
        <label>Katalog<select value={kind} onChange={(event) => setKind(event.target.value as WowGameKind)}>
          {Object.entries(kinds).map(([key,title]) => <option value={key} key={key}>{title}</option>)}
        </select></label>
        <label>ID<input type="number" min={1} max={999999999} required value={id} onChange={(event) => setId(event.target.value)}/></label>
        <ActionButton type="submit" disabled={load.isPending}>Vyhledat</ActionButton>
        <ActionButton onClick={() => load.mutate({kind,id:Number(id),refresh:true})} disabled={load.isPending || !/^[1-9]\d{0,8}$/.test(id)}>Obnovit z Battle.net</ActionButton>
      </form>
      <details><summary>Tematické ukázky a oblíbené</summary>
        <div className="obs-progress-links">{samples.map((entry)=><ActionButton key={entry.kind} disabled={load.isPending}
          onClick={()=>load.mutate({...entry,refresh:false})}>{entry.label}</ActionButton>)}</div>
        {favorites.length ? <ul>{favorites.map((entry)=><li key={entry.kind+':'+entry.id}><ActionButton disabled={load.isPending}
          onClick={()=>load.mutate({...entry,refresh:false})}>{entry.label??kinds[entry.kind]} · {entry.id}</ActionButton></li>)}</ul> : <p>Oblíbené položky přidáš po otevření výsledku.</p>}
      </details>
      {config.data.profileConfigured && <div className="obs-progress-links">
        <ActionButton onClick={() => load.mutate({profile:'profile',refresh:true})} disabled={load.isPending}>Načíst profil</ActionButton>
        <ActionButton onClick={() => load.mutate({profile:'character-media',refresh:true})} disabled={load.isPending}>Načíst portrét</ActionButton>
        <ActionButton onClick={() => load.mutate({profile:'equipment',refresh:true})} disabled={load.isPending}>Načíst WoW výbavu</ActionButton>
      </div>}
      {load.isPending && <p role="status">Načítám…</p>}
      {load.isError && <p role="alert">{load.error.message}</p>}
      {result && <p role="status">{diagnostics[result.state]} {result.cached && 'Zobrazuji cache.'}</p>}
      {result?.fetchedAt && <p>Battle.net · <time dateTime={result.fetchedAt}>{new Date(result.fetchedAt).toLocaleString('cs-CZ')}</time></p>}
      {current && result?.data && <ActionButton onClick={()=>toggle(current)}>{favorite?'Odebrat z oblíbených':'Přidat k oblíbeným'}</ActionButton>}
      {result?.data && <dl className="living-list">
        {result.data.name && <div><dt>Název</dt><dd>{result.data.name}</dd></div>}
        {result.data.level !== undefined && <div><dt>Úroveň</dt><dd>{result.data.level}</dd></div>}
        {result.data.description && <div><dt>Popis</dt><dd>{result.data.description}</dd></div>}
        {result.data.relatedIds.length > 0 && <div><dt>Související ID vzhledu</dt><dd>{result.data.relatedIds.join(', ')}</dd></div>}
        {result.data.equipment.length > 0 && <div><dt>Výbava WoW</dt><dd>{result.data.equipment.join(' · ')}</dd></div>}
        {result.data.assets.length > 0 && <div><dt>Oficiální média · Blizzard</dt><dd>{result.data.assets.map((url,i) => <WowMedia key={url} url={url} index={i}/>)}</dd></div>}
      </dl>}
    </>}
    {privacy && <p>WoW profil je v režimu soukromí skrytý.</p>}
    <details><summary>Průvodce nastavením</summary><p>Nastav osobního klienta Battle.net a v serverovém prostředí přidej
      <code> FORGE_WOW_ENABLED=1</code> a <code>FORGE_WOW_OWNER_EMAIL</code>. Pro vlastní Retail profil můžeš přidat region, slug realmu a jméno postavy.</p></details>
    <a href="https://develop.battle.net/documentation/world-of-warcraft/game-data-apis" rel="noreferrer">Oficiální WoW Game Data API</a>
  </article>;
}
