export const huntDifficulties = ['NORMAL', 'HARD', 'EPIC'] as const;
export const huntSlots = ['main', 'side1', 'side2'] as const;
export const huntMoods = ['Klid', 'Energie', 'Smíšený', 'Únava', 'Napětí'] as const;
export const creatures = [
  { id: 'golem', name: 'Kovaný golem', category: 'Složitý problém', description: 'Rozděl úkol na menší části.', rarity: 'Rare', terms: ['api','typescript','bug','debug','technick','golem','sql','program','komplex','complex','opravit chybu','broken build'] },
  { id: 'shadow', name: 'Tkadlec stínů', category: 'Roztříštěná pozornost', description: 'Vyber jeden jasný cíl a odlož rozptýlení.', rarity: 'Rare', terms: ['pozornost','rozptyl','focus','distraction','attention','notifik','multitask','context switching','soustred'] },
  { id: 'ooze', name: 'Měňavec z bahna', category: 'Odkládání a nepořádek', description: 'Začni jedním krátkým, konkrétním krokem.', rarity: 'Common', terms: ['odklad','procrastin','neporad','clutter','tidy','uklid','odloz','putting off','nechce se mi'] },
  { id: 'construct', name: 'Runový konstrukt', category: 'Tvůrčí blok', description: 'Zkus nejdřív jednoduchou pracovní verzi.', rarity: 'Epic', terms: ['kreativ','creative','tvorb','zpev','text','design','video','music','hudb','scenar','draft'] },
  { id: 'frost', name: 'Mrazivý strážce', category: 'Přetížení', description: 'Zvol zvládnutelný rozsah a vyhraď prostor na obnovu.', rarity: 'Epic', terms: ['pretiz','overwhelm','stress','stres','unav','vycerp','regener','recover','sleep','span'] },
  { id: 'dragon', name: 'Drak z Výhně', category: 'Dlouhodobá výzva', description: 'Urči další milník, podle kterého poznáš posun.', rarity: 'Legendary', terms: ['dlouhodob','long term','release','projekt','project','milnik','milestone','raid'] },
] as const;
export type CreatureId = typeof creatures[number]['id'];
export const creatureIds = creatures.map(({ id }) => id);
export const creatureSource = 'forge-original' as const;

const normalize = (value: string) => ' '+value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g,' ').trim()+' ';
const matches = (text:string,term:string) => text.includes(' '+term+(term.length<=3?' ':''));

export function matchCreature(input: {
  text: string; arena?: string; difficulty?: typeof huntDifficulties[number];
  tags?: string[]; preferred?: CreatureId; variation?: number;
}) {
  const task = normalize([input.text, ...(input.tags ?? [])].join(' '));
  const arena = normalize(input.arena ?? '');
  const ranked = creatures.map((creature) => ({
    creature,
    score: creature.terms.filter((term) => matches(task,term)).length * 5
      + creature.terms.filter((term) => matches(arena,term)).length * 2
      + Number(creature.id === input.preferred) * 2
      + Number(input.difficulty === 'EPIC' && creature.id === 'dragon'),
  })).sort((a, b) => b.score - a.score);
  const candidates = ranked[0].score > 0 ? ranked : [ranked[3], ...ranked.filter((_, index) => index !== 3)];
  return candidates[(input.variation ?? 0) % candidates.length].creature;
}

export type HuntTarget = {
  title: string; condition: string; difficulty: typeof huntDifficulties[number];
  arenaId: string | null; questId: string | null; creatureId: CreatureId; source: typeof creatureSource;
};
export type HuntWin = {
  result: string; arenaId: string | null; questId: string | null; plannedSlot: typeof huntSlots[number] | null;
  creatureId: CreatureId | null; source: typeof creatureSource | null;
};
export type MorningVision = Partial<Record<typeof huntSlots[number], HuntTarget>>;
export type EveningExecution = {
  wins: Partial<Record<typeof huntSlots[number], HuntWin>>; gratitude: string; reflection: string;
  lesson: string; mood: typeof huntMoods[number] | '';
};
export type WeeklyRaid = { title: string; condition: string; completed: boolean };
export type HuntStored<T> = { value: T; revision: number };
export type HuntDay = {
  day: string; week: string; timeZone: string;
  morning: HuntStored<MorningVision> | null; evening: HuntStored<EveningExecution> | null; raid: HuntStored<WeeklyRaid> | null;
};
export type HuntHistory = Pick<HuntDay, 'day' | 'timeZone' | 'morning' | 'evening'>[];
