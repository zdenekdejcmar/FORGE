import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import type { ConnectionView } from '@forge/domain';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { usePrivacyMode } from '../journal/ForgeTools';
import { connectionInfo, connectionPresentation, connectionQuery, connectionStatus, MetricList } from '../living/ConnectedRealms';
import { ActionButton, ActionLink, Icon } from './ui';
import WowIntegration from './WowIntegration';

function ProviderCard({ connection, token }: { connection: ConnectionView; token: string }) {
  const { provider, status, accountName, accountId, lastSync, lastSyncAttempt, snapshots, authorization } = connection;
  const serverToken = authorization === 'server-token';
  const info = connectionInfo[provider];
  const client = useQueryClient();
  const { hash } = useLocation();
  const [lastTest, setLastTest] = useState<{ status: ConnectionView['status']; at: string }>();
  const latest = snapshots[0]?.data;
  const presentation = connectionPresentation(connection);
  const action = useMutation({
    mutationFn: async (operation: 'authorize' | 'test' | 'sync' | 'disconnect') => {
      if (operation === 'authorize') {
        window.location.assign((await api.authorizeConnection(token, provider)).url);
        return;
      }
      return api.connectionOperation(token, provider, operation);
    },
    onSuccess: (updated, operation) => {
      if (operation === 'test' && updated) setLastTest({status: updated.status, at: new Date().toISOString()});
      if (operation === 'disconnect') setLastTest(undefined);
      if (updated) client.setQueryData<ConnectionView[]>(connectionQuery(token).queryKey,
        (previous) => previous?.map((row) => row.provider === provider ? updated : row));
    },
  });
  const [guideOpen, setGuideOpen] = useState(false);
  useEffect(() => {
    if (hash === '#' + provider) document.getElementById(provider)?.focus();
    setGuideOpen(hash === '#' + provider && status === 'NOT_CONFIGURED');
  }, [hash, provider, status]);
  const configured = status !== 'NOT_CONFIGURED';
  return <article className="panel obs-integration-card" id={provider} tabIndex={-1} aria-labelledby={provider + '-title'}>
    <h2 id={provider + '-title'}>{info.name}</h2>
    <span className="obs-status" data-state={action.isPending && action.variables === 'sync' ? 'SYNCING' : presentation.code}>
      {action.isPending && action.variables === 'sync' ? 'Synchronizuji…' : presentation.label}
    </span>
    {presentation.code !== 'CONNECTED' && presentation.code !== 'READY_TO_AUTHORIZE' && <p>{connectionStatus[status]}</p>}
    {accountName && <p>Účet · {accountName}</p>}
    {provider === 'youtube' && <p>Slot · Rockstar Arc EN</p>}
    {provider.startsWith('youtube') && accountId && <p>Kanál · <code>{accountId}</code></p>}
    {lastSync && <p>Poslední úspěšná synchronizace · <time dateTime={lastSync}>{new Date(lastSync).toLocaleString('cs-CZ')}</time></p>}
    {lastSyncAttempt && <p>Poslední pokus o synchronizaci · <time dateTime={lastSyncAttempt}>{new Date(lastSyncAttempt).toLocaleString('cs-CZ')}</time></p>}
    {lastSync && <p>Stáří statistik · {latest
      ? Date.now() - Date.parse(lastSync) >= 86400000 ? 'Více než 24 hodin' : 'Méně než 24 hodin'
      : 'Snímky už nejsou v historii'}</p>}
    <p>Zdroj dat · {serverToken ? 'Meta Graph API · Instagram' : info.source}</p><p>Oprávnění · <code>{serverToken ? 'instagram_basic, instagram_manage_insights' : info.scope}</code></p>
    {lastTest && <p role="status">Poslední test · {connectionStatus[lastTest.status]} <time dateTime={lastTest.at}>{new Date(lastTest.at).toLocaleString('cs-CZ')}</time></p>}
    {latest && <><MetricList values={latest.metrics}/><p>Uložené dny · {snapshots.length}. <ActionLink to="/realms/rockstar">Přehled metrik</ActionLink></p></>}
    <div className="obs-progress-links">
      {configured && provider !== 'discord' && !serverToken && !['CONNECTED','CONNECTED_WITH_WARNINGS','TEMPORARILY_UNAVAILABLE'].includes(presentation.code) &&
        <ActionButton primary disabled={action.isPending} onClick={() => action.mutate('authorize')}>Autorizovat</ActionButton>}
      {configured && <><ActionButton disabled={action.isPending} onClick={() => action.mutate('test')}>Otestovat spojení</ActionButton>
        <ActionButton disabled={action.isPending} onClick={() => action.mutate('sync')}>Synchronizovat</ActionButton></>}
      {(accountName || !['NOT_CONFIGURED','DISCONNECTED'].includes(status)) && <ActionButton disabled={action.isPending} onClick={() => {
        if (window.confirm('Odpojit službu a odstranit uložené snímky v této instalaci?')) action.mutate('disconnect');
      }}>Odpojit</ActionButton>}
    </div>
    {action.isPending && <p role="status">Zpracovávám požadavek…</p>}
    {action.isError && <p role="alert">{action.error.message}</p>}
    {action.isSuccess && action.data && action.variables !== 'test' && <p role="status">{connectionStatus[action.data.status]}</p>}
    <details open={guideOpen} onToggle={(event) => setGuideOpen(event.currentTarget.open)}><summary>Průvodce nastavením</summary>
      <p>Konfigurace serveru používá <code>FORGE_CONNECTED_OWNER_EMAIL</code>{provider !== 'discord' && !serverToken && <>. OAuth používá také <code>FORGE_CONNECTED_WEB_ORIGIN</code> a <code>FORGE_INTEGRATION_KEY</code></>}.</p>
      {serverToken ? <p>Serverový token vlož přes místní dialog. Po restartu API spusť test spojení a synchronizaci.</p> :
        <ol className="living-list" role="list">{info.setup.map((step, index) => <li key={step}><strong>Krok {index + 1}.</strong> <span>{step}</span></li>)}</ol>}
    </details>
    <a href={info.portal} rel="noreferrer">Oficiální portál pro vývojáře</a>
  </article>;
}

export default function IntegrationsPage() {
  const { token,user } = useAuth();
  const privacy = usePrivacyMode();
  const connected = useQuery(connectionQuery(privacy ? null : token));
  const card = useQuery({ queryKey: ['hearthstone-featured-card'], queryFn: () => api.getHearthstoneCard(token!), enabled: !!token, retry: false });
  const refresh = useMutation({
    mutationFn: () => api.refreshHearthstoneCard(token!),
    onSuccess: (data) => client.setQueryData(['hearthstone-featured-card'], data),
  });
  const client = useQueryClient();
  const result = card.data;
  const diagnostic = result && 'diagnostic' in result ? result.diagnostic : undefined;
  const state = diagnostic?.reason === 'missing_configuration' ? 'NOT_CONFIGURED'
    : diagnostic?.reason === 'rate_limited' ? 'RATE_LIMITED'
    : diagnostic?.httpStatus === 401 ? 'TOKEN_EXPIRED'
    : diagnostic?.httpStatus === 403 ? 'INSUFFICIENT_PERMISSIONS'
    : card.isError || result?.status === 'stale' ? 'ERROR'
    : result?.source === 'blizzard' ? 'CONNECTED' : result ? 'ERROR' : null;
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
        {result && <p>Sezónní karta · <a href={result.sourceUrl} rel="noreferrer">{result.name}</a></p>}
        <div className="obs-progress-links">
          <ActionButton onClick={() => void card.refetch()} disabled={card.isFetching || refresh.isPending}>Ověřit stav cache</ActionButton>
          <ActionButton onClick={() => refresh.mutate()} disabled={card.isFetching || refresh.isPending}>Synchronizovat</ActionButton>
        </div>
        {refresh.isPending && <p role="status">Synchronizuji…</p>}
        {refresh.isError && <p role="alert">{refresh.error.message}</p>}
        {refresh.isSuccess && <p role="status">{refresh.data.source === 'blizzard' && refresh.data.status === 'fresh' ? 'Karta synchronizována.' : 'Použita dostupná cache nebo katalog.'}</p>}
        <a href="https://develop.battle.net/access/clients">Portál Battle.net</a>
        <details><summary>Průvodce nastavením</summary><p>Klient Battle.net používá Client Credentials. Nastav <code>BLIZZARD_CLIENT_ID</code> a <code>BLIZZARD_CLIENT_SECRET</code> v ignorovaném <code>apps/api/.env</code> a restartuj API. Pro odpojení této instalace odeber credentials a znovu spusť API.</p><ActionLink to="/settings">Nastavení sezónní výzdoby</ActionLink></details>
      </article>
      {privacy && <p role="status">Připojené účty jsou v režimu soukromí skryté.</p>}
      {!privacy && connected.isPending && <p role="status">Načítám připojení…</p>}
      {connected.isError && <p role="alert">Připojení se nepodařilo načíst. <ActionButton onClick={() => void connected.refetch()}>Načíst znovu</ActionButton></p>}
      {token && user && <WowIntegration key={user.id} owner={user.id} token={token} privacy={privacy}/>}
      {!privacy && token && connected.data?.map((row) => <ProviderCard key={row.provider} connection={row} token={token} />)}
    </div>
  </main>;
}
