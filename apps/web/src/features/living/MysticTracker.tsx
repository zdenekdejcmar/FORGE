import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { millisecondsPerDay, mysticMilestones } from '@forge/domain';
import { api, type MysticSnapshot } from '../../lib/api';
import { useForgeAudio } from '../audio/ForgeAudio';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionLink, Icon } from '../shell/ui';
import { useAuth } from '../auth/AuthContext';
import { useLocation } from 'react-router-dom';

const displayZone = 'Europe/Prague';
const dateTime = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeStyle: 'medium', timeZone: displayZone });
const browserZone = new Intl.DateTimeFormat().resolvedOptions().timeZone;

function localInput(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

function elapsed(ms: number) {
  const minutes = Math.floor(ms / 60_000);
  return `${Math.floor(minutes / 1440)} d · ${Math.floor(minutes / 60) % 24} h · ${minutes % 60} min`;
}

function time(iso: string) {
  return <time dateTime={iso}>{dateTime.format(new Date(iso))}</time>;
}

export default function MysticTracker({ token, detailLink }: { token: string; detailLink?: boolean }) {
  const {user} = useAuth();
  const symbolKey = 'forge-mystic-symbol:' + user?.id;
  const [symbol,setSymbol] = useState<'gnosis'|'circle'|'sun'>(() => {
    try { const saved = localStorage.getItem(symbolKey); return saved === 'circle' || saved === 'sun' ? saved : 'gnosis'; }
    catch { return 'gnosis'; }
  });
  const [visible, setVisible] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const privacy = usePrivacyMode();
  const { hash, key } = useLocation();
  useEffect(() => { if (privacy) setVisible(false); }, [privacy]);
  useEffect(() => {
    if (hash === '#tracker') {
      trigger.current?.scrollIntoView({ block: 'center' });
      trigger.current?.focus({ preventScroll: true });
    }
  }, [hash, key]);
  return <section className="panel obs-mystic" id="tracker" aria-labelledby="mystic-heading">
    <h2 id="mystic-heading"><span className="mystic-symbol"><Icon name={symbol} size={29}/></span>Mystic — 1-1</h2>
    {(!visible || privacy) && <p className="obs-mystic-mask"><span aria-hidden="true">•• •• ••</span><span>{privacy ? 'Režim soukromí je zapnutý' : 'Čas závazku je skrytý'}</span></p>}
    <button ref={trigger} className="forge-button forge-button-secondary" aria-expanded={visible && !privacy} disabled={privacy} onClick={() => setVisible((open) => !open)}>
      {visible && !privacy ? 'Skrýt' : 'Odkrýt'}
    </button>
    {detailLink && <ActionLink to="/realms/mystic#tracker">Soukromá historie</ActionLink>}
    {!detailLink && !privacy && <details><summary>Symbol Mystic</summary><label>Emblém<select value={symbol} onChange={(event) => {
      const next = event.target.value as typeof symbol;
      setSymbol(next);
      try { localStorage.setItem(symbolKey,next); } catch { /* The preference still applies in this tab. */ }
    }}><option value="gnosis">Kruh a oko</option><option value="circle">Ouroboros</option><option value="sun">Duchovní slunce</option></select></label></details>}
    {visible && !privacy && <PrivateTracker token={token} close={() => { setVisible(false); trigger.current?.focus(); }} />}
  </section>;
}

function PrivateTracker({ token, close }: { token: string; close: () => void }) {
  const { effect } = useForgeAudio();
  const latestEffect = useRef(effect);
  useEffect(() => { latestEffect.current = effect; }, [effect]);
  const [snapshot, setSnapshot] = useState<MysticSnapshot>();
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [retry, setRetry] = useState(0);
  const [clock, setClock] = useState({ server: 0, local: 0 });

  function apply(next: MysticSnapshot) {
    if (next.newlyEarned.length) latestEffect.current('mystic');
    const local = Date.now();
    setSnapshot(next);
    setNow(local);
    setClock({ server: Date.parse(next.serverTime), local });
  }

  const active = snapshot?.active;
  const elapsedMs = active ? Math.max(0, clock.server + now - clock.local - Date.parse(active.startedAt)) : 0;
  const nextMilestone = mysticMilestones.find(({ days }) => !snapshot?.milestones.some((row) => row.days === days));
  const due = !!active && !!nextMilestone && elapsedMs >= nextMilestone.days * millisecondsPerDay;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
    void api.revealMystic(token, signal).then((next) => {
      if (!controller.signal.aborted) {
        apply(next);
        setError('');
      }
    }).catch(() => {
      if (!controller.signal.aborted) setError('Soukromý tracker se nepodařilo načíst.');
    });
    return () => controller.abort();
  }, [token, retry, due]);

  async function change(action: () => Promise<MysticSnapshot>) {
    setBusy(true);
    setError('');
    try {
      apply(await action());
      setEditing(false);
      setConfirming(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Změnu se nepodařilo uložit.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="mystic-tracker" onKeyDown={(event) => { if (event.key === 'Escape') close(); }}>
    <h3>Sexuální disciplína</h3>
    {error && <p role="alert">{error} <button type="button" onClick={() => setRetry((value) => value + 1)}>Načíst znovu</button></p>}
    {!snapshot && !error && <p role="status">Načítám tracker…</p>}
    {snapshot && <>
      {active ? <p><strong>{elapsed(elapsedMs)}</strong><br />Začátek {time(active.startedAt)} · {active.timeZone || displayZone}
        {active.eraLabel && <><br />Éra · {active.eraLabel}</>}</p>
        : <p>Začátek období můžete zadat, až budete znát jeho čas.</p>}
      {active && <div className="living-actions">
        <button disabled={busy} onClick={() => { setEditing((value) => !value); setConfirming(false); }}>Upravit začátek</button>
        <button disabled={busy} onClick={() => { setConfirming(true); setEditing(false); }}>Resetovat období</button>
      </div>}
      {confirming && active && <div className="mystic-confirm">
        <p>Ukončit toto období a začít nové od této chvíle? Historie a milníky zůstanou uložené.</p>
        <button disabled={busy} onClick={() => void change(() => api.resetMystic(token, { activeId: active.id, nextId: crypto.randomUUID() }))}>Potvrdit reset</button>
        <button disabled={busy} onClick={() => setConfirming(false)}>Zrušit</button>
      </div>}
      {(!active || editing) && <form className="living-form" onSubmit={(event) => {
        event.preventDefault();
        const input = String(new FormData(event.currentTarget).get('start'));
        const startedAt = new Date(input);
        if (Number.isNaN(startedAt.getTime()) || !localInput(startedAt).startsWith(input)) {
          setError('Zadejte platný čas pro uvedené časové pásmo.');
          return;
        }
        void change(() => api.setMysticStart(token, { id: active?.id ?? crypto.randomUUID(),
          startedAt: startedAt.toISOString(), previousStartedAt: active?.startedAt ?? null }));
      }}>
        <label>Datum a čas začátku · {browserZone}<input type="datetime-local" name="start" step="1" required
          defaultValue={active ? localInput(new Date(active.startedAt)) : undefined} /></label>
        <button type="submit" disabled={busy}>Uložit začátek</button>
      </form>}
      <details>
        <summary>Milníky</summary>
        <ul className="milestone-grid">
          {mysticMilestones.map((milestone) => {
            const earned = snapshot.milestones.find(({ days }) => days === milestone.days);
            return <li key={milestone.days} className="milestone-card" style={{ '--milestone': milestone.color } as CSSProperties}>
              <span><span className="milestone-mark" aria-hidden="true">{milestone.glyph} </span>{milestone.days} dní</span>
              <strong>{milestone.name}</strong>
              <span>{earned ? time(earned.reachedAt) : 'Zatím nedosažený'}</span>
            </li>;
          })}
        </ul>
      </details>
      <details>
        <summary>Historie období</summary>
        {snapshot.history.length ? <ul className="living-list">{snapshot.history.map((period) =>
          <li key={period.id}>{time(period.startedAt)} až {time(period.endedAt)}{period.eraLabel && ' · ' + period.eraLabel}</li>)}</ul>
          : <p>Zatím žádné uzavřené období.</p>}
      </details>
    </>}
  </div>;
}
