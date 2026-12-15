import { Link, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { equipment, slotNames, type EquipmentSlot } from '@forge/domain';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { WarriorRecordHistory } from './WarriorPage';
import { useInventory } from './useInventory';
import { useForgeAudio } from '../audio/ForgeAudio';
import { Icon } from '../shell/ui';
import CharacterViewer from './CharacterViewer';
import { useEras } from '../shell/EraEditor';
import CompanionPortrait from '../hunt/CompanionPortrait';
const rarityNames = {common:'Běžná', rare:'Vzácná', epic:'Epická', legendary:'Legendární'};
const origins = {
  level: { label:'Dosažená úroveň', path:'/journal?kind=xp' },
  record: { label:'Silový rekord', path:'/warrior' },
  quest: { label:'Splněný quest', path:'/quests' },
  boss: { label:'Vítězství v Daily Hunt', path:'/hunt?tab=history' },
};

export default function InventoryPage() {
  const { token, user } = useAuth();
  const inventory = useInventory(token, user?.id);
  const [search, setSearch] = useSearchParams();
  const selectedSlot = search.get('slot') ?? '';
  const slotFilter = Object.prototype.hasOwnProperty.call(slotNames, selectedSlot) ? selectedSlot : '';
  const [ownedOnly,setOwnedOnly] = useState(false);
  const character = useQuery({queryKey:['character'],queryFn:() => api.getCharacter(token!),enabled:!!token});
  const progress = useQuery({queryKey:['progress-character'],queryFn:() => api.getProgressCharacter(token!),enabled:!!token});
  const eras = useEras(token);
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
    {character.data && <section className="panel"><CharacterViewer name={character.data.name} title={character.data.title}
      era={eras.data?.find(({endsOn}) => !endsOn)?.name} level={progress.data?.level} xp={progress.data?.totalXp} inventory={result}/></section>}
    <section className="panel">
      <h2>Odměny postavy</h2>
      {inventory.isPending && <p role="status">Načítám postup odměn…</p>}
      {inventory.isError && <p role="alert">Postup odměn se nepodařilo načíst. <button onClick={() => void inventory.refetch()}>Načíst znovu</button></p>}
      {equip.isError && <p role="alert">{equip.error.message}</p>}
      <div className="obs-progress-links"><label>Slot<select value={slotFilter} onChange={(event) => {
        const next = new URLSearchParams(search);
        if (event.target.value) next.set('slot', event.target.value);
        else next.delete('slot');
        setSearch(next, { replace: true });
      }}>
        <option value="">Všechny</option>{Object.entries(slotNames).map(([id,name]) => <option value={id} key={id}>{name}</option>)}
      </select></label><label><input type="checkbox" checked={ownedOnly} onChange={(e) => setOwnedOnly(e.target.checked)}/> Jen odemčené</label></div>
      {result && <ul className="inventory-grid">{equipment.filter((item) => (!slotFilter || item.slot === slotFilter)
        && (!ownedOnly || result.unlocked.includes(item.id))).map((item) => {
        const unlocked = result.unlocked.includes(item.id);
        const worn = result.equipped[item.slot] === item.id;
        const selected = equipment.find((candidate) => candidate.id === result.equipped[item.slot]);
        const acquired = result.acquisitions?.[item.id];
        return <li className={unlocked ? 'inventory-card earned' : 'inventory-card'} data-rarity={item.rarity} data-item={item.id} key={item.id}>
          {item.slot === 'companion' ? <CompanionPortrait id={item.id}/> : <div className="equipment-illustration" aria-hidden="true">
            <Icon name={item.slot === 'title' ? 'trophy' : item.slot === 'frame' ? 'character' : 'shield'} size={48}/>
          </div>}
          <span>{rarityNames[item.rarity]}</span>
          <span>{slotNames[item.slot]}</span><strong>{item.glyph && <span aria-hidden="true">{item.glyph} </span>}{item.name}</strong>
          <span>{worn ? 'Nasazeno' : unlocked ? 'Odemčeno' : item.requirement}</span>
          <details><summary>Detail předmětu</summary><p>{item.description}</p><p>{item.requirement}</p>
            {acquired && <p>Získáno <time dateTime={acquired.acquiredAt}>{new Date(acquired.acquiredAt).toLocaleDateString('cs-CZ')}</time>
              {' · '}<Link to={acquired.questId ? '/quests?focus=' + encodeURIComponent(acquired.questId) : origins[acquired.source].path}>
                {origins[acquired.source].label}
              </Link></p>}
            <p>Aktuálně ve slotu · {selected?.name ?? 'Volný slot'}</p></details>
          {unlocked && <button type="button" disabled={equip.isPending}
            aria-label={`${worn ? 'Sundat' : 'Nasadit'} ${item.name}`}
            onClick={() => equip.mutate({ slot: item.slot, itemId: worn ? null : item.id })}>{worn ? 'Sundat' : 'Nasadit'}</button>}
        </li>;
      })}</ul>}
    </section>
    {token && user && <WarriorRecordHistory token={token} userId={user.id} />}
  </main>;
}
