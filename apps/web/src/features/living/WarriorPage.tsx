import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { liftNames, lifts, type Lift } from '@forge/domain';
import { useAuth } from '../auth/AuthContext';
import { api, type Performance } from '../../lib/api';
import { useForgeAudio } from '../audio/ForgeAudio';
import { Icon } from '../shell/ui';
import './living.css';

const weight = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeZone: 'UTC' });
export const kilograms = (grams: number) => `${weight.format(grams / 1000)} kg`;
export const displayDate = (day: string | null) => day ? date.format(new Date(day)) : 'Datum neznámé';

export function WarriorSummary({ token, userId }: { token: string; userId: string }) {
  const summary = useQuery({ queryKey: ['warrior', userId, 'summary'], queryFn: () => api.warriorSummary(token) });
  return <section className="panel obs-warrior-summary" aria-labelledby="warrior-heading">
    <div className="obs-section-heading"><h2 id="warrior-heading">Silové rekordy</h2><Link to="/warrior">Historie rekordů <Icon name="arrow" size={16} /></Link></div>
    {summary.isPending && <p role="status">Načítám rekordy…</p>}
    {summary.isError && <p role="alert">Rekordy se nepodařilo načíst. <button onClick={() => void summary.refetch()}>Načíst znovu</button></p>}
    {summary.data && <div className="lift-grid">
      {lifts.map((lift) => <Link className="lift-stat" key={lift} to={`/warrior/${lift}`}>
        <span>{liftNames[lift]}</span>
        <strong>{summary.data.records[lift] ? kilograms(summary.data.records[lift]!.grams) : 'Bez výkonu'}</strong>
        <Icon name="weight" size={23} />
      </Link>)}
      <Link to="/warrior" className="lift-stat"><span>Powerlifting total</span>
        <strong>{summary.data.totalGrams === null ? 'Chybí výkon' : kilograms(summary.data.totalGrams)}</strong>
        <Icon name="trophy" size={23} />
      </Link>
    </div>}
  </section>;
}

function LiftDetail({ lift, token, userId }: { lift: Lift; token: string; userId: string }) {
  const client = useQueryClient();
  const { feedback } = useForgeAudio();
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const focus = params.get('focus');
  const [editing, setEditing] = useState<Performance>();
  const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());
  const [notice, setNotice] = useState('');
  const query = useQuery({ queryKey: ['warrior', userId, lift], queryFn: () => api.warriorLift(token, lift) });
  const baseline = useMutation({
    mutationFn: (grams: number) => api.addBaseline(token, lift, grams),
    onSuccess: () => client.invalidateQueries({ queryKey: ['warrior', userId] }),
  });
  useEffect(() => {
    if (focus && query.data?.some(({ id }) => id === focus)) document.getElementById(`performance-${focus}`)?.focus();
  }, [focus, query.data]);
  useEffect(() => { if (hash === '#vykon') document.getElementById('vykon')?.focus(); }, [hash]);
  const save = useMutation({
    mutationFn: async ({ grams, performedOn }: { grams: number; performedOn: string }) => {
      if (editing) {
        await api.editPerformance(token, editing.id, { grams, performedOn: performedOn || null });
        return false;
      }
      const saved = await api.addPerformance(token, { id: submissionId, lift, grams, performedOn });
      return saved.record;
    },
    onSuccess: async (record) => {
      if (record) feedback({ effect: 'record', title: 'Silový rekord', extraEffect: 'achievement' });
      setEditing(undefined);
      setSubmissionId(crypto.randomUUID());
      setNotice(record ? 'Nový rekord · Získán achievement' : 'Výkon uložen.');
      await Promise.all([
        client.invalidateQueries({ queryKey: ['warrior', userId] }),
        client.invalidateQueries({ queryKey: ['inventory', userId] }),
        client.invalidateQueries({ queryKey: ['chronicle'] }),
      ]);
    },
  });
  const dated = (query.data ?? []).filter((row) => row.performedOn !== null);
  const max = Math.max(1, ...dated.map((row) => row.grams));

  return <>
    <section className="panel">
      <h2 id="vykon" tabIndex={-1}>{liftNames[lift]}</h2>
      <form className="living-form" key={editing?.id ?? submissionId} onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        setNotice('');
        save.mutate({ grams: Math.round(Number(fields.get('kg')) * 1000), performedOn: String(fields.get('date')) });
      }}>
        <fieldset disabled={save.isPending}>
          <legend>{editing ? 'Upravit výkon' : 'Přidat výkon'}</legend>
          <label>Váha v kg<input name="kg" type="number" min="0.001" max="1000" step="0.001" required defaultValue={editing ? editing.grams / 1000 : undefined} /></label>
          <label>Datum výkonu<input name="date" type="date" min="0001-01-01" max="9999-12-31" required={!editing?.baseline} defaultValue={editing?.performedOn ?? undefined} /></label>
          <button type="submit">{save.isPending ? 'Ukládám…' : 'Uložit výkon'}</button>
          {editing && <button type="button" onClick={() => { setEditing(undefined); save.reset(); }}>Zrušit úpravu</button>}
        </fieldset>
      </form>
      {notice && <p role="status">{notice}</p>}
      {save.isError && <p role="alert">{save.error.message}</p>}
      {query.data?.length === 0 && <details>
        <summary>Zapsat dřívější rekord bez data</summary>
        <form className="living-form" onSubmit={(event) => {
          event.preventDefault();
          baseline.mutate(Math.round(Number(new FormData(event.currentTarget).get('baselineKg')) * 1000));
        }}>
          <label>Potvrzený rekord v kg<input name="baselineKg" type="number" min="0.001" max="1000" step="0.001" required /></label>
          <button type="submit" disabled={baseline.isPending}>Uložit dřívější rekord</button>
          {baseline.isError && <p role="alert">{baseline.error.message}</p>}
        </form>
      </details>}
    </section>
    <section className="panel">
      <h2>Historie výkonů</h2>
      {query.isPending && <p role="status">Načítám výkony…</p>}
      {query.isError && <p role="alert">Výkony se nepodařilo načíst. <button onClick={() => void query.refetch()}>Načíst znovu</button></p>}
      {query.data?.length === 0 && <p>Zatím tu nejsou žádné výkony.</p>}
      {dated.length > 0 && <figure className="lift-chart">
        <figcaption>Vývoj váhy podle data</figcaption>
        {dated.map((row) => <div key={row.id}><time dateTime={row.performedOn!}>{displayDate(row.performedOn)}</time>
          <span className="lift-bar" aria-hidden="true"><span style={{ width: `${row.grams / max * 100}%` }} /></span>
          <strong>{kilograms(row.grams)}</strong></div>)}
      </figure>}
      <ul className="living-list">
        {query.data?.map((row) => <li key={row.id} id={`performance-${row.id}`} tabIndex={-1}><span>{displayDate(row.performedOn)} · {kilograms(row.grams)}</span>
          <button disabled={save.isPending} onClick={() => { setEditing(row); setNotice(''); save.reset(); }}>Upravit</button></li>)}
      </ul>
    </section>
  </>;
}

export function WarriorRecordHistory({ token, userId }: { token: string; userId: string }) {
  const records = useQuery({ queryKey: ['warrior', userId, 'records'], queryFn: () => api.warriorRecords(token) });
  return <section className="panel">
    <h2>Achievementy za rekordy</h2>
    {records.isPending && <p role="status">Načítám záznamy…</p>}
    {records.isError && <p role="alert">Záznamy se nepodařilo načíst. <button onClick={() => void records.refetch()}>Načíst znovu</button></p>}
    {records.data?.length === 0 && <p>Zatím žádný překonaný rekord.</p>}
    <ul className="living-list">
      {records.data?.map((row) => <li key={row.performanceId}>
        <Link to={`/warrior/${row.lift}`}>Nový rekord · {liftNames[row.lift]} · {kilograms(row.grams)}</Link>
        <time dateTime={row.performedOn}>{displayDate(row.performedOn)}</time>
      </li>)}
    </ul>
  </section>;
}

export default function WarriorPage() {
  const { token, user } = useAuth();
  const { lift } = useParams();
  if (lift && !lifts.includes(lift as Lift)) return <Navigate to="/warrior" replace />;
  if (!token || !user) return <p role="status">Načítám účet…</p>;
  return <main className="page-shell living-page" lang="cs">
    <header className="dashboard-header">
      <h1>Warrior</h1>
      <nav aria-label="Navigace Warrior"><Link to="/">Dashboard</Link><Link to="/arenas">Arény</Link><Link to="/journal">Kronika</Link></nav>
    </header>
    <WarriorSummary token={token} userId={user.id} />
    {lift ? <LiftDetail key={lift} lift={lift as Lift} token={token} userId={user.id} />
      : <WarriorRecordHistory token={token} userId={user.id} />}
  </main>;
}
