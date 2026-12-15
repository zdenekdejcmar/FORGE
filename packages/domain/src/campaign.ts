import type { DailyDomainName, DailyState } from './index.js';

export const phaseTimeZone = 'Europe/Prague';

export const archetypes = {
  MYSTIC: 'Pozornost a reflexe',
  WARRIOR: 'Síla a regenerace',
  CREATOR: 'Tvorba a vývoj',
  ROCKSTAR: 'Hudba a sebevyjádření',
  SOVEREIGN: 'Stabilita a samostatnost',
  SHADOW: 'Soustředění a hranice',
} as const;

export type Archetype = keyof typeof archetypes;
export const themeKeys = ['obsidian-dragon', 'classic', 'azure-dragon'] as const;
export type ThemeKey = typeof themeKeys[number];

export const azurePhase = { name: 'Azure Dragon', startsOn: '2026-12-14', checkpointOn: null } as const;
type CampaignPhase = { name: string; startsOn: string; checkpointOn: string | null };

export type CampaignSettings = {
  phase: CampaignPhase | null;
  themeKey: ThemeKey;
  timeZone: string;
  hearthstoneEnabled: boolean;
  favoriteDomains: DailyDomainName[];
};

export type CampaignView = CampaignSettings & {
  azure?: { previousPhase: CampaignPhase | null };
};

export type CheckinInput = {
  privateState?: DailyState | null;
  states?: Partial<Record<DailyDomainName, DailyState>>;
  questId?: string | null;
  energy?: number | null;
  reflection?: string | null;
  archetype?: Archetype | null;
};

export const defaultCampaign: CampaignSettings = {
  phase: null,
  themeKey: 'obsidian-dragon',
  timeZone: phaseTimeZone,
  hearthstoneEnabled: true,
  favoriteDomains: ['FORGE_BUILDING', 'STRENGTH_MOVEMENT', 'SLEEP'],
};

export function calendarDay(now: Date, timeZone: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

export function phaseDay(startsOn: string, now: Date) {
  const localDate = calendarDay(now, phaseTimeZone);
  // Both strings are calendar dates. UTC is used only to compare their day indices.
  return Math.floor((Date.parse(localDate) - Date.parse(startsOn)) / 86_400_000) + 1;
}
export type ProjectCampaignPlan = {
  name: string;
  story: string;
  goal: string;
  startsOn: string;
  targetOn: string;
  reward: string;
  arenaIds: string[];
  chapters: { name: string; milestone: string; questIds: string[] }[];
};

export type CampaignProof = { evidence: string; confirmedAt: string };
export type ProjectCampaign = ProjectCampaignPlan & {
  id: string;
  confirmed: Record<number, CampaignProof>;
  completedAt: string | null;
};
