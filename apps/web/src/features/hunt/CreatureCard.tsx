import { creatures, kingdomCreatures, type CreatureId } from '@forge/domain';
import { Icon } from '../shell/ui';
import './hunt.css';
import './kingdom-bestiary.css';

export default function CreatureCard({ id, compact = false }: { id: CreatureId; compact?: boolean }) {
  const creature = creatures.find((item) => item.id === id);
  if (!creature) return null;
  const index = kingdomCreatures.findIndex((item) => item.id === id);
  return <figure className={'hunt-creature' + (compact ? ' hunt-creature-compact' : '')} data-creature={id}>
    {index < 0 ? <div className="hunt-creature-art" aria-hidden="true"><Icon name="shield" size={38}/></div>
      : <div className="kingdom-creature-image" style={{backgroundPosition:`${(index % 4) / 3 * 100}% ${Math.floor(index / 4) / 3 * 100}%`}} aria-hidden="true"/>}
    <figcaption><strong>{creature.name}</strong><span>{creature.category} · {creature.rarity}</span>
      {!compact && <span>{creature.description}</span>}</figcaption>
  </figure>;
}
