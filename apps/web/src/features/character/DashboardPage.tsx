import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { calendarDay, defaultCampaign, equipment, phaseDay } from '@forge/domain';
import { useAuth } from '../auth/AuthContext';
import { api, ApiError } from '../../lib/api';
import DailyCheckin from './DailyCheckin';
import CreateFairEnemy from './CreateFairEnemy';
import CampaignSettingsForm from './CampaignSettingsForm';
import SeasonPanel from '../hearthstone/SeasonPanel';
import MysticTracker from '../living/MysticTracker';
import { WarriorSummary } from '../living/WarriorPage';
import { RealmLinks } from '../living/RealmPage';
import { useForgeAudio } from '../audio/ForgeAudio';
import { useQuestCompletion } from '../quests/useQuestCompletion';
import { useInventory } from '../living/useInventory';
import './black-empire.css';

const dateLabel = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeZone: 'UTC' });

function rebirthLabel(metadata?: string | null) {
  try {
    const { name, title } = JSON.parse(metadata ?? '{}');
    return [title, name].filter((value) => typeof value === 'string').join(' · ');
  } catch {
    return '';
  }
}

export default function DashboardPage() {
  const { token, user, logout } = useAuth();
  const userId = user?.id ?? '';
  const qc = useQueryClient();
  const { hash } = useLocation();
  const { feedback } = useForgeAudio();
  const enabled = !!token && !!userId;
  const inventory = useInventory(token, userId);

  const characterQuery = useQuery({ queryKey: ['character'], queryFn: () => api.getCharacter(token!), enabled, retry: false });
  const progressQuery = useQuery({ queryKey: ['progress-character'], queryFn: () => api.getProgressCharacter(token!), enabled, retry: false });
  const arenasQuery = useQuery({ queryKey: ['arenas'], queryFn: () => api.getArenas(token!), enabled });
  const questsQuery = useQuery({ queryKey: ['quests'], queryFn: () => api.getQuests(token!), enabled });
  const rebirthQuery = useQuery({ queryKey: ['rebirth-current'], queryFn: () => api.getCurrentRebirth(token!), enabled });
  const todayCheckin = useQuery({ queryKey: ['daily-today', userId], queryFn: () => api.getTodayCheckin(token!), enabled });
  const fairEnemyQuery = useQuery({ queryKey: ['fair-today', userId], queryFn: () => api.getFairEnemyToday(token!), enabled });
  const attributesQuery = useQuery({ queryKey: ['attributes'], queryFn: () => api.getAttributes(token!), enabled });
  const campaign = useQuery({ queryKey: ['campaign-settings', userId], queryFn: () => api.getCampaign(token!), enabled });
  const settings = campaign.data ?? defaultCampaign;
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 45_000);
    return () => window.clearInterval(timer);
  }, []);

  const today = calendarDay(now, settings.timeZone);
  useEffect(() => {
    if (!enabled) return;
    void qc.invalidateQueries({ queryKey: ['daily-today', userId] });
    void qc.invalidateQueries({ queryKey: ['fair-today', userId] });
  }, [enabled, today, qc, userId]);

  const completeQuest = useQuestCompletion(token, userId);

  const finishOpponent = useMutation({
    mutationFn: (id: string) => api.defeatFairEnemy(token!, id),
    onSuccess: (result) => {
      if (result.newlyDefeated) feedback({ effect: 'opponent', title: 'Protivník poražen', xp: result.xp });
      return Promise.all([
        qc.invalidateQueries({ queryKey: ['fair-today', userId] }),
        qc.invalidateQueries({ queryKey: ['progress-character'] }),
        qc.invalidateQueries({ queryKey: ['attributes'] }),
        qc.invalidateQueries({ queryKey: ['chronicle'] }),
        qc.invalidateQueries({ queryKey: ['inventory', userId] }),
      ]);
    },
  });

  const character = characterQuery.data;
  useEffect(() => {
    if (character && hash === '#daily-checkin-heading') document.getElementById('daily-checkin-heading')?.focus();
  }, [character, hash]);
  const progress = progressQuery.data;
  const quests = questsQuery.data ?? [];
  const active = quests.filter((quest) => quest.status === 'ACTIVE');
  const pinned = quests.find((quest) => quest.id === todayCheckin.data?.questId &&
    (quest.status === 'ACTIVE' || quest.status === 'COMPLETED'));
  const featured = pinned ?? active.find((quest) => quest.type === 'DAILY') ?? active[0];
  const otherQuests = active.filter((quest) => quest.id !== featured?.id);
  const opponent = fairEnemyQuery.data;
  const opponentQuest = quests.find((quest) => quest.id === opponent?.questId);
  const rebirth = rebirthLabel(rebirthQuery.data?.metadata);
  const phase = settings.phase;
  const day = phase ? phaseDay(phase.startsOn, now) : 0;
  const equipped = inventory.data?.equipped;
  const earnedTitle = equipment.find((item) => item.id === equipped?.title)?.name;
  const emblem = equipment.find((item) => item.id === equipped?.emblem);

  const characterError = characterQuery.error;
  const sessionExpired = characterError instanceof ApiError && characterError.status === 401;
  const retryProfile = () => {
    void characterQuery.refetch();
    void progressQuery.refetch();
  };

  if (sessionExpired) {
    return <main className="page-shell" lang="cs"><section className="panel">
      <p role="alert">Relace FORGE vypršela nebo ji server nepřijal.</p>
      <button onClick={logout}>Přihlásit se znovu</button>
    </section></main>;
  }
  if (!character && characterQuery.isError) {
    const disconnected = characterError instanceof ApiError && characterError.kind === 'connection';
    return <main className="page-shell" lang="cs"><section className="panel">
      <p role="alert">{disconnected
        ? 'K API FORGE se nepodařilo připojit.'
        : 'Server FORGE teď nemůže načíst údaje postavy.'}</p>
      <button onClick={retryProfile} disabled={characterQuery.isFetching}>Načíst znovu</button>
    </section></main>;
  }
  if (characterQuery.isPending) return <main className="page-shell" lang="cs"><p role="status">Načítám postavu…</p></main>;
  if (character === null) return <main className="page-shell" lang="cs"><div className="panel">Ještě nemáte postavu. <Link to="/onboarding">Vytvořit postavu</Link></div></main>;
  if (!character) return null;

  return (
    <main className="page-shell dashboard obsidian-dashboard" data-theme={settings.themeKey} lang="cs">
      <header className="dashboard-header">
        <div className="forge-wordmark"><strong>FORGE</strong><span>Real Life RPG</span></div>
        <nav aria-label="Navigace FORGE">
          <Link to="/quests">Questy</Link>
          <Link to="/arenas">Arény</Link>
          <Link to="/warrior">Warrior</Link>
          <Link to="/journal">Kronika</Link>
          <Link to="/inventory">Inventář</Link>
          <a href="#kampan">Nastavení</a>
        </nav>
      </header>

      {(characterQuery.isError || (progressQuery.isError && progress)) && <section className="panel profile-refresh">
        <p role="status">Obnovení se nepodařilo. Zobrazuji poslední načtené údaje.</p>
        <button onClick={retryProfile} disabled={characterQuery.isFetching}>Načíst znovu</button>
      </section>}

      <section className="panel dragon-hero" aria-labelledby="hero-name">
        <div className="hero-identity">
          <p className="dashboard-kicker">{phase ? (day >= 1 ? `Den ${day} · Europe/Prague` : 'Fáze teprve začne') : 'Postava'}</p>
          {phase && <p className="hero-phase">{phase.name}</p>}
          <div className="hero-profile" data-frame={equipped?.frame}>
            {character.avatarUrl && <img src={character.avatarUrl} alt="" referrerPolicy="no-referrer" />}
            <div><h1 id="hero-name">{character.name}</h1>{character.title && <p>{character.title}</p>}
              {earnedTitle && <p className="equipped-title">{earnedTitle}</p>}</div>
            {emblem && <span className="equipped-emblem" role="img" aria-label={emblem.name}>{emblem.glyph}</span>}
          </div>
          {phase?.checkpointOn && <p className="hero-checkpoint">Checkpoint <time dateTime={phase.checkpointOn}>{dateLabel.format(new Date(phase.checkpointOn))}</time></p>}
          {progress ? <>
            <div className="label-row"><Link to="/inventory"><strong>Úroveň {progress.level}</strong></Link>
              <Link to="/journal?kind=xp"><strong>{progress.totalXp} XP</strong></Link></div>
            <progress aria-label="Postup k další úrovni" max={100} value={progress.progressPercent} />
            <p className="dashboard-muted">{progress.xpRemaining} XP do další úrovně</p>
          </> : <p className="dashboard-muted">{progressQuery.isPending ? 'Načítám postup…' : 'Postup se nepodařilo načíst.'}</p>}
          {rebirth && <p className="dashboard-muted">Zrození · {rebirth}</p>}
          {settings.themeKey === 'obsidian-dragon' && <p className="dashboard-kicker hero-motto">Move in silence. Let results speak.</p>}
        </div>
      </section>

      <div className="day-column">
        <nav className="panel living-actions" aria-label="Rychlé akce">
          <Link to="/#daily-checkin-heading">Dnešní check-in</Link>
          <Link to="/quests?new=1">Přidat quest</Link>
          <Link to="/warrior">Silový výkon</Link>
        </nav>
        {token && <WarriorSummary token={token} userId={userId} />}
        <section className="panel mission-panel" aria-labelledby="featured-quest">
          <p className="dashboard-kicker">Dnešní mise</p>
          <h2 id="featured-quest">{featured?.title ?? 'Vyberte další krok'}</h2>
          {featured ? <>
            {featured.description && <p>{featured.description}</p>}
            <p className="quest-reward">{featured.xpReward} XP</p>
            {featured.status === 'COMPLETED' ? <p role="status">Mise je dokončená.</p>
              : <button className="primary-button" onClick={() => completeQuest.mutate(featured.id)} disabled={completeQuest.isPending}>Dokončit quest</button>}
          </> : <p>{questsQuery.isPending ? 'Načítám questy…' : questsQuery.isError ? 'Questy se nepodařilo načíst.' : 'V deníku teď není aktivní quest.'}</p>}
          {completeQuest.isError && <p className="alert error" role="alert">Quest se nepodařilo dokončit. {completeQuest.error.message}</p>}
          <div className="mission-links"><Link to="/quests">Otevřít questy</Link><Link to="/arenas">Přejít do arén</Link></div>
        </section>

        {token && <DailyCheckin token={token} userId={userId} record={todayCheckin.data}
          pending={todayCheckin.isPending} unavailable={todayCheckin.isError}
          favorites={settings.favoriteDomains} quests={quests} featured={featured} />}

        <section className="panel opponent-panel" aria-labelledby="fair-heading">
          <h2 id="fair-heading">Férový protivník</h2>
          {fairEnemyQuery.isPending ? <p>Načítám protivníka…</p> : fairEnemyQuery.isError ? <p role="alert">Protivníka se nepodařilo načíst.</p> : opponent ? (
            <div>
              <h3>{opponent.name}</h3>
              {opponent.action && <p>{opponent.action}</p>}
              <p>{opponent.status === 'DEFEATED' ? '0 / 1 HP' : '1 / 1 HP'}</p>
              {opponent.status === 'ACTIVE' ? (
                opponent.questId && opponentQuest?.status !== 'COMPLETED'
                  ? <p>Podmínka vítězství · <Link to="/quests">{opponentQuest?.title ?? 'Dokončit spojený quest'}</Link></p>
                  : <button disabled={finishOpponent.isPending} onClick={() => finishOpponent.mutate(opponent.id)}>Akce hotová</button>
              ) : <p role="status">{opponent.status === 'DEFEATED' ? 'Překážka překonána.' : 'Překážka odložena.'}</p>}
              {finishOpponent.isError && <p role="alert">Akci se nepodařilo uložit.</p>}
            </div>
          ) : token && (
            <CreateFairEnemy attributes={attributesQuery.data ?? []} questId={featured?.status === 'ACTIVE' ? featured.id : undefined}
              onCreated={() => void qc.invalidateQueries({ queryKey: ['fair-today', userId] })} token={token} />
          )}
        </section>

        {token && <MysticTracker key={userId} token={token} />}
        <section className="panel" aria-labelledby="realms-heading">
          <h2 id="realms-heading">Arény</h2>
          <RealmLinks />
        </section>

        <details className="panel">
          <summary>Aktivní questy</summary>
          {otherQuests.length ? otherQuests.slice(0, 4).map((quest) => (
            <div key={quest.id} className="quest-row">
              <strong>{quest.title}</strong>
              <button onClick={() => completeQuest.mutate(quest.id)} disabled={completeQuest.isPending}>Dokončit quest · {quest.xpReward} XP</button>
            </div>
          )) : <p>Žádné další aktivní questy.</p>}
          <Link to="/quests">Celý deník questů</Link>
        </details>

        <details className="panel">
          <summary>Atributy a arény</summary>
          <div className="attributes-grid">
            {attributesQuery.data?.map((attribute) => (
              <div key={attribute.id} className="attribute-card">
                <strong>{attribute.name}</strong><span>{attribute.value} XP</span>
                <div className="progress-bar small"><span style={{ width: `${Math.min(100, attribute.value % 100)}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="arena-grid">
            {arenasQuery.data?.map((arena) => (
              <div key={arena.id} className="panel arena-card">
                <div className="label-row"><strong>{arena.name}</strong><span>Úroveň {arena.level ?? 1}</span></div>
                <div className="progress-bar"><span style={{ width: `${arena.progressPercent ?? 0}%` }} /></div>
                <div className="label-row"><span>{arena.totalXp ?? 0} XP</span><span>{arena.progressPercent ?? 0}%</span></div>
              </div>
            ))}
          </div>
        </details>
      </div>

      <div className="side-column">
        {token && campaign.data?.hearthstoneEnabled && <SeasonPanel token={token} />}
        <div id="kampan">
          {token && campaign.data && <CampaignSettingsForm token={token} userId={userId} settings={campaign.data} />}
          {campaign.isError && <p role="alert">Nastavení kampaně se nepodařilo načíst.</p>}
        </div>
      </div>
    </main>
  );
}
