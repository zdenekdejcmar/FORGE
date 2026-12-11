export type HearthstoneFailure = {
  stage: 'configuration' | 'oauth' | 'card';
  reason: 'missing_configuration' | 'upstream_rejected' | 'rate_limited' | 'timeout' | 'network_error' | 'invalid_payload';
  httpStatus?: number;
};

type PublicCard = {
  id: number;
  name: string;
  sourceUrl: string;
  imageUrl?: string;
  manaCost?: number;
  attack?: number;
  health?: number;
  rules?: string;
  artist?: string;
};

type Unavailable = { diagnostic: HearthstoneFailure; retryAt?: string };

export type FeaturedHearthstoneCard = PublicCard & (
  | { source: 'blizzard'; status: 'fresh' | 'cached'; fetchedAt: string }
  | ({ source: 'blizzard'; status: 'stale'; fetchedAt: string } & Unavailable)
  | ({ source: 'fallback'; status: 'fallback' } & Unavailable)
);
