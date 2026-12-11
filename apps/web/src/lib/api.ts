import type { CampaignSettings, CheckinInput } from '@forge/domain';
import type { FeaturedHearthstoneCard } from '@forge/validation';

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
type Character = { id: string; name: string; title?: string | null; archetype?: string | null; avatarUrl?: string | null; lore?: string | null; userId?: string; createdAt?: string; updatedAt?: string };
type Arena = { id: string; name: string; slug: string; description?: string | null; userId?: string; createdAt?: string; updatedAt?: string; deletedAt?: string | null };
export type Quest = { id: string; title: string; description?: string | null; arenaId: string; type: string; difficulty: string; xpReward: number; status?: string; dueAt?: string | null };
type CharacterProgress = { level: number; totalXp: number; xpIntoLevel: number; xpRemaining: number; progressPercent: number };
type ArenaProgress = Arena & CharacterProgress;

export type Checkin = {
  id: string;
  entryDate: string;
  states: string | null;
  questId: string | null;
  energy: number | null;
  reflection: string | null;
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

export type FairEnemy = FairEnemyInput & {
  id: string;
  status: 'ACTIVE' | 'DEFEATED' | 'ABANDONED';
};

export const api = {
  getHearthstoneCard: (token: string) => request<FeaturedHearthstoneCard>('/hearthstone/featured-card', {}, token),
  getCampaign: (token: string) => request<CampaignSettings>('/me/life-phase', {}, token),
  saveCampaign: (token: string, payload: CampaignSettings) => request<CampaignSettings>('/me/life-phase', { method: 'PUT', body: JSON.stringify(payload) }, token),
  register: (payload: { email: string; password: string }) => request<{ token: string; user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) => request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: (token: string) => request<{ user: User }>('/auth/me', { method: 'GET' }, token),
  createCharacter: (token: string, payload: any) => request<Character>('/character', { method: 'POST', body: JSON.stringify(payload) }, token),
  getCharacter: async (token: string) => {
    const character = await request<Character | null>('/character', { method: 'GET' }, token);
    if (character === null || (typeof character?.id === 'string' && typeof character.name === 'string')) return character;
    throw new ApiError('invalid-response', 'API FORGE vrátilo neočekávanou odpověď postavy.');
  },
  createArena: (token: string, payload: any) => request<Arena>('/arenas', { method: 'POST', body: JSON.stringify(payload) }, token),
  getArenas: (token: string) => request<ArenaProgress[]>('/arenas', { method: 'GET' }, token),
  createQuest: (token: string, payload: any) => request<Quest>('/quests', { method: 'POST', body: JSON.stringify(payload) }, token),
  getQuests: (token: string) => request<Quest[]>('/quests', { method: 'GET' }, token),
  completeQuest: (token: string, questId: string) => request<any>(`/quests/${questId}/complete`, { method: 'POST' }, token),
  getProgressCharacter: (token: string) => request<CharacterProgress>('/progress/character', { method: 'GET' }, token),
  getProgressArenas: (token: string) => request<ArenaProgress[]>('/progress/arenas', { method: 'GET' }, token),
  getJournal: (token: string) => request<any[]>('/journal', { method: 'GET' }, token),
  upsertJournal: (token: string, date: string, payload: any) => request(`/journal/${date}`, { method: 'PUT', body: JSON.stringify(payload) }, token),
  getCurrentRebirth: (token: string) => request<any>('/rebirths/current', { method: 'GET' }, token),
  getTodayCheckin: (token: string) => request<Checkin | null>('/daily/today', { method: 'GET' }, token),
  postDailyCheckin: (token: string, payload: CheckinInput) => request<Checkin>('/daily/checkin', { method: 'POST', body: JSON.stringify(payload) }, token),
  getFairEnemyToday: (token: string) => request<FairEnemy | null>('/fair-enemies/today', { method: 'GET' }, token),
  createFairEnemy: (token: string, payload: FairEnemyInput) => request<FairEnemy>('/fair-enemies/today', { method: 'POST', body: JSON.stringify(payload) }, token),
  defeatFairEnemy: (token: string, id: string) => request<any>(`/fair-enemies/${id}/defeat`, { method: 'POST' }, token),
  abandonFairEnemy: (token: string, id: string) => request<any>(`/fair-enemies/${id}/abandon`, { method: 'POST' }, token),
  getAttributes: (token: string) => request<any[]>('/attributes', { method: 'GET' }, token),
};
