import type { CampaignSettings, CampaignView, CheckinInput, ConnectedProvider, ConnectionView, DailyState, LiveConnectionMetrics } from '@forge/domain';
import type { BossEncounter, BossStage, EveningExecution, HuntDay, HuntHistory, HuntStored, MorningSummary, MorningVision, WeeklyRaid } from '@forge/domain';
import type { FeaturedHearthstoneCard } from '@forge/validation';
import type { AchievementDefinition, PersonalAchievement } from '@forge/domain';
import type { RaidChange, RaidDefinition, RaidRun } from '@forge/domain';
import type { TreasuryEntry, TreasuryInput, TreasuryView } from '@forge/domain';
import type { ProjectCampaign, ProjectCampaignPlan } from '@forge/domain';
import type { TalentConstellationView, TalentBranch, TalentDefinition, TalentEvidence } from '@forge/domain';
import { realms, type ChronicleKind, type ChroniclePage, type ChroniclePeriod, type EquipmentSlot, type Inventory, type Lift, type RealmEntry, type RealmId, type SearchResult } from '@forge/domain';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    public readonly kind: 'connection' | 'http' | 'invalid-response',
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> ?? {}) };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers,
      signal: init.signal ?? AbortSignal.timeout(8000),
    });
  } catch {
    throw new ApiError('connection', 'Připojení k API FORGE selhalo.');
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => undefined);
    const message = typeof payload?.error?.message === 'string'
      ? payload.error.message
      : 'Požadavek se nepodařilo dokončit.';
    throw new ApiError('http', message, response.status);
  }

  if (response.status === 204) return undefined as T;
  try {
    return await response.json() as T;
  } catch {
    throw new ApiError('invalid-response', 'API FORGE vrátilo neočekávanou odpověď.');
  }
}

type User = { id: string; email: string };
export type CharacterEdit = { name: string; title: string; archetype: string; avatarUrl: string; bannerUrl: string; faction: string; motto: string; natalSymbol: string; seasonalSymbol: string };
type Character = { id: string; name: string; lore?: string | null; userId?: string; createdAt?: string; updatedAt?: string }
  & Partial<Record<Exclude<keyof CharacterEdit, 'name'>, string | null>>;
export type Era = { id: string; name: string; startsOn: string | null; endsOn: string | null; motto: string | null; reflection?: string | null };
type Arena = { id: string; name: string; slug: string; description?: string | null; userId?: string; createdAt?: string; updatedAt?: string; deletedAt?: string | null };
export type Quest = { id: string; title: string; description?: string | null; arenaId: string; type: string; difficulty: string; xpReward: number; status?: string; dueAt?: string | null; completedAt?: string | null };
type CharacterProgress = { level: number; totalXp: number; xpIntoLevel: number; xpRemaining: number; progressPercent: number };
type QuestCompletion = {
  reward: { xp: number };
  characterProgress: CharacterProgress;
  levelUp: { character: boolean; arena: boolean };
  opponentsDefeated: number;
  opponentXp: number;
};
type ArenaProgress = Arena & CharacterProgress;
export type WorldMapArena = Pick<CharacterProgress, 'level' | 'totalXp' | 'progressPercent'> & {
  realm: RealmId;
  arenaId: string;
  activeQuests: number;
  activeBosses: number;
  completedQuests: number;
  milestones: number;
  activeCampaigns: number;
};

export type Checkin = {
  id: string;
  entryDate: string;
  states: string | null;
  questId: string | null;
  energy: number | null;
  archetype: CheckinInput['archetype'];
  momentum: number;
  resolvedAt: string | null;
};

export type FairEnemyInput = {
  name: string;
  action?: string;
  questId?: string;
  difficulty?: 'NORMAL' | 'HARD' | 'EPIC';
  primaryAttribute?: string;
  xpReward?: number;
};

export type FairEnemy = Omit<FairEnemyInput, 'questId'> & {
  id: string;
  status: 'ACTIVE' | 'DEFEATED' | 'ABANDONED';
  questId?: string | null;
};

export type Performance = { id: string; grams: number; performedOn: string | null; baseline: boolean };
export type WarriorSummary = { records: Partial<Record<Lift, Performance>>; totalGrams: number | null };
export type WarriorRecord = { performanceId: string; lift: Lift; grams: number; performedOn: string; awardedAt: string };
export type MysticSnapshot = {
  active: { id: string; startedAt: string; timeZone?: string | null; eraLabel?: string | null } | null;
  history: { id: string; startedAt: string; endedAt: string; timeZone?: string | null; eraLabel?: string | null }[];
  milestones: { days: number; reachedAt: string }[];
  newlyEarned: number[];
  serverTime: string;
};
export type JournalEntry = { id: string; entryDate: string; built: string | null; burned: string | null; protect: string | null };

function realmPath(realm: RealmId) {
  return `${realms[realm].private ? '/private' : ''}/realms/${realm}/entries`;
}

export type HuntSections = { morning: MorningVision; evening: EveningExecution; raid: WeeklyRaid };
export type PersonalTemplate = {
  key: string; realm: string; arenaId: string | null; title: string; note: string;
  kind: 'quest' | 'project' | 'routine'; archived: boolean;
};
export type WowGameKind = 'item'|'item-media'|'appearance'|'creature'|'creature-media'|'achievement'|'achievement-media';
export type WowProfileKind = 'profile'|'character-media'|'equipment';
export type WowResult = {
  state:string; fetchedAt?:string; cached?:boolean;
  data?:{id?:number;name?:string;level?:number;description?:string;assets:string[];relatedIds:number[];equipment:string[]};
};

export const api = {
  wowConfiguration: (token: string) => request<{enabled:boolean;profileConfigured:boolean}>('/wow',{cache:'no-store'},token),
  wowResource: (token: string, selection: {kind:WowGameKind;id:number} | {profile:WowProfileKind}, refresh: boolean) =>
    request<WowResult>('/wow/' + ('profile' in selection ? 'profile/' + selection.profile : 'game/' + selection.kind + '/' + selection.id)
      + (refresh ? '?refresh=1' : ''),{cache:'no-store',signal:AbortSignal.timeout(10000)},token),
  hunt: (token: string, day?: string) => request<HuntDay>('/private/hunt' + (day ? '?day=' + encodeURIComponent(day) : ''), { cache: 'no-store' }, token),
  huntHistory: (token: string) => request<HuntHistory>('/private/hunt/history', { cache: 'no-store' }, token),
  huntMorningSummary: (token: string) => request<MorningSummary>('/private/hunt/morning-summary', { cache: 'no-store' }, token),
  personalAchievements: (token:string) => request<PersonalAchievement[]>('/private/achievements', {cache:'no-store'}, token),
  createPersonalAchievement: (token:string, input:AchievementDefinition) => request<{id:string}>('/private/achievements',
    {method:'POST',cache:'no-store',body:JSON.stringify(input)},token),
  editPersonalAchievement: (token:string, id:string, input:Pick<AchievementDefinition,'title'|'description'|'category'|'rarity'>) =>
    request<{id:string}>('/private/achievements/' + id,{method:'PUT',cache:'no-store',body:JSON.stringify(input)},token),
  personalAchievementAction: (token:string, id:string, action:'confirm'|'archive') =>
    request<unknown>('/private/achievements/' + id + '/' + action,{method:'POST',cache:'no-store'},token),
  evaluatePersonalAchievements: (token:string) => request<unknown>('/private/achievements/evaluate',{method:'POST',cache:'no-store'},token),
  weeklyRaids: (token: string) => request<RaidRun[]>('/private/weekly-raids', {cache:'no-store'}, token),
  createWeeklyRaid: (token: string, input: RaidDefinition & {id:string}) => request<RaidRun>('/private/weekly-raids',
    {method:'POST', cache:'no-store', body:JSON.stringify(input)}, token),
  updateWeeklyRaid: (token: string, id: string, revision: number, change: RaidChange) =>
    request<RaidRun>('/private/weekly-raids/' + id, {method:'PATCH', cache:'no-store', body:JSON.stringify({...change,revision})}, token),
  huntEncounters: (token: string, day: string) => request<BossEncounter[]>('/private/encounters?day=' + encodeURIComponent(day), {cache:'no-store'}, token),
  huntVictories: (token: string) => request<BossEncounter[]>('/private/encounters/victories', {cache:'no-store'}, token),
  startBoss: (token: string, input: {day:string; slot:BossEncounter['slot']; revision:number; stages:BossStage[]}) =>
    request<BossEncounter>('/private/encounters', {method:'POST', cache:'no-store', body:JSON.stringify(input)}, token),
  confirmBossStep: (token: string, id: string, stage: number, step: number) =>
    request<BossEncounter>('/private/encounters/' + id + '/step', {method:'PUT', cache:'no-store', body:JSON.stringify({stage,step})}, token),
  confirmBossVictory: (token: string, id: string) => request<{encounter:BossEncounter; newVictory:boolean; firstVictory:boolean}>(
    '/private/encounters/' + id + '/victory', {method:'POST', cache:'no-store'}, token),
  saveHunt: <K extends keyof HuntSections>(token: string, section: K, day: string, revision: number, value: HuntSections[K]) =>
    request<HuntStored<HuntSections[K]> & {newVictory:boolean}>('/private/hunt/' + section, { method:'PUT', cache:'no-store', body:JSON.stringify({ day,revision,value }) }, token),
  personalWorld: (token: string) => request<{enabled:boolean;templates:PersonalTemplate[]}>('/private/world', {cache:'no-store'}, token),
  restorePersonalWorld: (token: string) => request<{arenasAdded:number;templatesAdded:number}>('/private/world/restore', {method:'POST'}, token),
  changePersonalTemplate: (token: string, key: string, fields: Partial<Pick<PersonalTemplate,'title'|'note'|'archived'>>) =>
    request<{key:string}>('/private/world/' + encodeURIComponent(key), {method:'PATCH', body:JSON.stringify(fields)}, token),
  deletePersonalTemplate: (token: string, key: string) => request<void>('/private/world/' + encodeURIComponent(key), {method:'DELETE'}, token),
  connections: (token: string) => request<ConnectionView[]>('/connected-realms', { cache: 'no-store' }, token),
  liveConnectionMetrics: (token: string, provider: ConnectedProvider) =>
    request<LiveConnectionMetrics>('/connected-realms/' + provider + '/live', { cache: 'no-store', signal: AbortSignal.timeout(20000) }, token),
  authorizeConnection: (token: string, provider: ConnectedProvider) => request<{ url: string }>(
    '/connected-realms/' + provider + '/authorize', { method: 'POST', credentials: 'include' }, token),
  connectionOperation: (token: string, provider: ConnectedProvider, action: 'test' | 'sync' | 'disconnect') =>
    request<ConnectionView>('/connected-realms/' + provider + '/' + action, { method: 'POST', signal: AbortSignal.timeout(30000) }, token),
  eras: (token: string) => request<Era[]>('/character/eras', {}, token),
  privateEras: (token: string) => request<Era[]>('/character/eras/private', { cache: 'no-store' }, token),
  changeEra: (token: string, payload: { mode: 'edit' | 'start'; activeId: string | null; name: string; startsOn: string | null; motto: string | null; reflection?: string | null }) =>
    request<Era>('/character/eras', {method:'PUT',body:JSON.stringify(payload)}, token),
  updateCharacter: (token: string, payload: CharacterEdit) =>
    request<Character>('/character', { method: 'PATCH', body: JSON.stringify(payload) }, token),
  journalDates: (token: string) => request<{ id: string; entryDate: string }[]>('/journal', {}, token),
  inventory: (token: string) => request<Inventory>('/inventory', {}, token),
  companionProgress: (token: string) => request<{id:string; quests:number; needsRecord:boolean; hasRecord:boolean; unlockedAt:string|null}[]>(
    '/inventory/companion-progress', {}, token),
  equip: (token: string, slot: EquipmentSlot, itemId: string | null) =>
    request<void>(`/inventory/${slot}`, { method: 'PUT', body: JSON.stringify({ itemId }) }, token),
  chronicle: (token: string, filter: { period: ChroniclePeriod; kind?: ChronicleKind; arenaId?: string; eraId?: string; offset: number }) => {
    const params = new URLSearchParams({ period: filter.period, offset: String(filter.offset) });
    if (filter.kind) params.set('kind', filter.kind);
    if (filter.arenaId) params.set('arenaId', filter.arenaId);
    if (filter.eraId) params.set('eraId', filter.eraId);
    return request<ChroniclePage>(`/chronicle?${params}`, {}, token);
  },
  search: (token: string, query: string, signal: AbortSignal, screenShare = false) =>
    request<SearchResult[]>('/chronicle/search', { method: 'POST', body: JSON.stringify({ query, screenShare }), cache: 'no-store', signal }, token),
  exportData: (token: string, privateData: boolean) => privateData
    ? request<unknown>('/private/export', { method: 'POST', body: JSON.stringify({ includePrivate: true }), cache: 'no-store' }, token)
    : request<unknown>('/chronicle/export', { cache: 'no-store' }, token),
  realmEntries: (token: string, realm: RealmId, signal: AbortSignal) =>
    request<{ entries: RealmEntry[]; today: string }>(realmPath(realm), { cache: 'no-store', signal }, token),
  addRealmEntry: (token: string, realm: RealmId, id: string, entry: Omit<RealmEntry, 'id'>) =>
    request<RealmEntry>(realmPath(realm), { method: 'POST', body: JSON.stringify({ id, entry }) }, token),
  editRealmEntry: (token: string, realm: RealmId, id: string, entry: Omit<RealmEntry, 'id'>) =>
    request<RealmEntry>(`${realmPath(realm)}/${id}`, { method: 'PUT', body: JSON.stringify(entry) }, token),
  removeRealmEntry: (token: string, realm: RealmId, id: string) =>
    request<void>(`${realmPath(realm)}/${id}`, { method: 'DELETE' }, token),
  warriorSummary: (token: string) => request<WarriorSummary>('/warrior/summary', {}, token),
  treasury: (token: string, signal: AbortSignal) => request<TreasuryView>('/private/treasury', { signal, cache: 'no-store' }, token),
  addTreasuryEntry: (token: string, id: string, entry: TreasuryInput) => request<TreasuryEntry>('/private/treasury/entries', {
    method: 'POST', body: JSON.stringify({ id, entry }),
  }, token),
  editTreasuryEntry: (token: string, { id, revision }: TreasuryEntry, entry: TreasuryInput) => request<TreasuryEntry>(`/private/treasury/entries/${id}`, {
    method: 'PUT', body: JSON.stringify({ revision, entry }),
  }, token),
  removeTreasuryEntry: (token: string, { id, revision }: TreasuryEntry) => request<void>(`/private/treasury/entries/${id}`, {
    method: 'DELETE', body: JSON.stringify({ revision }),
  }, token),
  addBaseline: (token: string, lift: Lift, grams: number) => request<Performance>('/warrior/baseline', {
    method: 'POST', body: JSON.stringify({ lift, grams }),
  }, token),
  warriorRecords: (token: string) => request<WarriorRecord[]>('/warrior/records', {}, token),
  warriorLift: (token: string, lift: Lift) => request<Performance[]>(`/warrior/lifts/${lift}`, {}, token),
  addPerformance: (token: string, payload: { id: string; lift: Lift; grams: number; performedOn: string }) =>
    request<{ id: string; record: boolean }>('/warrior/performances', { method: 'POST', body: JSON.stringify(payload) }, token),
  editPerformance: (token: string, id: string, payload: { grams: number; performedOn: string | null }) =>
    request<Performance>(`/warrior/performances/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),
  revealMystic: (token: string, signal?: AbortSignal) =>
    request<MysticSnapshot>('/private/mystic/tracker/reveal', { method: 'POST', cache: 'no-store', signal }, token),
  setMysticStart: (token: string, payload: { id: string; startedAt: string; previousStartedAt: string | null }) =>
    request<MysticSnapshot>('/private/mystic/tracker/start', { method: 'PUT', body: JSON.stringify(payload), cache: 'no-store' }, token),
  resetMystic: (token: string, payload: { activeId: string; nextId: string }) =>
    request<MysticSnapshot>('/private/mystic/tracker/reset', { method: 'POST', body: JSON.stringify(payload), cache: 'no-store' }, token),
  getHearthstoneCard: (token: string) => request<FeaturedHearthstoneCard>('/hearthstone/featured-card', {}, token),
  refreshHearthstoneCard: (token: string) => request<FeaturedHearthstoneCard>('/hearthstone/refresh', { method: 'POST' }, token),
  getCampaign: (token: string) => request<CampaignView>('/me/life-phase', {}, token),
  saveCampaign: (token: string, payload: CampaignSettings, azureApplied: boolean) => request<CampaignView>('/me/life-phase', { method: 'PUT', body: JSON.stringify({ ...payload, azureApplied }) }, token),
  ascendAzure: (token: string, activeEraId: string | null, adoptDisplayName: boolean) => request<CampaignView>('/me/life-phase/azure', {
    method: 'POST', body: JSON.stringify({ activeEraId, adoptDisplayName }),
  }, token),
  register: (payload: { email: string; password: string }) => request<{ token: string; user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) => request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: (token: string) => request<{ user: User }>('/auth/me', { method: 'GET' }, token),
  createCharacter: (token: string, payload: any) => request<Character>('/character', { method: 'POST', body: JSON.stringify(payload) }, token),
  getCharacter: async (token: string) => {
    const character = await request<Character | null>('/character', { method: 'GET' }, token);
    if (character === null || (typeof character?.id === 'string' && typeof character.name === 'string')) return character;
    throw new ApiError('invalid-response', 'API FORGE vrátilo neočekávanou odpověď postavy.');
  },
  createArena: (token: string, payload: {name:string;slug?:string;description?:string}) => request<Arena>('/arenas', { method: 'POST', body: JSON.stringify(payload) }, token),
  updateArena: (token: string, id: string, payload: {name:string;description:string}) =>
    request<Arena>('/arenas/' + encodeURIComponent(id),{method:'PATCH',body:JSON.stringify(payload)},token),
  archiveArena: (token: string, id: string, archived: boolean) =>
    request<Arena>('/arenas/' + encodeURIComponent(id) + '/archive',{method:'PUT',body:JSON.stringify({archived})},token),
  deleteArena: (token: string, id: string) => request<{success:boolean;softDeleted:boolean}>('/arenas/' + encodeURIComponent(id),{method:'DELETE'},token),
  getArenas: (token: string, archived = false) => request<ArenaProgress[]>('/arenas' + (archived ? '?archived=1' : ''), { method: 'GET' }, token),
  worldMapArenas: (token: string, signal?: AbortSignal) =>
    request<WorldMapArena[]>('/arenas/map', { cache: 'no-store', signal }, token),
  projectCampaigns: (token: string, signal?: AbortSignal) =>
    request<ProjectCampaign[]>('/private/campaigns', { cache: 'no-store', signal }, token),
  projectCampaignOverview: (token: string, signal?: AbortSignal) =>
    request<{active: number; latestCompletion: string | null}>('/me/campaign-overview', {cache:'no-store',signal}, token),
  createProjectCampaign: (token: string, id: string, plan: ProjectCampaignPlan) =>
    request<ProjectCampaign>('/private/campaigns/' + id, { method: 'PUT', body: JSON.stringify(plan) }, token),
  confirmCampaignChapter: (token: string, id: string, index: number, evidence: string) =>
    request<ProjectCampaign>('/private/campaigns/' + id + '/chapters/' + index,
      { method: 'PUT', body: JSON.stringify({ evidence }) }, token),
  journeyMilestones: (token: string, signal?: AbortSignal) =>
    request<{ kind: 'hunt' | 'campaign' | 'record'; earnedAt: string; day: string | null }[]>(
      '/private/achievements/milestones', { cache: 'no-store', signal }, token),
  talents: (token: string, signal?: AbortSignal) =>
    request<TalentConstellationView>('/private/talents', { cache:'no-store', signal }, token),
  createTalent: (token: string, id: string, input: {name: string; branch: TalentBranch}) =>
    request<TalentDefinition>('/private/talents/definitions/' + id, {method:'PUT',body:JSON.stringify(input)}, token),
  recordTalentEvidence: (token: string, id: string, input: {talentId: string; summary: string; questId: string | null}) =>
    request<TalentEvidence>('/private/talents/evidence/' + id, {method:'PUT',body:JSON.stringify(input)}, token),
  createQuest: (token: string, payload: any) => request<Quest>('/quests', { method: 'POST', body: JSON.stringify(payload) }, token),
  getQuests: (token: string) => request<Quest[]>('/quests', { method: 'GET' }, token),
  completeQuest: (token: string, questId: string) => request<QuestCompletion>(`/quests/${questId}/complete`, { method: 'POST' }, token),
  getProgressCharacter: (token: string) => request<CharacterProgress>('/progress/character', { method: 'GET' }, token),
  getProgressArenas: (token: string) => request<ArenaProgress[]>('/progress/arenas', { method: 'GET' }, token),
  privateJournal: (token: string, signal: AbortSignal) =>
    request<{ entries: JournalEntry[]; today: string }>('/journal/private', { cache: 'no-store', signal }, token),
  upsertJournal: (token: string, date: string, payload: { built: string; burned: string; protect: string }) =>
    request<{ id: string }>(`/journal/${date}`, { method: 'PUT', body: JSON.stringify(payload), cache: 'no-store' }, token),
  getCurrentRebirth: (token: string) => request<any>('/rebirths/current', { method: 'GET' }, token),
  getTodayCheckin: (token: string) => request<Checkin | null>('/daily/today', { method: 'GET' }, token),
  privateCheckin: (token: string, signal: AbortSignal, day = 'today') =>
    request<{ reflection: string | null; state: DailyState | null }>(`/daily/private/${encodeURIComponent(day)}`, { cache: 'no-store', signal }, token),
  checkinHistory: (token: string, before?: string | null) =>
    request<{ entries: Checkin[]; next: string | null }>(`/daily/history${before ? `?before=${encodeURIComponent(before)}` : ''}`, {}, token),
  postDailyCheckin: (token: string, payload: CheckinInput) => request<Checkin>('/daily/checkin', { method: 'POST', body: JSON.stringify(payload) }, token),
  completeDay: (token: string) => request<{ totalXp: number; newlyResolved: boolean }>('/daily/complete', { method: 'POST' }, token),
  getFairEnemyToday: (token: string) => request<FairEnemy | null>('/fair-enemies/today', { method: 'GET' }, token),
  createFairEnemy: (token: string, payload: FairEnemyInput) => request<FairEnemy>('/fair-enemies/today', { method: 'POST', body: JSON.stringify(payload) }, token),
  defeatFairEnemy: (token: string, id: string) => request<FairEnemy & { newlyDefeated: boolean; xp: number }>(`/fair-enemies/${id}/defeat`, { method: 'POST' }, token),
  abandonFairEnemy: (token: string, id: string) => request<any>(`/fair-enemies/${id}/abandon`, { method: 'POST' }, token),
  getAttributes: (token: string) => request<any[]>('/attributes', { method: 'GET' }, token),
};
