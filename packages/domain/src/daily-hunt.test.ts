import { expect,test } from 'vitest';
import { matchCreature } from './daily-hunt.js';

test('matches Czech and English inputs deterministically and offers an alternative', () => {
  const task = {text:'Složitý technický API problém',difficulty:'HARD' as const};
  expect(matchCreature(task).id).toBe('golem');
  expect(matchCreature({text:'Avoid distractions and regain attention'}).id).toBe('shadow');
  expect(matchCreature({text:'Tvůrčí blok při kreslení scénáře'}).id).toBe('construct');
  expect(matchCreature(task)).toEqual(matchCreature(task));
  expect(matchCreature({...task,variation:1}).id).not.toBe('golem');
});
