import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { millisecondsPerDay, realmIds, realms, type RealmEntry, type RealmField, type RealmId } from '@forge/domain';
import { api } from '../../lib/api';
import { useAuth } from '../auth/AuthContext';
import MysticTracker from './MysticTracker';
import { displayDate, WarriorSummary } from './WarriorPage';
import RealmStats from './RealmStats';
import Treasury from './Treasury';
import RealmQuestProgress from './RealmQuestProgress';
import { RockstarConnections } from './ConnectedRealms';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionButton, ActionLink, Icon } from '../shell/ui';
import './living.css';

const identity = {
  mystic: { title: 'Mystic Sanctuary', action: 'Zapsat sen', icon: 'moon', color: '#cfb5f5' },
  warrior: { title: 'Hall of Strength', action: 'Zapsat trénink', icon: 'weight', color: '#f0b882' },
  developer: { title: 'Arcane Workshop', action: 'Zapsat výstup', icon: 'integrations', color: '#9dcfff' },
  rockstar: { title: 'Crimson Stage', action: 'Zapsat námět', icon: 'trophy', color: '#f4a1ad' },
  sovereign: { title: 'Emerald Citadel', action: 'Otevřít finanční deník', icon: 'inventory', color: '#addcb6' },
  discipline: { title: 'Obsidian Monastery', action: 'Zapsat spánek', icon: 'shield', color: '#e2b194' },
} as const;

export function RealmLinks() {
  return <div className="realm-links">
    {realmIds.map((id) => <Link className="realm-link" key={id} to={`/realms/${id}`}
      aria-label={`${realms[id].name} ${realms[id].tagline}`} style={{ '--realm-accent': identity[id].color } as CSSProperties}>
      <img src={`/art/${id}.jpg`} alt="" loading="lazy" decoding="async" />
      <span className="realm-card-body"><i><Icon name={identity[id].icon} /></i>
        <small>{identity[id].title}</small><strong>{realms[id].name}</strong><span>{realms[id].tagline}</span>
        <span className="realm-enter">Vstoupit <Icon name="arrow" size={17} /></span>
      </span>
    </Link>)}
  </div>;
}

function EntryField({ field, value }: { field: RealmField; value?: string | number }) {
  const props = { name: field.key, defaultValue: value, required: field.required };
  return <label>{field.label}
    {field.type === 'select' ? <select {...props}><option value="">Vyberte</option>
      {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
      : field.type === 'note' ? <textarea {...props} maxLength={4000} />
      : field.type === 'text' ? <input {...props} maxLength={240} />
      : <input {...props} type="number" min={'min' in field ? field.min : undefined}
        max={'max' in field ? field.max : undefined} step={'step' in field ? field.step : undefined} />}
  </label>;
}

function RealmJournal({ id, token }: { id: RealmId; token: string }) {
  const realm = realms[id];
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const focus = params.get('focus');
  const requested = params.get('new');
  const linkedVideo = params.get('video');
  const requestedSkill = params.get('skill');
  const projectDefaults: Record<string, string | undefined> = { video: linkedVideo ?? undefined, platform: 'youtube' };
  const [snapshot, setSnapshot] = useState<{ entries: RealmEntry[]; today: string }>();
  const [kind, setKind] = useState(() => realm.kinds.find(({key}) => key === requested)?.key ?? realm.kinds[0].key);
  const [edit, setEdit] = useState<RealmEntry>();
  const [removing, setRemoving] = useState<string>();
  const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());
  const [period, setPeriod] = useState(() => focus ? 0 : 30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [reload, setReload] = useState(0);
  const formHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const requestedKind = realm.kinds.find(({ key }) => key === requested);
    if (requestedKind) {
      setKind(requestedKind.key);
      setEdit(undefined);
    }
  }, [realm, requested, linkedVideo]);

  useEffect(() => {
    const controller = new AbortController();
    void api.realmEntries(token, id, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]))
      .then((data) => { if (!controller.signal.aborted) { setSnapshot(data); setError(''); } })
      .catch(() => { if (!controller.signal.aborted) setError('Historii arény se nepodařilo načíst.'); });
    return () => controller.abort();
  }, [token, id, reload]);

  useEffect(() => {
    if (hash === '#zaznam' && snapshot) formHeading.current?.focus();
    if (focus && snapshot?.entries.some((entry) => entry.id === focus)) {
      document.getElementById(`realm-entry-${focus}`)?.focus();
    }
  }, [focus, hash, snapshot]);

  const fields = realm.kinds.find((option) => option.key === kind)?.fields ?? [];
  async function save(form: HTMLFormElement) {
    setBusy(true);
    setSaved(false);
    setDeleted(false);
    setSaveError('');
    const data = new FormData(form);
    const values: RealmEntry['values'] = {};
    for (const field of fields) {
      const value = String(data.get(field.key) ?? '').trim();
      if (value) values[field.key] = field.type === 'number' ? Number(value) : value;
    }
    const entry = { kind, title: String(data.get('title')), entryDate: String(data.get('date')), values };
    try {
      const updated = edit ? await api.editRealmEntry(token, id, edit.id, entry) : await api.addRealmEntry(token, id, submissionId, entry);
      setSnapshot((previous) => previous && {
        ...previous,
        entries: [...previous.entries.filter((row) => row.id !== updated.id), updated]
          .sort((a, b) => b.entryDate.localeCompare(a.entryDate) || b.id.localeCompare(a.id)),
      });
      setEdit(undefined);
      setSubmissionId(crypto.randomUUID());
      setSaved(true);
    } catch (failure) {
      setSaveError(failure instanceof Error ? failure.message : 'Záznam se nepodařilo uložit.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(entry: RealmEntry) {
    setBusy(true);
    setSaved(false);
    setDeleted(false);
    setSaveError('');
    try {
      await api.removeRealmEntry(token, id, entry.id);
      setSnapshot((previous) => previous && { ...previous, entries: previous.entries.filter((row) => row.id !== entry.id) });
      if (edit?.id === entry.id) setEdit(undefined);
      setRemoving(undefined);
      setDeleted(true);
    } catch (failure) {
      setSaveError(failure instanceof Error ? failure.message : 'Záznam se nepodařilo smazat.');
    } finally {
      setBusy(false);
    }
  }

  if (!snapshot) return error
    ? <p role="alert">{error} <button onClick={() => setReload((count) => count + 1)}>Načíst znovu</button></p>
    : <p role="status">Načítám arénu…</p>;

  const cutoff = period ? new Date(Date.parse(snapshot.today) - (period - 1) * millisecondsPerDay).toISOString().slice(0, 10) : '';
  const entries = snapshot.entries.filter(({ entryDate }) => entryDate >= cutoff);
  return <>
    <section className="panel" id="zaznam">
      <h2 tabIndex={-1} ref={formHeading}>{edit ? 'Upravit záznam' : 'Nový záznam'}</h2>
      {error && <p role="alert">{error} <button onClick={() => setReload((count) => count + 1)}>Načíst znovu</button></p>}
      <form className="realm-form" onSubmit={(event) => {
        event.preventDefault();
        void save(event.currentTarget);
      }}>
        <fieldset disabled={busy}>
          <label>Typ záznamu<select value={kind} onChange={(event) => setKind(event.target.value)}>
            {realm.kinds.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
          </select></label>
          <div className="realm-form-grid" key={edit?.id ?? (submissionId + kind + (linkedVideo ?? '') + (requestedSkill ?? ''))}>
            <label>{kind === 'analytics' ? 'Název videa' : 'Název'}<input name="title" defaultValue={edit?.title} maxLength={160} required /></label>
            {kind === 'milestone' && <p>Název se zobrazí v kronice. Použij obecný popis činnosti.</p>}
            <label>Datum<input name="date" type="date" min="0001-01-01" max={snapshot.today} defaultValue={edit?.entryDate ?? snapshot.today} required /></label>
            {fields.map((field) => <EntryField key={`${kind}:${field.key}`} field={field}
              value={edit?.kind === kind ? edit.values[field.key] :
                id === 'rockstar' && kind === 'content' && linkedVideo ?
                  projectDefaults[field.key] : field.key === 'skill' ? requestedSkill ?? undefined : undefined} />)}
          </div>
          <ActionButton type="submit" primary>{busy ? 'Ukládám…' : 'Uložit záznam'}</ActionButton>
          {edit && <button type="button" onClick={() => { setEdit(undefined); setSaveError(''); }}>Zrušit úpravu</button>}
        </fieldset>
      </form>
      {saved && <p role="status">Záznam uložen.</p>}
      {saveError && <p role="alert">{saveError}</p>}
    </section>
    <section className="panel">
      <div className="section-header"><h2>Přehled</h2>
        <label>Období<select value={period} onChange={(event) => setPeriod(Number(event.target.value))}>
          <option value={30}>30 dní</option><option value={90}>90 dní</option><option value={365}>365 dní</option><option value={0}>Vše</option>
        </select></label></div>
      <RealmStats id={id} entries={entries} allEntries={snapshot.entries} />
    </section>
    <section className="panel">
      <h2>Historie</h2>
      {deleted && <p role="status">Záznam smazán.</p>}
      {removing && saveError && <p role="alert">{saveError}</p>}
      {!entries.length && <p>V tomto období nejsou žádné záznamy.</p>}
      <ul className="realm-history">{entries.map((entry) => {
        const entryKind = realm.kinds.find((option) => option.key === entry.kind);
        return <li key={entry.id}><details open={focus === entry.id || undefined}>
          <summary id={`realm-entry-${entry.id}`}><strong>{entry.title}</strong> · {entryKind?.label} · <time dateTime={entry.entryDate}>{displayDate(entry.entryDate)}</time></summary>
          <dl>{entryKind?.fields.flatMap((field) => {
            const value = entry.values[field.key];
            if (value === undefined) return [];
            const label = field.type === 'select' ? field.options.find((option) => option.value === value)?.label : undefined;
            return [<div key={field.key}><dt>{field.label}</dt><dd>{label ?? value}</dd></div>];
          })}</dl>
          <button disabled={busy} onClick={() => {
            setKind(entry.kind);
            setEdit(entry);
            setSaved(false);
            setSaveError('');
            formHeading.current?.focus();
          }}>Upravit záznam</button>
          {removing === entry.id ? <div className="living-actions">
            <button type="button" disabled={busy} onClick={() => void remove(entry)}>Potvrdit smazání</button>
            <button type="button" onClick={() => setRemoving(undefined)}>Zrušit</button>
          </div> : <button type="button" disabled={busy} onClick={() => { setRemoving(entry.id); setSaveError(''); }}>Smazat záznam</button>}
        </details></li>;
      })}</ul>
    </section>
  </>;
}

export default function RealmPage() {
  const { realm } = useParams();
  const { token, user } = useAuth();
  if (!realm || !realmIds.includes(realm as RealmId)) return <Navigate to="/arenas" replace />;
  if (!token || !user) return <p role="status">Načítám účet…</p>;
  return <RealmScreen key={`${user.id}:${realm}`} id={realm as RealmId} token={token} userId={user.id} />;
}

function RealmScreen({ id, token, userId }: { id: RealmId; token: string; userId: string }) {
  const realm = realms[id];
  const art = identity[id];
  const [open, setOpen] = useState(false);
  const privacy = usePrivacyMode();
  useEffect(() => { if (privacy) setOpen(false); }, [privacy]);
  return <main className="page-shell living-page realm-page" lang="cs" style={{ '--realm-accent': art.color } as CSSProperties}>
    <header className="realm-hero">
      <img src={`/art/${id}.jpg`} alt="" />
      <div className="realm-hero-copy"><p className="dashboard-kicker"><Icon name={art.icon} /> {art.title}</p>
        <h1>{id === 'sovereign' ? 'Sovereign Treasury' : realm.name}</h1><p>{realm.tagline}</p>
        {realm.private ? <ActionButton primary aria-expanded={open && !privacy} disabled={privacy} onClick={() => setOpen(!open)}>
          {open && !privacy ? 'Skrýt soukromý deník' : art.action}
        </ActionButton> : <ActionLink primary to={id === 'warrior' ? '?new=training#zaznam' : '#zaznam'}>{art.action}</ActionLink>}
      </div>
    </header>
    {!privacy && <section className="panel" aria-labelledby="realm-quest-progress">
      <h2 id="realm-quest-progress">Postup arény questů</h2>
      <RealmQuestProgress token={token} owner={userId} realm={id} />
    </section>}
    {id === 'warrior' && <WarriorSummary token={token} userId={userId} />}
    {id === 'rockstar' && <RockstarConnections token={token} />}
    {id === 'mystic' && <MysticTracker token={token} />}
    {id === 'discipline' && <div className="panel living-actions"><Link to="/#daily-checkin-heading">Dnešní check-in</Link><Link to="/checkins">Historie check-inů</Link></div>}
    {!privacy && (!realm.private || open) && (id === 'sovereign' ? <>
      <Treasury token={token} />
      <LegacySovereignJournal token={token} />
    </> : <RealmJournal id={id} token={token} />)}
  </main>;
}

function LegacySovereignJournal({ token }: { token: string }) {
  const [open, setOpen] = useState(false);
  return <details className="panel" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Dřívější finanční deník</summary>
    <p>Tyto záznamy mají vlastní přehled podle měn.</p>
    {open && <RealmJournal id="sovereign" token={token} />}
  </details>;
}
