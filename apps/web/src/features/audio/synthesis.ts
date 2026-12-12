export const effectNotes = {
  click: [392],
  accepted: [261.63, 392, 523.25],
  quest: [329.63, 440, 523.25, 659.25],
  xp: [523.25, 659.25],
  level: [261.63, 349.23, 440, 523.25, 698.46],
  record: [196, 293.66, 392, 587.33],
  checkin: [349.23, 523.25, 698.46],
  opponent: [146.83, 220, 293.66, 440],
  achievement: [293.66, 369.99, 440, 587.33],
  itemEquipped: [196, 293.66],
  rareItem: [246.94, 369.99, 554.37, 739.99],
  companion: [261.63, 392, 493.88, 587.33],
  mystic: [440, 587.33, 659.25, 880],
} as const;
export type Effect = keyof typeof effectNotes;

export const audioProfiles = [
  { id: 'tavern', name: 'Fantasy Tavern', root: 146.83, notes: [0, 7, 12, 16, 14, 12, 9, 7], beat: 0.42, brightness: 0.32 },
  { id: 'obsidian', name: 'Obsidian Dragon', root: 73.42, notes: [0, 7, 13, 12, 0, 5, 10, 7], beat: 0.76, brightness: 0.16 },
  { id: 'sanctuary', name: 'Mystic Sanctuary', root: 110, notes: [0, 7, 14, 17, 12, 19, 14, 7], beat: 0.94, brightness: 0.10 },
  { id: 'warrior', name: 'Warrior’s Hall', root: 98, notes: [0, 0, 7, 12, 10, 7, 5, 3], beat: 0.52, brightness: 0.30 },
  { id: 'asiru', name: 'ASIRU Soundtrack', root: 130.81, notes: [0, 3, 10, 15, 14, 7, 12, 7], beat: 0.63, brightness: 0.24 },
  { id: 'workshop', name: 'Arcane Workshop', root: 98, notes: [0, 7, 15, 14, 3, 12, 10, 5], beat: 0.71, brightness: 0.32 },
  { id: 'citadel', name: 'Emerald Citadel', root: 130.81, notes: [0, 4, 7, 12, 16, 14, 9, 7], beat: 0.84, brightness: 0.18 },
  { id: 'monastery', name: 'Obsidian Monastery', root: 82.41, notes: [0, 5, 12, 14, 7, 17, 12, 7], beat: 1.03, brightness: 0.13 },
  { id: 'hunt', name: 'Trail of Embers', root: 110, notes: [0, 7, 12, 10, 3, 7, 14, 12], beat: 0.55, brightness: 0.29 },
] as const;
export type Profile = {id:string;name:string;root:number;notes:readonly number[];beat:number;brightness:number};
export const alternateProfiles: Profile[] = audioProfiles.map((score)=>({
  ...score,id:score.id+'-echo',name:score.name+' · Nokturno',beat:score.beat*1.17,
  notes:[score.notes[0],score.notes[3],score.notes[1],score.notes[4],score.notes[2],score.notes[7],score.notes[5],score.notes[0]],
  brightness:score.brightness*.72,
}));

export function synthesizeMusic(profile: Profile) {
  const rate = 16000;
  const beats = profile.notes.length * 4;
  const samples = Math.floor(beats * profile.beat * rate);
  const bytes = new ArrayBuffer(44 + samples * 2);
  const wave = new DataView(bytes);
  const ascii = (offset: number, tag: string) => {
    for (let index = 0; index < tag.length; index++) wave.setUint8(offset + index, tag.charCodeAt(index));
  };
  ascii(0, 'RIFF');
  wave.setUint32(4, bytes.byteLength - 8, true);
  ascii(8, 'WAVEfmt ');
  wave.setUint32(16, 16, true);
  wave.setUint16(20, 1, true);
  wave.setUint16(22, 1, true);
  wave.setUint32(24, rate, true);
  wave.setUint32(28, rate * 2, true);
  wave.setUint16(32, 2, true);
  wave.setUint16(34, 16, true);
  ascii(36, 'data');
  wave.setUint32(40, samples * 2, true);

  const tones = profile.notes.map((note) => 2 * Math.PI * profile.root * 2 ** (note / 12));
  const bassTones = [0, -3, -5, -2].map((note) => Math.PI * profile.root * 2 ** (note / 12));
  for (let index = 0; index < samples; index++) {
    const time = index / rate;
    const beat = Math.floor(time / profile.beat);
    const elapsed = time - beat * profile.beat;
    const bassElapsed = time - Math.floor(beat / 8) * 8 * profile.beat;
    const envelope = Math.sin(Math.PI * elapsed / profile.beat) ** 2;
    const bassEnvelope = Math.sin(Math.PI * bassElapsed / (8 * profile.beat)) ** 2;
    const tone = tones[beat % tones.length];
    const melody = Math.sin(tone * elapsed) + profile.brightness * Math.sin(tone * elapsed * 2);
    const bass = Math.sin(bassTones[Math.floor(beat / 8)] * bassElapsed);
    const harmony = Math.sin(tone * .5 * elapsed) * .07 * envelope;
    const drum = profile.brightness > .22 && beat % 2 === 0
      ? .13 * Math.sin(2 * Math.PI * (49 * elapsed + 2.4 * (1 - Math.exp(-13 * elapsed)))) * Math.exp(-18 * elapsed) * Math.min(elapsed * 120, 1)
      : 0;
    wave.setInt16(44 + index * 2, 32767 * (0.25 * melody * envelope + harmony + drum + 0.16 * bass * bassEnvelope), true);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}
