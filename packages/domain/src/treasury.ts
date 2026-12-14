export const treasuryKinds = ['checkpoint', 'income', 'expense', 'plan', 'fund'] as const;
export const treasuryCategories = {
  food: 'Stravování',
  housing: 'Bydlení',
  care: 'Péče',
  health: 'Zdraví a trénink',
  transport: 'Doprava',
  career: 'Profesní rozvoj',
  reserve: 'Rezerva',
  other: 'Ostatní',
} as const;
export type TreasuryCategory = keyof typeof treasuryCategories;

export type TreasuryInput = {
  kind: typeof treasuryKinds[number];
  title: string;
  day: string;
  amount: number | null;
  assigned: number | null;
  category: TreasuryCategory | null;
  confirmed: boolean;
};

export type TreasuryEntry = TreasuryInput & { id: string; revision: number };
export type TreasuryView = {
  today: string;
  entries: TreasuryEntry[];
  estimate: { checkpointId: string; halere: string; unconfirmed: number } | null;
};

export function treasuryEstimate(entries: TreasuryEntry[]): TreasuryView['estimate'] {
  // The list is ordered from the newest effective day and creation time.
  const checkpoint = entries.find((entry) => entry.kind === 'checkpoint' && entry.amount !== null);
  if (!checkpoint || checkpoint.amount === null) return null;
  let total = BigInt(checkpoint.amount);
  let unconfirmed = Number(!checkpoint.confirmed);
  for (const entry of entries) {
    if (entry.day <= checkpoint.day || entry.amount === null) continue;
    if (entry.kind === 'income') total += BigInt(entry.amount);
    else if (entry.kind === 'expense') total -= BigInt(entry.amount);
    else continue;
    if (!entry.confirmed) unconfirmed++;
  }
  return { checkpointId: checkpoint.id, halere: total.toString(), unconfirmed };
}
