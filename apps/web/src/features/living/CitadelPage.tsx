import { realmIds, realms, type RealmId } from '@forge/domain';
import { Link } from 'react-router-dom';
import { useForgeAudio } from '../audio/ForgeAudio';
import { Icon } from '../shell/ui';
import './citadel.css';

const rooms = [
  {id:'throne', name:'Trůnní síň', subtitle:'Postava a aktuální éra', to:'/character', art:'living-world/asiru-portrait.jpg', icon:'character'},
  {id:'armory', name:'Zbrojnice', subtitle:'Inventář a nasazená výbava', to:'/inventory', art:'warrior.jpg', icon:'inventory'},
  {id:'glory', name:'Síň slávy', subtitle:'Získané achievementy', to:'/achievements', art:'sovereign.jpg', icon:'trophy'},
  {id:'strength', name:'Síň síly', subtitle:'Osobní rekordy a historie výkonů', to:'/warrior', art:'living-world/equipment-atlas.jpg', icon:'weight'},
  {id:'sanctuary', name:'Svatyně Mystic', subtitle:'Vnitřní alchymie a soukromá historie', to:'/realms/mystic#tracker', art:'mystic.jpg', icon:'moon'},
  {id:'war-room', name:'Válečná síň', subtitle:'Daily Hunt a týdenní raid', to:'/hunt', art:'living-world/dragon-wallpaper.jpg', icon:'shield'},
  {id:'companions', name:'Útočiště společníků', subtitle:'Kolekce společníků v inventáři', to:'/inventory?slot=companion', art:'living-world/moonrise.jpg', icon:'arena'},
] as const;

const portalPositions: Record<RealmId, string> = {
  warrior: 'west', mystic: 'northwest', developer: 'northeast', rockstar: 'east', sovereign: 'southwest', discipline: 'southeast',
};

export default function CitadelPage() {
  const { openLibrary } = useForgeAudio();
  return <main className="page-shell living-page ascension-citadel">
    <header className="ascension-citadel-hero" aria-labelledby="citadel-title">
      <img src="/art/living-world/living-kingdom.jpg" alt="" decoding="async" />
      <div><h1 id="citadel-title">Obsidiánová citadela</h1><a href="#citadel-portals">Portály do arén <Icon name="arrow" size={17} /></a></div>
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
