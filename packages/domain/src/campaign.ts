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
export const themeKeys = ['obsidian-dragon', 'classic'] as const;
export type ThemeKey = typeof themeKeys[number];

export type CampaignSettings = {
  phase: { name: string; startsOn: string; checkpointOn: string | null } | null;
  themeKey: ThemeKey;
  timeZone: string;
  hearthstoneEnabled: boolean;
  favoriteDomains: DailyDomainName[];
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
  return Math.floor((Date.parse(localDate) - Date.parse(startsOn)) / 86_400_000) + 1;
}
