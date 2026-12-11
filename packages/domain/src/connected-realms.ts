export const connectedProviders = ['youtube', 'instagram', 'discord'] as const;
export type ConnectedProvider = typeof connectedProviders[number];
export type ConnectionStatus = 'CONNECTED' | 'DISCONNECTED' | 'NOT_CONFIGURED' | 'AUTHORIZATION_REQUIRED'
  | 'TOKEN_EXPIRED' | 'INSUFFICIENT_PERMISSIONS' | 'RATE_LIMITED' | 'ERROR';

export type Metric = { name: string; value: number; unit?: string };
export type ConnectedSnapshot = {
  accountId: string;
  accountName: string;
  icon?: string;
  metrics: Metric[];
  report?: { from: string; to: string; metrics: Metric[] };
  items?: {
    id: string; title: string; publishedAt?: string; url?: string; metrics: Metric[];
    retention?: { from: string; to: string; segments: { position: number; watchRatio: number }[] };
  }[];
  advisory?: ConnectionStatus;
};

export type ConnectionView = {
  provider: ConnectedProvider;
  status: ConnectionStatus;
  accountName: string | null;
  lastSync: string | null;
  snapshots: { day: string; data: ConnectedSnapshot }[];
};
