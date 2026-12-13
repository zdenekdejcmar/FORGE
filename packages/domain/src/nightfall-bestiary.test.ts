import { expect, test } from 'vitest';
import { bestiaryKind, creatureIds, creatures, matchCreature, nightfallCreatures } from './daily-hunt';

test('preserves the original 18 creatures and exposes 16 uniquely classified Nightfall portraits', () => {
  expect(creatures).toHaveLength(34);
  expect(new Set(creatureIds).size).toBe(creatures.length);
  expect(creatureIds.slice(0,18)).toEqual([
    'golem','shadow','ooze','construct','frost','dragon','dust-revenant','emerald-warden',
    'iron-colossus','firewall-guardian','shadow-lynx-adversary','broken-clock','hollow-king','abyssal-watcher',
    'threshold-sentinel','crimson-warlock','forgotten-task','chaos-elemental',
  ]);
  expect(nightfallCreatures).toHaveLength(16);
  expect(creatures.every(entry => bestiaryKind(entry))).toBe(true);
  expect(matchCreature({text:'Ověřit čistý build.'}).id).toBe('build-guardian');
});
