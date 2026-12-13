import { bestiaryKind, creatures, kingdomCreatures, nightfallCreatures, type CreatureId } from '@forge/domain';
import { Icon } from '../shell/ui';
import './hunt.css';
import './kingdom-bestiary.css';

export default function CreatureCard({ id, compact = false }: { id: CreatureId; compact?: boolean }) {
  const creature = creatures.find((item) => item.id === id);
  if (!creature) return null;
  const index = kingdomCreatures.findIndex((item) => item.id === id);
  const nightfallIndex = nightfallCreatures.findIndex(item => item.id === id);
  const cell = nightfallIndex >= 0 ? nightfallIndex : index;
  return <figure className={'hunt-creature' + (compact ? ' hunt-creature-compact' : '')} data-creature={id}>
    {cell < 0 ? <div className="hunt-creature-art" aria-hidden="true"><Icon name="shield" size={38}/></div>
      : <div className={'kingdom-creature-image' + (nightfallIndex >= 0 ? ' nightfall-creature-image' : '')}
        style={{backgroundPosition:`${(cell % 4) / 3 * 100}% ${Math.floor(cell / 4) / 3 * 100}%`}} aria-hidden="true"/>}
    <figcaption><strong>{creature.name}</strong><span>{creature.category} · {creature.rarity}</span>
      {!compact && <><span>{bestiaryKind(creature)} · {creature.group}</span><span>{creature.description}</span>
        {'challenge' in creature && <span>{creature.challenge}</span>}</>}</figcaption>
  </figure>;
}
