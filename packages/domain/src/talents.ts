import { careerSkills } from './realms.js';

export const talentBranches = ['engineering', 'warrior', 'mystic', 'sovereign', 'rockstar', 'social'] as const;
export type TalentBranch = typeof talentBranches[number];

export const talentBranchNames: Record<TalentBranch, string> = {
  engineering:'Engineering', warrior:'Warrior', mystic:'Mystic', sovereign:'Sovereign', rockstar:'Rockstar', social:'Social & Leadership',
};

export type TalentDefinition = { id: string; name: string; branch: TalentBranch; requires: readonly string[] };
type Preset = { id: string; name: string; requires?: string[] };
const branches: Record<TalentBranch, Preset[]> = {
  engineering: [{id:'architecture',name:'Technická architektura',requires:['backend','automation']}],
  warrior: [
    {id:'strength',name:'Síla'}, {id:'technique',name:'Technika'}, {id:'endurance',name:'Kondice'},
    {id:'mobility',name:'Mobilita'}, {id:'nutrition',name:'Výživa'}, {id:'recovery',name:'Regenerace'},
  ],
  mystic: [
    {id:'focus',name:'Soustředění'}, {id:'self-awareness',name:'Sebepoznání'},
    {id:'regulation',name:'Práce s emocemi'}, {id:'mindfulness',name:'Všímavost'},
    {id:'decisions',name:'Vědomé rozhodování',requires:['self-awareness']},
  ],
  sovereign: [
    {id:'budget',name:'Rozpočtování'}, {id:'financial-awareness',name:'Finanční přehled'},
    {id:'planning',name:'Plánování'}, {id:'building-reserves',name:'Tvorba rezerv',requires:['budget']},
    {id:'resources',name:'Správa zdrojů'},
  ],
  rockstar: [
    {id:'expression',name:'Tvůrčí vyjádření'}, {id:'video-production',name:'Video produkce'},
    {id:'music',name:'Hudba'}, {id:'branding',name:'Osobní značka'}, {id:'product',name:'Tvorba produktu'},
  ],
  social: [{id:'leadership',name:'Vedení lidí',requires:['communication','networking']}, {id:'relationships',name:'Profesní vztahy'}],
};

export const presetTalents: TalentDefinition[] = [
  ...careerSkills.map(({value, label, requires}): TalentDefinition => ({
    id:value, name:label, requires, branch:['communication','networking','strategy'].includes(value) ? 'social' : 'engineering',
  })),
  ...talentBranches.flatMap((branch) => branches[branch].map(({id, name, requires}): TalentDefinition =>
    ({id, name, branch, requires:requires ?? []}))),
];

export type TalentEvidence = {
  id: string;
  talentId: string;
  day: string;
  summary: string;
  note?: string;
  next?: string;
  source: 'career' | 'manual' | 'quest';
  questId?: string;
  confirmed: boolean;
};

export type TalentConstellationView = { definitions: TalentDefinition[]; evidence: TalentEvidence[] };
export const talentThresholds = [1, 3, 6] as const;

export function talentRanks(definitions: TalentDefinition[], evidence: TalentEvidence[]) {
  const counts = new Map<string, number>();
  for (const proof of evidence) {
    if (proof.confirmed) counts.set(proof.talentId, (counts.get(proof.talentId) ?? 0) + 1);
  }
  const ranks = new Map<string, number>();
  for (const talent of definitions) {
    const rank = talent.requires.every((id) => (ranks.get(id) ?? 0) > 0)
      ? talentThresholds.filter((threshold) => (counts.get(talent.id) ?? 0) >= threshold).length : 0;
    ranks.set(talent.id, rank);
  }
  return { counts, ranks };
}
