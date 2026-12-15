export const youtubeSlots = ['youtube', 'youtube-cz'] as const;
export const connectedProviders = [...youtubeSlots, 'instagram', 'discord'] as const;
export const isYouTubeSlot = (provider: ConnectedProvider) => provider === 'youtube' || provider === 'youtube-cz';
export type ConnectedProvider = typeof connectedProviders[number];
export type ConnectionStatus = 'CONNECTED' | 'DISCONNECTED' | 'NOT_CONFIGURED' | 'AUTHORIZATION_REQUIRED'
  | 'TOKEN_EXPIRED' | 'INSUFFICIENT_PERMISSIONS' | 'RATE_LIMITED'
  | 'CHANNEL_MISMATCH' | 'CHANNEL_ALREADY_CONNECTED' | 'ERROR';

export type Metric = { name: string; value: number; unit?: string };
export type AnalyticsReport = { from: string; to: string; metrics: Metric[] };
export type YouTubePeriod = 7 | 30 | 90;
export type ConnectedSnapshot = {
  accountId: string;
  accountName: string;
  icon?: string;
  metrics: Metric[];
  report?: AnalyticsReport;
  periods?: Partial<Record<YouTubePeriod, { current?: AnalyticsReport; previous?: AnalyticsReport }>>;
  items?: {
    id: string; title: string; publishedAt?: string; url?: string; thumbnail?: string; metrics: Metric[];
    caption?: string;
    instagramKind?: 'post' | 'carousel' | 'reel' | 'video';
    retention?: { from: string; to: string; segments: { position: number; watchRatio: number }[] };
  }[];
  advisory?: ConnectionStatus;
};

export type LiveConnectionMetrics = {
  accountId: string;
  checkedAt: string;
  metrics: Metric[];
  advisory?: ConnectionStatus;
};

export type ConnectionView = {
  authorization?: 'server-token';
  provider: ConnectedProvider;
  status: ConnectionStatus;
  accountName: string | null;
  accountId?: string | null;
  lastSync: string | null;
  lastSyncAttempt?: string | null;
  snapshots: { day: string; data: ConnectedSnapshot }[];
};
