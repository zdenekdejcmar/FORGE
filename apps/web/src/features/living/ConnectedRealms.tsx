import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isYouTubeSlot, type ConnectedProvider, type ConnectionStatus, type ConnectionView, type Metric } from '@forge/domain';
import { api } from '../../lib/api';
import { ActionButton, ActionLink, SectionHeading } from '../shell/ui';
import { usePrivacyMode } from '../journal/ForgeTools';

export const connectionInfo = {
  youtube: {
    name: 'YouTube',
    portal: 'https://console.cloud.google.com/apis/credentials',
    scope: 'youtube.readonly, yt-analytics.readonly',
    source: 'YouTube Data API v3 a YouTube Analytics API v2',
    setup: [
      'V Google Cloud povol YouTube Data API v3 a YouTube Analytics API. Nastav obrazovku souhlasu a přidej svůj Google účet mezi testovací uživatele, pokud aplikace běží v režimu Testing.',
      'Vytvoř OAuth klienta typu Web application. Jako Authorized redirect URI zaregistruj adresu API končící /connected-realms/youtube/callback, shodnou s FORGE_YOUTUBE_REDIRECT_URI.',
      'Na serveru nastav FORGE_YOUTUBE_CLIENT_ID a FORGE_YOUTUBE_CLIENT_SECRET. Po restartu API klikni na Autorizovat a vyber kanál ASIRU — Rockstar Arc. Potom spusť synchronizaci.',
    ],
  },
  'youtube-cz': {
    name:'YouTube CZ',
    portal:'https://console.cloud.google.com/apis/credentials',
    scope:'youtube.readonly, yt-analytics.readonly',
    source:'YouTube Data API v3 a YouTube Analytics API v2',
    setup:[
      'V témže OAuth klientovi zaregistruj druhou návratovou adresu /connected-realms/youtube-cz/callback.',
      'Nastav FORGE_YOUTUBE_CZ_REDIRECT_URI a volitelně FORGE_YOUTUBE_CZ_CHANNEL_ID. Po restartu klikni na Autorizovat a vyber český kanál asiruofficial.',
      'Spusť test a synchronizaci. Ověř v kartě název a ID kanálu.',
    ],
  },
  instagram: {
    name: 'Instagram',
    portal: 'https://developers.facebook.com/apps/',
    scope: 'instagram_business_basic, instagram_business_manage_insights',
    source: 'Instagram API s Instagram Login',
    setup: [
      'V Meta App Dashboard přidej Instagram a zvol API setup with Instagram login. Přidej profesionální účet asiru_official. Pokud Meta vyžádá roli testera, přijmi pozvánku v Instagramu.',
      'V Business login settings zaregistruj HTTPS callback končící /connected-realms/instagram/callback. Použij stejnou adresu v FORGE_INSTAGRAM_REDIRECT_URI.',
      'Na serveru nastav FORGE_INSTAGRAM_APP_ID, FORGE_INSTAGRAM_APP_SECRET a FORGE_INSTAGRAM_API_VERSION podle verze v portálu. Po restartu API autorizuj profil a spusť synchronizaci.',
    ],
  },
  discord: {
    name: 'Discord · Asiru Army',
    portal: 'https://discord.com/developers/applications',
    scope: 'bot, Guild Install, oprávnění 0',
    source: 'Discord API v10 · Get Guild',
    setup: [
      'V Discord Developer Portal vytvoř bot aplikaci. V Installation povol Guild Install se scope bot a bez přidaných oprávnění. Privileged Gateway Intents nech vypnuté.',
      'Přes instalační odkaz přidej bota na Asiru Army. Na serveru nastav FORGE_DISCORD_GUILD_ID=838871869989322762 a FORGE_DISCORD_BOT_TOKEN.',
      'Restartuj API, otestuj spojení a synchronizuj. Pro odstranění bota ze serveru použij nastavení Discordu.',
    ],
  },
} satisfies Record<ConnectedProvider, { name: string; portal: string; scope: string; source: string; setup: string[] }>;

export const connectionStatus: Record<ConnectionStatus, string> = {
  CONNECTED: 'Připojeno',
  DISCONNECTED: 'Odpojeno · pokračuj podle průvodce.',
  NOT_CONFIGURED: 'Chybí nastavení serveru · otevři průvodce.',
  AUTHORIZATION_REQUIRED: 'Čeká na autorizaci · spusť přihlášení znovu.',
  TOKEN_EXPIRED: 'Platnost přístupu vypršela · obnov autorizaci nebo konfiguraci bota.',
  INSUFFICIENT_PERMISSIONS: 'Chybí oprávnění k části dat · zkontroluj účet, instalaci a scopes.',
  RATE_LIMITED: 'Služba omezila počet požadavků · zkus to později.',
  CHANNEL_MISMATCH:'Google vrátil jiný nebo nejednoznačný kanál. Vyber správný kanál v autorizaci a zkontroluj nastavené ID.',
  CHANNEL_ALREADY_CONNECTED:'Tento kanál už používá druhý slot YouTube. Autorizuj jiný kanál.',
  ERROR: 'Služba data neposkytla · zkus test spojení nebo projdi nastavení.',
};

export const connectionQuery = (token: string | null) => ({
  queryKey: ['connected-realms', token],
  queryFn: () => api.connections(token!),
  retry: false,
  enabled: !!token,
});

function MetricList({ values }: { values: Metric[] }) {
  return values.length ? <dl className="obs-source-metrics">{values.map(({name,value,unit}) =>
    <div key={name}><dt>{name}</dt><dd>{value.toLocaleString('cs-CZ')}{unit && ' ' + unit}</dd></div>)}</dl>
    : <p className="obs-empty">Služba neposkytla hodnoty.</p>;
}

function SnapshotTrends({ snapshots }: { snapshots: ConnectionView['snapshots'] }) {
  const labels = [...new Set(snapshots.flatMap(({data}) => data.metrics.map(({name}) => name)))];
  return <details><summary>Vývoj metrik v čase (UTC)</summary>
    {labels.map((name) => {
      const points = [...snapshots].reverse().flatMap(({day,data}) => {
        const metric = data.metrics.find((item) => item.name === name);
        return metric ? [{day,value:metric.value}] : [];
      });
      if (points.length < 2) return null;
      const max = Math.max(1,...points.map(({value}) => value));
      return <figure className="rockstar-trend" key={name}>
        <figcaption>{name} · {points[0].day} až {points.at(-1)?.day}</figcaption>
        <ol>{points.map(({day,value}) => <li key={day}><time dateTime={day}>{day}</time>
          <meter min={0} max={max} value={value} aria-label={name + ' ' + day}/><strong>{value.toLocaleString('cs-CZ')}</strong></li>)}</ol>
      </figure>;
    })}
  </details>;
}

export function RockstarConnections({ token }: { token: string }) {
  const privacy = usePrivacyMode();
  const connections = useQuery(connectionQuery(privacy ? null : token));
  const client = useQueryClient();
  const sync = useMutation({
    mutationFn:(provider:ConnectedProvider) => api.connectionOperation(token,provider,'sync'),
    onSuccess:(updated) => client.setQueryData<ConnectionView[]>(connectionQuery(token).queryKey,
      (current) => current?.map((row) => row.provider === updated.provider ? updated : row)),
  });
  return <section className="panel" aria-label="Rockstar Command Center">
    <SectionHeading title="Rockstar Command Center"><ActionLink to="/integrations">Spravovat připojení</ActionLink></SectionHeading>
    {privacy && <p>Připojené účty a jejich metriky jsou v režimu soukromí skryté.</p>}
    {!privacy && connections.isPending && <p role="status">Načítám připojené účty…</p>}
    {connections.isError && <p role="alert">Data integrací se nepodařilo načíst. <ActionButton onClick={() => void connections.refetch()}>Načíst znovu</ActionButton></p>}
    <div className="obs-page-grid">
      {!privacy && connections.data?.map(({provider,status,accountName,lastSync,snapshots}) => {
        const info = connectionInfo[provider];
        const latest = snapshots[0]?.data;
        return <article className="obs-stat-tile" key={provider}>
          <h3>{info.name}</h3>
          <p>{accountName || connectionStatus[status]}</p>
          {status !== 'NOT_CONFIGURED' && status !== 'DISCONNECTED' && <ActionButton disabled={sync.isPending} onClick={() => sync.mutate(provider)}>
            {sync.isPending && sync.variables === provider ? 'Synchronizuji…' : 'Obnovit metriky'}
          </ActionButton>}
          {sync.isError && sync.variables === provider && <p role="alert">{sync.error.message}</p>}
          {accountName && status !== 'CONNECTED' && <p>{connectionStatus[status]}</p>}
          {latest && lastSync ? <>
            {latest.icon && <img className="obs-provider-icon" src={latest.icon} alt="" referrerPolicy="no-referrer" />}
            <p>{info.source} · stav při synchronizaci <time dateTime={lastSync}>{new Date(lastSync).toLocaleString('cs-CZ')}</time></p>
            <MetricList values={latest.metrics} />
            {latest.report && <><h4>Výkon kanálu</h4><p>Období požadavku {latest.report.from} až {latest.report.to}</p>
              <MetricList values={latest.report.metrics} /></>}
            {!!latest.items?.length && <details><summary>Výkon obsahu při poslední synchronizaci</summary>
              <ul className="living-list">{latest.items.map((item) => <li key={item.id}>
                {item.url ? <a href={item.url} rel="noreferrer">{item.title}</a> : <strong>{item.title}</strong>}
                {item.publishedAt && <time dateTime={item.publishedAt}>{new Date(item.publishedAt).toLocaleDateString('cs-CZ')}</time>}
                <MetricList values={item.metrics} />
                {item.retention && <details><summary>Retence YouTube Analytics</summary>
                  <p>Období požadavku {item.retention.from} až {item.retention.to}</p>
                  <MetricList values={item.retention.segments.map(({position,watchRatio}) => ({
                    name: 'V ' + (position * 100) + ' % délky videa', value: Math.round(watchRatio * 1000) / 10, unit: '%',
                  }))} />
                </details>}
                {isYouTubeSlot(provider) && <ActionLink to={'/realms/rockstar?new=content&video=' + encodeURIComponent(item.id) + '#zaznam'}>Připojit k obsahovému projektu</ActionLink>}
              </li>)}</ul>
            </details>}
            {snapshots.length > 1 && <SnapshotTrends snapshots={snapshots}/>}
          </> : <ActionLink to={'/integrations#' + provider}>Průvodce · {info.name}</ActionLink>}
        </article>;
      })}
    </div>
    <div className="obs-progress-links">
      <ActionLink to="/realms/rockstar?new=analytics#zaznam">Ruční analytika</ActionLink>
      <ActionLink to="/realms/rockstar?new=content#zaznam">Obsahový projekt</ActionLink>
      <ActionLink to="/realms/rockstar?new=idea#zaznam">Námět</ActionLink>
      <ActionLink to="/quests">Obsahové questy</ActionLink>
    </div>
  </section>;
}
