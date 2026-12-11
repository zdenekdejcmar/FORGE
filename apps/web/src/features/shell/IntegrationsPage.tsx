import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { ActionButton, ActionLink, Icon } from './ui';

const integrations = [
  { title: 'YouTube', state: 'NOT CONFIGURED', text: 'Rockstar ukládá analytiku zadanou ručně. V této verzi chybí OAuth, tokenové úložiště i cesta pro načítání dat.', url: 'https://developers.google.com/youtube/analytics/reference/reports/query', link: 'Dokumentace YouTube Analytics' },
  { title: 'Instagram', state: 'PLANNED', text: 'Připojení profesionálního profilu a import metrik patří do dalšího sprintu.', url: 'https://developers.facebook.com/docs/instagram-platform/', link: 'Dokumentace Instagram Platform' },
  { title: 'Discord · Asiru Army', state: 'PLANNED', text: 'Komunitní integrace Asiru Army je plánovaná.', url: 'https://discord.com/developers/docs/intro', link: 'Dokumentace Discordu' },
  { title: 'GitHub', state: 'DISCONNECTED', text: 'Tato instalace odpovídá lokálnímu release obsidian-ui-2026-12-11. Synchronizace čeká na ověřený soukromý remote.', url: 'https://github.com/zdenekdejcmar/FORGE', link: 'Výchozí repozitář' },
] as const;

export default function IntegrationsPage() {
  const { token } = useAuth();
  const card = useQuery({ queryKey: ['hearthstone-featured-card'], queryFn: () => api.getHearthstoneCard(token!), enabled: !!token, retry: false });
  const result = card.data;
  const diagnostic = result && 'diagnostic' in result ? result.diagnostic : undefined;
  const state = card.isError || result?.status === 'stale' ? 'ERROR'
    : result?.source === 'blizzard' ? 'CONNECTED'
    : diagnostic?.reason === 'missing_configuration' ? 'NOT CONFIGURED' : result ? 'ERROR' : null;
  const fetchedAt = result && 'fetchedAt' in result ? result.fetchedAt : null;
  return <main className="page-shell obs-page">
    <header className="obs-page-title"><h1>Integrace</h1><p>Connected Realms</p></header>
    <div className="obs-page-grid">
      <article className="panel obs-integration-card">
        <span className="obs-integration-mark"><Icon name="integrations" size={24} /></span>
        <h2>Blizzard · Hearthstone</h2>
        {state ? <span className="obs-status" data-state={state}>{state}</span> : <p role="status">Ověřuji stav…</p>}
        <p>Server načítá kartu sezóny, která se zobrazuje na dashboardu.</p>
        <p>Cache · {result?.status === 'fresh' ? 'Čerstvá data' : result?.status === 'cached' ? 'Platná cache' : result?.status === 'stale' ? 'Poslední data z cache' : result?.status === 'fallback' ? 'Záložní katalog' : 'Stav není dostupný'}</p>
        {fetchedAt && <p>Poslední úspěch · <time dateTime={fetchedAt}>{new Date(fetchedAt).toLocaleString('cs-CZ')}</time></p>}
        {diagnostic && diagnostic.reason !== 'missing_configuration' && <p>Načtení se nezdařilo. {diagnostic.httpStatus ? `HTTP ${diagnostic.httpStatus}.` : 'Zkontroluj spojení se službou.'}</p>}
        <ActionButton onClick={() => void card.refetch()} disabled={card.isFetching}>{card.isFetching ? 'Obnovuji…' : 'Obnovit data'}</ActionButton>
        <a href="https://develop.battle.net/documentation/hearthstone/game-data-apis">Dokumentace Battle.net</a>
        <details><summary>Nastavení připojení</summary><p>Osobní Blizzard klient se nastavuje na serveru v ignorovaném souboru <code>apps/api/.env</code>. Po změně restartuj API. Sezónní výzdobu lze ovládat v nastavení kampaně.</p><ActionLink to="/settings">Nastavení kampaně</ActionLink></details>
      </article>
      {integrations.map(({title,state: status,text,url,link}) => <article className="panel obs-integration-card" key={title}>
        <span className="obs-integration-mark"><Icon name={title === 'GitHub' ? 'settings' : 'integrations'} size={24}/></span>
        <h2>{title}</h2><span className="obs-status" data-state={status}>{status}</span><p>{text}</p>
        {title === 'YouTube' && <ActionLink to="/realms/rockstar">Ruční analytika Rockstar</ActionLink>}<a href={url}>{link}</a>
      </article>)}
    </div>
  </main>;
}
