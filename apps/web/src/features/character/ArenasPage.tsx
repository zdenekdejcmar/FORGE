import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import { api } from '../../lib/api';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RealmLinks } from '../living/RealmPage';
import { ActionButton, Meter } from '../shell/ui';

export default function ArenasPage() {
  const { token } = useAuth();
  const [params] = useSearchParams();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const create = useMutation({
    mutationFn: () => api.createArena(token!, { name: name.trim(), slug: `arena-${crypto.randomUUID()}` }),
    onSuccess: () => { setAdding(false); setName(''); return qc.invalidateQueries({queryKey: ['arenas']}); },
  });
  const focus = params.get('focus');
  const arenasQuery = useQuery({ queryKey: ['arenas'], queryFn: () => api.getArenas(token!), enabled: !!token });
  useEffect(() => {
    if (focus && arenasQuery.data?.some(({ id }) => id === focus)) document.getElementById(`arena-${focus}`)?.focus();
  }, [focus, arenasQuery.data]);

  const arenas = arenasQuery.data ?? [];

  return (
    <main className="page-shell living-page">
      <header className="obs-page-title"><h1>Arény</h1></header>
      <section aria-label="Specializované arény"><RealmLinks /></section>
      <div className="panel">
        <div className="obs-section-heading"><h2>Arény questů</h2><ActionButton onClick={() => setAdding(!adding)}>{adding ? 'Zavřít formulář' : 'Nová aréna questu'}</ActionButton></div>
        {adding && <form className="obs-quest-form" onSubmit={(event) => { event.preventDefault(); create.mutate(); }}>
          <label>Název arény<input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required /></label>
          <ActionButton type="submit" primary disabled={create.isPending}>Založit arénu</ActionButton>
          {create.isError && <p role="alert">{create.error.message}</p>}
        </form>}
        {arenasQuery.isPending && <p role="status">Načítám arény…</p>}
        {arenasQuery.isError && <p role="alert">Arény questů se nepodařilo načíst.</p>}
        {arenasQuery.isSuccess && arenas.length === 0 ? <p className="obs-empty">Vytvoř arénu, ke které bude možné přiřadit questy.</p> : (
          <div className="arena-grid">
            {arenas.map((arena) => (
              <Link to={`/journal?arenaId=${arena.id}`} key={arena.id} id={`arena-${arena.id}`} className="obs-stat-tile">
                <h3>{arena.name}</h3>
                <Meter label={`Postup v aréně ${arena.name}`} value={arena.progressPercent ?? 0} />
                <div className="label-row"><span>{arena.totalXp ?? 0} XP</span><span>Úroveň {arena.level ?? 1}</span></div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
