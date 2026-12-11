import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import type { FeaturedHearthstoneCard } from '@forge/validation';
import { api } from '../../lib/api';
import SeasonPanel from './SeasonPanel';

const base = { id: 131851, name: 'Fixture card', sourceUrl: 'https://hearthstone.blizzard.com/en-us/cards/131851' };
const live = {
  ...base, source: 'blizzard', status: 'fresh', fetchedAt: '2026-04-04T10:00:00Z', manaCost: 8,
  imageUrl: 'https://d15f34w2p8l1cc.cloudfront.net/hearthstone/fixture.png',
} satisfies FeaturedHearthstoneCard;

function show() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SeasonPanel token="fixture" />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('labels catalog fallback and missing configuration', async () => {
  vi.spyOn(api, 'getHearthstoneCard').mockResolvedValue({
    ...base, source: 'fallback', status: 'fallback',
    diagnostic: { stage: 'configuration', reason: 'missing_configuration' },
  });
  show();
  expect(await screen.findByText('Záložní katalog Blizzardu')).toBeTruthy();
  expect(screen.getByText('Chybí osobní Blizzard klient.')).toBeTruthy();
  expect(screen.getByRole('link', { name: base.name })).toBeTruthy();
});

it('reveals card art, handles a broken image, and recovers from stale data on refresh', async () => {
  vi.spyOn(api, 'getHearthstoneCard').mockResolvedValueOnce({
    ...live, status: 'stale', diagnostic: { stage: 'card', reason: 'upstream_rejected', httpStatus: 503 },
  }).mockResolvedValueOnce({ ...live, status: 'cached' }).mockResolvedValueOnce(live);
  show();
  expect(await screen.findByText('Starší data Blizzard API')).toBeTruthy();
  expect(screen.getByText('(Karta · HTTP 503)')).toBeTruthy();
  const image = screen.getByRole('img', { name: base.name });
  fireEvent.load(image);
  expect(screen.queryByText('Načítám obrázek karty…')).toBeNull();
  fireEvent.error(image);
  expect(screen.getByText('Obrázek karty se nepodařilo načíst.')).toBeTruthy();
  expect(screen.getByRole('link', { name: base.name })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Obnovit kartu' }));
  expect(await screen.findByText('Blizzard API · z cache')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Obnovit kartu' }));
  expect(await screen.findByText('Blizzard API · čerstvá data')).toBeTruthy();
});
