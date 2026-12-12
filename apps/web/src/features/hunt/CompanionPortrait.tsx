import { companions } from '@forge/domain';
import './kingdom-bestiary.css';

export default function CompanionPortrait({ id, compact = false }: { id: string; compact?: boolean }) {
  const index = companions.findIndex((companion) => companion.id === id);
  const companion = companions[index];
  if (!companion) return null;
  return <figure className={'kingdom-companion' + (compact ? ' kingdom-companion-compact' : '')} data-companion={id}>
    <div className="kingdom-creature-image" style={{backgroundPosition:`${index / 3 * 100}% 100%`}} aria-hidden="true"/>
    {compact && <figcaption>{companion.name}</figcaption>}
  </figure>;
}
