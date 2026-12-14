import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { chronicleKinds, chroniclePeriods, liftNames, type ChronicleEvent, type ChronicleKind, type ChroniclePeriod, type Lift } from '@forge/domain';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { displayDate, kilograms } from '../living/WarriorPage';
import { usePrivacyMode } from './ForgeTools';
import PrivateJournal from './PrivateJournal';
import { useEras } from '../shell/EraEditor';
import { Icon } from '../shell/ui';

const labels: Record<ChronicleKind, string> = {
  quest: 'Quest', xp: 'XP', record: 'Silový rekord', opponent: 'Protivník', checkin: 'Check-in', era:'Éra',
  career: 'Profesní milník', milestone: 'Osobní milník',
};
const details: Record<string, string> = {
  ACTIVE: 'Aktivní', COMPLETED: 'Dokončený', ABANDONED: 'Opuštěný', DRAFT: 'Koncept',
  QUEST_COMPLETION: 'Dokončení questu', ATTRIBUTE: 'Atribut', DAILY_CHECKIN: 'Denní check-in',
  REBIRTH: 'Zrození', MOMENTUM: 'Momentum', FAIR_ENEMY: 'Protivník', RECOVERY: 'Regenerace',
};

const recordedDate = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeStyle: 'short' });

function eventText(event: ChronicleEvent, privacyMode: boolean) {
  if (event.kind === 'record') {
    const lift = event.label as Lift;
    const text = `Nový rekord · ${liftNames[lift]} · ${kilograms(event.amount!)}`;
    return <><Link to={`/warrior/${lift}`}>{text}</Link>{event.detail && <small>Výkon {displayDate(event.detail)}</small>}</>;
  }
  if (event.kind === 'quest') return <><Link to={`/quests?focus=${event.id}`}>{event.label}</Link><small>{details[event.detail ?? '']}</small></>;
  if (event.kind === 'xp') return <><strong>{event.amount! >= 0 ? '+' : ''}{event.amount} XP</strong><small>{details[event.detail ?? '']}</small></>;
  if (event.kind === 'checkin') return <Link to="/checkins">Uzavřený den</Link>;
  if (event.kind === 'era') return <Link to="/character">Začátek éry · {event.label}</Link>;
  if (event.kind === 'career' || event.kind === 'milestone') {
    if (privacyMode) return <strong>{labels[event.kind]}</strong>;
    const realm = event.kind === 'career' ? 'developer' : 'discipline';
    return <><Link to={`/realms/${realm}?focus=${event.id}`}>{event.label}</Link>
      <small>{event.detail === 'pending' ? 'Čeká na ověření nebo dokončení' : 'Vlastní záznam'}
        {event.recordedAt && <> · Uloženo <time dateTime={event.recordedAt}>{recordedDate.format(new Date(event.recordedAt))}</time></>}</small>
    </>;
  }
  return <strong>Protivník poražen</strong>;
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ChronicleExports({ token }: { token: string }) {
  const privacyMode = usePrivacyMode();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const privateAllowed = useRef(!privacyMode);
  useEffect(() => {
    privateAllowed.current = !privacyMode;
    return () => { privateAllowed.current = false; };
  }, [privacyMode]);

  async function save(type: 'markdown' | 'default' | 'private') {
    if (type === 'private' && (privacyMode || !window.confirm('Stáhnout úplný soukromý export včetně deníků a trackeru?'))) return;
    setPending(true);
    setError(false);
    try {
      if (type === 'markdown') {
        const { summary, today } = await api.chronicle(token, { period: 'week', offset: 0 });
        const report = [
          '# FORGE · Týdenní přehled', '', `Sedm kalendářních dní do ${today} včetně.`, '',
          `- XP ${summary.xp}`, `- Dokončené questy ${summary.quests}`,
          `- Silové rekordy ${summary.records}`, `- Uzavřené check-iny ${summary.checkins}`,
          `- Překonaní protivníci ${summary.opponents}`, '',
        ];
        download(`forge-tyden-${today}.md`, report.join('\n'), 'text/markdown;charset=utf-8');
      } else {
        const data = await api.exportData(token, type === 'private');
        if (type !== 'private' || privateAllowed.current) {
          download(type === 'private' ? 'forge-soukroma-data.json' : 'forge-data.json', JSON.stringify(data, null, 2), 'application/json');
        }
      }
    } catch { setError(true); }
    finally { setPending(false); }
  }

  return <section className="panel" id="export">
    <h2>Stáhnout data</h2>
    <div className="living-actions">
      <button disabled={pending} onClick={() => void save('markdown')}>Týdenní Markdown pro AI</button>
      <button disabled={pending} onClick={() => void save('default')}>Vlastní data · JSON</button>
      <button disabled={pending || privacyMode} onClick={() => void save('private')}>Úplný soukromý export · JSON</button>
    </div>
    {pending && <p role="status">Připravuji soubor…</p>}
    {error && <p role="alert">Export se nepodařilo připravit.</p>}
  </section>;
}

export default function ChroniclePage() {
  const { token, user } = useAuth();
  const privacyMode = usePrivacyMode();
  const [params, setParams] = useSearchParams();
  const kindParam = params.get('kind') as ChronicleKind;
  const periodParam = params.get('period') as ChroniclePeriod;
  const kind = chronicleKinds.includes(kindParam) ? kindParam : undefined;
  const period = chroniclePeriods.includes(periodParam) ? periodParam : 'week';
  const arenaParam = params.get('arenaId');
  const arenaId = arenaParam && /^[\da-f-]{36}$/i.test(arenaParam) ? arenaParam : undefined;
  const eraParam = params.get('eraId');
  const eraId = eraParam && /^[\da-f-]{36}$/i.test(eraParam) ? eraParam : undefined;
  const [openJournal, setOpenJournal] = useState(() => params.get('open') === 'private' && !privacyMode);
  useEffect(() => { if (privacyMode) setOpenJournal(false); }, [privacyMode]);

  const arenas = useQuery({ queryKey: ['arenas'], queryFn: () => api.getArenas(token!), enabled: !!token && !!user });
  const eras = useEras(token);
  const log = useInfiniteQuery({
    queryKey: ['chronicle', user?.id, period, arenaId, eraId, kind],
    queryFn: ({ pageParam }) => api.chronicle(token!, { period, arenaId, eraId, kind, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (page) => page.next ?? undefined,
    enabled: !!token && !!user,
  });
  const summary = log.data?.pages[0]?.summary;
  const events = log.data?.pages.flatMap((page) => page.events);
  const days = new Map<string, ChronicleEvent[]>();
  for (const event of events ?? []) {
    const group = days.get(event.day);
    if (group) group.push(event);
    else days.set(event.day, [event]);
  }
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next);
  }

  return <main className="page-shell living-page" lang="cs">
    <header className="dashboard-header"><h1>Kronika</h1>
      <nav aria-label="Navigace kroniky"><Link to="/">Dashboard</Link><Link to="/checkins">Check-iny</Link><Link to="/inventory">Inventář</Link></nav>
    </header>
    <section className="panel">
      <h2>{period === 'today' ? 'Dnešní kronika' : period === 'week' ? 'Týdenní kronika' : 'Dlouhodobá kronika'}</h2>
      <div className="chronicle-filters">
        <label>Období<select value={period} onChange={(event) => filter('period', event.target.value)}>
          <option value="today">Dnes</option><option value="week">Posledních 7 dní</option><option value="all">Celá historie</option>
        </select></label>
        <label>Kategorie<select value={kind ?? ''} onChange={(event) => filter('kind', event.target.value)}>
          <option value="">Všechny</option>{chronicleKinds.map((entry) => <option value={entry} key={entry}>{labels[entry]}</option>)}
        </select></label>
        <label>Aréna questu<select value={arenaId ?? ''} onChange={(event) => filter('arenaId', event.target.value)}>
          <option value="">Všechny</option>{arenas.data?.map((arena) => <option key={arena.id} value={arena.id}>{arena.name}</option>)}
        </select></label>
        {eras.data?.some(({startsOn})=>startsOn) && <label>Éra<select value={eraId ?? ''} onChange={(event) => filter('eraId', event.target.value)}>
          <option value="">Všechny</option>{eras.data.filter(({startsOn})=>startsOn).map((era) => <option key={era.id} value={era.id}>{era.name}</option>)}
        </select></label>}
      </div>
      {summary && <dl className="chronicle-summary">
        <div><dt>XP</dt><dd>{summary.xp}</dd></div><div><dt>Dokončené questy</dt><dd>{summary.quests}</dd></div>
        <div><dt>Rekordy</dt><dd>{summary.records}</dd></div><div><dt>Uzavřené dny</dt><dd>{summary.checkins}</dd></div>
        <div><dt>Protivníci</dt><dd>{summary.opponents}</dd></div>
      </dl>}
      {log.isPending && <p role="status">Načítám kroniku…</p>}
      {log.isError && <p role="alert">Kroniku se nepodařilo načíst. <button onClick={() => void log.refetch()}>Načíst znovu</button></p>}
      {events?.length === 0 && <p>Pro tento výběr nejsou žádné záznamy.</p>}
      <div className="chronicle-days">{[...days].map(([day,group]) => <section className="chronicle-day" key={day} aria-label={displayDate(day)}>
        <h3><span aria-hidden="true"><Icon name="brand" size={19}/></span><time dateTime={day}>{displayDate(day)}</time></h3>
        <ul className="chronicle-events">{group.map((event) => <li key={`${event.kind}:${event.id}`} data-kind={event.kind}>
          <span>{labels[event.kind]}</span><div>{eventText(event, privacyMode)}</div>
        </li>)}</ul>
      </section>)}</div>
      {log.hasNextPage && <button disabled={log.isFetchingNextPage} onClick={() => void log.fetchNextPage()}>
        {log.isFetchingNextPage ? 'Načítám…' : 'Načíst starší události'}
      </button>}
    </section>
    <section className="panel" id="denik">
      <button type="button" aria-expanded={openJournal && !privacyMode} disabled={privacyMode} onClick={() => setOpenJournal((value) => !value)}>
        {openJournal && !privacyMode ? 'Skrýt soukromý deník' : 'Otevřít soukromý deník'}
      </button>
    </section>
    {token && openJournal && !privacyMode && <PrivateJournal token={token} />}
    {token && <ChronicleExports token={token} />}
  </main>;
}
