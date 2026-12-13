export const hairStyles = ['cropped', 'swept', 'long'] as const;
export type PortraitSlot = 'portrait' | 'front' | 'profile' | 'three-quarter';
export type HairStyle = typeof hairStyles[number];
export type Appearance = { skin: string; hair: string; eyes: string; beard: boolean; stature: number; hood: boolean; hairStyle: HairStyle };
export const initialAppearance: Appearance = {
  skin: '#b67e59', hair: '#30241f', eyes: '#7faff0', beard: true, stature: 1, hood: true, hairStyle: 'cropped',
};

export function readAppearance(key: string): Appearance {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as Partial<Appearance> | null;
    if (!value) return initialAppearance;
    const color = (input: unknown, fallback: string) =>
      typeof input === 'string' && /^#[0-9a-f]{6}$/i.test(input) ? input : fallback;
    return {
      skin: color(value.skin, initialAppearance.skin),
      hair: color(value.hair, initialAppearance.hair),
      eyes: color(value.eyes, initialAppearance.eyes),
      beard: typeof value.beard === 'boolean' ? value.beard : initialAppearance.beard,
      hood: typeof value.hood === 'boolean' ? value.hood : initialAppearance.hood,
      stature: typeof value.stature === 'number' && value.stature >= .85 && value.stature <= 1.15
        ? value.stature : initialAppearance.stature,
      hairStyle: value.hairStyle && hairStyles.includes(value.hairStyle) ? value.hairStyle : initialAppearance.hairStyle,
    };
  } catch { return initialAppearance; }
}

export const photoKey = (owner: string, slot: PortraitSlot) => `forge-appearance-photo:${owner}:${slot}`;

export function readLocalPortrait(owner: string, slot: PortraitSlot = 'portrait') {
  try {
    const data = localStorage.getItem(photoKey(owner, slot));
    return data?.startsWith('data:image/jpeg;base64,') ? data : undefined;
  } catch { return undefined; }
}
