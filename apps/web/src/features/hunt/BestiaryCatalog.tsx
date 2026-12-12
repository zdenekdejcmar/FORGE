import { creatures, type CreatureId } from '@forge/domain';
import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ActionButton } from '../shell/ui';
import CreatureCard from './CreatureCard';
import './kingdom-bestiary.css';

type Props = { onSelect?: (id: CreatureId) => void; current?: CreatureId; summary:string };
const groups = [...new Set(creatures.map(({group}) => group))].sort((a,b) => a.localeCompare(b, 'cs'));
const rarities = ['Common','Uncommon','Rare','Epic','Legendary'];
const normalize = (value:string) => value.toLocaleLowerCase('cs').normalize('NFD').replace(/\p{M}/gu,'');

export default function BestiaryCatalog(props:Props) {
  const { user } = useAuth();
  const [open,setOpen] = useState(false);
  return user && <details onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{props.summary}</summary>
    {open && <Catalog key={user.id} owner={user.id} {...props}/>}
  </details>;
}

function Catalog({ owner, onSelect, current }: Props & { owner: string }) {
  const storage = 'forge-bestiary-favorites:' + owner;
  const [favorites,setFavorites] = useState<CreatureId[]>(() => {
    try {
      const saved:unknown = JSON.parse(localStorage.getItem(storage) ?? '[]');
      return Array.isArray(saved) ? creatures.filter(({id}) => saved.includes(id)).map(({id}) => id) : [];
    } catch { return []; }
  });
  const [query,setQuery] = useState('');
  const [group,setGroup] = useState('');
  const [rarity,setRarity] = useState('');
  const [favoriteOnly,setFavoriteOnly] = useState(false);
  const [spotlight,setSpotlight] = useState<CreatureId>();
  const matching = creatures.filter((entry) => (!group || entry.group === group) && (!rarity || entry.rarity === rarity)
    && (!favoriteOnly || favorites.includes(entry.id))
    && normalize([entry.name,entry.category,entry.description,...entry.terms].join(' ')).includes(normalize(query.trim())));
  function toggle(id: CreatureId) {
    const updated = favorites.includes(id) ? favorites.filter((favorite) => favorite !== id) : [...favorites,id];
    setFavorites(updated);
    try { localStorage.setItem(storage, JSON.stringify(updated)); } catch { /* Selection remains available for the current page. */ }
  }
  function random() {
    const different = matching.filter(({id}) => id !== (onSelect ? current : spotlight));
    const options = different.length ? different : matching;
    const choice = options[Math.floor(Math.random() * options.length)];
    if (choice) { setSpotlight(choice.id); onSelect?.(choice.id); }
  }
  return <section aria-label="Katalog protivníků">
    <div className="kingdom-bestiary-controls">
      <label>Hledat protivníka<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <label>Kategorie<select value={group} onChange={(event) => setGroup(event.target.value)}>
        <option value="">Všechny</option>{groups.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label>Rarita<select value={rarity} onChange={(event) => setRarity(event.target.value)}>
        <option value="">Všechny</option>{rarities.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label><input type="checkbox" checked={favoriteOnly} onChange={(event) => setFavoriteOnly(event.target.checked)} /> Jen oblíbené</label>
      <ActionButton disabled={!matching.length} onClick={random}>Náhodná kreatura</ActionButton>
    </div>
    {spotlight && matching.some(({id}) => id === spotlight) && <p role="status">Výběr · {creatures.find(({id}) => id === spotlight)?.name}</p>}
    {!matching.length && <p>Žádná kreatura odpovídající výběru.</p>}
    <div className="kingdom-bestiary-grid">{matching.map(({id,name}) => <article className="hunt-slot" key={id} aria-label={name}>
      <CreatureCard id={id}/>
      <ActionButton aria-pressed={favorites.includes(id)} aria-label={'Oblíbená kreatura ' + name} onClick={() => toggle(id)}>
        {favorites.includes(id) ? 'Odebrat z oblíbených' : 'Přidat k oblíbeným'}
      </ActionButton>
      {onSelect && <ActionButton disabled={current === id} onClick={() => onSelect(id)}>
        {current === id ? 'Vybraný protivník' : 'Vybrat protivníka'}
      </ActionButton>}
    </article>)}</div>
  </section>;
}
