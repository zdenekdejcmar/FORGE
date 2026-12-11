import { describe, expect, it } from 'vitest';
import { blackEmpire, getEventStatus } from './season';

describe('Hearthstone patch schedule', () => {
  const brawl = blackEmpire.events.find(({ title }) => title === '2v2 Tavern Brawl')!;

  it.each([
    ['2026-12-09T07:59:59Z', 'Upcoming'],
    ['2026-12-09T08:00:00Z', 'Active'],
    ['2026-12-23T18:00:00Z', 'Ends today'],
    ['2026-12-24T08:00:00Z', 'Ended'],
  ])('at %s shows %s using Pacific calendar dates', (date, status) => {
    expect(getEventStatus(brawl, new Date(date))).toBe(status);
  });

  it('reports the Battlegrounds launch without assuming an end date', () => {
    const battlegrounds = blackEmpire.events.find(({ title }) => title.includes('Warped Empire'))!;
    expect(getEventStatus(battlegrounds, new Date('2027-01-01T12:00:00Z'))).toBe('Launch date');
  });
});
