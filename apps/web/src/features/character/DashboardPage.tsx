import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { azurePhase, calendarDay, defaultCampaign, equipment, liftNames, phaseDay } from '@forge/domain';
import { useAuth } from '../auth/AuthContext';
import { api, ApiError } from '../../lib/api';
import DailyCheckin from './DailyCheckin';
import CreateFairEnemy from './CreateFairEnemy';
import CampaignSettingsForm from './CampaignSettingsForm';
import SeasonPanel from '../hearthstone/SeasonPanel';
import CharacterChamber from '../living/CharacterChamber';
import MysticTracker from '../living/MysticTracker';
import { kilograms, WarriorSummary } from '../living/WarriorPage';
import { RealmLinks } from '../living/RealmPage';
import { useForgeAudio } from '../audio/ForgeAudio';
import { useQuestCompletion } from '../quests/useQuestCompletion';
import { useInventory } from '../living/useInventory';
import { ActionLink, Icon, Meter } from '../shell/ui';
import Guide from '../shell/Guide';
import DailyJourney from './DailyJourney';
import DashboardHunt from '../hunt/DashboardHunt';
import { useEras } from '../shell/EraEditor';
import { useExperience } from '../cinematic/LivingExperience';
import { usePrivacyMode } from '../journal/ForgeTools';
import './black-empire.css';

const dateLabel = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeZone: 'UTC' });
const welcome = ['Vítej zpět ve výhni.', 'Dnešní cesta právě začíná.', 'Síň čeká na tvůj další krok.'];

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
  const privacy = usePrivacyMode();
  const qc = useQueryClient();
  const { hash, key } = useLocation();
  const { feedback, entryPrompt } = useForgeAudio();
  const { settings: experience, variant } = useExperience();
  const enabled = !!token && !!userId;
  const inventory = useInventory(token, userId);
  const eras = useEras(token);
  const activeEra = eras.data?.find(({ endsOn }) => !endsOn);
  const legacy = eras.data?.find(({ name, endsOn }) => endsOn && /obsidian|obsidián/i.test(name));
  const records = useQuery({ queryKey: ['warrior', userId, 'records'], queryFn: () => api.warriorRecords(token!), enabled });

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
  const azure = campaign.data?.azure;
  const [adoptDisplayName, setAdoptDisplayName] = useState(false);
  const ascend = useMutation({
    mutationFn: () => api.ascendAzure(token!, activeEra?.id ?? null, adoptDisplayName),
    onSuccess: async (result) => {
      qc.setQueryData(['campaign-settings', userId], result);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['character-eras'] }),
        qc.invalidateQueries({ queryKey: ['chronicle'] }),
        qc.invalidateQueries({ queryKey: ['character'] }),
      ]);
    },
  });
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 45_000);
    return () => window.clearInterval(timer);
  }, []);

  const today = calendarDay(now, settings.timeZone);
  const campaignOverview = useQuery({queryKey:['private-campaign-overview',userId,today],
    queryFn:({signal}) => api.projectCampaignOverview(token!, signal),enabled:enabled && !privacy,gcTime:0,retry:false});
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
    if (!character || !['#daily-checkin-heading', '#featured-quest', '#journey-title'].includes(hash)) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(hash.slice(1));
      target?.scrollIntoView({ block: 'start' });
      target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [character, hash, key]);
  const progress = progressQuery.data;
  const quests = questsQuery.data ?? [];
  const recent = quests.filter((quest) => quest.status === 'COMPLETED' && quest.completedAt)
    .sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!)).slice(0, 3);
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
  const emblem = equipment.find((item) => item.id === equipped?.emblem);
  const lastAcquisition = Object.entries(inventory.data?.acquisitions ?? {})
    .sort((left,right) => right[1].acquiredAt.localeCompare(left[1].acquiredAt))[0];
  const lastReward = equipment.find((item) => item.id === lastAcquisition?.[0]);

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
      {(characterQuery.isError || (progressQuery.isError && progress)) && <section className="panel profile-refresh">
        <p role="status">Obnovení se nepodařilo. Zobrazuji poslední načtené údaje.</p>
        <button onClick={retryProfile} disabled={characterQuery.isFetching}>Načíst znovu</button>
      </section>}

      <section className="panel dragon-hero" aria-labelledby="hero-name"
        style={character.bannerUrl ? { '--profile-art': `url(${JSON.stringify(character.bannerUrl)})` } as CSSProperties : undefined}>
        <div className="hero-identity">
          <div className="obs-hero-meta"><span><Icon name="character" size={17} /> {character.archetype || 'Postava'}</span>
            {activeEra && activeEra.name !== phase?.name && <span>{activeEra.name}</span>}
            {phase && <span>{phase.name} · {day >= 1 ? `Den ${phase.name === azurePhase.name ? String(day).padStart(2, '0') : day} · Europe/Prague` : 'Fáze teprve začne'}</span>}
            {character.seasonalSymbol && <span>Sezóna · {character.seasonalSymbol}</span>}
            {character.faction && <span>{character.faction}</span>}</div>
          <div className="hero-profile" data-frame={equipped?.frame}>
            {character.avatarUrl && <img src={character.avatarUrl} alt="" referrerPolicy="no-referrer" />}
            <div><h1 id="hero-name">{character.name}</h1>
              {phase?.name === azurePhase.name && azure && <p>The Gnostic</p>}</div>
            {emblem && <span className="equipped-emblem" role="img" aria-label={emblem.name}>{emblem.glyph}</span>}
          </div>
          {phase?.checkpointOn && <p className="hero-checkpoint">Checkpoint <time dateTime={phase.checkpointOn}>{dateLabel.format(new Date(phase.checkpointOn))}</time></p>}
          {progress ? <>
            <div className="obs-hero-metrics"><Link to="/character"><strong>Úroveň {progress.level}</strong></Link>
              <Link to="/journal?kind=xp"><strong>{progress.totalXp} XP</strong></Link></div>
            <Meter label="Postup k další úrovni" value={progress.progressPercent} />
            <p className="dashboard-muted">{progress.xpRemaining} XP do další úrovně</p>
          </> : <p className="dashboard-muted">{progressQuery.isPending ? 'Načítám postup…' : 'Postup se nepodařilo načíst.'}</p>}
          {rebirth && <p className="dashboard-muted">Zrození · {rebirth}</p>}
          {(character.motto || activeEra?.motto) && <p className="dashboard-kicker hero-motto">{character.motto || activeEra?.motto}</p>}
          {experience.dynamic && <p className="dashboard-muted">{welcome[variant]}</p>}
          {settings.themeKey === 'azure-dragon' && featured && <p className="hero-checkpoint">
            <Link to="/#featured-quest">{featured.title}</Link>
          </p>}
          <div className="obs-progress-links"><ActionLink primary to="/#journey-title">Dnešní cesta <Icon name="arrow" size={16} /></ActionLink>
            <ActionLink to="/hunt">Daily Hunt</ActionLink>
            <ActionLink to="/map">Mapa říše</ActionLink>
            <ActionLink to="/character?edit=1">Editor postavy</ActionLink>
            <ActionLink to="/#tracker"><Icon name="moon" size={16} /> Vnitřní alchymie</ActionLink>
            <ActionLink to="/citadel">Obsidiánová citadela</ActionLink></div>
        </div>
        <CharacterChamber key={userId} owner={userId} name={character.name} title={character.title}
          inventory={inventory.data} dashboard compact/>
      </section>

      <div className="obs-record-strip">
        {token && <WarriorSummary token={token} userId={userId} />}
        {token && <MysticTracker key={userId} token={token} detailLink />}
      </div>
      <div className="day-column">
        {token && <DailyJourney token={token} userId={userId} today={today} timeZone={settings.timeZone} record={todayCheckin.data}
          featured={featured} enemy={opponent} quests={quests} pending={todayCheckin.isPending || questsQuery.isPending}
          unavailable={todayCheckin.isError || questsQuery.isError} />}
        {token && <DashboardHunt token={token} userId={userId} today={today} />}
        <section className="panel mission-panel" aria-labelledby="featured-quest">
          <p className="dashboard-kicker">Dnešní mise</p>
          <h2 id="featured-quest" tabIndex={-1}>{featured?.title ?? 'Hlavní mise dne'}</h2>
          {featured ? <>
            {featured.description && <p>{featured.description}</p>}
            <p className="quest-reward"><Icon name="quest" size={18} /> {featured.xpReward} XP</p>
            {featured.status === 'COMPLETED' ? <p role="status">Mise je dokončená.</p>
              : <button className="primary-button" onClick={() => completeQuest.mutate(featured.id)} disabled={completeQuest.isPending}>Dokončit quest</button>}
          </> : questsQuery.isPending ? <p role="status">Načítám questy…</p> : questsQuery.isError ? <p role="alert">Questy se nepodařilo načíst.</p> : <ActionLink primary to="/quests?mission=1">Vybrat hlavní misi</ActionLink>}
          {completeQuest.isError && <p className="alert error" role="alert">Quest se nepodařilo dokončit. {completeQuest.error.message}</p>}
          {featured && !pinned && <div className="mission-links"><ActionLink to="/quests?mission=1">Vybrat hlavní misi</ActionLink></div>}
        </section>

        {entryPrompt}
        <Guide auto />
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
              <Meter label="Zbývající HP protivníka" max={1} value={opponent.status === 'DEFEATED' ? 0 : 1} />
              {opponent.status === 'ACTIVE' ? (
                opponent.questId && opponentQuest?.status !== 'COMPLETED'
                  ? <p>Podmínka vítězství · <Link to={`/quests?focus=${opponent.questId}`}>{opponentQuest?.title ?? 'Dokončit spojený quest'}</Link></p>
                  : <button disabled={finishOpponent.isPending} onClick={() => finishOpponent.mutate(opponent.id)}>Akce hotová</button>
              ) : <p role="status">{opponent.status === 'DEFEATED' ? 'Překážka překonána.' : 'Překážka odložena.'}</p>}
              {finishOpponent.isError && <p role="alert">Akci se nepodařilo uložit.</p>}
            </div>
          ) : token && (
            <CreateFairEnemy attributes={attributesQuery.data ?? []} questId={featured?.status === 'ACTIVE' ? featured.id : undefined}
              onCreated={() => void qc.invalidateQueries({ queryKey: ['fair-today', userId] })} token={token} />
          )}
        </section>

        <section className="panel" aria-labelledby="realms-heading">
          <h2 id="realms-heading">Arény</h2>
          <RealmLinks />
          <ActionLink to="/realms/sovereign">Sovereign Treasury</ActionLink>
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
        {settings.themeKey === 'azure-dragon' && <section className="panel obs-recent">
          <h2>Poslední questy v kronice</h2>
          {recent.length ? <ul>{recent.map((quest) => (
            <li key={quest.id}><Link to={`/quests?focus=${quest.id}`}>{quest.title}</Link>
              <time dateTime={quest.completedAt!}>{displayPhaseDate(calendarDay(new Date(quest.completedAt!), settings.timeZone))}</time></li>
          ))}</ul> : <p>{questsQuery.isPending ? 'Načítám questy…' : questsQuery.isError ? 'Questy jsou teď nedostupné.' : 'Dokončené questy se objeví tady.'}</p>}
          <ActionLink to="/journal?kind=quest">Otevřít kroniku</ActionLink>
        </section>}
        <section className="panel obs-recent"><h2>Poslední trofeje</h2>
          {!privacy && lastAcquisition && lastReward && <p><Link to={'/inventory?slot=' + lastReward.slot}>Nejnovější odměna · {lastReward.name}</Link>
            {' · '}<time dateTime={lastAcquisition[1].acquiredAt}>{displayPhaseDate(calendarDay(new Date(lastAcquisition[1].acquiredAt),settings.timeZone))}</time></p>}
          {records.data?.length ? <ul>{records.data.slice(0,3).map((record) => <li key={record.performanceId}>
            <Icon name="trophy" size={18}/><Link to={`/warrior/${record.lift}?focus=${record.performanceId}`}>{liftNames[record.lift]} · {kilograms(record.grams)}</Link></li>)}</ul>
            : <p className="obs-empty">{records.isPending ? 'Načítám trofeje…' : records.isError ? 'Trofeje se nepodařilo načíst.' : 'První silový rekord čeká na překonání.'}</p>}
          <ActionLink to="/trophies">Síň trofejí</ActionLink>
        </section>
        {!privacy && campaignOverview.data && <section className="panel obs-recent">
          <h2>Kampaně</h2>
          <p>Aktivní kampaně · {campaignOverview.data.active}</p>
          {campaignOverview.data.latestCompletion && <p>Poslední uzavřená kampaň ·
            {' '}<time dateTime={campaignOverview.data.latestCompletion}>{displayPhaseDate(calendarDay(
              new Date(campaignOverview.data.latestCompletion),settings.timeZone))}</time></p>}
          <ActionLink to="/campaigns">Komnata kampaní</ActionLink>
        </section>}
        {token && campaign.data?.hearthstoneEnabled && <SeasonPanel token={token} />}
        <div id="kampan">
          {campaign.data && (azure ? <section className="panel azure-campaign">
            <h2>{legacy || azure.previousPhase && /obsidian|obsidián/i.test(azure.previousPhase.name) ? 'Obsidian Legacy' : 'Předchozí kapitola'}</h2>
            {legacy && <p>{legacy.name} · {displayPhaseDate(legacy.startsOn)}</p>}
            {azure.previousPhase && (!legacy || legacy.name !== azure.previousPhase.name || legacy.startsOn !== azure.previousPhase.startsOn) &&
              <p>{azure.previousPhase.name} · {displayPhaseDate(azure.previousPhase.startsOn)}</p>}
            <ActionLink to="/character#ery">Historie ér postavy</ActionLink>
          </section> : <details className="panel azure-campaign">
            <summary>Přejít do Azure Dragon</summary>
            <p>Začátek {displayPhaseDate(azurePhase.startsOn)} v Europe/Prague. Postava, XP, výbava a osobní historie zůstanou.</p>
            {activeEra && <p>Aktuální éra {activeEra.name} se uzavře k začátku Azure. Její začátek zůstane {displayPhaseDate(activeEra.startsOn)}.</p>}
            {character.name !== 'ASIRU' && <label className="inline-check">
              <input type="checkbox" checked={adoptDisplayName} disabled={ascend.isPending} onChange={(event) => setAdoptDisplayName(event.target.checked)} />
              Zobrazovat jméno ASIRU místo {character.name}
            </label>}
            {eras.isError && <p role="alert">Éru se nepodařilo načíst. <button onClick={() => void eras.refetch()}>Načíst znovu</button></p>}
            <button type="button" className="primary-button" disabled={!eras.data || ascend.isPending}
              onClick={() => ascend.mutate()}>Potvrdit přechod do Azure Dragon</button>
            {ascend.isError && <p role="alert">{ascend.error.message}</p>}
          </details>)}
          {token && campaign.data && <CampaignSettingsForm key={String(Boolean(azure))} token={token} userId={userId} settings={campaign.data} />}
          {campaign.isError && <p role="alert">Nastavení kampaně se nepodařilo načíst.</p>}
        </div>
      </div>
    </main>
  );
}

function displayPhaseDate(value: string | null) {
  return value ? dateLabel.format(new Date(value)) : 'datum začátku neurčeno';
}
