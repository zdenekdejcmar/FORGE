import { useQuery } from '@tanstack/react-query';
import { realms, type RealmId } from '@forge/domain';
import { api } from '../../lib/api';
import { ActionButton, ActionLink, Meter } from '../shell/ui';
import './world-map.css';

export default function RealmQuestProgress({ token, owner, realm }: { token: string; owner: string; realm: RealmId }) {
  const progress = useQuery({
    queryKey: ['arenas', 'map', owner],
    queryFn: ({ signal }) => api.worldMapArenas(token, signal),
    gcTime: 0,
    retry: false,
  });
  if (progress.isPending) return <p role="status">Načítám postup arén…</p>;
  if (progress.isError) return <div>
    <p role="alert">Postup arén se nepodařilo načíst.</p>
    <ActionButton onClick={() => void progress.refetch()}>Načíst znovu</ActionButton>
  </div>;
  const arena = progress.data.find((item) => item.realm === realm);
  if (!arena) return <p>V této oblasti zatím není přiřazená aréna questů.</p>;
  const questPath = `/quests?arenaId=${encodeURIComponent(arena.arenaId)}`;
  return <>
    <dl className="world-map-progress">
      <div><dt>Úroveň arény</dt><dd>{arena.level}</dd></div>
      <div><dt>XP arény</dt><dd>{arena.totalXp.toLocaleString('cs-CZ')}</dd></div>
      <div><dt>Aktivní questy</dt><dd>{arena.activeQuests}</dd></div>
      <div><dt>Dokončené questy</dt><dd>{arena.completedQuests}</dd></div>
      <div><dt>Zaznamenané milníky</dt><dd>{arena.milestones}</dd></div>
      <div><dt>Aktivní kampaně</dt><dd>{arena.activeCampaigns}</dd></div>
      <div><dt>Dnešní otevřené střety</dt><dd>{arena.activeBosses}</dd></div>
    </dl>
    <Meter label={`Postup arény ${realms[realm].name}`} value={arena.progressPercent} />
    <div className="obs-progress-links">
      <ActionLink to={questPath}>Questy arény</ActionLink>
      <ActionLink to={questPath + '&new=1'}>Nový quest v aréně</ActionLink>
      {arena.activeCampaigns > 0 && <ActionLink to={'/campaigns?arenaId=' + encodeURIComponent(arena.arenaId)}>Kampaně arény</ActionLink>}
      {arena.activeBosses > 0 && <ActionLink to="/hunt?tab=bosses">Otevřít střety</ActionLink>}
    </div>
  </>;
}
