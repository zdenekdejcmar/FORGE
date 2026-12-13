export type RaidPhase = { title: string; role: 'main' | 'support'; conditions: string[]; questId: string | null };
export type RaidDefinition = { title: string; week: string; phases: RaidPhase[] };
export type RaidRun = RaidDefinition & {
  id: string;
  revision: number;
  completed: Record<string, string>;
  state: 'active' | 'completed' | 'abandoned';
  finishedAt: string | null;
  archivedAt: string | null;
};
export type RaidChange = { kind:'step'; phase:number; step:number } | { kind:'reschedule'; week:string }
  | { kind:'complete' | 'abandon' | 'archive' };

export function raidWeekEnd(week: string) {
  const end = new Date(week + 'T00:00:00Z');
  end.setUTCDate(end.getUTCDate() + 6);
  return end.toISOString().slice(0, 10);
}

export function raidProgress(raid: Pick<RaidRun,'phases'|'completed'>) {
  const phases = raid.phases.map(({conditions}, phase) =>
    conditions.map((_, step) => Boolean(raid.completed[`${phase}:${step}`])));
  return { activePhase:phases.findIndex(steps => steps.includes(false)),
    completed:phases.flat().filter(Boolean).length, total:phases.flat().length };
}
