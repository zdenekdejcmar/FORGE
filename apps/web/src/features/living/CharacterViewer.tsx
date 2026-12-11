import { equipment, equipmentSlots, slotNames, type Inventory } from '@forge/domain';
import { Icon } from '../shell/ui';
import './living-world.css';

type Props = {
  name: string;
  title?: string | null;
  era?: string;
  level?: number;
  xp?: number;
  inventory?: Inventory;
  compact?: boolean;
};

export default function CharacterViewer({ name, title, era, level, xp, inventory, compact }: Props) {
  const { frame, emblem, title: namedTitle } = inventory?.equipped ?? {};
  const activeTitle = equipment.find((item) => item.slot === 'title' && item.id === namedTitle)?.name || title;
  return <figure className={'living-character' + (compact ? ' living-character-compact' : '')} data-frame={frame} data-emblem={emblem} aria-label={'Podoba postavy ' + name}>
    <div className="living-character-art">
      <img src="/art/living-world/asiru-portrait.jpg" width="1024" height="1536" decoding="async" alt="Gnostik v obsidiánovém plášti se zářícím kruhem v ruce"/>
      {emblem === 'forged-shield' && <span className="living-character-insignia" aria-label="Nasazený Kovaný štít" role="img"><Icon name="shield" size={20}/></span>}
      {activeTitle && <strong className="living-character-title">{activeTitle}</strong>}
    </div>
    {!compact && <figcaption className="living-character-details">
      <div><h2>{name}</h2><p>{[era, level !== undefined ? 'Úroveň ' + level : '', xp !== undefined ? xp.toLocaleString('cs-CZ') + ' XP' : ''].filter(Boolean).join(' · ')}</p></div>
      <ul className="living-character-slots">{equipmentSlots.map((slot) => {
        const equipped = equipment.find((item) => item.id === inventory?.equipped[slot]);
        return <li key={slot}><Icon name={slot === 'title' ? 'trophy' : slot === 'frame' ? 'character' : 'shield'} />
          <div><span>{slotNames[slot]}</span><strong>{slot === 'title' && activeTitle ? activeTitle : equipped?.name ?? 'Volný slot'}</strong></div></li>;
      })}</ul>
    </figcaption>}
  </figure>;
}
