import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../../lib/api';
import { useQuestCompletion } from './useQuestCompletion';
import { useForgeAudio } from '../audio/ForgeAudio';
import { ActionButton, ActionLink, Icon } from '../shell/ui';
import { usePrivacyMode } from '../journal/ForgeTools';
import CreatureCard from '../hunt/CreatureCard';

const categories: Record<string, string> = { MAIN:'Hlavní', DAILY:'Denní', WEEKLY:'Týdenní', SIDE:'Vedlejší',
  CAMPAIGN:'Kampaň', TRAINING:'Trénink', CREATIVE:'Tvorba', HABIT:'Návyk', MILESTONE:'Milník',
  BOSS:'Boss', MAINTENANCE:'Údržba', RECOVERY:'Regenerace', EXPLORATION:'Průzkum' };
const difficulties: Record<string, string> = { TRIVIAL:'Triviální', EASY:'Snadná', NORMAL:'Normální', HARD:'Těžká', EPIC:'Epická', BOSS:'Boss' };
const statuses: Record<string, string> = { DRAFT:'Rozpracováno', ACTIVE:'Aktivní', COMPLETED:'Dokončeno', ABANDONED:'Opuštěno' };
const templates = [
  { title: 'Silový trénink', type: 'TRAINING', outcome: 'Zaznamenat provedený trénink a skutečnou zátěž.' },
  { title: 'Týdenní finanční checkpoint', type: 'WEEKLY', outcome: 'Zkontrolovat evidenci a případné rozdíly uložit v Treasury.' },
  { title: 'Publikovat video', type: 'CREATIVE', outcome: 'Zaznamenat odkaz na zveřejněné video.' },
  { title: 'Studium technické dokumentace', type: 'SIDE', outcome: 'Zapsat ověřený poznatek nebo použitelný příklad.' },
  { title: 'Regenerace', type: 'RECOVERY', outcome: 'Vyhradit si čas na regeneraci a zapsat, co pomohlo.' },
  { title: 'Osobní péče', type: 'HABIT', outcome: 'Doplnit konkrétní krok, který dnes potřebuji.' },
  { title: 'Dokončit projekt', type: 'MILESTONE', outcome: 'Popsat hotový výstup a způsob, jak ověřit jeho dokončení.' },
] as const;

export default function QuestsPage() {
  const { token, user } = useAuth();
  const { effect, feedback } = useForgeAudio();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const showForm = params.get('new') === '1';
  const missionMode = params.get('mission') === '1';
  const activeOnly = params.get('active') === '1';
  const arenaFilter = params.get('arenaId');
  const focus = params.get('focus');
  const privacy = usePrivacyMode();
  const hunt = useQuery({queryKey:['private-hunt-history',token],queryFn:() => api.huntHistory(token!),
    enabled:!!focus && !!token && !privacy,gcTime:0,retry:false});
  const encounter = privacy ? undefined : hunt.data?.flatMap(({day,morning}) =>
    Object.values(morning?.value ?? {}).flatMap((target) => target && target.questId === focus ? [{day,target}] : []))[0];
  const [title, setTitle] = useState('');
  const [outcome, setOutcome] = useState('');
  const [deadline, setDeadline] = useState('');
  const [arenaId, setArenaId] = useState('');
  const [type, setType] = useState('MAIN');
  const [difficulty, setDifficulty] = useState('HARD');
  const [xpReward, setXpReward] = useState(50);
  const templateTitle = params.get('title');
  const templateArena = params.get('arena');
  useEffect(() => {
    if (!showForm) return;
    if (templateTitle) setTitle(templateTitle.slice(0, 150));
    if (templateArena) setArenaId(templateArena);
  }, [templateTitle, templateArena, showForm]);

  const arenasQuery = useQuery({ queryKey: ['arenas'], queryFn: () => api.getArenas(token!), enabled: !!token });
  const questsQuery = useQuery({ queryKey: ['quests'], queryFn: () => api.getQuests(token!), enabled: !!token });
  useEffect(() => {
    if (focus && questsQuery.data?.some(({ id }) => id === focus)) document.getElementById(`quest-${focus}`)?.focus();
  }, [focus, questsQuery.data]);

  function showQuestForm(show: boolean) {
    const updated = new URLSearchParams(params);
    if (show) updated.set('new', '1'); else {
      updated.delete('new');
      updated.delete('title');
      updated.delete('arena');
    }
    setParams(updated);
  }

  const pin = useMutation({
    mutationFn: (questId: string) => api.postDailyCheckin(token!, { questId }),
    onSuccess: (record) => {
      qc.setQueryData(['daily-today', user?.id], record);
      void qc.invalidateQueries({queryKey: ['checkin-history', user?.id]});
      navigate('/#featured-quest');
    },
  });
  const arenas = arenasQuery.data ?? [];
  const scopedArena = arenas.find(({ id }) => id === arenaFilter);
  const formArenas = arenaFilter ? (scopedArena ? [scopedArena] : []) : arenas;
  const effectiveArena = arenaFilter ? scopedArena?.id ?? ''
    : arenas.find(({ id }) => id === arenaId)?.id ?? (templateArena ? '' : arenas[0]?.id ?? '');
  const createQuest = useMutation({
    mutationFn: () => api.createQuest(token!, { title: title.trim(), description: outcome.trim() || undefined,
      dueAt: deadline ? new Date(deadline).toISOString() : undefined,
      arenaId: effectiveArena, type, difficulty, xpReward, status: 'ACTIVE' }),
    onSuccess: (quest) => {
      feedback({ effect: 'accepted', title: 'Quest přijat' });
      void qc.invalidateQueries({ queryKey: ['quests'] });
      void qc.invalidateQueries({ queryKey: ['arenas'] });
      showQuestForm(false);
      setTitle('');
      setOutcome('');
      setDeadline('');
      if (missionMode) pin.mutate(quest.id);
    },
  });
  const completeQuest = useQuestCompletion(token, user?.id);
  const quests = (questsQuery.data ?? []).filter((quest) => (!arenaFilter || quest.arenaId === arenaFilter)
    && (!activeOnly || quest.status === 'ACTIVE'));

  return <main className="page-shell obs-page">
    <header className="obs-page-title"><h1>{missionMode ? 'Vybrat hlavní misi' : activeOnly ? 'Aktivní questy' : 'Questy'}</h1>
      {missionMode && <p>Vyber aktivní quest nebo vytvoř jeden konkrétní další krok.</p>}
      {scopedArena && <p>{scopedArena.name} · Úroveň {scopedArena.level} · {scopedArena.totalXp} XP</p>}
      {arenaFilter && arenasQuery.isSuccess && !scopedArena && <p>Aréna je archivovaná nebo nedostupná.</p>}
      {arenasQuery.isError && <p role="alert">Arény se nepodařilo načíst. <ActionButton onClick={() => void arenasQuery.refetch()}>Načíst znovu</ActionButton></p>}
    </header>
    <div className="obs-progress-links">
      <ActionButton primary aria-expanded={showForm} onClick={() => { effect('click'); showQuestForm(!showForm); }}>{showForm ? 'Zavřít formulář' : 'Nový quest'}</ActionButton>
      {missionMode && <ActionLink to="/">Zpět na denní cestu</ActionLink>}
      {(arenaFilter || activeOnly) && <ActionLink to="/quests">Všechny questy</ActionLink>}
    </div>
    {showForm && <form className="panel obs-quest-form" onSubmit={(event) => {
      event.preventDefault();
      createQuest.mutate();
    }}>
      <label>Šablona questu<select defaultValue="" onChange={(event) => {
        const template = templates.find((item) => item.title === event.target.value);
        if (!template) return;
        setTitle(template.title);
        setType(template.type);
        setOutcome(template.outcome);
      }}>
        <option value="">Vlastní quest</option>
        {templates.map((template) => <option key={template.title}>{template.title}</option>)}
      </select></label>
      <label>Název<input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={150} /></label>
      <label>Očekávaný výsledek<textarea value={outcome} onChange={(e) => setOutcome(e.target.value)} maxLength={500} /></label>
      <label>Termín<input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></label>
      <label>Aréna<select value={effectiveArena} onChange={(e) => setArenaId(e.target.value)} required>
        <option value="">Vyber arénu</option>{formArenas.map((arena) => <option key={arena.id} value={arena.id}>{arena.name}</option>)}
      </select></label>
      <label>Typ<select value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(categories).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>Obtížnost<select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>{Object.entries(difficulties).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>Odměna XP<input type="number" min={0} max={10000} value={xpReward} onChange={(e) => setXpReward(Number(e.target.value))} /></label>
      <ActionButton type="submit" primary disabled={!title.trim() || !effectiveArena || createQuest.isPending}>{createQuest.isPending ? 'Ukládám…' : missionMode ? 'Vytvořit hlavní misi' : 'Uložit quest'}</ActionButton>
      {arenasQuery.isSuccess && !arenas.length && <p className="obs-empty">Nejdřív založ arénu questu na stránce Arény.</p>}
    </form>}
    {questsQuery.isPending && <p role="status">Načítám questy…</p>}
    {questsQuery.isError && <p role="alert">Questy se nepodařilo načíst. <ActionButton onClick={() => void questsQuery.refetch()}>Načíst znovu</ActionButton></p>}
    {createQuest.isError && <p role="alert">{createQuest.error.message}</p>}
    {pin.isError && <p role="alert">{pin.error.message}</p>}
    {completeQuest.isError && <p role="alert">{completeQuest.error.message}</p>}
    {questsQuery.isSuccess && !quests.length && <div className="panel"><h2>Deník čeká na první quest</h2><p className="obs-empty">Zapiš konkrétní krok, který tě posune dál.</p></div>}
    <div className="obs-page-grid">
      {quests.map((quest) => {
        const arena = arenas.find(({ id }) => id === quest.arenaId);
        return <article key={quest.id} id={`quest-${quest.id}`} tabIndex={-1} className="panel obs-quest-card">
        <div className="obs-section-heading"><Icon name="quest" size={25} /><span className="obs-status">{statuses[quest.status ?? 'ACTIVE']}</span></div>
        <h2>{quest.title}</h2>
        {quest.description && <p>{quest.description}</p>}
        {quest.dueAt && <p>Termín · <time dateTime={quest.dueAt}>{new Date(quest.dueAt).toLocaleString('cs-CZ')}</time></p>}
        <p>{categories[quest.type]} · {difficulties[quest.difficulty]} · <strong>{quest.xpReward} XP</strong></p>
        {arena && !arenaFilter && <p>Aréna <ActionLink to={`/quests?arenaId=${arena.id}`}>{arena.name}</ActionLink></p>}
        {focus === quest.id && encounter && <section className="kingdom-encounter" aria-label="Střet z Daily Hunt">
          <CreatureCard id={encounter.target.creatureId} compact/>
          <p>Úkol v Daily Hunt · {encounter.target.title}</p>
          <p>Podmínka vítězství · {encounter.target.condition}</p>
          <p>{quest.status === 'COMPLETED' ? 'Quest splněn' : 'Střet je otevřený'}</p>
          {quest.status === 'COMPLETED' && <ActionLink to={'/hunt?tab=evening&day=' + encounter.day}>Zapsat výsledek do Síně vítězství</ActionLink>}
        </section>}
        {quest.status === 'ACTIVE' && <ActionButton primary onClick={() => missionMode ? pin.mutate(quest.id) : completeQuest.mutate(quest.id)}
          disabled={completeQuest.isPending || pin.isPending}>{missionMode ? 'Nastavit jako hlavní misi' : 'Dokončit quest'}</ActionButton>}
      </article>;
      })}
    </div>
  </main>;
}
