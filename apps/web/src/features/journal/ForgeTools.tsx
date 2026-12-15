import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { realmIds, realms, type SearchResult } from '@forge/domain';
import { useAuth } from '../auth/AuthContext';
import { api } from '../../lib/api';
import AppShell from '../shell/AppShell';
import { useForgeAudio } from '../audio/ForgeAudio';
import { navigation, quickActions } from '../shell/navigation';
import './chronicle.css';

const PrivacyContext = createContext({privacy:false,toggle:()=>undefined as void});
export const usePrivacyControls = () => useContext(PrivacyContext);
export const usePrivacyMode = () => usePrivacyControls().privacy;

const destinations = [
  ...navigation,
  ...quickActions,
  { title: 'Mapa obsidiánové říše', path: '/map' },
  { title: 'Komnata kampaní', path: '/campaigns' },
  { title: 'Observatoř talentů', path: '/talents' },
  { title: 'Zahájit střet', path: '/hunt?tab=bosses' },
  { title: 'Dokončit quest', path: '/quests?active=1' },
  { title: 'Sovereign Treasury', path: '/realms/sovereign' },
  { title: 'Zaznamenat milník', path: '/realms/discipline?new=milestone#zaznam' },
  { title: 'Silové rekordy', path: '/warrior' },
  { title: 'XP transakce', path: '/journal?kind=xp' },
  ...realmIds.map((id) => ({ title: realms[id].name, path: `/realms/${id}` })),
];

function searchAction(result: SearchResult) {
  const focus = encodeURIComponent(result.id);
  switch (result.kind) {
    case 'arena': return { title: `Aréna · ${result.title}`, path: `/arenas?focus=${focus}` };
    case 'quest': return { title: `Quest · ${result.title}`, path: `/quests?focus=${focus}` };
    case 'entry': return { title: `Záznam · ${result.title}`, path: `/realms/${result.context}?focus=${focus}` };
    case 'record': return { title: `Rekord · ${result.title}`, path: `/warrior/${result.context}?focus=${focus}` };
  }
}

export default function ForgeTools({ children }: { children: ReactNode }) {
  const { token, user } = useAuth();
  return token && user ? <AccountTools key={user.id} token={token} userId={user.id}>{children}</AccountTools> : <>{children}</>;
}

function AccountTools({ token, userId, children }: { token: string; userId: string; children: ReactNode }) {
  const privacyKey = `forge-privacy:${userId}`;
  const [privacy, setPrivacy] = useState(() => {
    try { return localStorage.getItem(privacyKey) === 'on'; } catch { return false; }
  });
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const {silencePrivate} = useForgeAudio();

  useEffect(() => {
    try { localStorage.setItem(privacyKey, privacy ? 'on' : 'off'); } catch { /* The preference still applies in this tab. */ }
    if (privacy) silencePrivate();
  }, [privacyKey, privacy, silencePrivate]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat
        || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
      const target = event.target;
      if (!dialog.current?.open && target instanceof HTMLElement
        && (target.isContentEditable || target.closest('input, textarea, select, [role="textbox"]'))) return;
      event.preventDefault();
      if (dialog.current?.open) dialog.current.close();
      else setOpen(true);
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      dialog.current.querySelector('input')?.focus();
    }
  }, [open]);
  const toggle = () => setPrivacy((active)=>!active);
  return <PrivacyContext.Provider value={{privacy,toggle}}>
    <AppShell owner={userId} privacy={privacy} onPrivacy={toggle} onSearch={() => setOpen(true)}>
      {children}
    </AppShell>
    <dialog className="forge-command" ref={dialog} onClose={() => setOpen(false)} aria-labelledby="forge-command-label">
      {open && <CommandSearch token={token} close={() => dialog.current?.close()} />}
    </dialog>
  </PrivacyContext.Provider>;
}

function CommandSearch({ token, close }: { token: string; close: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<{ query: string; results: SearchResult[]; error: boolean }>();
  const trimmed = query.trim();
  const local = destinations.filter(({ title }) => title.toLocaleLowerCase('cs').includes(trimmed.toLocaleLowerCase('cs')));
  const privacy = usePrivacyMode();
  const remote = search?.query === trimmed ? search.results.filter(({kind}) => !privacy || kind !== 'entry') : [];
  useEffect(() => {
    if (trimmed.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void api.search(token, trimmed, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),privacy)
        .then((results) => { if (!controller.signal.aborted) setSearch({ query: trimmed, results, error: false }); })
        .catch(() => { if (!controller.signal.aborted) setSearch({ query: trimmed, results: [], error: true }); });
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [token, trimmed, privacy]);

  const actions = [...local, ...remote.map(searchAction)];
  function choose(path: string) { close(); navigate(path); }
  return <>
    <div className="section-header"><h2 id="forge-command-label">Hledat ve FORGE</h2><button onClick={close}>Zavřít</button></div>
    <form onSubmit={(event) => {
      event.preventDefault();
      if (actions.length === 1) choose(actions[0].path);
    }}>
      <label>Stránka nebo název záznamu<input value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} /></label>
    </form>
    {trimmed.length >= 2 && search?.query !== trimmed && <p role="status">Hledám…</p>}
    {search?.query === trimmed && search.error && <p role="alert">Záznamy se nepodařilo prohledat.</p>}
    {!actions.length && (trimmed.length < 2 || search?.query === trimmed) && <p>Žádný výsledek.</p>}
    <ul className="command-results">{actions.map(({ title, path }) =>
      <li key={path}><button onClick={() => choose(path)}>{title}</button></li>)}</ul>
  </>;
}
