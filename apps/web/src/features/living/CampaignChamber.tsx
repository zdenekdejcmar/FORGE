import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import type { ProjectCampaign, ProjectCampaignPlan } from '@forge/domain';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionButton, ActionLink, Meter } from '../shell/ui';
import { gameMaster } from '../cinematic/gameMaster';

export default function CampaignChamber() {
  const { token, user } = useAuth();
  const privacy = usePrivacyMode();
  return <main className="page-shell living-page obs-page">
    <header className="obs-page-title"><h1>Komnata kampaní</h1></header>
    {privacy ? <p>Kampaně jsou v režimu soukromí skryté.</p>
      : token && user && <Campaigns key={user.id} token={token} owner={user.id} />}
  </main>;
}

function Campaigns({ token, owner }: { token: string; owner: string }) {
  const [params] = useSearchParams();
  const arena = params.get('arenaId');
  const [draft, setDraft] = useState<string>();
  const client = useQueryClient();
  const key = ['private-project-campaigns', owner] as const;
  const projects = useQuery({queryKey: key, queryFn: ({signal}) => api.projectCampaigns(token, signal), gcTime: 0});
  const arenas = useQuery({queryKey: ['arenas'], queryFn: () => api.getArenas(token), enabled: !!draft});
  const quests = useQuery({queryKey: ['quests'], queryFn: () => api.getQuests(token), enabled: !!draft});
  function refresh() {
    void client.invalidateQueries({queryKey: key});
    void client.invalidateQueries({queryKey: ['private-campaign-overview', owner]});
    void client.invalidateQueries({queryKey: ['arenas', 'map', owner]});
  }
  const create = useMutation({
    mutationFn: ({ id, plan }: { id: string; plan: ProjectCampaignPlan }) => api.createProjectCampaign(token, id, plan),
    onSuccess: () => { setDraft(undefined); refresh(); },
  });
  const items = projects.data?.filter((project) => !arena || project.arenaIds.includes(arena)) ?? [];
  return <>
    <div className="obs-progress-links">
      <ActionButton primary aria-expanded={!!draft} disabled={create.isPending} onClick={() => {
        create.reset();
        setDraft(draft ? undefined : crypto.randomUUID());
      }}>{draft ? 'Zavřít formulář' : 'Nová kampaň'}</ActionButton>
      {arena && <ActionLink to="/campaigns">Všechny kampaně</ActionLink>}
      <ActionLink to="/citadel">Zpět do citadely</ActionLink>
    </div>
    {draft && <CampaignForm key={draft} arena={arena} arenas={arenas.data ?? []}
      quests={quests.data?.filter(({status}) => status === 'ACTIVE' || status === 'COMPLETED') ?? []}
      ready={arenas.isSuccess && quests.isSuccess} pending={create.isPending}
      save={(plan) => create.mutate({ id: draft, plan })} />}
    {draft && (arenas.isError || quests.isError) && <p role="alert">Arény nebo questy se nepodařilo načíst.</p>}
    {create.isError && <p role="alert">{create.error.message}</p>}
    {projects.isPending && <p role="status">Načítám kampaně…</p>}
    {projects.isError && <p role="alert">Kampaně se nepodařilo načíst. <ActionButton onClick={() => void projects.refetch()}>Načíst znovu</ActionButton></p>}
    {projects.isSuccess && !items.length && <p>V tomto přehledu zatím nejsou žádné kampaně.</p>}
    <div className="obs-page-grid">
      {items.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} token={token} refresh={refresh} />)}
    </div>
  </>;
}

function CampaignForm({ arena, arenas, quests, pending, ready, save }: {
  arena: string | null;
  arenas: { id: string; name: string }[];
  quests: { id: string; title: string }[];
  pending: boolean;
  ready: boolean;
  save: (plan: ProjectCampaignPlan) => void;
}) {
  const [chapterCount, setChapterCount] = useState(1);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '');
    save({
      name: value('name'), goal: value('goal'), story: value('story'), startsOn: value('startsOn'),
      targetOn: value('targetOn'), reward: value('reward'), arenaIds: form.getAll('arena').map(String),
      chapters: Array.from({length: chapterCount}, (_, index) => {
        const quest = value('quest-' + index);
        return { name: value('name-' + index), milestone: value('milestone-' + index), questIds: quest ? [quest] : [] };
      }),
    });
  }
  return <form className="panel hunt-form" onSubmit={submit}>
    <label>Název kampaně <input name="name" required maxLength={120} /></label>
    <label>Cíl <textarea name="goal" required maxLength={500} /></label>
    <label>Příběh <textarea name="story" maxLength={2000} /></label>
    <label>Začátek <input name="startsOn" type="date" required /></label>
    <label>Cílový termín <input name="targetOn" type="date" /></label>
    <label>Vlastní závěrečná odměna <input name="reward" maxLength={200} /></label>
    {!!arenas.length && <fieldset><legend>Přiřazené arény</legend>
      {arenas.map(({id, name}) => <label key={id}><input type="checkbox" name="arena" value={id} defaultChecked={arena === id} /> {name}</label>)}
    </fieldset>}
    {Array.from({ length: chapterCount }, (_, index) => <fieldset key={index} className="hunt-slot">
      <legend>Kapitola {index + 1}</legend>
      <label>Název kapitoly <input name={'name-' + index} required maxLength={120} /></label>
      <label>Podmínka milníku <textarea name={'milestone-' + index} required maxLength={500} /></label>
      <label>Přiřazený quest <select name={'quest-' + index} defaultValue="">
        <option value="">Bez přiřazeného questu</option>
        {quests.map(({id, title}) => <option value={id} key={id}>{title}</option>)}
      </select></label>
    </fieldset>)}
    <div className="obs-progress-links">
      <ActionButton disabled={chapterCount >= 12 || pending} onClick={() => setChapterCount(chapterCount + 1)}>Přidat kapitolu</ActionButton>
      {chapterCount > 1 && <ActionButton disabled={pending} onClick={() => setChapterCount(chapterCount - 1)}>Odebrat poslední kapitolu</ActionButton>}
      <ActionButton type="submit" primary disabled={!ready || pending}>Uložit kampaň</ActionButton>
    </div>
  </form>;
}

function CampaignCard({ campaign, token, refresh }: { campaign: ProjectCampaign; token: string; refresh: () => void }) {
  const count = Object.keys(campaign.confirmed).length;
  const confirm = useMutation({
    mutationFn: ({ index, evidence }: { index: number; evidence: string }) => api.confirmCampaignChapter(token, campaign.id, index, evidence),
    onSuccess: refresh,
  });
  return <article className="panel obs-quest-card">
    <h2>{campaign.name}</h2>
    <p>{campaign.goal}</p>
    {campaign.story && <p>{campaign.story}</p>}
    <p><time dateTime={campaign.startsOn}>{campaign.startsOn}</time>
      {campaign.targetOn && <> · Termín <time dateTime={campaign.targetOn}>{campaign.targetOn}</time></>}</p>
    <p>{count} / {campaign.chapters.length} uzavřených kapitol</p>
    <Meter label={'Postup kampaně ' + campaign.name} value={count * 100 / campaign.chapters.length} />
    {count > 0 && <p>{gameMaster({kind:campaign.completedAt ? 'campaign' : 'chapter'})}</p>}
    {campaign.reward && <p>{campaign.completedAt ? 'Zasloužená odměna' : 'Závěrečná odměna'} · {campaign.reward}</p>}
    <ol>{campaign.chapters.map(({ name, milestone, questIds }, index) => {
      const proof = campaign.confirmed[index];
      return <li key={index}>
        <h3>{name}</h3>
        <p>{milestone}</p>
        {questIds.map((id) => <ActionLink to={'/quests?focus=' + encodeURIComponent(id)} key={id}>Otevřít přiřazený quest</ActionLink>)}
        {proof && <p>Doloženo <time dateTime={proof.confirmedAt}>{new Date(proof.confirmedAt).toLocaleDateString('cs-CZ')}</time> · {proof.evidence}</p>}
        {!proof && index === count && <form className="hunt-form" onSubmit={(event) => {
          event.preventDefault();
          const evidence = String(new FormData(event.currentTarget).get('evidence') ?? '');
          confirm.mutate({ index, evidence });
        }}>
          <label>Jak byl milník splněn <textarea name="evidence" required maxLength={1000} /></label>
          <ActionButton type="submit" primary disabled={confirm.isPending}>Potvrdit milník</ActionButton>
        </form>}
      </li>;
    })}</ol>
    {confirm.isError && <p role="alert">{confirm.error.message}</p>}
  </article>;
}
