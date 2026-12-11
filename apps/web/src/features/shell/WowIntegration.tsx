import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api, type WowGameKind, type WowProfileKind } from '../../lib/api';
import { ActionButton } from './ui';

const kinds: Record<WowGameKind,string> = {
  item:'Předmět', 'item-media':'Obrázek předmětu', appearance:'Vzhled předmětu', creature:'Kreatura',
  'creature-media':'Obrázek kreatury (ID vzhledu)', achievement:'Achievement',
};
const diagnostics: Record<string,string> = {
  CONNECTED:'Data jsou dostupná.', NOT_CONFIGURED:'Připojení není nastavené.', NOT_FOUND:'Battle.net položku v tomto regionu nenašel.',
  INSUFFICIENT_PERMISSIONS:'Zkontroluj oprávnění klienta nebo dostupnost profilu.', RATE_LIMITED:'Battle.net požádal o pauzu. Zkus to později.',
  ERROR:'Battle.net tuto položku nyní neposkytl.',
};

export default function WowIntegration({token,privacy}: {token:string;privacy:boolean}) {
  const config = useQuery({queryKey:['wow-configuration',token],queryFn:() => api.wowConfiguration(token),enabled:!privacy,retry:false});
  const [kind,setKind] = useState<WowGameKind>('item');
  const [id,setId] = useState('19019');
  const load = useMutation({mutationFn:({profile,refresh}: {profile?:WowProfileKind;refresh:boolean}) =>
    api.wowResource(token,profile ? {profile} : {kind,id:Number(id)},refresh)});
  const result = load.data;
  return <article className="panel obs-integration-card" id="wow">
    <h2>Battle.net · World of Warcraft</h2>
    {!privacy && config.isPending && <p role="status">Načítám stav…</p>}
    {!privacy && config.isError && <p role="alert">Stav se nepodařilo načíst. <ActionButton onClick={() => void config.refetch()}>Načíst znovu</ActionButton></p>}
    {!privacy && config.data?.enabled === false && <p>Připojení je vypnuté. Originální výbava a bestiář jsou dostupné v plném rozsahu.</p>}
    {!privacy && config.data?.enabled && <>
      <form className="obs-progress-links" onSubmit={(event) => {event.preventDefault(); load.mutate({refresh:false});}}>
        <label>Katalog<select value={kind} onChange={(event) => setKind(event.target.value as WowGameKind)}>
          {Object.entries(kinds).map(([key,title]) => <option value={key} key={key}>{title}</option>)}
        </select></label>
        <label>ID<input type="number" min={1} max={999999999} required value={id} onChange={(event) => setId(event.target.value)}/></label>
        <ActionButton type="submit" disabled={load.isPending}>Vyhledat</ActionButton>
        <ActionButton onClick={() => load.mutate({refresh:true})} disabled={load.isPending || !/^\d{1,9}$/.test(id)}>Obnovit z Battle.net</ActionButton>
      </form>
      {config.data.profileConfigured && <div className="obs-progress-links">
        <ActionButton onClick={() => load.mutate({profile:'profile',refresh:true})} disabled={load.isPending}>Načíst profil</ActionButton>
        <ActionButton onClick={() => load.mutate({profile:'character-media',refresh:true})} disabled={load.isPending}>Načíst portrét</ActionButton>
        <ActionButton onClick={() => load.mutate({profile:'equipment',refresh:true})} disabled={load.isPending}>Načíst WoW výbavu</ActionButton>
      </div>}
      {load.isPending && <p role="status">Načítám…</p>}
      {load.isError && <p role="alert">{load.error.message}</p>}
      {result && <p role="status">{diagnostics[result.state]} {result.cached && 'Zobrazuji cache.'}</p>}
      {result?.fetchedAt && <p>Battle.net · <time dateTime={result.fetchedAt}>{new Date(result.fetchedAt).toLocaleString('cs-CZ')}</time></p>}
      {result?.data && <dl className="living-list">
        {result.data.name && <div><dt>Název</dt><dd>{result.data.name}</dd></div>}
        {result.data.level !== undefined && <div><dt>Úroveň</dt><dd>{result.data.level}</dd></div>}
        {result.data.description && <div><dt>Popis</dt><dd>{result.data.description}</dd></div>}
        {result.data.relatedIds.length > 0 && <div><dt>Související ID vzhledu</dt><dd>{result.data.relatedIds.join(', ')}</dd></div>}
        {result.data.equipment.length > 0 && <div><dt>Výbava WoW</dt><dd>{result.data.equipment.join(' · ')}</dd></div>}
        {result.data.assets.length > 0 && <div><dt>Oficiální média</dt><dd>{result.data.assets.map((url,i) => <a href={url} rel="noreferrer" key={url}>Obrázek {i+1} </a>)}</dd></div>}
      </dl>}
    </>}
    {privacy && <p>WoW profil je v režimu soukromí skrytý.</p>}
    <details><summary>Průvodce nastavením</summary><p>Nastav osobního klienta Battle.net a v serverovém prostředí přidej
      <code> FORGE_WOW_ENABLED=1</code> a <code>FORGE_WOW_OWNER_EMAIL</code>. Pro vlastní Retail profil můžeš přidat region, slug realmu a jméno postavy.</p></details>
    <a href="https://develop.battle.net/documentation/world-of-warcraft/game-data-apis" rel="noreferrer">Oficiální WoW Game Data API</a>
  </article>;
}
