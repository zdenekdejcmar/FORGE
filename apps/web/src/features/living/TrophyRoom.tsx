import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { equipment } from '@forge/domain';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { usePrivacyMode } from '../journal/ForgeTools';
import { Icon } from '../shell/ui';
import { WarriorSummary } from './WarriorPage';
import { useInventory } from './useInventory';
import { useEras } from '../shell/EraEditor';
import CreatureCard from '../hunt/CreatureCard';
import CompanionPortrait from '../hunt/CompanionPortrait';
import { EarnedPersonalAchievements } from './PersonalAchievements';
import './trophies.css';

export default function TrophyRoom() {
  const {token,user} = useAuth();
  const privacy = usePrivacyMode();
  return <main className="page-shell living-page trophy-room">
    <header className="trophy-room-hero">
      <h1>Síň trofejí</h1>
      <Link to="/citadel">Obsidiánová citadela</Link>
    </header>
    {token && user && <>
      <WarriorSummary token={token} userId={user.id}/>
      <Collection key={user.id} token={token} userId={user.id}/>
      {!privacy && <Victories token={token} userId={user.id}/>}
    </>}
  </main>;
}

function Collection({token,userId}: {token:string;userId:string}) {
  const privacy = usePrivacyMode();
  const inventory = useInventory(token,userId);
  const eras = useEras(token);
  const earned = equipment.filter(item => inventory.data?.unlocked.includes(item.id));
  const sigil = earned.some(item => item.id === 'boss-victory-sigil');
  return <>
    <section className="panel" aria-labelledby="trophy-achievements">
      <div className="obs-section-heading"><h2 id="trophy-achievements">Achievementy</h2><Link to="/achievements#vlastni-achievementy">Celá sbírka</Link></div>
      {inventory.isPending ? <p role="status">Načítám sbírku…</p> : inventory.isError ? <p role="alert">Sbírka není dostupná.</p>
        : <div className="trophy-pedestal" data-earned={sigil}><Icon name="trophy" size={32}/>
          <strong>První vítězství</strong><span>{sigil ? 'Odemčeno' : 'Potvrď vítězství v prvním střetu'}</span></div>}
      {!privacy && <EarnedPersonalAchievements token={token} userId={userId}/>}
      {!privacy && <JourneyMilestones token={token} userId={userId}/>}
    </section>
    <section className="panel" aria-labelledby="trophy-artifacts">
      <div className="obs-section-heading"><h2 id="trophy-artifacts">Artefakty a společníci</h2><Link to="/inventory">Zbrojnice</Link></div>
      {inventory.isSuccess && (!earned.length ? <p>Podstavce čekají na první získané odměny.</p>
        : <ul className="trophy-grid">{earned.map(item => <li className="trophy-pedestal" key={item.id} data-earned="true">
          {item.slot === 'companion' ? <CompanionPortrait id={item.id} compact/> : <Icon name="trophy" size={28}/>}
          <Link to={'/inventory?slot=' + item.slot}>{item.name}</Link>
        </li>)}</ul>)}
    </section>
    <section className="panel" aria-labelledby="trophy-eras">
      <div className="obs-section-heading"><h2 id="trophy-eras">Historické éry</h2><Link to="/character#ery">Spravovat éry</Link></div>
      {eras.isPending ? <p role="status">Načítám éry…</p> : eras.isError ? <p role="alert">Éry nejsou dostupné.</p>
        : eras.data?.length ? <ul>{eras.data.map(era => <li key={era.id}><strong>{era.name}</strong> · {era.startsOn ?? 'Datum neurčeno'}</li>)}</ul>
          : <p>Zatím bez uložené éry.</p>}
    </section>
  </>;
}

const milestoneDetails = {
  hunt: { name: 'První uzavřený Daily Hunt', rule: 'Uložený ranní záměr a večerní skutečný výsledek ve stejném dni.', path: '/hunt?tab=evening' },
  campaign: { name: 'První uzavřená kampaň', rule: 'Doložené všechny kapitoly a dokončené přiřazené questy.', path: '/campaigns' },
  record: { name: 'První překonaný rekord', rule: 'Potvrzený silový výkon překonal předchozí rekord.', path: '/warrior' },
};

function JourneyMilestones({ token, userId }: { token: string; userId: string }) {
  const milestones = useQuery({queryKey:['private-journey-milestones', userId],
    queryFn:({signal}) => api.journeyMilestones(token, signal), gcTime:0});
  if (milestones.isError) return <p role="status">Milníky cesty se nepodařilo načíst.</p>;
  if (!milestones.data?.length) return null;
  return <ul className="trophy-grid">{milestones.data.map(({kind, earnedAt, day}) => {
    const item = milestoneDetails[kind];
    return <li className="trophy-pedestal" data-earned="true" key={kind}>
      <Icon name="trophy" size={28} />
      <Link to={item.path + (kind === 'hunt' && day ? '&day=' + encodeURIComponent(day) : '')}>{item.name}</Link>
      <time dateTime={earnedAt}>{new Date(earnedAt).toLocaleDateString('cs-CZ')}</time>
      <span>{item.rule}</span>
    </li>;
  })}</ul>;
}

function Victories({token,userId}: {token:string;userId:string}) {
  const victories = useQuery({queryKey:['private-boss-victories',userId],queryFn:() => api.huntVictories(token),gcTime:0});
  return <section className="panel" aria-labelledby="trophy-bosses">
    <div className="obs-section-heading"><h2 id="trophy-bosses">Poražení bossové</h2><Link to="/hunt?tab=bosses">Válečná síň</Link></div>
    {victories.isPending ? <p role="status">Načítám vítězství…</p> : victories.isError ? <p role="alert">Vítězství nejsou dostupná.</p>
      : victories.data?.length ? <ul className="trophy-grid">{victories.data.map(boss => <li key={boss.id} className="trophy-pedestal" data-earned="true">
        <CreatureCard id={boss.target.creatureId} compact/>
        <Link to={'/hunt?tab=bosses&day=' + boss.day}>{boss.target.title}</Link>
        <span>{boss.day} · {boss.target.questId ? 'odměna questu' : '+' + boss.awardedXp + ' XP'}</span>
      </li>)}</ul> : <p>Zatím bez potvrzeného vítězství.</p>}
  </section>;
}
