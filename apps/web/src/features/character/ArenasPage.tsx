import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext';
import { api } from '../../lib/api';
import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RealmLinks } from '../living/RealmPage';

export default function ArenasPage() {
  const { token } = useAuth();
  const [params] = useSearchParams();
  const focus = params.get('focus');
  const arenasQuery = useQuery({ queryKey: ['arenas'], queryFn: () => api.getArenas(token!), enabled: !!token });
  useEffect(() => {
    if (focus && arenasQuery.data?.some(({ id }) => id === focus)) document.getElementById(`arena-${focus}`)?.focus();
  }, [focus, arenasQuery.data]);

  const arenas = arenasQuery.data ?? [];

  return (
    <div className="page-shell living-page">
      <header className="dashboard-header"><h1>Arény</h1><Link to="/">Dashboard</Link></header>
      <section className="panel" aria-label="Specializované arény"><RealmLinks /></section>
      <div className="panel">
        <h2>Arény questů</h2>
        {arenas.length === 0 ? <p className="empty-state">Choose where your effort compounds.</p> : (
          <div className="arena-grid">
            {arenas.map((arena) => (
              <div key={arena.id} id={`arena-${arena.id}`} tabIndex={-1} className="panel arena-card">
                <p className="eyebrow">ARENA</p>
                <h3>{arena.name}</h3>
                <div className="progress-bar"><span style={{ width: `${arena.progressPercent ?? 0}%` }} /></div>
                <div className="label-row"><span>{arena.totalXp ?? 0} XP</span><span>Lv {arena.level ?? 1}</span></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
