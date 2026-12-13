import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionLink } from '../shell/ui';

type Props = { token: string; userId: string; today: string };

export default function DashboardHunt(props: Props) {
  const privacy = usePrivacyMode();
  return privacy ? null : <MorningSummary {...props} />;
}

function MorningSummary({ token, userId, today }: Props) {
  const summary = useQuery({
    queryKey:['private-hunt-summary', userId, today],
    queryFn:() => api.huntMorningSummary(token),
    gcTime:0,
    retry:false,
  });
  const plan = summary.data;
  return <section className="panel" aria-labelledby="dashboard-morning-plan">
    <h2 id="dashboard-morning-plan">Dnešní ranní plán</h2>
    {summary.isPending && <p role="status">Načítám plán…</p>}
    {summary.isError && <p role="status">Plán se nepodařilo načíst.</p>}
    {plan && (plan.targets.length ? <ul>{plan.targets.map(target => <li key={target.slot}>{target.title}</li>)}</ul>
      : <p>Na dnešek není uložený ranní plán.</p>)}
    <ActionLink to="/hunt">Otevřít ranní plán</ActionLink>
  </section>;
}
