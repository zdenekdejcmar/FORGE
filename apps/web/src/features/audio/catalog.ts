import type { LocalTrack } from './library';
import type { Profile } from './synthesis';

export const soundtrackRooms = {
  citadel: 'Obsidiánová citadela',
  mystic: 'Mystic Sanctuary',
  warrior: 'Warrior',
  developer: 'Arcane Workshop',
  rockstar: 'Rockstar',
  sovereign: 'Sovereign',
  discipline: 'Discipline',
} as const;
export type SoundtrackRoom = keyof typeof soundtrackRooms;
export type Recording = {
  id: string;
  name: string;
  room: SoundtrackRoom;
  category: string;
  source: string;
  download: string;
  src: string;
};
export type LibraryTrack = LocalTrack | Profile | Recording;

export function isSoundtrackRoom(value: string): value is SoundtrackRoom {
  return Object.prototype.hasOwnProperty.call(soundtrackRooms, value);
}

function recording(id: string, name: string, room: SoundtrackRoom, category: string, source: string, download: string): Recording {
  return {
    id: 'recording-' + id,
    name,
    room,
    category,
    source: 'https://www.scottbuckley.com.au/library/' + source + '/',
    download: 'https://www.scottbuckley.com.au/' + download,
    src: '/soundtrack/' + id + '.mp3',
  };
}

export const recordings = [
  recording('ascension', 'Ascension', 'citadel', 'Filmový orchestr', 'ascension', 'library/wp-content/uploads/2019/02/sb_ascension.mp3'),
  recording('the-old-ones', 'The Old Ones', 'mystic', 'Temný ambient', 'the-old-ones', 'library/wp-content/uploads/2018/10/sb_theoldones.mp3'),
  recording('the-call', 'Monomyth – The Call', 'warrior', 'Orchestr a perkuse', 'the-call', 'library/wp-content/uploads/2019/07/sb_monomyth_2_thecall.mp3'),
  recording('the-vision', 'Monomyth – The Vision', 'developer', 'Ambient a smyčce', 'the-vision', 'library/wp-content/uploads/2019/07/sb_monomyth_4_thevision.mp3'),
  recording('contagion', 'Contagion', 'rockstar', 'Temný rock', 'contagion', 'wp-content/audio/sb_contagion.mp3'),
  recording('the-rise', 'Monomyth – The Rise', 'sovereign', 'Epický orchestr', 'the-rise', 'library/wp-content/uploads/2019/07/sb_monomyth_10_therise.mp3'),
  recording('hymn-to-the-dawn', 'Hymn to the Dawn', 'discipline', 'Klidný ambient', 'hymn-to-the-dawn', 'library/wp-content/uploads/2022/11/HymnToTheDawn.mp3'),
];

export const recordingArtist = 'Scott Buckley';
export const recordingLicense = 'CC BY 4.0';
export const recordingLicenseUrl = 'https://creativecommons.org/licenses/by/4.0/';

const originalRooms: Partial<Record<string, SoundtrackRoom>> = {
  obsidian: 'citadel', sanctuary: 'mystic', warrior: 'warrior', workshop: 'developer',
  asiru: 'rockstar', citadel: 'sovereign', monastery: 'discipline',
};

export function trackDetails(track: LibraryTrack) {
  if ('src' in track) {
    return { artist: recordingArtist, category: track.category, license: recordingLicense, room: track.room, duration: undefined };
  }
  if ('blob' in track) {
    return { ...track.details, room: undefined, duration: track.duration };
  }
  return {
    artist: 'FORGE', category: 'Syntetický motiv', license: 'Originální motiv FORGE',
    room: originalRooms[track.id.replace(/-echo$/, '')], duration: track.notes.length * 4 * track.beat,
  };
}
