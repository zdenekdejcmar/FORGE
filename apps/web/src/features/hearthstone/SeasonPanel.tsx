import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FeaturedHearthstoneCard, HearthstoneFailure } from '@forge/validation';
import { api } from '../../lib/api';
import { blackEmpire, getEventStatus, isArchivedSeason, seasonArtwork } from './season';

const eventStatus = {
  Upcoming: 'Chystá se',
  'Launch date': 'Zahájeno',
  Ended: 'Skončilo',
  'Ends today': 'Končí dnes',
  Active: 'Probíhá',
};

const reasons: Record<HearthstoneFailure['reason'], string> = {
  missing_configuration: 'Chybí osobní Blizzard klient.',
  upstream_rejected: 'Blizzard vrátil neúspěšnou odpověď.',
  rate_limited: 'Blizzard omezil počet požadavků.',
  timeout: 'Blizzard neodpověděl včas.',
  network_error: 'Spojení s Blizzardem selhalo.',
  invalid_payload: 'Data od Blizzardu mají neočekávaný formát.',
};

const timestamp = new Intl.DateTimeFormat('cs-CZ', {
  timeZone: 'Europe/Prague', dateStyle: 'medium', timeStyle: 'short',
});

function CardImage({ url, name }: { url: string; name: string }) {
  const [state, setState] = useState<'loading' | 'loaded' | 'error'>('loading');
  return (
    <div className="card-image">
      {state === 'loading' && <p role="status">Načítám obrázek karty…</p>}
      {state === 'error'
        ? <p role="status">Obrázek karty se nepodařilo načíst.</p>
        : <img src={url} alt={name} referrerPolicy="no-referrer" onLoad={() => setState('loaded')} onError={() => setState('error')} />}
    </div>
  );
}

function CardDetails({ card, updatedAt }: { card: FeaturedHearthstoneCard; updatedAt: number }) {
  const origin = card.source === 'fallback' ? 'Záložní katalog Blizzardu'
    : card.status === 'stale' ? 'Starší data Blizzard API'
      : card.status === 'cached' ? 'Blizzard API · z cache' : 'Blizzard API · čerstvá data';
  const warning = 'diagnostic' in card ? card.diagnostic : undefined;
  return (
    <>
      {card.imageUrl && <CardImage key={card.imageUrl + updatedAt} url={card.imageUrl} name={card.name} />}
      <h3><a href={card.sourceUrl}>{card.name}</a></h3>
      <p className="hearthstone-origin">{origin}</p>
      {'fetchedAt' in card && <p>Načteno <time dateTime={card.fetchedAt}>{timestamp.format(new Date(card.fetchedAt))}</time></p>}
      {card.manaCost !== undefined && <p>{card.manaCost} mana{card.attack !== undefined && card.health !== undefined && ` · ${card.attack}/${card.health}`}</p>}
      {card.rules && <p>{card.rules}</p>}
      {card.artist && <p className="season-note">Ilustrace karty: {card.artist} / Blizzard Entertainment</p>}
      {warning && <p>{reasons[warning.reason]} {warning.stage !== 'configuration' && <span>({warning.stage === 'oauth' ? 'OAuth' : 'Karta'}{warning.httpStatus ? ` · HTTP ${warning.httpStatus}` : ''})</span>}</p>}
      {'retryAt' in card && card.retryAt && <p>Další pokus od <time dateTime={card.retryAt}>{timestamp.format(new Date(card.retryAt))}</time></p>}
    </>
  );
}

export default function SeasonPanel({ token }: { token: string }) {
  const featured = useQuery({
    queryKey: ['hearthstone-featured-card'],
    queryFn: () => api.getHearthstoneCard(token),
    staleTime: 60_000,
    retry: false,
  });
  const [now, setNow] = useState(() => new Date());
  const [artFailed, setArtFailed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <aside className="hearthstone-panel panel" aria-labelledby="hearthstone-events">
      {!artFailed && <a className="season-art" href={seasonArtwork.source}>
        <img src={seasonArtwork.image} alt="Reign of the Black Empire, ilustrace Blizzard Entertainment" referrerPolicy="no-referrer" onError={() => setArtFailed(true)} />
      </a>}
      <div className="hearthstone-body">
        <p className="dashboard-kicker">{isArchivedSeason(now) ? 'Archiv sezóny' : 'Hearthstone'}</p>
        <h2 id="hearthstone-events">Reign of the Black Empire</h2>
        <p className="season-note">Harmonogram Blizzard 37.2 · pacifické datum · ověřeno 10. 12. 2026</p>
        {!artFailed && <p className="season-note"><a href={seasonArtwork.source}>Výzdoba © Blizzard Entertainment</a></p>}
        <div className="featured-card" aria-live="polite">
          {featured.data ? <CardDetails card={featured.data} updatedAt={featured.dataUpdatedAt} />
            : featured.isPending ? <p>Načítám data karty…</p> : <p>Data karty jsou nedostupná.</p>}
          <button type="button" className="quiet-button" disabled={featured.isFetching} onClick={() => featured.refetch()}>
            {featured.isFetching ? 'Obnovuji…' : 'Obnovit kartu'}
          </button>
        </div>
        <details className="event-details">
          <summary>Události Hearthstone</summary>
          <ul className="season-events">
            {blackEmpire.events.map((event) => (
              <li key={event.title}>
                <div>
                  <a href={event.source}>{event.title}</a>
                  <small>
                    <time dateTime={event.startsOn}>{event.startsOn}</time>
                    {event.endsOn && <> – <time dateTime={event.endsOn}>{event.endsOn}</time></>}
                  </small>
                </div>
                <span>{eventStatus[getEventStatus(event, now)]}</span>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </aside>
  );
}
