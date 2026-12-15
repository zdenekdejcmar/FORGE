import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { talentBranches, talentBranchNames, talentRanks, talentThresholds, type TalentBranch, type TalentDefinition } from '@forge/domain';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionButton, ActionLink } from '../shell/ui';

export default function TalentObservatory() {
  const {token,user} = useAuth();
  const privacy = usePrivacyMode();
  return <main className="page-shell living-page obs-page">
    <header className="obs-page-title"><h1>Observatoř talentů</h1></header>
    {privacy ? <p>Doklady a talenty jsou v režimu soukromí skryté.</p>
      : token && user && <Constellation key={user.id} owner={user.id} token={token} />}
  </main>;
}

function Constellation({ owner, token }: { owner: string; token: string }) {
  const [branch, setBranch] = useState<TalentBranch>('engineering');
  const [editor, setEditor] = useState<{id: string; talent?: TalentDefinition}>();
  const formHeading = useRef<HTMLHeadingElement>(null);
  const client = useQueryClient();
  const key = ['private-talents', owner] as const;
  const skills = useQuery({queryKey:key,queryFn:({signal}) => api.talents(token,signal),gcTime:0});
  const quests = useQuery({queryKey:['quests'],queryFn:() => api.getQuests(token),enabled:!!editor?.talent});
  const save = useMutation({
    mutationFn: async ({summary, questId}: {summary: string; questId: string | null}) => {
      if (!editor) return;
      if (editor.talent) await api.recordTalentEvidence(token, editor.id, {talentId:editor.talent.id,summary,questId});
      else await api.createTalent(token,editor.id,{name:summary,branch});
    },
    onSuccess: () => { setEditor(undefined); void client.invalidateQueries({queryKey:key}); },
  });
  function open(talent?: TalentDefinition) {
    save.reset();
    setEditor({id:crypto.randomUUID(),talent});
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    save.mutate({summary:String(form.get('summary') ?? ''),questId:String(form.get('quest') ?? '') || null});
  }
  const data = skills.data;
  const progress = data ? talentRanks(data.definitions,data.evidence) : undefined;
  useEffect(() => { if (editor) formHeading.current?.focus(); }, [editor]);
  return <>
    <p>Za každý doložený výstup získáš 1 talentové XP. Stupně se otevírají při 1, 3 a 6 XP po splnění předpokladů.</p>
    <div className="obs-progress-links" role="group" aria-label="Větve talentů">
      {talentBranches.map((id) => <ActionButton key={id} aria-pressed={branch === id} primary={branch === id}
        disabled={save.isPending} onClick={() => {setBranch(id);setEditor(undefined);save.reset();}}>{talentBranchNames[id]}</ActionButton>)}
    </div>
    <div className="obs-progress-links">
      <ActionButton disabled={save.isPending} onClick={() => open()}>Vlastní talent</ActionButton>
      <ActionLink to="/citadel">Zpět do citadely</ActionLink>
    </div>
    {editor && <form className="panel hunt-form" key={editor.id} onSubmit={submit}>
      <h2 ref={formHeading} tabIndex={-1}>{editor.talent ? 'Doklad · ' + editor.talent.name : 'Nový talent · ' + talentBranchNames[branch]}</h2>
      {editor.talent ? <>
        <label>Co bylo dokončeno nebo kde je výstup <textarea name="summary" required maxLength={1000} /></label>
        <label>Dokončený quest <select name="quest" defaultValue="">
          <option value="">Bez přiřazeného questu</option>
          {quests.data?.filter(({status}) => status === 'COMPLETED').map(({id,title}) => <option value={id} key={id}>{title}</option>)}
        </select></label>
        {quests.isError && <p role="status">Questy se nepodařilo načíst. <ActionButton onClick={() => void quests.refetch()}>Načíst znovu</ActionButton></p>}
      </> : <label>Název talentu <input name="summary" required minLength={2} maxLength={100} /></label>}
      <div className="obs-progress-links">
        <ActionButton type="submit" primary disabled={save.isPending}>{editor.talent ? 'Uložit doklad' : 'Uložit talent'}</ActionButton>
        <ActionButton disabled={save.isPending} onClick={() => {setEditor(undefined);save.reset();}}>Zavřít formulář</ActionButton>
      </div>
      {save.isError && <p role="alert">{save.error.message}</p>}
    </form>}
    {skills.isPending && <p role="status">Načítám postup talentů…</p>}
    {skills.isError && <p role="alert">Postup se nepodařilo načíst. <ActionButton onClick={() => void skills.refetch()}>Načíst znovu</ActionButton></p>}
    {data && progress && <div className="obs-page-grid">
      {data.definitions.filter((talent) => talent.branch === branch).map((talent) => {
        const xp = progress.counts.get(talent.id) ?? 0;
        const rank = progress.ranks.get(talent.id) ?? 0;
        const blocked = talent.requires.filter((id) => !progress.ranks.get(id));
        const history = data.evidence.filter(({talentId}) => talentId === talent.id);
        const next = talentThresholds[rank];
        return <article className="panel obs-quest-card" key={talent.id}>
          <h2>{talent.name}</h2>
          <p>Stupeň {rank} · {xp} talentových XP</p>
          {blocked.length ? <p>Předpoklady · {blocked.map((id) => data.definitions.find((item) => item.id === id)?.name).join(', ')}</p>
            : next && <p>Další stupeň při {next} XP</p>}
          <ActionButton disabled={save.isPending} onClick={() => open(talent)}>Přidat doklad</ActionButton>
          {!!history.length && <details><summary>Historie dokladů</summary><ul className="realm-history">
            {history.map(({id,day,summary,note,next,source,questId,confirmed}) => <li key={source + ':' + id}>
              <strong>{summary}</strong> · <time dateTime={day}>{day}</time>
              {note && <p>{note}</p>}
              {next && <p>Další krok · {next}</p>}
              {!confirmed && <p>Čeká na dokončení nebo ověření.</p>}
              {source === 'career' && <ActionLink to={'/realms/developer?focus=' + encodeURIComponent(id)}>Profesní záznam</ActionLink>}
              {questId && <ActionLink to={'/quests?focus=' + encodeURIComponent(questId)}>Dokončený quest</ActionLink>}
              {source === 'manual' && <p>Vlastní doložený záznam</p>}
            </li>)}
          </ul></details>}
        </article>;
      })}
    </div>}
  </>;
}
