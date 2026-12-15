export const equipmentSlots = ['title', 'frame', 'emblem', 'companion'] as const;
export type EquipmentSlot = typeof equipmentSlots[number];
export const slotNames: Record<EquipmentSlot, string> = { title: 'Titul', frame: 'Rámeček postavy', emblem: 'Emblém', companion: 'Společník' };

type Reward = {
  id: string;
  name: string;
  slot: EquipmentSlot;
  requirement: string;
  level?: number;
  records?: number;
  completedQuests?: number;
  bossVictories?: number;
  glyph?: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  description: string;
};

export const companions = [
  { id:'obsidian-whelp', name:'Obsidian Whelp', slot:'companion', requirement:'Dokončit 5 questů', completedQuests:5, rarity:'rare', description:'Dráček z Výhně nachází žár i v uhlíku, který už dávno nehoří.' },
  { id:'mystic-raven', name:'Mystic Raven', slot:'companion', requirement:'Dokončit 15 questů', completedQuests:15, rarity:'rare', description:'Havran se vrací do svatyně při každém soumraku, s novým příběhem v peří.' },
  { id:'iron-guardian', name:'Iron Guardian', slot:'companion', requirement:'Dokončit 10 questů a překonat silový rekord', completedQuests:10, records:1, rarity:'epic', description:'Kovaný strážce si pamatuje každý úder kladiva, který ho vytvořil.' },
  { id:'ember-phoenix', name:'Ember Phoenix', slot:'companion', requirement:'Dokončit 50 questů', completedQuests:50, rarity:'legendary', description:'Fénix ukládá jiskru z každého kroku dlouhé cesty.' },
] as const satisfies readonly Reward[];

export const equipment: readonly Reward[] = [
  { id: 'forge-warden', name: 'Strážce výhně', slot: 'title', requirement: 'Dosáhnout 2. úrovně', level: 2, rarity:'common', description:'Titul prvních kroků a vytrvalosti.' },
  { id: 'antique-gold', name: 'Antické zlato', slot: 'frame', requirement: 'Dosáhnout 3. úrovně', level: 3, rarity:'rare', description:'Přidá zlatý rám k portrétu postavy.' },
  { id: 'forged-shield', name: 'Kovaný štít', slot: 'emblem', requirement: 'Zapsat první překonaný silový rekord', records: 1, glyph: '◆', rarity:'epic', description:'Přidá kovaný emblém na portrét postavy.' },
  { id: 'obsidian-warden', name: 'Obsidian Warden', slot: 'title', requirement: 'Dosáhnout 5. úrovně', level: 5, rarity:'legendary', description:'Titul zkušeného strážce obsidiánové výhně.' },
  { id: 'boss-victory-sigil', name: 'Pečeť poraženého bosse', slot: 'emblem', requirement: 'Potvrdit první vítězství v Daily Hunt střetu',
    bossVictories:1, glyph:'✦', rarity:'legendary', description:'Runová pečeť stvrzuje překonání všech skutečných podmínek prvního střetu.' },
  ...companions,
];

export type RewardAcquisition = {
  acquiredAt: string;
  source: 'level' | 'record' | 'quest' | 'boss';
  questId?: string;
};
export type Inventory = {
  unlocked: string[];
  equipped: Partial<Record<EquipmentSlot, string>>;
  acquisitions?: Record<string, RewardAcquisition>;
};

export function unlockedEquipment(level: number, records: number, completedQuests = 0, bossVictories = 0) {
  return equipment.filter((reward) => level >= (reward.level ?? 0) && records >= (reward.records ?? 0)
    && completedQuests >= (reward.completedQuests ?? 0) && bossVictories >= (reward.bossVictories ?? 0)).map(({ id }) => id);
}
