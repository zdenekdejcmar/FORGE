import { nightfallCreatures } from './nightfall-bestiary.js';
export { nightfallCreatures } from './nightfall-bestiary.js';

export const huntDifficulties = ['NORMAL', 'HARD', 'EPIC'] as const;
export const huntSlots = ['main', 'side1', 'side2'] as const;
export const huntMoods = ['Klid', 'Energie', 'Smíšený', 'Únava', 'Napětí'] as const;
const originals = [
  { id: 'golem', name: 'Kovaný golem', category: 'Složitý problém', group:'Technika', description: 'Rozděl úkol na menší části.', rarity: 'Rare', terms: ['api','typescript','bug','debug','technick','golem','sql','program','komplex','complex','opravit chybu','broken build'] },
  { id: 'shadow', name: 'Tkadlec stínů', category: 'Roztříštěná pozornost', group:'Disciplína', description: 'Vyber jeden jasný cíl a odlož rozptýlení.', rarity: 'Rare', terms: ['pozornost','rozptyl','focus','distraction','attention','notifik','multitask','context switching','soustred'] },
  { id: 'ooze', name: 'Měňavec z bahna', category: 'Odkládání a nepořádek', group:'Domácnost', description: 'Začni jedním krátkým, konkrétním krokem.', rarity: 'Common', terms: ['odklad','procrastin','neporad','clutter','tidy','uklid','odloz','putting off','nechce se mi'] },
  { id: 'construct', name: 'Runový konstrukt', category: 'Tvůrčí blok', group:'Tvorba', description: 'Zkus nejdřív jednoduchou pracovní verzi.', rarity: 'Epic', terms: ['kreativ','creative','tvorb','zpev','text','design','video','music','hudb','scenar','draft'] },
  { id: 'frost', name: 'Mrazivý strážce', category: 'Přetížení', group:'Regenerace', description: 'Zvol zvládnutelný rozsah a vyhraď prostor na obnovu.', rarity: 'Epic', terms: ['pretiz','overwhelm','stress','stres','unav','vycerp','regener','recover','sleep','span'] },
  { id: 'dragon', name: 'Drak z Výhně', category: 'Dlouhodobá výzva', group:'Projekty', description: 'Urči další milník, podle kterého poznáš posun.', rarity: 'Legendary', terms: ['dlouhodob','long term','release','projekt','project','milnik','milestone','raid'] },
] as const;

export const kingdomCreatures = [
  { id:'dust-revenant', name:'Prašivý přízrak', category:'Pravidelný úklid', group:'Domácnost', rarity:'Uncommon', description:'Přízrak hromadí prach v nenápadných koutech.', terms:['prach','vysat','vysav','vytir','dust','vacuum','sweep'] },
  { id:'emerald-warden', name:'Smaragdový strážce', category:'Péče o zdroje', group:'Finance', rarity:'Rare', description:'Smaragdový strážce trvá na tom, aby každá mince měla svůj účel.', terms:['rozpocet','rezerv','finance','uspory','budget','savings'] },
  { id:'iron-colossus', name:'Železný kolos', category:'Silový trénink', group:'Síla', rarity:'Epic', description:'Kolos uvolní cestu po poctivě odvedené sérii.', terms:['bench','squat','deadlift','drep','mrtvy tah','silovy','strength','barbell'] },
  { id:'firewall-guardian', name:'Strážce ohnivé brány', category:'Údržba techniky', group:'Technika', rarity:'Rare', description:'Strážce prověří, zda má každá brána pevný zámek.', terms:['firewall','zaloha','backup','migrace','migration','audit','refactor'] },
  { id:'shadow-lynx-adversary', name:'Rys z rozptýlení', category:'Záludné rozptýlení', group:'Disciplína', rarity:'Uncommon', description:'Rys útočí z místa, kam právě utekla pozornost.', terms:['scroll','telefon','prokrastin','social media','mobil','distract'] },
  { id:'broken-clock', name:'Rozbité hodiny', category:'Pravidelná rutina', group:'Rutiny', rarity:'Common', description:'Když se vrátíš k základům, hodiny se znovu rozběhnou.', terms:['hygien','rutin','vlasy','uces','holeni','sprcha','routine','haircut'] },
  { id:'hollow-king', name:'Prázdný král', category:'Profesní rozhodnutí', group:'Kariéra', rarity:'Legendary', description:'Prázdný trůn čeká na jedno jasně formulované rozhodnutí.', terms:['karier','pohovor','career','interview','freelance','zakazk','nabidka'] },
  { id:'abyssal-watcher', name:'Strážce hlubiny', category:'Obnova sil', group:'Regenerace', rarity:'Rare', description:'Uklidní se, když na chvíli ustane tlak na výkon.', terms:['saun','wellness','odpoc','rest','massage','masaz','prochaz'] },
  { id:'threshold-sentinel', name:'Strážce prahu', category:'Reflexe a pozornost', group:'Mystic', rarity:'Epic', description:'Na prahu si nejprve všimni, co si s sebou neseš.', terms:['reflex','medit','mystic','denik','journal','dream','sny'] },
  { id:'crimson-warlock', name:'Karmínový černokněžník', category:'Tvorba před publikem', group:'Rockstar', rarity:'Epic', description:'Černokněžník ustoupí, až je tvorba připravena zaznít nahlas.', terms:['youtube','rockstar','publikov','strih','upload','koncert','recording'] },
  { id:'forgotten-task', name:'Zapomenutý úkol', category:'Rozpracované závazky', group:'Projekty', rarity:'Rare', description:'Čeká ve stínu starých seznamů, dokud nedostane jasný další krok.', terms:['rozprac','backlog','unfinished','zapomen','nedokon','follow up'] },
  { id:'chaos-elemental', name:'Elementál chaosu', category:'Domácí povinnosti', group:'Domácnost', rarity:'Uncommon', description:'Elementál ztrácí sílu pokaždé, když něco vrátíš na místo.', terms:['nadobi','mycka','pradlo','laundry','dishes','kuchyn'] },
] as const;

export const creatures = [...originals, ...kingdomCreatures, ...nightfallCreatures] as const;
export type CreatureId = typeof creatures[number]['id'];
export const creatureIds = creatures.map(({ id }) => id);
export const creatureSource = 'forge-original' as const;

const existingCreatureKinds = {
  golem:'Konstrukt', shadow:'Arkánová bytost', ooze:'Elementál', construct:'Konstrukt', frost:'Strážce', dragon:'Drak',
  'dust-revenant':'Nemrtvý', 'emerald-warden':'Strážce', 'iron-colossus':'Obr', 'firewall-guardian':'Strážce',
  'shadow-lynx-adversary':'Bestie', 'broken-clock':'Konstrukt', 'hollow-king':'Prastará bytost',
  'abyssal-watcher':'Prastará bytost', 'threshold-sentinel':'Strážce', 'crimson-warlock':'Arkánová bytost',
  'forgotten-task':'Přízrak', 'chaos-elemental':'Elementál',
} as const satisfies Record<(typeof originals | typeof kingdomCreatures)[number]['id'],string>;

export function bestiaryKind(entry: typeof creatures[number]) {
  return 'kind' in entry ? entry.kind : existingCreatureKinds[entry.id];
}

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
export type HuntStored<T> = { value: T; revision: number; savedAt?: string };
export type HuntDay = {
  day: string; week: string; timeZone: string;
  morning: HuntStored<MorningVision> | null; evening: HuntStored<EveningExecution> | null; raid: HuntStored<WeeklyRaid> | null;
};
export type HuntHistory = Pick<HuntDay, 'day' | 'timeZone' | 'morning' | 'evening'>[];
export type MorningSummary = {
  day: string;
  timeZone: string;
  savedAt?: string;
  targets: { slot: typeof huntSlots[number]; title: string; creatureId: CreatureId }[];
};

export type BossStage = { title: string; conditions: string[] };
export type BossEncounter = {
  id: string;
  day: string;
  slot: typeof huntSlots[number];
  target: HuntTarget;
  stages: BossStage[];
  completedSteps: string[];
  defeatedAt: string | null;
  awardedXp: number;
};

export function bossProgress(stages: BossStage[], completedSteps: string[]) {
  const keys = stages.map(({conditions}, stage) => conditions.map((_, step) => `${stage}:${step}`));
  const percent = keys.flat();
  const completed = percent.filter(key => completedSteps.includes(key)).length;
  return {
    currentStage: keys.findIndex(steps => steps.some(key => !completedSteps.includes(key))),
    complete: percent.length > 0 && completed === percent.length,
    total: percent.length,
    completed,
    health: percent.length ? Math.ceil((percent.length - completed) / percent.length * 100) : 100,
  };
}
