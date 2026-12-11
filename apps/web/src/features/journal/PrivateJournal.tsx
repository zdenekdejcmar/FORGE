import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, type JournalEntry } from '../../lib/api';
import { displayDate } from '../living/WarriorPage';

export default function PrivateJournal({ token }: { token: string }) {
  const qc = useQueryClient();
  const [book, setBook] = useState<{ entries: JournalEntry[]; today: string }>();
  const [selected, setSelected] = useState('');
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void api.privateJournal(token, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]))
      .then((result) => {
        if (!controller.signal.aborted) {
          setBook(result);
          setSelected((value) => value || result.today);
          setLoadError(false);
        }
      })
      .catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [token, retry]);

  if (!book) return loadError
    ? <p role="alert">Deník se nepodařilo načíst. <button onClick={() => setRetry((value) => value + 1)}>Načíst znovu</button></p>
    : <p role="status">Načítám deník…</p>;

  const current = book.entries.find((entry) => entry.entryDate === selected);
  return <section className="panel" aria-labelledby="private-journal-heading">
    <h2 id="private-journal-heading">Soukromý deník</h2>
    <label>Datum deníku<input type="date" value={selected} onChange={(event) => {
      setSelected(event.target.value);
      setStatus('idle');
    }} disabled={status === 'saving'} /></label>
    <form className="realm-form" key={selected} onSubmit={async (event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const values = {
        built: String(fields.get('built') || ''),
        burned: String(fields.get('burned') || ''),
        protect: String(fields.get('protect') || ''),
      };
      setStatus('saving');
      try {
        const saved = await api.upsertJournal(token, selected, values);
        void qc.invalidateQueries({ queryKey: ['journal-dates'] });
        const entry = { id: saved.id, entryDate: selected, ...values };
        setBook({ today: book.today, entries: [entry, ...book.entries.filter((row) => row.id !== entry.id)]
          .sort((a, b) => b.entryDate.localeCompare(a.entryDate)) });
        setStatus('saved');
      } catch { setStatus('error'); }
    }}>
      <fieldset disabled={!selected || status === 'saving'}>
        <label>Build<textarea name="built" maxLength={500} defaultValue={current?.built ?? ''} /></label>
        <label>Burn<textarea name="burned" maxLength={500} defaultValue={current?.burned ?? ''} /></label>
        <label>Protect<textarea name="protect" maxLength={500} defaultValue={current?.protect ?? ''} /></label>
        <button type="submit">{status === 'saving' ? 'Ukládám…' : 'Uložit deník'}</button>
      </fieldset>
    </form>
    {status === 'saved' && <p role="status">Deník uložen.</p>}
    {status === 'error' && <p role="alert">Záznam se nepodařilo uložit.</p>}
    <details><summary>Starší záznamy</summary>{book.entries.length ? <ul className="living-list">{book.entries.map((entry) =>
      <li key={entry.id}><button type="button" disabled={status === 'saving'} onClick={() => { setSelected(entry.entryDate); setStatus('idle'); }}>
        {displayDate(entry.entryDate)}
      </button></li>)}</ul> : <p>Zatím žádné záznamy.</p>}</details>
  </section>;
}
