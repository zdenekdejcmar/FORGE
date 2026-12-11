import { expect, it } from 'vitest';
import { calendarDay, phaseDay } from './campaign';

it('counts local calendar days through the Prague daylight saving transition', () => {
  expect(phaseDay('2026-03-28', new Date('2026-03-28T22:59:59Z'))).toBe(1);
  expect(phaseDay('2026-03-28', new Date('2026-03-28T23:00:00Z'))).toBe(2);
  expect(phaseDay('2026-03-28', new Date('2026-03-29T22:00:00Z'))).toBe(3);
  expect(phaseDay('2026-03-31', new Date('2026-03-29T22:00:00Z'))).toBe(0);
});

it('uses the saved daily timezone independently of the phase timezone', () => {
  const instant = new Date('2026-04-05T00:10:00Z');
  expect(calendarDay(instant, 'America/Los_Angeles')).toBe('2026-04-04');
  expect(calendarDay(instant, 'Europe/Prague')).toBe('2026-04-05');
});
