import { expect,test } from 'vitest';
import { calendarIndex, dayAtmosphere, rotationChoice, symbolIds } from './variants';

test('rotation is stable for one seed and differs when alternatives exist',()=>{
  const first=rotationChoice(symbolIds,42);
  expect(rotationChoice(symbolIds,42)).toBe(first);
  expect(rotationChoice(symbolIds,42,first)).not.toBe(first);
  expect(rotationChoice(['sun'],42,'sun')).toBe('sun');
});

test('uses local calendar days and distinguishes the four periods',()=>{
  expect([2,8,14,20].map(dayAtmosphere)).toEqual(['night','morning','day','evening']);
  const today=new Date(2026,2,29,13);
  const tomorrow=new Date(2026,2,30,1);
  expect(calendarIndex(tomorrow)-calendarIndex(today)).toBe(1);
});
