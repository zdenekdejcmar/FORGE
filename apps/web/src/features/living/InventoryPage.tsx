import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { equipment, slotNames, type EquipmentSlot } from '@forge/domain';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { WarriorRecordHistory } from './WarriorPage';
import { useInventory } from './useInventory';
import { useForgeAudio } from '../audio/ForgeAudio';

export default function InventoryPage() {
  const { token, user } = useAuth();
  const inventory = useInventory(token, user?.id);
  const client = useQueryClient();
  const { effect } = useForgeAudio();
  const equip = useMutation({
    mutationFn: ({ slot, itemId }: { slot: EquipmentSlot; itemId: string | null }) => api.equip(token!, slot, itemId),
    onSuccess: () => {
      effect('click');
      return client.invalidateQueries({ queryKey: ['inventory', user?.id] });
    },
  });
  const result = inventory.data;
  return <main className="page-shell living-page" lang="cs">
    <header className="dashboard-header"><h1>Inventář</h1>
      <nav aria-label="Navigace inventáře"><Link to="/">Dashboard</Link><Link to="/journal">Kronika</Link></nav>
    </header>
    <section className="panel">
      <h2>Odměny postavy</h2>
      {inventory.isPending && <p role="status">Načítám postup odměn…</p>}
      {inventory.isError && <p role="alert">Postup odměn se nepodařilo načíst. <button onClick={() => void inventory.refetch()}>Načíst znovu</button></p>}
      {equip.isError && <p role="alert">{equip.error.message}</p>}
      {result && <ul className="inventory-grid">{equipment.map((item) => {
        const unlocked = result.unlocked.includes(item.id);
        const worn = result.equipped[item.slot] === item.id;
        return <li className={unlocked ? 'inventory-card earned' : 'inventory-card'} key={item.id}>
          <span>{slotNames[item.slot]}</span><strong>{item.glyph && <span aria-hidden="true">{item.glyph} </span>}{item.name}</strong>
          <span>{worn ? 'Nasazeno' : unlocked ? 'Odemčeno' : item.requirement}</span>
          {unlocked && <button type="button" disabled={equip.isPending}
            aria-label={`${worn ? 'Sundat' : 'Nasadit'} ${item.name}`}
            onClick={() => equip.mutate({ slot: item.slot, itemId: worn ? null : item.id })}>{worn ? 'Sundat' : 'Nasadit'}</button>}
        </li>;
      })}</ul>}
    </section>
    {token && user && <WarriorRecordHistory token={token} userId={user.id} />}
  </main>;
}
