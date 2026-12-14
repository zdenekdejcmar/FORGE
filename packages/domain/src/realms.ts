type Option = { value: string; label: string };
export type RealmField =
  | { key: string; label: string; type: 'text' | 'note'; required?: boolean }
  | { key: string; label: string; type: 'number'; min: number; max: number; step: number; required?: boolean }
  | { key: string; label: string; type: 'select'; options: readonly Option[]; required?: boolean };

type EntryKind = { key: string; label: string; fields: readonly RealmField[] };
type Realm = { name: string; tagline: string; accent: string; private: boolean; kinds: readonly EntryKind[] };
const note: RealmField = { key: 'note', label: 'Poznámka', type: 'note' };
const money: RealmField = { key: 'amount', label: 'Částka', type: 'number', min: 0.01, max: 1_000_000_000, step: 0.01, required: true };
const currency: RealmField = { key: 'currency', label: 'Měna', type: 'select', required: true,
  options: ['CZK', 'EUR', 'USD'].map((value) => ({ value, label: value })) };

export const careerSkills = [
  { value: 'programming', label: 'Programování', requires: [] },
  { value: 'testing', label: 'Testování', requires: ['programming'] },
  { value: 'api', label: 'API integrace', requires: ['programming'] },
  { value: 'automation', label: 'Automatizace', requires: ['testing', 'api'] },
  { value: 'logs', label: 'Analýza logů', requires: [] },
  { value: 'backend', label: 'Backendová diagnostika', requires: [] },
  { value: 'ai', label: 'AI engineering', requires: [] },
  { value: 'security', label: 'Security Awareness', requires: [] },
  { value: 'communication', label: 'Profesní komunikace', requires: [] },
  { value: 'networking', label: 'Spolupráce napříč rolemi', requires: [] },
  { value: 'strategy', label: 'Strategické myšlení', requires: [] },
] as const;

export const realmIds = ['mystic', 'warrior', 'developer', 'rockstar', 'sovereign', 'discipline'] as const;
export type RealmId = typeof realmIds[number];

export const realms: Record<RealmId, Realm> = {
  mystic: { name: 'Mystic', tagline: 'Sny, meditace a reflexe', accent: '#c4a0f4', private: true, kinds: [
    { key: 'dream', label: 'Sen', fields: [
      { key: 'emotion', label: 'Emoce', type: 'text' },
      { key: 'symbols', label: 'Symboly', type: 'text' },
      { key: 'lucidity', label: 'Lucidita od 0 do 5', type: 'number', min: 0, max: 5, step: 1 },
      { ...note, label: 'Popis snu' },
    ] },
    { key: 'meditation', label: 'Meditace', fields: [
      { key: 'minutes', label: 'Délka v minutách', type: 'number', min: 1, max: 1440, step: 1, required: true }, note,
    ] },
    { key: 'reflection', label: 'Reflexe', fields: [{ ...note, label: 'Reflexe', required: true }] },
  ] },
  warrior: { name: 'Warrior', tagline: 'Trénink, rekordy a regenerace', accent: '#efb178', private: false, kinds: [
    { key: 'exercise', label: 'Tréninkový cvik', fields: [
      { key: 'sets', label: 'Série', type: 'number', min: 1, max: 100, step: 1 },
      { key: 'reps', label: 'Opakování v sérii', type: 'number', min: 1, max: 1000, step: 1 },
      { key: 'weight', label: 'Váha v kg', type: 'number', min: 0, max: 1000, step: 0.001 }, note,
    ] },
    { key: 'training', label: 'Trénink', fields: [
      { key: 'exercises', label: 'Cviky a zátěže', type: 'note' }, note,
    ] },
    { key: 'bodyweight', label: 'Tělesná hmotnost', fields: [
      { key: 'weight', label: 'Hmotnost v kg', type: 'number', min: 1, max: 1000, step: 0.001, required: true },
    ] },
    { key: 'recovery', label: 'Regenerace', fields: [note] },
  ] },
  developer: { name: 'Developer', tagline: 'Dovednosti, projekty a freelance', accent: '#88d5d4', private: false, kinds: [
    { key: 'output', label: 'Dokončený výstup', fields: [
      { key: 'skill', label: 'Kompetence', type: 'select', options: careerSkills, required: true },
      { key: 'evidence', label: 'Co bylo dokončeno nebo kde je výstup', type: 'note', required: true },
    ] },
    { key: 'milestone', label: 'Profesní milník', fields: [
      { key: 'skill', label: 'Kompetence', type: 'select', options: careerSkills, required: true },
      { key: 'status', label: 'Stav', type: 'select', required: true, options: [
        { value: 'reported', label: 'Vlastní záznam dokončené činnosti' },
        { value: 'pending', label: 'Čeká na ověření nebo dokončení' },
      ] },
      { key: 'evidence', label: 'Jak činnost souvisí s kompetencí', type: 'note', required: true },
      { key: 'next', label: 'Další krok', type: 'text' },
    ] },
    { key: 'project', label: 'Osobní projekt', fields: [note] },
    { key: 'career', label: 'Profesní cíl', fields: [note] },
    { key: 'freelance', label: 'Freelance / Upwork', fields: [note] },
  ] },
  rockstar: { name: 'Rockstar', tagline: 'ASIRU, videa a hudba', accent: '#efa9c9', private: false, kinds: [
    { key: 'video', label: 'YouTube video', fields: [{ key: 'reference', label: 'Odkaz nebo identifikátor videa', type: 'text' }, note] },
    { key: 'analytics', label: 'YouTube analytika', fields: [
      ...[
        ['views', 'Zhlédnutí', 1], ['impressions', 'Zobrazení', 1], ['ctr', 'CTR %', 0.01],
        ['averageSeconds', 'Průměrná délka sledování v sekundách', 1], ['retention', 'Retence %', 0.01],
        ['likes', 'To se mi líbí', 1], ['comments', 'Komentáře', 1],
      ].map(([key, label, step]): RealmField => ({
        key: String(key), label: String(label), type: 'number', min: 0,
        max: key === 'ctr' || key === 'retention' ? 100 : 10_000_000_000,
        step: Number(step), required: key === 'views',
      })),
    ] },
    { key: 'idea', label: 'Námět', fields: [note] },
    { key: 'content', label: 'Obsahový projekt', fields: [
      { key: 'platform', label: 'Platforma', type: 'select', options: [
        { value: 'youtube', label: 'YouTube' }, { value: 'instagram', label: 'Instagram' }, { value: 'other', label: 'Jiná' },
      ] }, { key: 'video', label: 'Propojené video (odkaz nebo ID)', type: 'text' }, note,
    ] },
    { key: 'music', label: 'Hudební projekt', fields: [note] },
    { key: 'arc', label: 'Rockstar Arc', fields: [note] },
  ] },
  sovereign: { name: 'Sovereign', tagline: 'Rozpočet, rezervy a bydlení', accent: '#accf8f', private: true, kinds: [
    { key: 'income', label: 'Příjem', fields: [money, currency, note] },
    { key: 'expense', label: 'Výdaj', fields: [money, currency, note] },
    { key: 'budget', label: 'Rozpočet', fields: [money, currency, note] },
    { key: 'reserve', label: 'Finanční rezerva', fields: [money, currency, note] },
    { key: 'goal', label: 'Finanční cíl', fields: [money, currency, note] },
    { key: 'housing', label: 'Bydlení a samostatnost', fields: [note] },
  ] },
  discipline: { name: 'Discipline', tagline: 'Spánek, rutiny a denní režim', accent: '#b5c7f4', private: false, kinds: [
    { key: 'sleep', label: 'Spánek', fields: [
      { key: 'hours', label: 'Hodiny spánku', type: 'number', min: 0, max: 24, step: 0.25, required: true }, note,
    ] },
    { key: 'hygiene', label: 'Hygiena', fields: [note] },
    { key: 'order', label: 'Pořádek', fields: [note] },
    { key: 'routine', label: 'Rutina a režim', fields: [note] },
    { key: 'commitment', label: 'Osobní závazek', fields: [note] },
    { key: 'milestone', label: 'Osobní milník v kronice', fields: [note] },
  ] },
};

export type RealmEntry = {
  id: string;
  kind: string;
  title: string;
  entryDate: string;
  values: Record<string, string | number>;
};
