import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { treasuryCategories, treasuryKinds, type TreasuryCategory, type TreasuryEntry, type TreasuryInput, type TreasuryView } from '@forge/domain';
import { api } from '../../lib/api';
import { ActionButton } from '../shell/ui';
import { displayDate } from './WarriorPage';

const labels = {
  checkpoint: 'Checkpoint zůstatku',
  income: 'Skutečný příjem',
  expense: 'Skutečný výdaj',
  plan: 'Plán nebo závazek',
  fund: 'Fond',
} as const;
const integers = new Intl.NumberFormat('cs-CZ');

function amountLabel(value: number | string | null) {
  if (value === null) return 'Nepotvrzeno';
  const amount = BigInt(value);
  const absolute = amount < 0n ? -amount : amount;
  return `${amount < 0n ? '−' : ''}${integers.format(absolute / 100n)},${String(absolute % 100n).padStart(2, '0')} Kč`;
}

function parseAmount(field: FormDataEntryValue | null) {
  const value = String(field ?? '').trim().replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  if (!value) return null;
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(value)) throw new Error('Zadej částku v Kč s nejvýše dvěma desetinnými místy.');
  const [whole, fraction = ''] = value.replace(/^-/, '').split('.');
  return (Number(whole) * 100 + Number(fraction.padEnd(2, '0'))) * (value.startsWith('-') ? -1 : 1);
}

function inputAmount(value?: number | null) {
  return value == null ? '' : amountLabel(value).replace(' Kč', '');
}

export default function Treasury({ token }: { token: string }) {
  const [params] = useSearchParams();
  const requested = params.get('new');
  const [kind, setKind] = useState<TreasuryInput['kind']>(requested === 'expense' ? 'expense' : 'checkpoint');
  const [snapshot, setSnapshot] = useState<TreasuryView>();
  const [loadedVersion, setLoadedVersion] = useState(-1);
  const [version, setVersion] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<TreasuryEntry>();
  const [removing, setRemoving] = useState<string>();
  const [submissionId, setSubmissionId] = useState(() => crypto.randomUUID());
  const editor = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    void api.treasury(token, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]))
      .then((result) => {
        if (controller.signal.aborted) return;
        setSnapshot(result);
        setLoadedVersion(version);
        setLoadError(false);
      }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [token, version]);

  const refresh = () => {
    setLoadError(false);
    setVersion((previous) => previous + 1);
  };
  const confirmedKind = kind === 'income' || kind === 'expense' || kind === 'checkpoint';
  const blocked = busy || loadedVersion !== version;

  async function change(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await action();
      setEditing(undefined);
      setRemoving(undefined);
      setSubmissionId(crypto.randomUUID());
      setNotice(message);
      refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Záznam se nepodařilo uložit.');
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocked) return;
    const form = new FormData(event.currentTarget);
    try {
      const entry: TreasuryInput = {
        kind, title: String(form.get('title')), day: String(form.get('day')),
        amount: parseAmount(form.get('amount')),
        assigned: parseAmount(form.get('assigned')),
        category: (form.get('category') as TreasuryCategory | '') || null,
        confirmed: form.has('confirmed'),
      };
      void change(() => editing ? api.editTreasuryEntry(token, editing, entry) : api.addTreasuryEntry(token, submissionId, entry), 'Záznam uložen.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Zkontroluj částku.');
    }
  }

  function exportTreasury() {
    if (!snapshot) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ currency: 'CZK', unit: 'halere', ...snapshot }, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'forge-treasury-private.json';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const checkpoint = snapshot?.entries.find(({ id }) => id === snapshot.estimate?.checkpointId);
  return <>
    <section className="panel" aria-labelledby="treasury-balance">
      <h2 id="treasury-balance">Evidovaný odhad zůstatku</h2>
      {loadError && <p role="alert">Treasury se nepodařilo načíst. <button onClick={refresh}>Načíst znovu</button></p>}
      {!snapshot && !loadError && <p role="status">Načítám Treasury…</p>}
      {snapshot && !snapshot.estimate && <p>Zůstatek zatím neznám. Zadej částku k uzávěrce známého dne.</p>}
      {snapshot?.estimate && checkpoint && <div>
        <p><strong>{amountLabel(snapshot.estimate.halere)}</strong></p>
        <p>Checkpoint k uzávěrce {displayDate(checkpoint.day)} a evidované pohyby od dalšího dne.</p>
        <p>Neověřených vstupů ve výpočtu: {snapshot.estimate.unconfirmed}. Úplnost záznamů se neověřuje.</p>
      </div>}
    </section>
    {snapshot && <>
      <section className="panel" aria-labelledby="treasury-editor">
        <h2 id="treasury-editor" ref={editor} tabIndex={-1}>{editing ? 'Upravit finanční záznam' : 'Přidat finanční záznam'}</h2>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error} <button type="button" onClick={refresh}>Načíst přehled znovu</button></p>}
        <form className="realm-form" onSubmit={submit} key={editing?.id ?? submissionId}>
          <fieldset disabled={blocked}>
            <label>Typ záznamu<select value={kind} disabled={!!editing} onChange={(event) => setKind(event.target.value as TreasuryInput['kind'])}>
              {treasuryKinds.map((value) => <option key={value} value={value}>{labels[value]}</option>)}
            </select></label>
            <label>Název<input name="title" defaultValue={editing?.title} maxLength={160} required /></label>
            <label>{kind === 'checkpoint' ? 'Datum uzávěrky' : 'Datum záznamu'}<input type="date" name="day" min="0001-01-01"
              max={confirmedKind ? snapshot.today : '9999-12-31'} defaultValue={editing?.day ?? snapshot.today} required /></label>
            {kind === 'checkpoint' && <p>Částka zahrnuje pohyby až do konce tohoto dne v Europe/Prague.</p>}
            <label>{kind === 'fund' ? 'Cílová částka v Kč' : 'Částka v Kč'}<input key={kind} name="amount" inputMode="decimal"
              maxLength={25} defaultValue={inputAmount(editing?.amount)} required={confirmedKind} /></label>
            {kind === 'fund' && <label>Skutečně přiřazeno v Kč<input name="assigned" inputMode="decimal" maxLength={25}
              defaultValue={inputAmount(editing?.assigned)} /></label>}
            {kind !== 'checkpoint' && <label>Kategorie<select name="category" defaultValue={editing?.category ?? ''}>
              <option value="">Bez kategorie</option>
              {Object.entries(treasuryCategories).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select></label>}
            {confirmedKind && <label className="inline-check"><input key={kind} type="checkbox" name="confirmed"
              defaultChecked={editing?.confirmed} /> Částku jsem ověřil/a</label>}
            <ActionButton type="submit" primary>Uložit finanční záznam</ActionButton>
            {editing && <button type="button" onClick={() => setEditing(undefined)}>Zrušit úpravu</button>}
          </fieldset>
        </form>
      </section>
      <section className="panel" aria-labelledby="treasury-history">
        <div className="section-header"><h2 id="treasury-history">Finanční záznamy</h2>
          <button type="button" disabled={blocked} onClick={exportTreasury}>Stáhnout soukromý výpis JSON</button>
        </div>
        {!snapshot.entries.length && <p>Zatím tu nejsou žádné položky.</p>}
        <ul className="realm-history">{snapshot.entries.map((entry) => <li key={entry.id}>
          <h3>{entry.title}</h3>
          <p>{labels[entry.kind]} · {displayDate(entry.day)}{entry.category && ` · ${treasuryCategories[entry.category]}`}</p>
          <p>{entry.kind === 'fund' ? `Cíl ${amountLabel(entry.amount)} · Přiřazeno ${amountLabel(entry.assigned)}` : amountLabel(entry.amount)}
            {['checkpoint', 'income', 'expense'].includes(entry.kind) && (entry.confirmed ? ' · Vlastní ověření' : ' · Neověřeno')}</p>
          <div className="living-actions">
            <button type="button" disabled={blocked} onClick={() => {
              setEditing(entry); setKind(entry.kind); setError(''); setNotice(''); editor.current?.focus();
            }}>Upravit finanční záznam</button>
            {removing === entry.id ? <>
              <button type="button" disabled={blocked} onClick={() => void change(() => api.removeTreasuryEntry(token, entry), 'Záznam smazán.')}>Potvrdit smazání</button>
              <button type="button" onClick={() => setRemoving(undefined)}>Zrušit</button>
            </> : <button type="button" disabled={blocked} onClick={() => setRemoving(entry.id)}>Smazat</button>}
          </div>
        </li>)}</ul>
      </section>
    </>}
  </>;
}
