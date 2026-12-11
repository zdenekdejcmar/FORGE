import { creatures, type CreatureId } from '@forge/domain';
import { Icon } from '../shell/ui';

export default function CreatureCard({ id, compact = false }: { id: CreatureId; compact?: boolean }) {
  const creature = creatures.find((item) => item.id === id);
  if (!creature) return null;
  return <figure className={'hunt-creature' + (compact ? ' hunt-creature-compact' : '')} data-creature={id}>
    <div className="hunt-creature-art" aria-hidden="true"><Icon name="shield" size={38}/></div>
    <figcaption><strong>{creature.name}</strong><span>{creature.category} · {creature.rarity}</span>
      {!compact && <span>{creature.description}</span>}</figcaption>
  </figure>;
}
