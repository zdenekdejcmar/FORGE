import { calendarDay } from '@forge/domain';
import { useQuery } from '@tanstack/react-query';
import { api, type Checkin, type FairEnemy, type Quest } from '../../lib/api';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionLink, Icon, Meter } from '../shell/ui';

export default function DailyJourney({ token, userId, today, timeZone, record, featured, enemy, quests, pending, unavailable }: {
  token: string; userId: string; today: string; timeZone: string; record?: Checkin | null;
  featured?: Quest; enemy?: FairEnemy | null; quests: Quest[]; pending: boolean; unavailable: boolean;
}) {
  const privacy = usePrivacyMode();
  const journal = useQuery({ queryKey: ['journal-dates', userId], queryFn: () => api.journalDates(token), enabled: !privacy });
  const checked = Boolean(record?.states !== null && record?.states !== undefined || record?.resolvedAt);
  const completed = quests.filter((quest) => quest.completedAt && calendarDay(new Date(quest.completedAt), timeZone) === today).length;
  const mission = record?.questId && featured?.id === record.questId ? featured : undefined;
  const reflected = journal.data?.some(({ entryDate }) => entryDate === today) ?? false;
  const steps = [
    { label: 'Ranní check-in', done: checked },
    { label: 'Hlavní mise', done: !!mission },
    { label: 'Protivník', done: enemy?.status === 'DEFEATED', optional: true },
    { label: 'Progrese', done: !!completed },
    { label: 'Reflexe', done: reflected, optional: true },
  ];
  const required = steps.filter(({optional,done}) => !optional && done).length;
  const next = !checked ? { path: '/#daily-checkin-heading', text: 'Zahájit check-in' }
    : !mission && !record?.resolvedAt ? { path: '/quests?mission=1', text: 'Vybrat hlavní misi' }
    : mission?.status === 'ACTIVE' ? { path: '/#featured-quest', text: 'Přejít k misi' }
    : !completed ? { path: '/quests', text: 'Otevřít questy' }
    : !reflected && !privacy ? { path: '/journal?open=private#denik', text: 'Napsat reflexi' }
    : { path: '/journal?period=today', text: 'Prohlédnout dnešní kroniku' };
  return <section className="panel obs-journey" aria-labelledby="journey-title">
    <div className="obs-section-heading"><h2 id="journey-title" tabIndex={-1}>Dnešní cesta</h2><span className="obs-status">{required} / 3 základní kroky</span></div>
    {pending ? <p role="status">Načítám dnešní postup…</p> : unavailable ? <p role="alert">Dnešní postup se nepodařilo načíst.</p> : <>
      <Meter label="Průběh základních kroků dne" value={required} max={3} />
      <ol>{steps.map(({label,done,optional}) => <li key={label} data-done={done}>
        <span aria-hidden="true">{done ? <Icon name="check" size={16}/> : '○'}</span><div><strong>{label}</strong>
          <small>{done ? 'Splněno' : optional ? 'Volitelné' : 'Čeká'}</small></div>
      </li>)}</ol>
      <ActionLink primary to={next.path}>{next.text} <Icon name="arrow" size={17} /></ActionLink>
      {!privacy && <ActionLink to="/hunt?tab=evening">Otevřít večerní výsledky</ActionLink>}
    </>}
  </section>;
}
