import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { isYouTubeSlot, type ConnectedProvider, type ConnectionStatus, type ConnectionView, type Metric, type YouTubePeriod } from '@forge/domain';
import { api } from '../../lib/api';
import { ActionButton, ActionLink, SectionHeading } from '../shell/ui';
import { usePrivacyMode } from '../journal/ForgeTools';
import './rockstar-empire.css';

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

export function connectionPresentation({provider,status,snapshots,authorization}: ConnectionView) {
  if (status === 'DISCONNECTED') return {code:'READY_TO_AUTHORIZE', label:provider === 'discord' || authorization === 'server-token' ? 'Připraveno k ověření' : 'Připraveno k autorizaci'};
  if (status === 'TOKEN_EXPIRED') return {code:'AUTHORIZATION_EXPIRED', label:'Autorizace vypršela'};
  if (status === 'RATE_LIMITED') return {code:'TEMPORARILY_UNAVAILABLE', label:'Dočasně nedostupné'};
  if (status !== 'CONNECTED' && snapshots[0]?.data.advisory === status) return {code:'CONNECTED_WITH_WARNINGS', label:'Připojeno s upozorněním'};
  if (status === 'CONNECTED') return {code:status,label:'Připojeno'};
  if (status === 'NOT_CONFIGURED') return {code:status,label:'Vyžaduje nastavení'};
  if (status === 'AUTHORIZATION_REQUIRED') return {code:status,label:'Čeká na autorizaci'};
  return {code:'ERROR',label:'Vyžaduje kontrolu'};
}

export function MetricList({ values }: { values: Metric[] }) {
  return values.length ? <dl className="obs-source-metrics">{values.map(({name,value,unit}) =>
    <div key={name}><dt>{name === 'Videa' ? 'Veřejná videa' : name}</dt><dd>{value.toLocaleString('cs-CZ')}{unit && ' ' + unit}</dd></div>)}</dl>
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
      const current = points.at(-1)!;
      const previous = points.at(-2)!;
      const delta = Number((current.value - previous.value).toFixed(2));
      return <figure className="rockstar-trend" key={name}>
        <figcaption>{name} · {points[0].day} až {current.day}</figcaption>
        <p>Změna od {previous.day}: <strong>{delta.toLocaleString('cs-CZ', {signDisplay:'exceptZero'})}</strong></p>
        <ol>{points.map(({day,value}) => <li key={day}><time dateTime={day}>{day}</time>
          <meter min={0} max={max} value={value} aria-label={name + ' ' + day}/><strong>{value.toLocaleString('cs-CZ')}</strong></li>)}</ol>
      </figure>;
    })}
  </details>;
}

function ProviderImage({ src, thumbnail = false }: { src: string; thumbnail?: boolean }) {
  const [unavailable, setUnavailable] = useState(false);
  if (unavailable) return <p className="obs-empty">{thumbnail ? 'Náhled je nedostupný.' : 'Profilová fotografie je nedostupná.'}</p>;
  return <img className={thumbnail ? 'rockstar-thumbnail' : 'obs-provider-icon'} src={src} alt=""
    loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setUnavailable(true)}/>;
}

function LiveMetrics({ token, provider, accountId, latestSync }: {
  token: string; provider: ConnectedProvider; accountId: string; latestSync: string;
}) {
  const live = useMutation({mutationFn:() => api.liveConnectionMetrics(token, provider)});
  const recent = live.data?.accountId === accountId && live.data.checkedAt >= latestSync ? live.data : undefined;
  return <div className="rockstar-live">
    <ActionButton disabled={live.isPending} onClick={() => live.mutate()}>
      {live.isPending ? 'Načítám živé údaje…' : 'Načíst živé údaje'}
    </ActionButton>
    {live.isError && <p role="alert">{live.error.message}</p>}
    {recent && <section aria-label="Živé údaje">
      <h4>Živé údaje <time dateTime={recent.checkedAt}>{new Date(recent.checkedAt).toLocaleString('cs-CZ')}</time></h4>
      <p>Načteno ze služby pro tento náhled.</p>
      {recent.advisory && <p>{connectionStatus[recent.advisory]}</p>}
      <MetricList values={recent.metrics}/>
    </section>}
  </div>;
}

const instagramKindLabel = {post:'Příspěvek', carousel:'Karusel', reel:'Reel', video:'Video'};
const instagramMetricNames = ['Lajky','Komentáře','Dosah','Zhlédnutí','Uložení','Sdílení'];

export function RockstarConnections({ token }: { token: string }) {
  const privacy = usePrivacyMode();
  const [channel, setChannel] = useState<'all' | 'youtube' | 'youtube-cz'>('all');
  const [period, setPeriod] = useState<YouTubePeriod>(30);
  const [videoOrder, setVideoOrder] = useState<'recent' | 'views'>('recent');
  const connections = useQuery(connectionQuery(privacy ? null : token));
  const client = useQueryClient();
  const sync = useMutation({
    mutationFn:(provider:ConnectedProvider) => api.connectionOperation(token,provider,'sync'),
    onSuccess:(updated) => client.setQueryData<ConnectionView[]>(connectionQuery(token).queryKey,
      (current) => current?.map((row) => row.provider === updated.provider ? updated : row)),
  });
  const youtube = connections.data?.filter(({provider}) => isYouTubeSlot(provider)) ?? [];
  const totals = youtube.length === 2 ? ['Odběratelé','Videa','Zhlédnutí kanálu'].flatMap((name) => {
    const values = youtube.map(({snapshots}) => snapshots[0]?.data.metrics.find((metric) => metric.name === name)?.value);
    return values[0] !== undefined && values[1] !== undefined ? [{name,value:values[0]+values[1]}] : [];
  }) : [];
  return <section className="panel rockstar-empire" aria-label="Rockstar Command Center">
    <div className="rockstar-heading">
      <SectionHeading title="Rockstar Command Center"><ActionLink to="/integrations">Spravovat připojení</ActionLink></SectionHeading>
    </div>
    {privacy && <p>Připojené účty a jejich metriky jsou v režimu soukromí skryté.</p>}
    {!privacy && connections.isPending && <p role="status">Načítám připojené účty…</p>}
    {connections.isError && <p role="alert">Data integrací se nepodařilo načíst. <ActionButton onClick={() => void connections.refetch()}>Načíst znovu</ActionButton></p>}
    {!privacy && youtube.length > 0 && <div className="obs-progress-links" role="group" aria-label="Zobrazené kanály YouTube">
      <ActionButton aria-pressed={channel === 'all'} onClick={() => setChannel('all')}>Společný přehled</ActionButton>
      <ActionButton aria-pressed={channel === 'youtube'} onClick={() => setChannel('youtube')}>ASIRU EN</ActionButton>
      <ActionButton aria-pressed={channel === 'youtube-cz'} onClick={() => setChannel('youtube-cz')}>ASIRU CZ</ActionButton>
      <label>Období analytiky <select value={period} onChange={(event) => setPeriod(Number(event.target.value) as YouTubePeriod)}>
        {([7,30,90] as const).map((days) => <option key={days} value={days}>{days} dní</option>)}
      </select></label>
      <label>Řazení načtených videí <select value={videoOrder} onChange={(event) => setVideoOrder(event.target.value === 'views' ? 'views' : 'recent')}>
        <option value="recent">Nejnovější</option><option value="views">Nejsledovanější z načtených</option>
      </select></label>
    </div>}
    {!privacy && channel === 'all' && totals.length > 0 && <section aria-label="Součty obou kanálů">
      <h3>Součty obou kanálů</h3><p>Součet z jejich posledních snímků. Odběratelé se mohou překrývat.</p><MetricList values={totals}/>
    </section>}
    <div className="obs-page-grid">
      {!privacy && connections.data?.filter(({provider}) => channel === 'all' || provider === channel).map((connection) => {
        const {provider,status,accountName,accountId,lastSync,snapshots,authorization} = connection;
        const info = connectionInfo[provider];
        const latest = snapshots[0]?.data;
        const stale = lastSync ? Date.now() - Date.parse(lastSync) >= 86400000 : false;
        const discordPeak = provider === 'discord' ? snapshots.slice().reverse().reduce<{day:string; value:number} | undefined>((peak, snapshot) => {
          const value = snapshot.data.metrics.find((metric) => metric.name === 'Členové přibližně')?.value;
          return value !== undefined && (!peak || value > peak.value) ? {day:snapshot.day,value} : peak;
        }, undefined) : undefined;
        const periodReport = latest?.periods?.[period];
        const current = periodReport?.current ?? (period === 30 ? latest?.report : undefined);
        const previous = periodReport?.previous;
        const changes = current && previous ? current.metrics.flatMap((metric) => {
          const comparing = previous.metrics.find(({name,unit}) => name === metric.name && unit === metric.unit);
          return comparing ? [{...metric,value:Number((metric.value-comparing.value).toFixed(2)),unit:metric.unit === '%' ? 'p. b.' : metric.unit}] : [];
        }) : [];
        const items = latest?.items?.slice().sort((first,second)=>{
          if (videoOrder === 'recent') return (second.publishedAt ?? '').localeCompare(first.publishedAt ?? '');
          const views = (item:typeof first) => item.metrics.find(({name})=>name==='Zhlédnutí')?.value ?? -1;
          return views(second)-views(first);
        });
        return <article className="obs-stat-tile rockstar-provider" key={provider} data-provider={provider}>
          <div className="rockstar-identity">
            {latest?.icon && <ProviderImage key={latest.icon} src={latest.icon}/>}
            <div><h3>{info.name}</h3>
              {accountName && <p>{accountName}</p>}</div>
          </div>
          {accountId && isYouTubeSlot(provider) && <p>Kanál · <code>{accountId}</code></p>}
          <p>{connectionPresentation(connection).label}</p>
          {status !== 'NOT_CONFIGURED' && status !== 'DISCONNECTED' && <ActionButton disabled={sync.isPending} onClick={() => sync.mutate(provider)}>
            {sync.isPending && sync.variables === provider ? 'Synchronizuji…' : 'Obnovit metriky'}
          </ActionButton>}
          {sync.isError && sync.variables === provider && <p role="alert">{sync.error.message}</p>}
          {accountName && status !== 'CONNECTED' && <p>{connectionStatus[status]}</p>}
          {latest && lastSync ? <>
            {provider === 'instagram' && !latest.icon && <p className="obs-empty">Profilová fotografie v tomto snímku chybí.</p>}
            <h4>Poslední uložený snímek</h4>
            <p>{authorization === 'server-token' ? 'Meta Graph API · Instagram' : info.source} · synchronizováno <time dateTime={lastSync}>{new Date(lastSync).toLocaleString('cs-CZ')}</time></p>
            {stale && <p className="rockstar-stale">Uložená data jsou starší než 24 hodin.</p>}
            <MetricList values={latest.metrics} />
            {accountId && status !== 'NOT_CONFIGURED' && <LiveMetrics key={provider + accountId}
              token={token} provider={provider} accountId={accountId} latestSync={lastSync}/>}
            {discordPeak && snapshots.length > 1 && <p>Vrchol v uložených snímcích · přibližně <strong>{discordPeak.value.toLocaleString('cs-CZ')}</strong> členů · <time dateTime={discordPeak.day}>{discordPeak.day}</time> UTC</p>}
            {current && <><h4>Výkon kanálu</h4><p>Období požadavku {current.from} až {current.to}</p>
              <MetricList values={current.metrics} />
              {previous && changes.length > 0 && <details><summary>Změna oproti období {previous.from} až {previous.to}</summary><MetricList values={changes}/></details>}
            </>}
            {isYouTubeSlot(provider) && !current && <p>Analytika za {period} dní je nedostupná. Přehled se aktualizuje po úspěšné synchronizaci.</p>}
            {!!items?.length && <details><summary>Výkon obsahu při poslední synchronizaci</summary>
              <ul className="living-list rockstar-gallery">{items.map((item) => <li key={item.id}>
                {item.thumbnail && <ProviderImage key={item.thumbnail} src={item.thumbnail} thumbnail/>}
                {item.instagramKind && <p>{instagramKindLabel[item.instagramKind]}</p>}
                {item.url ? <a href={item.url} rel="noreferrer">{item.title}</a> : <strong>{item.title}</strong>}
                {item.publishedAt && <time dateTime={item.publishedAt}>{new Date(item.publishedAt).toLocaleDateString('cs-CZ')}</time>}
                {item.caption && item.caption !== item.title && <details><summary>Celý popisek</summary><p>{item.caption}</p></details>}
                <MetricList values={item.metrics} />
                {provider === 'instagram' && <MissingInstagramMetrics values={item.metrics}/>}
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

function MissingInstagramMetrics({values}: { values: Metric[] }) {
  const missing = instagramMetricNames.filter((name) => !values.some((metric) => metric.name === name));
  return missing.length ? <p className="obs-empty">Nedostupné v tomto snímku · {missing.join(', ')}</p> : null;
}
