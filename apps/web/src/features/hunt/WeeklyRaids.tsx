import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { raidProgress, raidWeekEnd, type RaidChange, type RaidDefinition, type RaidPhase, type RaidRun } from '@forge/domain';
import { api, type Quest } from '../../lib/api';
import { ActionButton } from '../shell/ui';

type Props = { token:string; userId:string; week:string; quests:Quest[] };
type Action = { create:RaidDefinition & {id:string} } | {raid:RaidRun; change:RaidChange};
const emptyPhase = (role: RaidPhase['role']): RaidPhase => ({role,title:'',conditions:[''],questId:null});
const stateNames = {active:'Rozpracováno',completed:'Dokončeno',abandoned:'Ukončeno'};

export default function WeeklyRaids({token,userId,week,quests}: Props) {
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<string>();
  const client = useQueryClient();
  const key = ['private-weekly-raids',userId] as const;
  const query = useQuery({queryKey:key,queryFn:() => api.weeklyRaids(token),gcTime:0,retry:false});
  const save = useMutation({mutationFn:(action:Action) => 'create' in action ? api.createWeeklyRaid(token,action.create)
    : api.updateWeeklyRaid(token,action.raid.id,action.raid.revision,action.change),
  onSuccess:(raid) => {
    client.setQueryData<RaidRun[]>(key, existing => [raid,...(existing ?? []).filter(item => item.id !== raid.id)]
      .sort((a,b) => b.week.localeCompare(a.week) || a.id.localeCompare(b.id)));
    setSelected(raid.id);
    setCreating(false);
  }});
  if (query.isPending) return <p role="status">Načítám týdenní raidy…</p>;
  if (query.isError) return <p role="alert">Týdenní raidy se nepodařilo načíst. <ActionButton onClick={() => void query.refetch()}>Načíst znovu</ActionButton></p>;
  const record = query.data.find(item => item.id === selected)
    ?? query.data.find(item => item.state === 'active' && !item.archivedAt && item.week === week);
  return <div className="hunt-form">
    {save.isError && <p role="alert">{save.error.message} <ActionButton onClick={() => void query.refetch()}>Načíst aktuální stav</ActionButton></p>}
    {query.data.length > 0 && <label>Historie raidů <select value={record?.id ?? ''} onChange={event => {
      save.reset();
      setSelected(event.target.value);
      setCreating(false);
    }}>
      <option value="">Vyber záznam</option>
      {query.data.map(raid => <option key={raid.id} value={raid.id}>{raid.week} · {raid.title} · {raid.archivedAt ? 'Archiv' : stateNames[raid.state]}</option>)}
    </select></label>}
    <div><ActionButton disabled={save.isPending} onClick={() => { save.reset(); setCreating(!creating); }}>
      {creating ? 'Zavřít editor' : 'Naplánovat týdenní raid'}</ActionButton></div>
    {creating ? <RaidEditor key={week} week={week} quests={quests} busy={save.isPending} create={create => save.mutate({create})}/>
      : record && <RaidDetail key={record.id + ':' + record.week} raid={record} busy={save.isPending}
        update={change => save.mutate({raid:record,change})}/>}
  </div>;
}

function RaidEditor({week,quests,busy,create}: {week:string;quests:Quest[];busy:boolean;create:(input:RaidDefinition & {id:string}) => void}) {
  const [id] = useState(() => crypto.randomUUID());
  const [start, setStart] = useState(week);
  const [title, setTitle] = useState('');
  const [phases, setPhases] = useState(() => [emptyPhase('main')]);
  function updatePhase(index:number, change:Partial<RaidPhase>) {
    setPhases(current => current.map((phase,i) => i === index ? {...phase,...change} : phase));
  }
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    create({id,title,week:start,phases});
  }
  return <form className="hunt-form" onSubmit={submit}>
    <label>Název nového raidu <input required maxLength={140} value={title} onChange={event => setTitle(event.target.value)}/></label>
    <label>Pondělí raidu <input type="date" min="2000-01-03" max="9999-12-20" step={7} required value={start}
      onChange={event => setStart(event.target.value)}/></label>
    {phases.map((phase,index) => <fieldset className="hunt-slot" key={index}>
      <legend>{phase.role === 'main' ? 'Hlavní protivník' : 'Vedlejší protivník'} · fáze {index + 1}</legend>
      <label>Název fáze <input required maxLength={100} value={phase.title} onChange={event => updatePhase(index,{title:event.target.value})}/></label>
      <label>Navázaný quest <select value={phase.questId ?? ''} onChange={event => updatePhase(index,{questId:event.target.value || null})}>
        <option value="">Bez questu</option>
        {quests.filter(quest => quest.status === 'ACTIVE' || quest.status === 'COMPLETED')
          .map(quest => <option key={quest.id} value={quest.id}>{quest.title}</option>)}
      </select></label>
      {phase.conditions.map((condition,step) => <label key={step}>Podmínka {step + 1}
        <input required maxLength={500} value={condition} onChange={event => {
          const value = event.target.value;
          updatePhase(index,{conditions:phase.conditions.map((entry,i) => i === step ? value : entry)});
        }}/></label>)}
      <ActionButton disabled={busy || phase.conditions.length >= 8}
        onClick={() => updatePhase(index,{conditions:[...phase.conditions,'']})}>Přidat podmínku</ActionButton>
      {phase.conditions.length > 1 && <ActionButton disabled={busy}
        onClick={() => updatePhase(index,{conditions:phase.conditions.slice(0,-1)})}>Odebrat poslední podmínku</ActionButton>}
    </fieldset>)}
    <div className="obs-progress-links">
      <ActionButton disabled={busy || phases.length >= 8}
        onClick={() => setPhases([...phases,emptyPhase('support')])}>Přidat fázi</ActionButton>
      {phases.length > 1 && <ActionButton disabled={busy} onClick={() => setPhases(phases.slice(0,-1))}>Odebrat poslední fázi</ActionButton>}
      <ActionButton primary type="submit" disabled={busy}>Uložit nový raid</ActionButton>
    </div>
  </form>;
}

function RaidDetail({raid,busy,update}: {raid:RaidRun;busy:boolean;update:(change:RaidChange) => void}) {
  const [week, setWeek] = useState(raid.week);
  const [confirm, setConfirm] = useState<'abandon' | 'archive'>();
  const progress = raidProgress(raid);
  const open = raid.state === 'active' && !raid.archivedAt;
  return <article className="hunt-slot">
    <h3>{raid.title}</h3>
    <p>{raid.week} až {raidWeekEnd(raid.week)} · {stateNames[raid.state]}{raid.archivedAt ? ' · Archiv' : ''}</p>
    <label>Postup <progress className="obs-meter" max={progress.total} value={progress.completed}/></label>
    <p>{progress.completed} z {progress.total} splněných podmínek</p>
    <ol>{raid.phases.map((phase,index) => <li key={index} aria-current={progress.activePhase === index && open ? 'step':undefined}>
      <h4>{phase.title} · {phase.role === 'main' ? 'Hlavní' : 'Vedlejší'}</h4>
      {phase.questId && <Link to={'/quests?focus=' + phase.questId}>Navázaný quest</Link>}
      <ul>{phase.conditions.map((condition,step) => {
        const completedAt = raid.completed[`${index}:${step}`];
        return <li key={step}>{condition}{completedAt
          ? <time dateTime={completedAt}> · Splněno {new Date(completedAt).toLocaleString('cs-CZ')}</time>
          : open && progress.activePhase === index && <ActionButton disabled={busy} aria-label={'Potvrdit splnění: ' + condition}
            onClick={() => update({kind:'step',phase:index,step})}>Potvrdit splnění</ActionButton>}</li>;
      })}</ul>
    </li>)}</ol>
    {open && <>
      <form className="obs-progress-links" onSubmit={event => {event.preventDefault(); update({kind:'reschedule',week});}}>
        <label>Přesunout na pondělí <input type="date" min="2000-01-03" max="9999-12-20" step={7} required value={week}
          onChange={event => setWeek(event.target.value)}/></label>
        <ActionButton type="submit" disabled={busy || week === raid.week}>Přesunout raid</ActionButton>
      </form>
      <ActionButton primary disabled={busy || progress.completed !== progress.total} onClick={() => update({kind:'complete'})}>Dokončit raid</ActionButton>
      <ActionButton disabled={busy} onClick={() => setConfirm('abandon')}>Ukončit raid</ActionButton>
    </>}
    {!raid.archivedAt && <ActionButton disabled={busy} onClick={() => setConfirm('archive')}>Archivovat raid</ActionButton>}
    {confirm && !raid.archivedAt && (confirm !== 'abandon' || open) && <div className="obs-progress-links">
      <p>Potvrzené podmínky zůstanou v historii.</p>
      <ActionButton disabled={busy} onClick={() => {update({kind:confirm});setConfirm(undefined);}}>
        {confirm === 'archive' ? 'Potvrdit archivaci' : 'Potvrdit ukončení'}</ActionButton>
      <ActionButton onClick={() => setConfirm(undefined)}>Zrušit</ActionButton>
    </div>}
  </article>;
}
