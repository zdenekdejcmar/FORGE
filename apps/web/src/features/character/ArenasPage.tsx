import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import { api } from '../../lib/api';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RealmLinks } from '../living/RealmPage';
import { ActionButton, ActionLink, Meter } from '../shell/ui';

export default function ArenasPage() {
  const { token } = useAuth();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [archived,setArchived] = useState(false);
  const [editing,setEditing] = useState<string>();
  const create = useMutation({
    mutationFn: () => api.createArena(token!, { name: name.trim(), slug: `arena-${crypto.randomUUID()}` }),
    onSuccess: () => { setAdding(false); setName(''); return qc.invalidateQueries({queryKey: ['arenas']}); },
  });
  const focus = params.get('focus');
  const arenasQuery = useQuery({ queryKey: archived ? ['arenas','archived'] : ['arenas'], queryFn: () => api.getArenas(token!,archived), enabled: !!token });
  const change = useMutation({
    mutationFn: async (operation: {id:string;form?:{name:string;description:string};archive?:boolean}) => {
      if (operation.form) await api.updateArena(token!,operation.id,operation.form);
      else if (operation.archive !== undefined) await api.archiveArena(token!,operation.id,operation.archive);
      else await api.deleteArena(token!,operation.id);
    },
    onSuccess: async () => { setEditing(undefined); await qc.invalidateQueries({queryKey:['arenas']}); },
  });
  useEffect(() => {
    if (focus && arenasQuery.data?.some(({ id }) => id === focus)) document.getElementById(`arena-${focus}`)?.focus();
  }, [focus, arenasQuery.data]);

  const arenas = arenasQuery.data ?? [];

  return (
    <main className="page-shell living-page">
      <header className="obs-page-title"><h1>Arény</h1></header>
      <div className="obs-progress-links"><ActionLink to="/world">Osobní šablony</ActionLink></div>
      <section aria-label="Specializované arény"><RealmLinks /></section>
      <div className="panel">
        <div className="obs-section-heading"><h2>Arény questů</h2><ActionButton onClick={() => setAdding(!adding)}>{adding ? 'Zavřít formulář' : 'Nová aréna questu'}</ActionButton></div>
        <label><input type="checkbox" checked={archived} onChange={(event) => setArchived(event.target.checked)}/> Archivované arény</label>
        {adding && <form className="obs-quest-form" onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
          <label>Název arény<input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required /></label>
          <ActionButton type="submit" primary disabled={create.isPending}>Založit arénu</ActionButton>
          {create.isError && <p role="alert">{create.error.message}</p>}
        </form>}
        {arenasQuery.isPending && <p role="status">Načítám arény…</p>}
        {arenasQuery.isError && <p role="alert">Arény questů se nepodařilo načíst.</p>}
        {change.isError && <p role="alert">{change.error.message}</p>}
        {arenasQuery.isSuccess && arenas.length === 0 ? <p className="obs-empty">{archived ? 'Archiv je prázdný.' : 'Vytvoř arénu, ke které bude možné přiřadit questy.'}</p> : (
          <div className="arena-grid">
            {arenas.map((arena) => (
              <article key={arena.id} className="obs-stat-tile">
                <h3><Link to={`/journal?arenaId=${arena.id}`} id={`arena-${arena.id}`}>{arena.name}</Link></h3>
                <Meter label={`Postup v aréně ${arena.name}`} value={arena.progressPercent ?? 0} />
                <div className="label-row"><span>{arena.totalXp ?? 0} XP</span><span>Úroveň {arena.level ?? 1}</span></div>
                {arena.description && <p>{arena.description}</p>}
                <div className="obs-progress-links">
                  <ActionLink to={`/quests?arenaId=${arena.id}`}>Questy arény</ActionLink>
                  <ActionButton onClick={() => setEditing(editing === arena.id ? undefined : arena.id)}>{editing === arena.id ? 'Zavřít' : 'Upravit'}</ActionButton>
                  <ActionButton disabled={change.isPending} onClick={() => change.mutate({id:arena.id,archive:!archived})}>{archived ? 'Vrátit z archivu' : 'Archivovat'}</ActionButton>
                  <ActionButton disabled={change.isPending} onClick={() => {
                    if (window.confirm('Odebrat arénu? Aréna s historií se přesune do archivu.')) change.mutate({id:arena.id});
                  }}>Odstranit</ActionButton>
                </div>
                {editing === arena.id && <form className="hunt-form" onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  change.mutate({id:arena.id,form:{name:String(data.get('name')),description:String(data.get('description'))}});
                }}>
                  <label>Název arény<input name="name" minLength={2} maxLength={100} defaultValue={arena.name} required/></label>
                  <label>Popis<textarea name="description" maxLength={500} defaultValue={arena.description ?? ''}/></label>
                  <ActionButton type="submit" disabled={change.isPending}>Uložit arénu</ActionButton>
                </form>}
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
