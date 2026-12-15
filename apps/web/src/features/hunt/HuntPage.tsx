import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { calendarDay, creatureSource, creatures, huntDifficulties, huntMoods, huntSlots, matchCreature,
  type BossEncounter, type CreatureId, type EveningExecution, type HuntDay, type HuntHistory, type HuntTarget, type HuntWin,
  type HuntStored, type MorningVision, type WeeklyRaid } from '@forge/domain';
import { api, type HuntSections, type PersonalTemplate, type Quest } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { usePrivacyMode } from '../journal/ForgeTools';
import { useForgeAudio } from '../audio/ForgeAudio';
import { ActionButton, ActionLink, SectionHeading } from '../shell/ui';
import CreatureCard from './CreatureCard';
import BestiaryCatalog from './BestiaryCatalog';
import BossHunt from './BossHunt';
import WeeklyRaids from './WeeklyRaids';
import { morningPayload, useMorningDraft } from './useMorningDraft';
import { Emblem } from '../cinematic/Emblem';
import { gameMaster } from '../cinematic/gameMaster';
import './hunt.css';

type Slot = typeof huntSlots[number];
type HuntChange = { [K in keyof HuntSections]: { section: K; value: HuntSections[K] } }[keyof HuntSections];
type ArenaOption = { id: string; name: string };
const slotName: Record<Slot, string> = { main:'Hlavní', side1:'Vedlejší I', side2:'Vedlejší II' };
const difficultyName = { NORMAL:'Běžná', HARD:'Těžká', EPIC:'Epická' };
const emptyTarget = (): HuntTarget => ({
  title:'', condition:'', arenaId:null, questId:null, difficulty:'NORMAL', creatureId:'construct', source:creatureSource,
});
const emptyWin = (): HuntWin => ({ result:'', arenaId:null, questId:null, plannedSlot:null, creatureId:null, source:null });

function ArenaPicker({ arenas, value, onChange }: { arenas: ArenaOption[]; value: string | null; onChange: (id: string | null) => void }) {
  return <label>Aréna<select value={value ?? ''} onChange={(event) => onChange(event.target.value || null)}>
    <option value="">Bez přiřazené arény</option>
    {value && !arenas.some((arena) => arena.id === value) && <option value={value}>Dříve přiřazená aréna</option>}
    {arenas.map((arena) => <option key={arena.id} value={arena.id}>{arena.name}</option>)}
  </select></label>;
}

function MorningSlot({ slot, value, set, arenas, quests, templates }: {
  slot: Slot; value: HuntTarget; set: (value: HuntTarget) => void; arenas: ArenaOption[]; quests: Quest[]; templates: PersonalTemplate[];
}) {
  const [variation, setVariation] = useState(0);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const suggestions = [...quests.filter(({status}) => status === 'ACTIVE').map((quest) => ({
    title: quest.title, arenaId: quest.arenaId, questId: quest.id,
  })), ...templates.filter(({kind,archived,realm}) => kind !== 'routine' && !archived && realm !== 'mystic')
    .map((template) => ({title:template.title,arenaId:template.arenaId,questId:null}))];
  const suggested = suggestions[suggestionIndex % suggestions.length];
  function creatureFor(text: string, count = 0, arenaId = value.arenaId) {
    return matchCreature({ text, difficulty:value.difficulty, arena:arenas.find(({id}) => id === arenaId)?.name, variation:count }).id;
  }
  return <fieldset className="hunt-slot">
    <legend>{slotName[slot]} protivník</legend>
    <div className="hunt-slot-fields">
      <label>Překážka nebo úkol<input maxLength={140} value={value.title} onChange={(event) => set({ ...value, title:event.target.value })}/></label>
      <label>Podmínka vítězství<textarea maxLength={500} value={value.condition}
        required={!!value.title.trim()} onChange={(event) => set({ ...value, condition:event.target.value })}/></label>
      <ArenaPicker arenas={arenas} value={value.arenaId} onChange={(arenaId) => set({...value,arenaId})}/>
      <label>Navázaný quest<select value={value.questId ?? ''} onChange={(event) => {
        const q = quests.find(({id}) => id === event.target.value);
        set({...value,questId:q?.id ?? null,arenaId:q?.arenaId ?? value.arenaId});
      }}><option value="">Bez questu</option>{quests.filter((quest) => quest.status === 'ACTIVE' || quest.id === value.questId)
        .map((quest) => <option value={quest.id} key={quest.id}>{quest.title}</option>)}</select></label>
      <label>Obtížnost<select value={value.difficulty} onChange={(event) => set({...value,difficulty:event.target.value as HuntTarget['difficulty']})}>
        {huntDifficulties.map((difficulty) => <option key={difficulty} value={difficulty}>{difficultyName[difficulty]}</option>)}
      </select></label>
      <label>Kreatura<select value={value.creatureId} onChange={(event) => set({...value,creatureId:event.target.value as CreatureId})}>
        {creatures.map(({id,name}) => <option key={id} value={id}>{name}</option>)}
      </select></label>
    </div>
    {suggested && <div className="obs-progress-links">
      <ActionButton onClick={() => {
        const title = suggested.title.slice(0,140);
        set({...value,...suggested,title,creatureId:creatureFor(title,0,suggested.arenaId)});
      }}>Použít návrh · {suggested.title}</ActionButton>
      {suggestions.length > 1 && <ActionButton onClick={() => setSuggestionIndex((index) => index + 1)}>Další návrh</ActionButton>}
    </div>}
    <div className="obs-progress-links">
      <ActionButton disabled={!value.title.trim()} onClick={() => {
        set({...value,creatureId:creatureFor(value.title)});
        setVariation(0);
      }}>Přiřadit podle textu</ActionButton>
      <ActionButton disabled={!value.title.trim()} onClick={() => {
        let next = variation + 1;
        if (creatureFor(value.title,next) === value.creatureId) next++;
        set({...value,creatureId:creatureFor(value.title,next)});
        setVariation(next);
      }}>Navrhnout jinou kreaturu</ActionButton>
    </div>
    {value.title.trim() && <CreatureCard id={value.creatureId} compact />}
    {value.questId && <ActionLink to={'/quests?focus=' + value.questId}>Otevřít navázaný quest</ActionLink>}
    <BestiaryCatalog summary="Vybrat z bestiáře" current={value.creatureId}
      onSelect={(creatureId) => set({...value,creatureId})}
      onApplyPreset={({title,condition,creatureId}) => set({...value,title,condition,creatureId})}/>
  </fieldset>;
}

function MorningForm({ day, arenas, quests, templates, draftKey, save, reload }: {
  day: HuntDay; arenas: ArenaOption[]; quests: Quest[]; templates: PersonalTemplate[];
  draftKey: string; save: (value: MorningVision, revision: number) => Promise<HuntStored<MorningVision>>;
  reload: () => Promise<boolean>;
}) {
  const { values, phase, local, savedAt, error, edit, submit, useServer } = useMorningDraft(draftKey, day.morning, save);
  const [fresh, setFresh] = useState(false);
  const [reloading, setReloading] = useState(false);
  const canSave = morningPayload(values) !== undefined;
  const status = phase === 'saving' ? 'Ukládám ranní plán…' : phase === 'saved'
    ? 'Server potvrdil uložení' + (savedAt ? ' v ' + new Intl.DateTimeFormat('cs', {
      timeStyle:'short', timeZone:day.timeZone,
    }).format(savedAt) : '') + '.'
    : phase === 'idle' ? 'Ranní plán zatím není uložený.'
      : local ? 'Rozepsaný plán je uložený v tomto prohlížeči.' : 'Rozepsaný plán se nepodařilo uložit v prohlížeči.';
  return <form className="hunt-form" onSubmit={(event) => {
    event.preventDefault();
    void submit();
  }}>
    <div className="hunt-slots">{huntSlots.map((slot) => <MorningSlot key={slot} slot={slot} value={values[slot] ?? emptyTarget()}
      arenas={arenas} quests={quests} templates={templates} set={(value) => edit({...values,[slot]:value})}/>)}</div>
    <p role="status">{status}</p>
    {savedAt && <p>Poslední potvrzení <time dateTime={savedAt.toISOString()}>{new Intl.DateTimeFormat('cs', {
      dateStyle:'medium', timeStyle:'short', timeZone:day.timeZone,
    }).format(savedAt)}</time></p>}
    {!canSave && <p>Doplň u rozepsaných protivníků úkol i podmínku vítězství.</p>}
    {(phase === 'error' || phase === 'conflict') && <p role="alert">{error}</p>}
    {phase === 'conflict' ? <div className="obs-progress-links">
      <ActionButton disabled={reloading} onClick={async () => {
        setReloading(true);
        setFresh(await reload());
        setReloading(false);
      }}>Načíst aktuální revizi serveru</ActionButton>
      {fresh && <>
        <ActionButton onClick={() => { useServer(); setFresh(false); }}>Zahodit koncept a použít serverovou verzi</ActionButton>
        <ActionButton disabled={!canSave || reloading} onClick={() => { setFresh(false); void submit(true); }}>
          Přepsat aktuální revizi tímto konceptem
        </ActionButton>
      </>}
    </div> : <ActionButton type="submit" primary disabled={phase === 'saving' || !canSave}>Uložit ranní plán</ActionButton>}
  </form>;
}

function EveningForm({ day, arenas, quests, save, busy }: {
  day: HuntDay; arenas: ArenaOption[]; quests: Quest[]; save: (value: EveningExecution) => void; busy: boolean;
}) {
  const [values, setValues] = useState(day.evening?.value ?? { wins:{}, gratitude:'', reflection:'', lesson:'', mood:'' } as EveningExecution);
  const [params] = useSearchParams();
  const gratitude = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (params.get('tab') === 'gratitude') gratitude.current?.focus(); }, [params]);
  function update(slot: Slot, value: HuntWin) { setValues({...values,wins:{ ...values.wins, [slot]:value }}); }
  return <form className="hunt-form" onSubmit={(event) => {
    event.preventDefault();
    save({...values, wins:Object.fromEntries(huntSlots.flatMap((slot) => values.wins[slot]?.result.trim() ? [[slot, values.wins[slot]]] : []))});
  }}>
    {day.evening && <p>{gameMaster({kind:'evening', results:Object.keys(day.evening.value.wins).length})}</p>}
    <div className="hunt-slots">{huntSlots.map((slot) => {
      const value = values.wins[slot] ?? emptyWin();
      return <fieldset className="hunt-slot" key={slot}><legend>{slotName[slot]} vítězství</legend>
        <label>Skutečný výsledek<textarea value={value.result} maxLength={500} onChange={(e) => update(slot,{...value,result:e.target.value})}/></label>
        <label>Ranní záměr<select value={value.plannedSlot ?? ''} onChange={(event) => {
          const plannedSlot = (event.target.value || null) as Slot | null;
          const plan = plannedSlot ? day.morning?.value[plannedSlot] : undefined;
          update(slot,{...value,plannedSlot,arenaId:plan?.arenaId ?? value.arenaId,creatureId:plan?.creatureId ?? null,source:plan?.source ?? null,
            questId:quests.find((quest) => quest.id === plan?.questId && quest.status === 'COMPLETED')?.id ?? value.questId});
        }}><option value="">Vlastní výsledek</option>
          {huntSlots.flatMap((choice) => day.morning?.value[choice] ?
            [<option key={choice} value={choice}>{day.morning.value[choice]?.title}</option>] : [])}
        </select></label>
        <ArenaPicker arenas={arenas} value={value.arenaId} onChange={(arenaId) => update(slot,{...value,arenaId})}/>
        <label>Dokončený quest<select value={value.questId ?? ''} onChange={(event) => update(slot,{...value,questId:event.target.value || null})}>
          <option value="">Bez questu</option>{quests.filter(({status}) => status === 'COMPLETED')
            .map(({id,title}) => <option value={id} key={id}>{title}</option>)}
        </select></label>
        <label>Kreatura<select value={value.creatureId ?? ''} onChange={(event) => {
          const creatureId = (event.target.value || null) as CreatureId | null;
          update(slot,{...value,creatureId,source:creatureId ? creatureSource : null});
        }}><option value="">Bez kreatury</option>{creatures.map(({id,name}) => <option key={id} value={id}>{name}</option>)}</select></label>
        {value.creatureId && <CreatureCard id={value.creatureId} compact/>}
      </fieldset>;
    })}</div>
    <div className="hunt-slots">
      <label>Vděčnost<textarea ref={gratitude} value={values.gratitude} maxLength={2500} onChange={(e) => setValues({...values,gratitude:e.target.value})}/></label>
      <label>Reflexe<textarea value={values.reflection} maxLength={2500} onChange={(e) => setValues({...values,reflection:e.target.value})}/></label>
      <label>Ponaučení<textarea value={values.lesson} maxLength={2500} onChange={(e) => setValues({...values,lesson:e.target.value})}/></label>
    </div>
    <label>Pocit ze dne<select value={values.mood} onChange={(e) => setValues({...values,mood:e.target.value as EveningExecution['mood']})}>
      <option value="">Nevybráno</option>{huntMoods.map((mood) => <option key={mood}>{mood}</option>)}
    </select></label>
    <ActionButton type="submit" primary disabled={busy}>Uložit skutečné výsledky</ActionButton>
  </form>;
}

function History({ history, arenas, bosses }: { history: HuntHistory; arenas: ArenaOption[]; bosses?: BossEncounter[] }) {
  const victories = history.flatMap((day) => huntSlots.flatMap((slot) => {
    const win = day.evening?.value.wins[slot];
    return win ? [{...win,slot,day:day.day, reflection:day.evening?.value.reflection}] : [];
  }));
  const encounters = history.flatMap((day) => Object.values(day.morning?.value ?? {}).flatMap((target) =>
    target ? [{ id:target.creatureId, day:day.day, title:target.title }] : []));
  const encounterWins = bosses ?? [];
  const countByCreature: Partial<Record<CreatureId,number>> = {};
  const bossSlots = new Set(encounterWins.map(boss => `${boss.day}/${boss.slot}/${boss.target.creatureId}`));
  for (const boss of encounterWins) {
    const id = boss.target.creatureId;
    countByCreature[id] = (countByCreature[id] ?? 0) + 1;
  }
  for (const win of victories) {
    const id = win.creatureId;
    if (id && !bossSlots.has(`${win.day}/${win.plannedSlot}/${id}`)) {
      countByCreature[id] = (countByCreature[id] ?? 0) + 1;
    }
  }
  return <div className="hunt-history">
    <section className="panel"><SectionHeading title="Historie ranních plánů" />
      {history.some(day => day.morning) ? <ul>{history.filter(day => day.morning).map(day =>
        <li key={day.day}><Link to={'?tab=morning&day=' + day.day}>{day.day}</Link>
          {' · '}{Object.keys(day.morning?.value ?? {}).length} protivníci</li>)}</ul> : <p>Zatím bez uloženého ranního plánu.</p>}
    </section>
    <section className="panel"><SectionHeading title="Síň vítězství" />
      {!victories.length && <p>Zde se objeví skutečné výsledky z večerních záznamů.</p>}
      <div className="hunt-slots">{victories.map((win) => <article className="hunt-slot" key={win.day + win.slot}>
        <h3>{slotName[win.slot]} vítězství</h3><span>{win.day} {arenas.find(({id}) => id === win.arenaId)?.name}</span>
        {win.creatureId && <CreatureCard id={win.creatureId} compact/>}<p>{win.result}</p>
        {win.reflection && <details><summary>Reflexe</summary><p>{win.reflection}</p></details>}
        <Link to={'?tab=evening&day=' + win.day}>Upravit záznam dne</Link>
      </article>)}</div>
    </section>
    <section className="panel"><SectionHeading title="Bestiář" />
      {creatures.every(({id}) => !encounters.some((item) => item.id === id) && !victories.some((item) => item.creatureId === id))
        && <p>První kreatury objevíš zapsáním ranního plánu nebo vítězství.</p>}
      <div className="hunt-slots">{creatures.map(({id}) => {
        const seen = encounters.filter((item) => item.id === id);
        const won = victories.filter((item) => item.creatureId === id);
        const dates = [...seen, ...won].map(({day}) => day).sort();
        return dates.length > 0 && <article className="hunt-slot" key={id}><CreatureCard id={id}/>
          <p>Vítězství {won.length} · Ranní setkání {seen.length}</p>
          <p>{dates[0]} až {dates.at(-1)}</p>
          {seen.length > 1 && <p>Opakující se typ překážky</p>}
          {seen.length > 0 && <details><summary>Historie setkání</summary>
            <ul>{seen.map((item,index) => <li key={item.day + index}><Link to={'?tab=morning&day=' + item.day}>{item.day} · {item.title}</Link></li>)}</ul>
          </details>}
        </article>;
      })}</div>
      <BestiaryCatalog summary="Celý katalog protivníků" victories={bosses ? countByCreature : undefined}/>
    </section>
  </div>;
}

export default function HuntPage() {
  const privacy = usePrivacyMode();
  const {token,user} = useAuth();
  return <main className="page-shell obs-page hunt-page">
    <header className="obs-page-title"><h1>Daily Hunt</h1></header>
    {privacy ? <section className="panel"><p>Daily Hunt je v režimu soukromí skrytý.</p></section> : token && user && <PrivateHunt token={token} userId={user.id}/>}
  </main>;
}

function PrivateHunt({ token, userId }: { token: string; userId: string }) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const tab = params.get('tab') ?? 'morning';
  const requested = params.get('day') ?? undefined;
  const client = useQueryClient();
  const { feedback } = useForgeAudio();
  const key = ['private-hunt',token,requested] as const;
  const today = useQuery({queryKey:key,queryFn:() => api.hunt(token,requested),gcTime:0,retry:false,
    refetchInterval:requested ? false : 30_000});
  const history = useQuery({queryKey:['private-hunt-history',token],queryFn:() => api.huntHistory(token),enabled:tab === 'history',gcTime:0,retry:false});
  const bossVictories = useQuery({queryKey:['private-boss-victories',userId],queryFn:() => api.huntVictories(token),
    enabled:tab === 'history',gcTime:0,retry:false});
  const arenas = useQuery({queryKey:['arenas'],queryFn:() => api.getArenas(token)});
  const quests = useQuery({queryKey:['quests'],queryFn:() => api.getQuests(token)});
  const world = useQuery({queryKey:['private-world',token],queryFn:() => api.personalWorld(token),gcTime:0});
  const save = useMutation({
    mutationFn: async ({ section,value }: HuntChange) => {
      const day = today.data!;
      return { section,saved:await api.saveHunt(token,section,day.day,day[section]?.revision ?? 0,value) };
    },
    onSuccess: ({section,saved}) => {
      client.setQueryData<HuntDay>(key,(day) => day && ({...day,[section]:saved}));
      void client.invalidateQueries({queryKey:['private-hunt-history',token]});
      if (section === 'evening' && saved.newVictory) {
        feedback({effect:'opponent',title:'Vítězství zapsána'});
      }
    },
  });
  const day = today.data;
  const savedVictory = save.data?.section==='evening' && save.data.saved.newVictory
    ? (save.data.saved.value as EveningExecution).wins.main : undefined;
  function saveRaid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    save.mutate({section:'raid',value:{title:String(fields.get('title')),condition:String(fields.get('condition')),completed:fields.has('complete')}});
  }
  return <>
    <nav className="obs-progress-links" aria-label="Daily Hunt">
      {([['morning','Ranní plán'],['bosses','Střety'],['evening','Večerní výsledky'],['history','Síň a bestiář'],['raid','Týdenní raid']] as const).map(([id,label]) =>
        <Link className={'forge-button' + (id === tab || (tab === 'gratitude' && id === 'evening') ? ' forge-button-primary' : '')}
          aria-current={id === tab ? 'page' : undefined} key={id} to={'?tab=' + id + (requested ? '&day=' + encodeURIComponent(requested) : '')}>{label}</Link>)}
      {!!requested && <ActionLink to={'?tab=' + encodeURIComponent(tab)}>Zpět na dnešek</ActionLink>}
      <ActionLink to="/world">Osobní šablony</ActionLink>
    </nav>
    <label>Datum plánu <input type="date" min="2000-01-03" value={requested ?? day?.day ?? ''}
      max={day ? calendarDay(new Date(), day.timeZone) : undefined}
      onChange={event => {
        const next = new URLSearchParams(params);
        if (event.target.value) next.set('day', event.target.value);
        else next.delete('day');
        setParams(next);
      }} /></label>
    {(today.isError || history.isError) && <p role="alert">Záznam se nepodařilo načíst. <ActionButton onClick={() => void (tab === 'history' ? history.refetch() : today.refetch())}>Načíst znovu</ActionButton></p>}
    {save.isError && <p role="alert">{save.error.message} <ActionButton onClick={() => { save.reset(); void today.refetch(); }}>Načíst uloženou verzi</ActionButton></p>}
    {save.isSuccess && <p role="status">Uloženo</p>}
    {savedVictory && tab==='evening' && <div className="panel cinematic-preview">
      <Emblem id="dragon"/>{savedVictory.creatureId && <CreatureCard id={savedVictory.creatureId} compact/>}
      <p><strong>Hlavní vítězství uloženo</strong><br/>{savedVictory.result}</p>
    </div>}
    {tab === 'history' && bossVictories.isError && <p role="status">Souhrn poražených protivníků se nepodařilo načíst.</p>}
    {tab === 'history' ? (history.data ? <History history={history.data} arenas={arenas.data ?? []} bosses={bossVictories.data}/> : !history.isError && <p role="status">Načítám kroniku…</p>)
      : day ? <section className="panel">
        <SectionHeading title={tab === 'bosses' ? 'Střety' : tab === 'raid' ? 'Týdenní raid' : tab === 'morning' ? 'Morning Vision' : 'Evening Execution'} />
        <p>{tab === 'raid' ? day.week : day.day} · {day.timeZone}</p>
        {tab === 'bosses' ? <BossHunt key={userId + ':' + day.day} day={day} token={token} userId={userId}/>
          : tab === 'morning' ? <MorningForm key={userId + ':' + day.day} day={day} arenas={arenas.data ?? []} quests={quests.data ?? []}
          templates={world.data?.templates ?? []} draftKey={'forge-daily-hunt-draft:' + userId + ':' + day.day}
          reload={async () => (await today.refetch()).isSuccess}
          save={async (value, revision) => {
            const stored = await api.saveHunt(token, 'morning', day.day, revision, value);
            client.setQueryData<HuntDay>(key, (cached) => cached?.day === day.day ? {...cached, morning:stored} : cached);
            void client.invalidateQueries({queryKey:['private-hunt-history',token]});
            void client.invalidateQueries({queryKey:['private-hunt-summary',userId]});
            return stored;
          }}/>
          : tab === 'raid' ? <>
            <WeeklyRaids week={day.week} token={token} userId={userId} quests={quests.data ?? []}/>
            <details open={Boolean(day.raid)}><summary>Původní týdenní zápis</summary>
            <form className="hunt-form" key={day.week + ':' + day.raid?.revision} onSubmit={saveRaid}>
            <label>Název raidu<input name="title" defaultValue={day.raid?.value.title} required maxLength={140}/></label>
            <label>Podmínka dokončení<textarea name="condition" defaultValue={day.raid?.value.condition} required maxLength={500}/></label>
            <label><input type="checkbox" name="complete" defaultChecked={(day.raid?.value as WeeklyRaid | undefined)?.completed}/> Raid dokončen</label>
            <ActionButton primary type="submit" disabled={save.isPending}>Uložit raid</ActionButton>
          </form></details></> : <EveningForm key={location.pathname + day.day + day.evening?.revision} day={day} arenas={arenas.data ?? []} quests={quests.data ?? []}
            busy={save.isPending} save={(value) => save.mutate({section:'evening',value})}/>}
      </section> : !today.isError && <p role="status">Načítám den…</p>}
  </>;
}
