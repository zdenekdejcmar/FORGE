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
  mystic: [440, 587.33, 659.25, 880],
} as const;
export type Effect = keyof typeof effectNotes;

export const audioProfiles = [
  { id: 'tavern', name: 'Fantasy Tavern', root: 146.83, notes: [0, 7, 12, 16, 14, 12, 9, 7], beat: 0.42, brightness: 0.32 },
  { id: 'obsidian', name: 'Obsidian Dragon', root: 73.42, notes: [0, 7, 13, 12, 0, 5, 10, 7], beat: 0.76, brightness: 0.16 },
  { id: 'sanctuary', name: 'Mystic Sanctuary', root: 110, notes: [0, 7, 14, 17, 12, 19, 14, 7], beat: 0.94, brightness: 0.10 },
  { id: 'warrior', name: 'Warrior’s Hall', root: 98, notes: [0, 0, 7, 12, 10, 7, 5, 3], beat: 0.52, brightness: 0.30 },
  { id: 'asiru', name: 'ASIRU Soundtrack', root: 130.81, notes: [0, 3, 10, 15, 14, 7, 12, 7], beat: 0.63, brightness: 0.24 },
] as const;
export type Profile = typeof audioProfiles[number];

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
    wave.setInt16(44 + index * 2, 32767 * (0.25 * melody * envelope + 0.16 * bass * bassEnvelope), true);
  }
  return new Blob([bytes], { type: 'audio/wav' });
}
