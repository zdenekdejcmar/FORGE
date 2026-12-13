import { useQuery } from '@tanstack/react-query';
import { realmIds, realms, type RealmId } from '@forge/domain';
import { type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionButton, ActionLink, Icon, Meter } from '../shell/ui';
import './world-map.css';

const regions = {
  mystic: { position: 'northwest', name: 'Svatyně v soumraku' },
  warrior: { position: 'west', name: 'Hory výhně' },
  developer: { position: 'northeast', name: 'Arkánové věže' },
  rockstar: { position: 'east', name: 'Čtvrť ozvěn' },
  sovereign: { position: 'southwest', name: 'Zlatý palác' },
  discipline: { position: 'southeast', name: 'Obsidiánový klášter' },
} satisfies Record<RealmId, { position: string; name: string }>;

const accent = (id: RealmId) => ({'--map-accent': realms[id].accent}) as CSSProperties;

function MapProgress({ token, owner, realm }: { token: string; owner: string; realm: RealmId }) {
  const progress = useQuery({
    queryKey: ['world-map-progress', owner],
    queryFn: ({signal}) => api.worldMapArenas(token, signal),
    gcTime: 0,
    retry: false,
  });
  if (progress.isPending) return <p role="status">Načítám postup arén…</p>;
  if (progress.isError) return <div>
    <p role="alert">Postup arén se nepodařilo načíst.</p>
    <ActionButton onClick={() => void progress.refetch()}>Načíst znovu</ActionButton>
  </div>;
  const entry = progress.data.find((item) => item.realm === realm);
  if (!entry) return <p>V této oblasti zatím není přiřazená aréna questů.</p>;
  return <>
    <dl className="world-map-progress">
      <div><dt>Úroveň arény</dt><dd>{entry.level}</dd></div>
      <div><dt>XP arény</dt><dd>{entry.totalXp.toLocaleString('cs-CZ')}</dd></div>
      <div><dt>Aktivní questy</dt><dd>{entry.activeQuests}</dd></div>
      <div><dt>Dnešní otevřené střety</dt><dd>{entry.activeBosses}</dd></div>
    </dl>
    <Meter label={'Postup arény ' + realms[realm].name} value={entry.progressPercent}/>
    <div className="obs-progress-links">
      <ActionLink to={'/arenas?focus=' + encodeURIComponent(entry.arenaId)}>Přehled arény questů</ActionLink>
      {entry.activeBosses > 0 && <ActionLink to="/hunt">Otevřít Daily Hunt</ActionLink>}
    </div>
  </>;
}

export default function WorldMapPage() {
  const {token, user} = useAuth();
  const privacy = usePrivacyMode();
  const [search, setSearch] = useSearchParams();
  const requested = search.get('realm');
  const selected = realmIds.find((realm) => realm === requested) ?? 'warrior';
  const region = regions[selected];

  return <main className="page-shell living-page world-map" lang="cs">
    <header className="obs-page-title world-map-heading">
      <h1>Mapa obsidiánové říše</h1>
    </header>
    <div className="world-map-layout">
      <div className="world-map-board" role="group" aria-label="Oblasti obsidiánové říše">
        <Link to="/citadel" className="world-map-center">
          <Icon name="brand" size={35}/><span>Obsidiánová citadela</span>
        </Link>
        {realmIds.map((id) => <button key={id} type="button" className="world-map-region"
          data-position={regions[id].position} style={accent(id)} aria-pressed={selected === id} aria-controls="world-map-region-detail"
          onClick={() => setSearch({realm:id})}>
          <img src={'/art/' + id + '.jpg'} alt="" loading="lazy" decoding="async"/>
          <span>{realms[id].name}</span>
        </button>)}
      </div>
      <section id="world-map-region-detail" className="panel world-map-detail" style={accent(selected)} aria-labelledby="world-map-region-name">
        <img src={'/art/' + selected + '.jpg'} alt="" decoding="async"/>
        <div className="world-map-detail-body">
          <h2 id="world-map-region-name">{realms[selected].name}</h2>
          <p>{region.name}</p>
          {privacy ? <p>Postup a aktivity jsou v režimu soukromí skryté.</p>
            : token && user && <MapProgress token={token} owner={user.id} realm={selected}/>}
          <ActionLink primary to={'/realms/' + selected}>Vstoupit do arény {realms[selected].name}</ActionLink>
        </div>
      </section>
    </div>
  </main>;
}
