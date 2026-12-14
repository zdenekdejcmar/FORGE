export const chronicleKinds = ['quest', 'xp', 'record', 'opponent', 'checkin', 'era', 'career', 'milestone'] as const;
export const chroniclePeriods = ['today', 'week', 'all'] as const;
export type ChronicleKind = typeof chronicleKinds[number];
export type ChroniclePeriod = typeof chroniclePeriods[number];

export type ChronicleEvent = {
  id: string;
  kind: ChronicleKind;
  occurredAt: string;
  recordedAt?: string | null;
  day: string;
  arenaId: string | null;
  label: string | null;
  detail: string | null;
  amount: number | null;
};

export type ChroniclePage = {
  events: ChronicleEvent[];
  next: number | null;
  summary: { xp: number; quests: number; records: number; checkins: number; opponents: number };
  today: string;
};

export type SearchResult = {
  id: string;
  kind: 'quest' | 'arena' | 'entry' | 'record';
  title: string;
  context: string | null;
};
