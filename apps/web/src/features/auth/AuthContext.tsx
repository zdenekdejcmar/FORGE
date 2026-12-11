import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type User = { id: string; email: string };
type Session = { token: string; user: User };
type AuthContextValue = {
  token: string | null;
  user: User | null;
  login: (token: string, user: User) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function readSession(): Session | null {
  try {
    const token = window.localStorage.getItem('forge-token');
    const user = JSON.parse(window.localStorage.getItem('forge-user') ?? 'null');
    return token && typeof user?.id === 'string' && user.id && typeof user.email === 'string'
      ? { token, user }
      : null;
  } catch {
    return null;
  }
}

function AccountQueries({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState(readSession);

  useEffect(() => {
    try {
      const storage = window.localStorage;
      if (!storage) return;
      if (session) {
        storage.setItem('forge-token', session.token);
        storage.setItem('forge-user', JSON.stringify(session.user));
      } else {
        storage.removeItem('forge-token');
        storage.removeItem('forge-user');
      }
    } catch {
      // The current tab can still use its in-memory session if storage is unavailable.
    }
  }, [session]);

  const value = useMemo<AuthContextValue>(() => ({
    token: session?.token ?? null,
    user: session?.user ?? null,
    login: (token, user) => setSession({ token, user }),
    logout: () => setSession(null),
  }), [session]);

  return (
    <AuthContext.Provider value={value}>
      <AccountQueries key={session?.user.id ?? 'anonymous'}>{children}</AccountQueries>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
