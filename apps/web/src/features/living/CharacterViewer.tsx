import { equipment, equipmentSlots, slotNames, type Inventory } from '@forge/domain';
import { Icon } from '../shell/ui';
import { useId, useState } from 'react';
import { useVisibleDecoration } from '../cinematic/Emblem';
import { WardenNecklace } from './PortraitRegalia';
import CompanionPortrait from '../hunt/CompanionPortrait';
import './living-world.css';

type Props = {
  name: string;
  title?: string | null;
  era?: string;
  level?: number;
  xp?: number;
  inventory?: Inventory;
  compact?: boolean;
  showcase?: boolean;
  localPortrait?: string;
};

export default function CharacterViewer({ name, title, era, level, xp, inventory, compact, showcase, localPortrait }: Props) {
  const { frame, emblem, title: namedTitle } = inventory?.equipped ?? {};
  const activeTitle = equipment.find((item) => item.slot === 'title' && item.id === namedTitle)?.name || title;
  const [unavailable,setUnavailable] = useState(false);
  const metal = useId();
  const portrait = useVisibleDecoration<HTMLDivElement>();
  return <figure className={'living-character' + (compact ? ' living-character-compact' : '')} data-showcase={showcase} data-frame={frame} data-emblem={emblem} aria-label={'Podoba postavy ' + name}>
    <div className="living-character-art" ref={portrait.ref} data-visible={portrait.visible}>
      <div className="living-character-stage">
      {unavailable ? <div className="cinematic-portrait-fallback"><Icon name="character" size={64}/><span>Portrét je nedostupný</span></div>
        : <img src={localPortrait ?? '/art/living-world/asiru-portrait.jpg'} width="1024" height="1536" decoding="async"
          onError={()=>setUnavailable(true)} alt={localPortrait ? 'Vlastní profilový portrét' : 'Gnostik v obsidiánovém plášti se zářícím kruhem v ruce'}/>}
      {!unavailable && !localPortrait && emblem === 'forged-shield' && <svg viewBox="0 0 100 150" className="cinematic-armor" role="img" aria-label="Nasazený Kovaný štít · hrudní plát">
        <defs><linearGradient id={metal} x2=".8" y2="1"><stop stopColor="#f4d28f"/><stop offset=".34" stopColor="#68493b"/>
          <stop offset=".66" stopColor="#231c25"/><stop offset="1" stopColor="#b38352"/></linearGradient></defs>
        <path d="M37 33 46 36 53 34 61 39 59 52 51 60 43 57 38 51 35 42Z" fill={'url(#'+metal+')'} stroke="#dbae6c" strokeWidth=".55"/>
        <path d="M39 39 47 42 57 39 55 49 50 54 44 52ZM39 47l8 6m5 1 5-6" fill="none" stroke="#f1c47a" strokeWidth=".42"/>
        <path d="M49 43l3 2-1 4-2 2-3-3v-3Z" fill="#edc58e" stroke="#483129" strokeWidth=".4"/>
      </svg>}
      {(unavailable || localPortrait) && emblem === 'forged-shield' && <span className="living-character-insignia" aria-label="Nasazený Kovaný štít · ikona" role="img"><Icon name="shield" size={20}/></span>}
      {!unavailable && !localPortrait && emblem === 'boss-victory-sigil' && <svg viewBox="0 0 100 150" className="cinematic-armor"
        role="img" aria-label="Nasazená Pečeť poraženého bosse">
        <path d="M56 35 62 37 62 44 56 48 50 44 50 37Z" fill="#252036" stroke="#e1ad61" strokeWidth="1.25" />
        <path d="M56 36.5 57.2 39.9 60 41.5 57.2 43.1 56 46.5 54.8 43.1 52 41.5 54.8 39.9Z" fill="#f3cb7c" />
      </svg>}
      {(unavailable || localPortrait) && emblem === 'boss-victory-sigil' && <span className="living-character-insignia living-character-sigil"
        aria-label="Nasazená Pečeť poraženého bosse" role="img">✦</span>}
      {!unavailable && namedTitle==='obsidian-warden' && <span aria-hidden="true" className="cinematic-portrait-aura"/>}
      {!unavailable && !localPortrait && namedTitle==='forge-warden' && <WardenNecklace/>}
      {(unavailable || localPortrait) && namedTitle==='forge-warden' && <span className="living-character-insignia living-character-necklace-fallback"
        role="img" aria-label="Nasazený náhrdelník Strážce výhně · ikona"><Icon name="trophy" size={20}/></span>}
      {showcase && <span aria-hidden="true" className="living-character-light"/>}
      </div>
      {activeTitle && <strong className="living-character-title">{activeTitle}</strong>}
    </div>
    {inventory?.equipped.companion && <CompanionPortrait id={inventory.equipped.companion} compact/>}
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
