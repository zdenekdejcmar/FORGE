import type { DailyDomainName, DailyState } from '@forge/domain';

export const checkinLabels: Record<DailyDomainName, string> = {
  SEXUAL_DISCIPLINE: 'Soukromá disciplína',
  SLEEP: 'Spánek',
  QUALITY_FOOD: 'Jídlo',
  HYGIENE: 'Péče o sebe',
  STRENGTH_MOVEMENT: 'Síla a pohyb',
  MONEY_DISCIPLINE: 'Finanční režim',
  CAREER_GROWTH: 'Profesní rozvoj',
  FREELANCE_BUSINESS: 'Freelance',
  FORGE_BUILDING: 'Vývoj FORGE',
  ORDER_ENVIRONMENT: 'Pořádek a režim',
  CREATIVE_OUTPUT: 'Tvůrčí práce',
  SOCIAL_RELATIONSHIPS: 'Vztahy',
  REFLECTION_SILENCE: 'Reflexe a klid',
};

export const stateLabels: Record<DailyState, string> = {
  DONE: 'Hotovo',
  PARTIAL: 'Částečně',
  MISSED: 'Dnes se nepodařilo',
  REST: 'Odpočinek',
  NOT_APPLICABLE: 'Dnes se netýká',
};
