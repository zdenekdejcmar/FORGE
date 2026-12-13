import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import CharacterViewer from './CharacterViewer';

afterEach(cleanup);

it('shows only the equipped emblem on the artwork or local portrait', () => {
  const inventory = { unlocked:['forged-shield','boss-victory-sigil'], equipped:{emblem:'forged-shield'} };
  const {rerender} = render(<CharacterViewer name="QA" inventory={inventory} compact />);
  const shield = 'Nasazený Kovaný štít · hrudní plát';
  const sigil = 'Nasazená Pečeť poraženého bosse';
  expect(screen.getByRole('img',{name:shield})).toBeTruthy();
  expect(screen.queryByRole('img',{name:sigil})).toBeNull();
  const equipped = {...inventory, equipped:{emblem:'boss-victory-sigil'}};
  rerender(<CharacterViewer name="QA" inventory={equipped} compact />);
  expect(screen.queryByRole('img',{name:shield})).toBeNull();
  expect(screen.getByRole('img',{name:sigil}).tagName).toBe('svg');
  rerender(<CharacterViewer name="QA" inventory={equipped} localPortrait="data:image/jpeg;base64,AA" compact />);
  expect(screen.getByRole('img',{name:sigil}).tagName).toBe('SPAN');
});
