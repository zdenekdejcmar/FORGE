export const lifts = ['bench', 'squat', 'deadlift'] as const;
export type Lift = typeof lifts[number];
export const liftNames: Record<Lift, string> = {
  bench: 'Bench press',
  squat: 'Squat',
  deadlift: 'Deadlift',
};

export const mysticMilestones = [
  { days: 7, name: 'The Initiate', color: '#b7afd2' },
  { days: 21, name: 'The Awakening', color: '#a5bde7' },
  { days: 40, name: 'The Alchemist', color: '#79cca7' },
  { days: 90, name: 'The Mystic', color: '#c4a0f4' },
  { days: 180, name: 'The Obsidian Dragon', color: '#efab81' },
  { days: 365, name: 'The Sovereign', color: '#f0d17c' },
] as const;

export const millisecondsPerDay = 86_400_000;
