import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bossProgress, huntSlots, type BossEncounter, type BossStage, type HuntDay } from '@forge/domain';
import { api } from '../../lib/api';
import { useForgeAudio } from '../audio/ForgeAudio';
import { ActionButton } from '../shell/ui';
import CreatureCard from './CreatureCard';

type Props = { day:HuntDay; token:string; userId:string };
const slotName = {main:'Hlavní protivník', side1:'Vedlejší protivník I', side2:'Vedlejší protivník II'};
const difficulties = {NORMAL:'Běžná', HARD:'Těžká', EPIC:'Epická'};

export default function BossHunt({day, token, userId}: Props) {
  const {feedback} = useForgeAudio();
  const client = useQueryClient();
  const key = ['private-bosses',userId,day.day] as const;
  const bosses = useQuery({queryKey:key, queryFn:() => api.huntEncounters(token,day.day), gcTime:0});
  const save = useMutation({mutationFn:async (action: {kind:'start'; slot:BossEncounter['slot']; stages:BossStage[]; revision:number}
    | {kind:'step'; id:string; stage:number; step:number} | {kind:'victory'; id:string}) => {
    if (action.kind === 'start') {
      const {slot, stages, revision} = action;
      return {encounter:await api.startBoss(token,{day:day.day, slot, stages, revision}), newVictory:false, firstVictory:false};
    }
    if (action.kind === 'step') return {encounter:await api.confirmBossStep(token,action.id,action.stage,action.step), newVictory:false, firstVictory:false};
    return api.confirmBossVictory(token,action.id);
  }, onSuccess:({encounter,newVictory,firstVictory}, action) => {
    client.setQueryData<BossEncounter[]>(key, existing => [...(existing ?? []).filter(boss => boss.id !== encounter.id), encounter]);
    if (newVictory || action.kind === 'start') {
      void client.invalidateQueries({queryKey:['arenas']});
    }
    if (newVictory) {
      feedback({effect:'opponent',title:firstVictory ? 'První vítězství · Pečeť poraženého bosse' : 'Vítězství · ' + encounter.target.title,
        xp:encounter.awardedXp || undefined});
      void client.invalidateQueries({queryKey:['private-boss-victories',userId]});
      void client.invalidateQueries({queryKey:['progress-character']});
      void client.invalidateQueries({queryKey:['inventory',userId]});
      void client.invalidateQueries({queryKey:['chronicle']});
      void client.invalidateQueries({queryKey:['private-personal-achievements',userId]});
    }
  }});
  if (bosses.isPending) return <p role="status">Načítám střety…</p>;
  if (bosses.isError) return <p role="alert">Střety se nepodařilo načíst. <ActionButton onClick={() => void bosses.refetch()}>Načíst znovu</ActionButton></p>;
  return <>
    {!Object.keys(day.morning?.value ?? {}).length && !bosses.data.length && <p>Nejprve ulož ranní plán s protivníkem.</p>}
    {save.isError && <p role="alert">{save.error.message} <ActionButton onClick={() => void bosses.refetch()}>Načíst střety znovu</ActionButton></p>}
    <div className="hunt-slots">
      {huntSlots.map(slot => {
        const encounter = bosses.data.find(boss => boss.slot === slot);
        const target = day.morning?.value[slot];
        if (encounter) return <article className="hunt-slot" key={encounter.id}>
          <h3>{slotName[slot]} · {encounter.target.title}</h3>
          <CreatureCard id={encounter.target.creatureId} compact />
          <EncounterStatus encounter={encounter} busy={save.isPending}
            step={(stage,step) => save.mutate({kind:'step',id:encounter.id,stage,step})}
            win={() => save.mutate({kind:'victory',id:encounter.id})}/>
        </article>;
        if (!target || !day.morning) return null;
        const {revision} = day.morning;
        return <article className="hunt-slot" key={slot + revision}><h3>{slotName[slot]} · {target.title}</h3>
          <CreatureCard id={target.creatureId} compact />
          <StageEditor condition={target.condition} busy={save.isPending}
            start={stages => save.mutate({kind:'start', slot, stages, revision})}/>
        </article>;
      })}
    </div>
  </>;
}

function StageEditor({condition,busy,start}: {condition:string; busy:boolean; start:(stages:BossStage[]) => void}) {
  const [stages,setStages] = useState([{title:'První fáze',conditions:[condition]}]);
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    start(stages);
  }
  function updateStage(index:number, change: Partial<BossStage>) {
    setStages(current => current.map((stage, position) => position === index ? {...stage,...change} : stage));
  }
  return <form className="hunt-form" onSubmit={submit}>
    {stages.map((stage,index) => <fieldset key={index} className="hunt-slot">
      <legend>Fáze {index + 1}</legend>
      <label>Název fáze <input required maxLength={100} value={stage.title}
        onChange={event => updateStage(index,{title:event.target.value})}/></label>
      {stage.conditions.map((condition,step) => <label key={step}>Podmínka {step + 1}
        <input required maxLength={500} value={condition} onChange={event => {
          const value = event.target.value;
          updateStage(index,{conditions:stage.conditions.map((entry,i) => i === step ? value : entry)});
        }}/></label>)}
      <ActionButton disabled={busy || stage.conditions.length >= 8}
        onClick={() => updateStage(index,{conditions:[...stage.conditions,'']})}>Přidat podmínku</ActionButton>
      {stage.conditions.length > 1 && <ActionButton disabled={busy}
        onClick={() => updateStage(index,{conditions:stage.conditions.slice(0,-1)})}>Odebrat poslední podmínku</ActionButton>}
    </fieldset>)}
    <div className="obs-progress-links">
      <ActionButton disabled={busy || stages.length >= 6} onClick={() => setStages([...stages,{title:'',conditions:['']}])}>Přidat fázi</ActionButton>
      {stages.length > 1 && <ActionButton disabled={busy} onClick={() => setStages(stages.slice(0,-1))}>Odebrat poslední fázi</ActionButton>}
    </div>
    <ActionButton type="submit" disabled={busy} primary>Zahájit střet</ActionButton>
  </form>;
}

function EncounterStatus({encounter,busy,step,win}: {encounter:BossEncounter; busy:boolean; step:(stage:number,step:number) => void; win:() => void}) {
  const state = bossProgress(encounter.stages,encounter.completedSteps);
  return <>
    <p>Obtížnost · {difficulties[encounter.target.difficulty]}</p>
    <label>Odolnost {state.health} % <progress className="obs-meter" max={100} value={state.health}/></label>
    <p>{state.completed} z {state.total} splněných podmínek</p>
    {encounter.target.questId && <Link to={'/quests?focus=' + encounter.target.questId}>Navázaný quest</Link>}
    <ol>{encounter.stages.map((stage,index) => <li key={index} aria-current={state.currentStage === index ? 'step':undefined}>
      <h4>{stage.title}</h4>
      <ul>{stage.conditions.map((condition,i) => <li key={i}>
        {encounter.completedSteps.includes(`${index}:${i}`) ? <span>Splněno · {condition}</span>
          : <><span>{condition} </span>{state.currentStage === index && <ActionButton disabled={busy}
            onClick={() => step(index,i)} aria-label={'Potvrdit splnění: ' + condition}>Potvrdit splnění</ActionButton>}</>}
      </li>)}</ul>
    </li>)}</ol>
    {encounter.defeatedAt ? <p role="status">Vítězství · {encounter.target.questId ? 'odměna náleží questu' : '+' + encounter.awardedXp + ' XP'}</p>
      : <ActionButton disabled={busy || !state.complete} onClick={win} primary>Potvrdit vítězství</ActionButton>}
  </>;
}
