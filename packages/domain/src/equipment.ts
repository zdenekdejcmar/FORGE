export const equipmentSlots = ['title', 'frame', 'emblem'] as const;
export type EquipmentSlot = typeof equipmentSlots[number];
export const slotNames: Record<EquipmentSlot, string> = { title: 'Titul', frame: 'Rámeček postavy', emblem: 'Emblém' };

type Reward = {
  id: string;
  name: string;
  slot: EquipmentSlot;
  requirement: string;
  level?: number;
  records?: number;
  glyph?: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  description: string;
};

export const equipment: readonly Reward[] = [
  { id: 'forge-warden', name: 'Strážce výhně', slot: 'title', requirement: 'Dosáhnout 2. úrovně', level: 2, rarity:'common', description:'Titul prvních kroků a vytrvalosti.' },
  { id: 'antique-gold', name: 'Antické zlato', slot: 'frame', requirement: 'Dosáhnout 3. úrovně', level: 3, rarity:'rare', description:'Přidá zlatý rám k portrétu postavy.' },
  { id: 'forged-shield', name: 'Kovaný štít', slot: 'emblem', requirement: 'Zapsat první překonaný silový rekord', records: 1, glyph: '◆', rarity:'epic', description:'Přidá kovaný emblém na portrét postavy.' },
  { id: 'obsidian-warden', name: 'Obsidian Warden', slot: 'title', requirement: 'Dosáhnout 5. úrovně', level: 5, rarity:'legendary', description:'Titul zkušeného strážce obsidiánové výhně.' },
];

export type Inventory = { unlocked: string[]; equipped: Partial<Record<EquipmentSlot, string>> };

export function unlockedEquipment(level: number, records: number) {
  return equipment.filter((reward) => level >= (reward.level ?? 0) && records >= (reward.records ?? 0)).map(({ id }) => id);
}
