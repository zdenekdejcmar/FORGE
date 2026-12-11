import { Link } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { DailyDomainName, DailyState } from '@forge/domain';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { checkinLabels, stateLabels } from '../character/checkin-labels';
import { displayDate } from './WarriorPage';
import { usePrivacyMode } from '../journal/ForgeTools';

function PrivateCheckin({ token, day }: { token: string; day: string }) {
  const [values, setValues] = useState<{ state: DailyState | null; reflection: string | null }>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void api.privateCheckin(token, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]), day)
      .then((data) => { if (!controller.signal.aborted) setValues(data); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [token, day]);
  if (error) return <p role="alert">Soukromou část se nepodařilo načíst.</p>;
  if (!values) return <p role="status">Načítám soukromou část…</p>;
  return <div>
    <p>Soukromá disciplína · {values.state ? stateLabels[values.state] : 'Bez záznamu'}</p>
    {values.reflection && <p>{values.reflection}</p>}
  </div>;
}

export default function CheckinHistory() {
  const { token, user } = useAuth();
  const [openDay, setOpenDay] = useState('');
  const privacy = usePrivacyMode();
  useEffect(() => { if (privacy) setOpenDay(''); }, [privacy]);
  const history = useInfiniteQuery({
    queryKey: ['checkin-history', user?.id],
    queryFn: ({ pageParam }) => api.checkinHistory(token!, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
    enabled: Boolean(token && user),
  });
  const entries = history.data?.pages.flatMap((page) => page.entries);
  return <main className="page-shell living-page" lang="cs">
    <header className="dashboard-header"><h1>Historie check-inů</h1><Link to="/">Dashboard</Link></header>
    {history.isPending && <p role="status">Načítám historii…</p>}
    {history.isError && <p role="alert">Historii se nepodařilo načíst. <button onClick={() => void history.refetch()}>Načíst znovu</button></p>}
    {entries?.length === 0 && <p>Zatím tu nejsou žádné check-iny.</p>}
    {entries?.map((entry) => {
      const states = Object.entries(JSON.parse(entry.states ?? '{}')) as [DailyDomainName, DailyState][];
      return <article className="panel" key={entry.id}>
        <h2><time dateTime={entry.entryDate}>{displayDate(entry.entryDate)}</time></h2>
        <p>{entry.resolvedAt ? 'Uzavřený den' : 'Uložený záznam'}{entry.energy && ` · Energie ${entry.energy}/5`}</p>
        <ul className="living-list">{states.map(([domain, state]) => <li key={domain}>
          <span>{checkinLabels[domain] ?? domain}</span><strong>{stateLabels[state] ?? state}</strong>
        </li>)}</ul>
        <button disabled={privacy} aria-expanded={!privacy && openDay === entry.entryDate} onClick={() =>
          setOpenDay((day) => day === entry.entryDate ? '' : entry.entryDate)}>
          {openDay === entry.entryDate && !privacy ? 'Skrýt soukromou část' : 'Otevřít soukromou část'}
        </button>
        {token && !privacy && openDay === entry.entryDate && <PrivateCheckin token={token} day={entry.entryDate} />}
      </article>;
    })}
    {history.hasNextPage && <button onClick={() => void history.fetchNextPage()} disabled={history.isFetchingNextPage}>
      {history.isFetchingNextPage ? 'Načítám…' : 'Načíst starší záznamy'}
    </button>}
  </main>;
}
