import { equipment, realmIds, realms, type RealmId } from '@forge/domain';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForgeAudio } from '../audio/ForgeAudio';
import { useAuth } from '../auth/AuthContext';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionButton, ActionLink, Icon } from '../shell/ui';
import { useInventory } from './useInventory';
import './citadel.css';

const rooms = [
  {id:'throne', name:'Trůnní síň', subtitle:'Postava a aktuální éra', to:'/character', art:'living-world/asiru-portrait.jpg', icon:'character'},
  {id:'armory', name:'Zbrojnice', subtitle:'Inventář a nasazená výbava', to:'/inventory', art:'warrior.jpg', icon:'inventory'},
  {id:'glory', name:'Síň slávy', subtitle:'Trofeje a skutečné výsledky', to:'/trophies', art:'sovereign.jpg', icon:'trophy'},
  {id:'strength', name:'Síň síly', subtitle:'Osobní rekordy a historie výkonů', to:'/warrior', art:'living-world/equipment-atlas.jpg', icon:'weight'},
  {id:'sanctuary', name:'Svatyně Mystic', subtitle:'Vnitřní alchymie a soukromá historie', to:'/realms/mystic#tracker', art:'mystic.jpg', icon:'moon'},
  {id:'war-room', name:'Válečná síň', subtitle:'Daily Hunt a týdenní raid', to:'/hunt', art:'living-world/dragon-wallpaper.jpg', icon:'shield'},
  {id:'campaigns', name:'Komnata kampaní', subtitle:'Dlouhodobé cíle, kapitoly a doložené milníky', to:'/campaigns', art:'developer.jpg', icon:'quest'},
  {id:'talents', name:'Observatoř talentů', subtitle:'Dovednosti a historie doložených výstupů', to:'/talents', art:'mystic.jpg', icon:'stats'},
  {id:'companions', name:'Útočiště společníků', subtitle:'Kolekce společníků v inventáři', to:'/inventory?slot=companion', art:'living-world/moonrise.jpg', icon:'arena'},
] as const;

const portalPositions: Record<RealmId, string> = {
  warrior: 'west', mystic: 'northwest', developer: 'northeast', rockstar: 'east', sovereign: 'southwest', discipline: 'southeast',
};
const victorySigil = 'boss-victory-sigil';
const sigilRequirement = equipment.find((item) => item.id === victorySigil)?.requirement;

export default function CitadelPage() {
  const {token, user} = useAuth();
  const privacy = usePrivacyMode();
  const { openLibrary } = useForgeAudio();
  const inventory = useInventory(privacy ? null : token, user?.id);
  const [preview, setPreview] = useState(false);
  const owned = inventory.data?.unlocked.includes(victorySigil) ?? false;
  const active = owned && inventory.data?.equipped.emblem === victorySigil;
  const sigil = !privacy && (active ? 'active' : preview && inventory.isSuccess ? 'preview' : undefined);

  return <main className="page-shell living-page ascension-citadel" data-sigil={sigil || undefined}>
    <header className="ascension-citadel-hero" aria-labelledby="citadel-title">
      <img src="/art/living-world/living-kingdom.jpg" alt="" decoding="async" />
      {sigil && <span className="citadel-heraldry" aria-hidden="true"><Icon name="shield" size={42}/></span>}
      <div><h1 id="citadel-title">Obsidiánová citadela</h1>
        <nav className="citadel-entry-links" aria-label="Vstup do citadely a jejího okolí">
          <a href="#citadel-portals">Portály do arén <Icon name="arrow" size={17} /></a>
          <Link to="/map">Mapa obsidiánové říše <Icon name="arrow" size={17} /></Link>
        </nav>
      </div>
    </header>
    <section aria-labelledby="citadel-rooms">
      <h2 id="citadel-rooms">Místnosti</h2>
      <div className="ascension-rooms">
        {rooms.map(room => <Link key={room.id} id={'citadel-' + room.id} to={room.to} className="ascension-room">
          <img src={'/art/' + room.art} alt="" loading="lazy" decoding="async" />
          <span><Icon name={room.icon} /><strong>{room.name}</strong><small>{room.subtitle}</small></span>
        </Link>)}
        <button type="button" className="ascension-room" onClick={openLibrary} aria-haspopup="dialog">
          <img src="/art/rockstar.jpg" alt="" loading="lazy" decoding="async" />
          <span><Icon name="journal" /><strong>Hudební komnata</strong><small>Lokální hudební knihovna</small></span>
        </button>
      </div>
    </section>
    {!privacy && <section className="panel citadel-cosmetic" aria-labelledby="citadel-cosmetic-title">
      <div className="obs-section-heading">
        <h2 id="citadel-cosmetic-title">Pečeť na bráně</h2>
        {inventory.isSuccess && <span>{active ? 'Aktivní' : owned ? 'Vlastněná' : 'Uzamčená'}</span>}
      </div>
      {inventory.isPending && <p role="status">Načítám výzdobu citadely…</p>}
      {inventory.isError && <p role="alert">Výzdobu se nepodařilo načíst. <ActionButton onClick={() => void inventory.refetch()}>Načíst znovu</ActionButton></p>}
      {inventory.isSuccess && <>
        <p>{owned ? 'Nasazený emblém Pečeť poraženého bosse zdobí také bránu citadely.' : sigilRequirement}</p>
        <div className="obs-progress-links">
          {!active && <ActionButton aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Skrýt náhled pečeti' : 'Ukázat náhled pečeti'}</ActionButton>}
          {owned && <ActionLink to="/inventory?slot=emblem">Spravovat emblém</ActionLink>}
        </div>
      </>}
    </section>}
    <nav id="citadel-portals" aria-labelledby="citadel-portals-title">
      <h2 id="citadel-portals-title">Portály do arén</h2>
      <div className="ascension-portal-map">
        <span className="ascension-map-center" aria-hidden="true"><Icon name="brand" size={55}/></span>
        {realmIds.map(id => <Link to={'/realms/' + id} className="ascension-portal" data-position={portalPositions[id]} key={id}>
          <img src={'/art/' + id + '.jpg'} alt="" loading="lazy" decoding="async" />
          <strong>{realms[id].name}</strong>
        </Link>)}
      </div>
    </nav>
  </main>;
}
