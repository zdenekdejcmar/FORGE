import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { equipment, liftNames } from '@forge/domain';
import PersonalAchievements from '../living/PersonalAchievements';
import { api, type CharacterEdit } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import CampaignSettingsForm from '../character/CampaignSettingsForm';
import { displayDate, kilograms, WarriorSummary } from '../living/WarriorPage';
import { useInventory } from '../living/useInventory';
import CharacterChamber from '../living/CharacterChamber';
import Guide from './Guide';
import { ActionButton, ActionLink, Icon, Meter, SectionHeading } from './ui';
import EraEditor, { useEras } from './EraEditor';
import ExperienceSettings from '../cinematic/ExperienceSettings';
import { RockstarConnections } from '../living/ConnectedRealms';

export function SettingsPage() {
  const { token, user, logout } = useAuth();
  const id = user?.id ?? '';
  const campaign = useQuery({ queryKey: ['campaign-settings', id], queryFn: () => api.getCampaign(token!), enabled: !!token && !!id });
  return <main className="page-shell obs-page">
    <header className="obs-page-title"><h1>Nastavení</h1></header>
    {campaign.data && token ? <CampaignSettingsForm token={token} userId={id} settings={campaign.data} expanded />
      : campaign.isError ? <p role="alert">Nastavení se nepodařilo načíst. <ActionButton onClick={() => void campaign.refetch()}>Načíst znovu</ActionButton></p>
      : <p role="status">Načítám nastavení…</p>}
    <ExperienceSettings/>
    <section className="panel"><SectionHeading title="Jak začít" /><Guide /></section>
    <section className="panel"><SectionHeading title="Účet a data" />
      <div className="obs-progress-links"><ActionLink to="/journal#export">Export dat</ActionLink><ActionLink to="/integrations">Integrace</ActionLink>
        <ActionButton onClick={logout}>Odhlásit se</ActionButton></div>
    </section>
  </main>;
}

function ArenaProgress() {
  const { token } = useAuth();
  const arenas = useQuery({ queryKey: ['arenas'], queryFn: () => api.getArenas(token!), enabled: !!token });
  return <section className="panel"><SectionHeading title="Postup arén" />
    {arenas.isPending && <p role="status">Načítám arény…</p>}
    {arenas.isError && <p role="alert">Postup se nepodařilo načíst. <ActionButton onClick={() => void arenas.refetch()}>Načíst znovu</ActionButton></p>}
    {arenas.data?.length === 0 && <p className="obs-empty">Postup se objeví po založení arény questu.</p>}
    <div className="obs-page-grid">{arenas.data?.map((arena) =>
      <Link key={arena.id} className="obs-stat-tile" to={`/journal?arenaId=${arena.id}`}>
        <strong>{arena.name}</strong><span>Úroveň {arena.level} · {arena.totalXp} XP</span>
        <Meter label={`Postup v aréně ${arena.name}`} value={arena.progressPercent} />
      </Link>,
    )}</div>
  </section>;
}

export function StatsPage() {
  const { token, user } = useAuth();
  const attributes = useQuery({ queryKey: ['attributes'], queryFn: () => api.getAttributes(token!), enabled: !!token });
  return <main className="page-shell obs-page">
    <header className="obs-page-title"><h1>Statistiky</h1></header>
    <div className="obs-progress-links"><ActionLink to="/journal?kind=xp" primary>Historie XP</ActionLink><ActionLink to="/checkins">Historie check-inů</ActionLink><ActionLink to="/realms/rockstar">Sociální statistiky</ActionLink></div>
    {token && user && <WarriorSummary token={token} userId={user.id} />}
    <ArenaProgress />
    <section className="panel"><SectionHeading title="Přehled podle zdroje"/>
      <div className="obs-progress-links">
        <ActionLink to="/realms/developer">Developer · výstupy a projekty</ActionLink>
        <ActionLink to="/realms/mystic">Mystic · soukromá aréna</ActionLink>
        <ActionLink to="/journal?kind=xp">Celková progrese · XP ledger</ActionLink>
      </div>
    </section>
    {token && <RockstarConnections token={token}/>}
    <section className="panel"><SectionHeading title="Atributy" />
      {attributes.isPending && <p role="status">Načítám atributy…</p>}
      {attributes.isError && <p role="alert">Atributy se nepodařilo načíst.</p>}
      {attributes.data?.length === 0 && <p className="obs-empty">Atributy se objeví po vytvoření postavy.</p>}
      <div className="obs-page-grid">{attributes.data?.map((attribute) => <Link className="obs-stat-tile" key={attribute.id} to="/journal?kind=xp">
        <strong>{attribute.name}</strong><span>{attribute.value} XP</span></Link>)}</div>
    </section>
  </main>;
}

export function CharacterPage() {
  const { token, user } = useAuth();
  const [params, setParams] = useSearchParams();
  const editing = params.get('edit') === '1';
  const setEditing = (active: boolean) => setParams(active ? { edit: '1' } : {});
  const firstField = useRef<HTMLInputElement>(null);
  const eras = useEras(token);
  const activeEra = eras.data?.find(({ endsOn }) => !endsOn);
  const qc = useQueryClient();
  const character = useQuery({ queryKey: ['character'], queryFn: () => api.getCharacter(token!), enabled: !!token });
  const progress = useQuery({ queryKey: ['progress-character'], queryFn: () => api.getProgressCharacter(token!), enabled: !!token });
  const inventory = useInventory(token, user?.id);
  const campaign = useQuery({ queryKey: ['campaign-settings', user?.id], queryFn: () => api.getCampaign(token!), enabled: !!token && !!user });
  const loadout = equipment.filter(({id}) => Object.values(inventory.data?.equipped ?? {}).includes(id));
  const profileReady = !!character.data;
  useEffect(() => {
    if (editing && profileReady) firstField.current?.focus();
  }, [editing, profileReady]);
  const save = useMutation({
    mutationFn: (data: CharacterEdit) => api.updateCharacter(token!, data),
    onSuccess: async () => { await qc.invalidateQueries({queryKey:['character']}); setEditing(false); },
  });
  return <main className="page-shell obs-page">
    <header className="obs-page-title"><h1>Postava</h1></header>
    {character.isPending ? <p role="status">Načítám postavu…</p> : character.isError ? <p role="alert">Postavu se nepodařilo načíst.</p>
      : character.data ? <section className="panel obs-profile-cover character-chamber" style={character.data.bannerUrl ?
        { '--profile-art': `url(${JSON.stringify(character.data.bannerUrl)})` } as CSSProperties : undefined}>
        <div><p className="dashboard-kicker">{character.data.archetype || 'Postava'}</p><h2>{character.data.name}</h2>
          {character.data.avatarUrl && <img className="obs-profile-avatar" src={character.data.avatarUrl} alt="" referrerPolicy="no-referrer" />}
          {(activeEra?.name || campaign.data?.phase?.name) && <p>{activeEra?.name || campaign.data?.phase?.name}</p>}
          {character.data.faction && <p>{character.data.faction}</p>}
          {character.data.natalSymbol && <p>Znamení narození · {character.data.natalSymbol}</p>}
          {character.data.seasonalSymbol && <p>Sezónní symbol · {character.data.seasonalSymbol}</p>}
          {progress.data && <><div className="obs-progress-links"><ActionLink to="/stats">Úroveň {progress.data.level}</ActionLink>
            <ActionLink to="/journal?kind=xp">{progress.data.totalXp} XP</ActionLink></div>
            <Meter label="Postup k další úrovni" value={progress.data.progressPercent} /><p>{progress.data.xpRemaining} XP do další úrovně</p></>}
          {character.data.motto && <p>{character.data.motto}</p>}
          <div className="obs-progress-links"><ActionLink to="/inventory">Výbava</ActionLink><ActionButton onClick={() => setEditing(!editing)}>Upravit profil</ActionButton></div>
        </div>
        <CharacterChamber key={user?.id} owner={user?.id ?? 'local'} name={character.data.name} title={character.data.title} era={activeEra?.name ?? campaign.data?.phase?.name}
          level={progress.data?.level} xp={progress.data?.totalXp} inventory={inventory.data} compact showcase/>
      </section> : <ActionLink primary to="/onboarding">Vytvořit postavu</ActionLink>}
    {editing && character.data && <form className="panel obs-page-grid" onSubmit={(event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      save.mutate({ name:String(fields.get('name')), archetype:String(fields.get('class')), title:String(fields.get('title')),
        faction:String(fields.get('faction')), motto:String(fields.get('motto')), avatarUrl:String(fields.get('avatarUrl')),
        bannerUrl:String(fields.get('bannerUrl')), natalSymbol:String(fields.get('natalSymbol')), seasonalSymbol:String(fields.get('seasonalSymbol')) });
    }}>
      <label>Jméno<input ref={firstField} name="name" required minLength={2} maxLength={80} defaultValue={character.data.name} /></label>
      <label>Třída<input name="class" maxLength={120} defaultValue={character.data.archetype ?? ''} /></label>
      <label>Titul<input name="title" maxLength={120} defaultValue={character.data.title ?? ''} /></label>
      <label>Řád nebo frakce<input name="faction" maxLength={120} defaultValue={character.data.faction ?? ''} /></label>
      <label>Motto<input name="motto" maxLength={250} defaultValue={character.data.motto ?? ''} /></label>
      <label>Avatar URL<input name="avatarUrl" type="url" defaultValue={character.data.avatarUrl ?? ''} /></label>
      <label>Banner URL<input name="bannerUrl" type="url" defaultValue={character.data.bannerUrl ?? ''} /></label>
      <label>Znamení narození<input name="natalSymbol" maxLength={80} defaultValue={character.data.natalSymbol ?? ''} /></label>
      <label>Sezónní symbol<input name="seasonalSymbol" maxLength={80} defaultValue={character.data.seasonalSymbol ?? ''} /></label>
      <ActionButton primary type="submit" disabled={save.isPending}>{save.isPending ? 'Ukládám…' : 'Uložit profil'}</ActionButton>
      {save.isError && <p role="alert">{save.error.message}</p>}
    </form>}
    {token && character.data && <EraEditor token={token} />}
    <section className="panel"><SectionHeading title="Nasazená výbava"><Link to="/inventory">Spravovat výbavu</Link></SectionHeading>
      {loadout.length ? <ul className="living-list">{loadout.map(({id,name,description,requirement}) => <li key={id}>
        <details><summary>{name}</summary><p>{description}</p><p>{requirement}</p></details>
      </li>)}</ul> : <p className="obs-empty">Výbavu lze nasadit po odemčení v inventáři.</p>}
      <div className="obs-progress-links"><ActionLink to="/achievements">Odznaky a trofeje</ActionLink><ActionLink to="/journal">Historie progrese</ActionLink></div>
    </section>
    <ArenaProgress />
  </main>;
}

export function AchievementsPage() {
  const { token, user } = useAuth();
  const [filter, setFilter] = useState('all');
  const inventory = useInventory(token, user?.id);
  const records = useQuery({ queryKey: ['warrior',user?.id,'records'], queryFn: () => api.warriorRecords(token!), enabled: !!token && !!user });
  const companionProgress = useQuery({ queryKey: ['companion-progress',user?.id], queryFn: () => api.companionProgress(token!), enabled: !!token && !!user });
  return <main className="page-shell obs-page">
    <header className="obs-page-title"><h1>Achievementy</h1></header>
    <section className="panel"><SectionHeading title="Síň trofejí">
      <label>Kategorie<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">Všechny</option><option value="records">Silové rekordy</option><option value="unlocks">Odměny postavy</option></select></label>
    </SectionHeading>
      {(records.isPending || inventory.isPending) && <p role="status">Načítám trofeje…</p>}
      {(records.isError || inventory.isError) && <p role="alert">Část sbírky se nepodařilo načíst.</p>}
      {filter !== 'unlocks' && <><h3>Silové rekordy</h3>
        {records.data?.length === 0 && <p className="obs-empty">První trofej získáš za překonání vlastního rekordu.</p>}
        <div className="obs-page-grid">{records.data?.map((record) =>
          <Link className="obs-trophy-card" data-rarity="rare" to={`/warrior/${record.lift}?focus=${record.performanceId}`} key={record.performanceId}>
            <Icon name="trophy" size={32} /><span className="obs-status">Vzácná · Získáno</span>
            <strong>{liftNames[record.lift]} · {kilograms(record.grams)}</strong><small>Odemčeno {displayDate(record.awardedAt)}</small>
          </Link>,
        )}</div></>}
      {filter !== 'records' && inventory.data && <><h3>Odměny postavy</h3>
        <div className="obs-page-grid">{equipment.map((item) => {
          const earned = inventory.data.unlocked.includes(item.id);
          const progress = companionProgress.data?.find(({id}) => id === item.id);
          return <Link key={item.id} className={`obs-trophy-card${earned ? '' : ' locked'}`} data-rarity={item.rarity} data-item={item.id} to="/inventory">
            <div className="equipment-illustration" aria-hidden="true"><Icon name={item.slot === 'emblem' ? 'shield' : 'trophy'} size={32}/></div>
            <span className="obs-status">{{common:'Běžná',rare:'Vzácná',epic:'Epická',legendary:'Legendární'}[item.rarity]} · {earned ? 'Odemčeno' : 'Uzamčeno'}</span>
            <strong>{item.name}</strong><small>{item.requirement}</small>
            {progress && <small>{progress.quests} z {item.completedQuests} dokončených questů
              {progress.needsRecord && ` · ${progress.hasRecord ? 'rekord zaznamenán' : 'čeká na rekord'}`}</small>}
            {progress?.unlockedAt && <small>Podmínky splněny {displayDate(progress.unlockedAt)}</small>}
          </Link>;
        })}</div></>}
    </section>
    {token && user && <PersonalAchievements token={token} userId={user.id}/>}
  </main>;
}
