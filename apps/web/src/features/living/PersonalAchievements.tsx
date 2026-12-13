import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { achievementCategories, achievementRarities, achievementSources, type AchievementDefinition, type PersonalAchievement } from '@forge/domain';
import { api } from '../../lib/api';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionButton } from '../shell/ui';

const categories = {warrior:'Warrior',mystic:'Mystic',developer:'Developer',rockstar:'Rockstar',sovereign:'Sovereign',discipline:'Discipline',personal:'Osobní'};
const rarities = {common:'Běžná',rare:'Vzácná',epic:'Epická',legendary:'Legendární'};
const sources = {manual:'Vlastní potvrzení',quests:'Dokončené questy',bosses:'Poražení bossové',records:'Silové rekordy'};
type Props = {token:string;userId:string};
const queryKey = (userId:string) => ['private-personal-achievements',userId];

export default function PersonalAchievements(props:Props) {
  const privacy = usePrivacyMode();
  return privacy ? null : <Editor {...props}/>;
}

function Editor({token,userId}:Props) {
  const client = useQueryClient();
  const read = useQuery({queryKey:queryKey(userId),queryFn:() => api.personalAchievements(token),gcTime:0});
  const [mode,setMode] = useState<PersonalAchievement | 'new'>();
  const [showArchived,setShowArchived] = useState(false);
  const write = useMutation({mutationFn:(act:() => Promise<unknown>) => act(), onSuccess:() => {
    setMode(undefined);
    void client.invalidateQueries({queryKey:queryKey(userId)});
  }});
  return <section className="panel" id="vlastni-achievementy" aria-labelledby="own-achievements-heading">
    <div className="obs-section-heading"><h2 id="own-achievements-heading">Vlastní achievementy</h2>
      <ActionButton onClick={() => setMode('new')}>Nový achievement</ActionButton>
    </div>
    <div className="obs-progress-links">
      <ActionButton disabled={write.isPending} onClick={() => write.mutate(() => api.evaluatePersonalAchievements(token))}>Vyhodnotit uložené výsledky</ActionButton>
      <label><input type="checkbox" checked={showArchived} onChange={event => setShowArchived(event.target.checked)}/> Zobrazit archiv</label>
    </div>
    {write.isError && <p role="alert">{write.error.message}</p>}
    {read.isError && <p role="alert">Achievementy nejsou dostupné.</p>}
    {mode && <AchievementForm key={mode === 'new' ? mode : mode.id} initial={mode === 'new' ? undefined : mode}
      busy={write.isPending} cancel={() => setMode(undefined)} save={input => write.mutate(() => {
        if (mode === 'new') return api.createPersonalAchievement(token,input);
        const {title,description,category,rarity} = input;
        return api.editPersonalAchievement(token,mode.id,{title,description,category,rarity});
      })}/>}
    {read.isPending && <p role="status">Načítám achievementy…</p>}
    {read.isSuccess && (!read.data.length ? <p>Zatím bez vlastních achievementů.</p> : <div className="obs-page-grid">
      {read.data.filter(item => showArchived || !item.archivedAt).map(item => <article key={item.id} className="obs-trophy-card" data-rarity={item.rarity}>
        <h3>{item.title}</h3>
        <p>{item.description}</p>
        <p>{categories[item.category]} · {rarities[item.rarity]}</p>
        <p>{sources[item.source]} · {item.progress}/{item.goal}</p>
        <progress className="obs-meter" aria-label={'Postup: ' + item.title} value={item.progress} max={item.goal}/>
        {item.earnedAt && <p>Odemčeno <time dateTime={item.earnedAt}>{new Date(item.earnedAt).toLocaleDateString('cs-CZ')}</time></p>}
        {item.archivedAt ? <p>V archivu</p> : <div className="obs-progress-links">
          {!item.earnedAt && item.source === 'manual' && <ActionButton disabled={write.isPending}
            onClick={() => write.mutate(() => api.personalAchievementAction(token,item.id,'confirm'))}>Potvrdit splnění</ActionButton>}
          <ActionButton onClick={() => setMode(item)}>Upravit</ActionButton>
          <ActionButton disabled={write.isPending}
            onClick={() => write.mutate(() => api.personalAchievementAction(token,item.id,'archive'))}>Archivovat</ActionButton>
        </div>}
      </article>)}
    </div>)}
  </section>;
}

function AchievementForm({initial,busy,cancel,save}: {initial?:PersonalAchievement;busy:boolean;cancel:() => void;save:(value:AchievementDefinition) => void}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [source,setSource] = useState<AchievementDefinition['source']>(initial?.source ?? 'manual');
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save({id,source,title:String(data.get('title')),description:String(data.get('description')),
      category:data.get('category') as AchievementDefinition['category'],rarity:data.get('rarity') as AchievementDefinition['rarity'],
      goal:initial?.goal ?? (source === 'manual' ? 1 : Number(data.get('goal')))});
  }
  return <form className="living-form" onSubmit={submit}>
    <label>Název achievementu<input name="title" defaultValue={initial?.title} maxLength={100} required/></label>
    <label>Popis a podmínka<textarea name="description" defaultValue={initial?.description} maxLength={800}/></label>
    <label>Kategorie achievementu<select name="category" defaultValue={initial?.category ?? 'personal'}>
      {achievementCategories.map(key => <option key={key} value={key}>{categories[key]}</option>)}
    </select></label>
    <label>Rarita achievementu<select name="rarity" defaultValue={initial?.rarity ?? 'common'}>
      {achievementRarities.map(key => <option key={key} value={key}>{rarities[key]}</option>)}
    </select></label>
    {!initial && <><label>Zdroj progresu<select value={source} onChange={event => setSource(event.target.value as typeof source)}>
      {achievementSources.map(key => <option key={key} value={key}>{sources[key]}</option>)}
    </select></label>
    {source !== 'manual' && <label>Cílový počet<input name="goal" type="number" defaultValue={1} required min={1} max={10_000}/></label>}</>}
    <ActionButton type="submit" disabled={busy} primary>Uložit achievement</ActionButton>
    <ActionButton onClick={cancel}>Zrušit</ActionButton>
  </form>;
}

export function EarnedPersonalAchievements({token,userId}:Props) {
  const read = useQuery({queryKey:queryKey(userId),queryFn:() => api.personalAchievements(token),gcTime:0});
  const earned = read.data?.filter(item => item.earnedAt);
  if (!earned?.length) return null;
  return <ul className="trophy-grid">{earned.map(item => <li className="trophy-pedestal" key={item.id} data-earned="true">{item.title}</li>)}</ul>;
}
