import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { WarriorRecordHistory } from './WarriorPage';

const unlocks = [
  { name: 'Strážce výhně', type: 'Titul', requirement: 'Dosáhnout 2. úrovně', level: 2 },
  { name: 'Antické zlato', type: 'Rámeček postavy', requirement: 'Dosáhnout 3. úrovně', level: 3 },
  { name: 'Kovaný štít', type: 'Emblém', requirement: 'Zapsat první překonaný silový rekord', records: 1 },
  { name: 'Obsidian Warden', type: 'Titul', requirement: 'Dosáhnout 5. úrovně', level: 5 },
];

export default function InventoryPage() {
  const { token, user } = useAuth();
  const progress = useQuery({ queryKey: ['progress-character'], queryFn: () => api.getProgressCharacter(token!), enabled: !!token && !!user });
  const records = useQuery({ queryKey: ['warrior', user?.id, 'records'], queryFn: () => api.warriorRecords(token!), enabled: !!token && !!user });
  return <main className="page-shell living-page" lang="cs">
    <header className="dashboard-header"><h1>Inventář</h1>
      <nav aria-label="Navigace inventáře"><Link to="/">Dashboard</Link><Link to="/journal">Kronika</Link></nav>
    </header>
    <section className="panel">
      <h2>Odměny postavy</h2>
      {(progress.isPending || records.isPending) && <p role="status">Načítám postup odměn…</p>}
      {(progress.isError || records.isError) && <p role="alert">Postup odměn se nepodařilo načíst. <button onClick={() => {
        void progress.refetch();
        void records.refetch();
      }}>Načíst znovu</button></p>}
      {progress.data && records.data && <ul className="inventory-grid">{unlocks.map((item) => {
        const unlocked = item.level ? progress.data.level >= item.level : records.data.length >= (item.records ?? 0);
        return <li className={unlocked ? 'inventory-card earned' : 'inventory-card'} key={item.name}>
          <span>{item.type}</span><strong>{item.name}</strong><span>{unlocked ? 'Odemčeno' : item.requirement}</span>
        </li>;
      })}</ul>}
    </section>
    {token && user && <WarriorRecordHistory token={token} userId={user.id} />}
  </main>;
}
