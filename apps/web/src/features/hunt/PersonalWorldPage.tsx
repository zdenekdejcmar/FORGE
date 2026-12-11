import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { realmIds, realms, type RealmId } from '@forge/domain';
import { api, type PersonalTemplate } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionButton, ActionLink, SectionHeading } from '../shell/ui';

const kinds = { quest:'Návrh questu', project:'Projektová oblast', routine:'Rutina' };

function TemplateCard({ item, token }: { item: PersonalTemplate; token: string }) {
  const [editing,setEditing] = useState(false);
  const client = useQueryClient();
  const change = useMutation({
    mutationFn: async (patch: Partial<Pick<PersonalTemplate,'title'|'note'|'archived'>> | 'delete') => {
      if (patch === 'delete') await api.deletePersonalTemplate(token,item.key);
      else await api.changePersonalTemplate(token,item.key,patch);
    },
    onSuccess: async () => { await client.invalidateQueries({queryKey:['private-world',token]}); setEditing(false); },
  });
  const prepare = new URLSearchParams({new:'1', title:item.title, ...(item.arenaId ? { arena:item.arenaId } : {})});
  return <article className="obs-stat-tile">
    <h3>{item.title}</h3><span>{kinds[item.kind]}{item.archived && ' · Archivováno'}</span>
    {!editing && item.note && <p>{item.note}</p>}
    {editing && <form className="hunt-form" onSubmit={(event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      change.mutate({title:String(fields.get('title')),note:String(fields.get('note'))});
    }}>
      <label>Název<input name="title" defaultValue={item.title} required minLength={3} maxLength={140}/></label>
      <label>Poznámka<textarea name="note" defaultValue={item.note} maxLength={1000}/></label>
      <ActionButton type="submit" disabled={change.isPending}>Uložit šablonu</ActionButton>
    </form>}
    <div className="obs-progress-links">
      {!item.archived && item.realm !== 'mystic' && <ActionLink to={'/quests?' + prepare}>Připravit quest</ActionLink>}
      {!item.archived && item.realm === 'mystic' && <ActionLink to="/realms/mystic">Otevřít Mystic</ActionLink>}
      <ActionButton onClick={() => setEditing(!editing)} disabled={change.isPending}>{editing ? 'Zavřít úpravu' : 'Upravit'}</ActionButton>
      <ActionButton onClick={() => change.mutate({archived:!item.archived})} disabled={change.isPending}>{item.archived ? 'Vrátit z archivu' : 'Archivovat'}</ActionButton>
      <ActionButton onClick={() => {
        if (window.confirm('Odebrat tuto osobní šablonu?')) change.mutate('delete');
      }} disabled={change.isPending}>Odstranit</ActionButton>
    </div>
    {change.isError && <p role="alert">{change.error.message}</p>}
  </article>;
}

function Templates({ token }: { token: string }) {
  const client = useQueryClient();
  const [filter,setFilter] = useState<RealmId>('warrior');
  const [archived,setArchived] = useState(false);
  const key = ['private-world',token];
  const query = useQuery({queryKey:key,queryFn:() => api.personalWorld(token),gcTime:0,retry:false});
  const restore = useMutation({mutationFn:() => api.restorePersonalWorld(token),onSuccess: async () => {
    await Promise.all([client.invalidateQueries({queryKey:key}),client.invalidateQueries({queryKey:['arenas']})]);
  }});
  const items = query.data?.templates.filter((item) => item.realm === filter && archived === item.archived);
  return <>
    {query.isPending && <p role="status">Načítám šablony…</p>}
    {query.isError && <p role="alert">Šablony se nepodařilo načíst. <ActionButton onClick={() => void query.refetch()}>Načíst znovu</ActionButton></p>}
    {query.data?.enabled === false && <p className="panel">Tento účet nemá nastavený osobní katalog. <ActionLink to="/arenas">Otevřít arény</ActionLink></p>}
    {query.data?.enabled && <section className="panel">
      <SectionHeading title="Doporučené šablony"><ActionButton onClick={() => restore.mutate()} disabled={restore.isPending}>Obnovit chybějící šablony</ActionButton></SectionHeading>
      <p>Zvol oblast a připrav konkrétní další krok. Úpravy a archivované šablony se při obnově zachovají.</p>
      {restore.isSuccess && <p role="status">Doplněno {restore.data.templatesAdded} šablon a {restore.data.arenasAdded} arén.</p>}
      {restore.isError && <p role="alert">{restore.error.message}</p>}
      <div className="obs-progress-links"><label>Oblast<select value={filter} onChange={(event) => setFilter(event.target.value as RealmId)}>
        {realmIds.map((id) => <option value={id} key={id}>{realms[id].name}</option>)}
      </select></label><label><input type="checkbox" checked={archived} onChange={(event) => setArchived(event.target.checked)}/> Archivované</label></div>
      {!items?.length && <p>V této oblasti nejsou žádné šablony.</p>}
      <div className="obs-page-grid">{items?.map((item) => <TemplateCard key={item.key} item={item} token={token}/>)}</div>
    </section>}
  </>;
}

export default function PersonalWorldPage() {
  const {token} = useAuth();
  const privacy = usePrivacyMode();
  return <main className="page-shell obs-page"><header className="obs-page-title"><h1>Osobní šablony</h1></header>
    {privacy ? <p className="panel">Šablony jsou v režimu soukromí skryté.</p> : token && <Templates token={token}/>}
  </main>;
}
