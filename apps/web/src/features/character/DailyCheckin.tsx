import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { archetypes, DAILY_DOMAINS, type Archetype, type CheckinInput, type DailyDomainName, type DailyState } from '@forge/domain';
import { api, type Checkin, type Quest } from '../../lib/api';
import { checkinLabels, stateLabels } from './checkin-labels';
import { useForgeAudio } from '../audio/ForgeAudio';
import { usePrivacyMode } from '../journal/ForgeTools';

function storedStates(record?: Checkin | null): NonNullable<CheckinInput['states']> {
  try {
    const states = JSON.parse(record?.states ?? '{}');
    return Object.fromEntries(DAILY_DOMAINS.filter((domain) => Object.prototype.hasOwnProperty.call(stateLabels, states?.[domain]))
      .map((domain) => [domain, states[domain]]));
  } catch {
    return {};
  }
}

function PrivateFields({ token }: { token: string }) {
  const [values, setValues] = useState<{ state: DailyState | null; reflection: string | null }>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void api.privateCheckin(token, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]))
      .then((data) => { if (!controller.signal.aborted) setValues(data); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [token]);
  if (error) return <p role="alert">Soukromé údaje se nepodařilo načíst. Zavřete a znovu je otevřete.</p>;
  if (!values) return <p role="status">Načítám soukromé údaje…</p>;
  return <div className="form-grid">
    <label>Soukromá disciplína<select name="privateState" defaultValue={values.state ?? ''}>
      <option value="">Bez záznamu</option>
      {Object.entries(stateLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <label className="full-field">Soukromá reflexe<textarea name="privateReflection" defaultValue={values.reflection ?? ''} maxLength={800} /></label>
  </div>;
}

export default function DailyCheckin({ token, userId, record, pending, unavailable, favorites, quests, featured }: {
  token: string;
  userId: string;
  record?: Checkin | null;
  pending: boolean;
  unavailable: boolean;
  favorites: DailyDomainName[];
  quests: Quest[];
  featured?: Quest;
}) {
  const qc = useQueryClient();
  const { effect, feedback } = useForgeAudio();
  const [states, setStates] = useState(() => storedStates(record));
  const [selected, setSelected] = useState<string>();
  const [energy, setEnergy] = useState(record?.energy ?? '');
  const [showPrivate, setShowPrivate] = useState(false);
  const privacy = usePrivacyMode();
  useEffect(() => { if (privacy) setShowPrivate(false); }, [privacy]);
  const [archetype, setArchetype] = useState<Archetype | ''>(record?.archetype ?? '');

  useEffect(() => {
    setStates(storedStates(record));
    setSelected(record ? record.questId ?? '' : undefined);
    setEnergy(record?.energy ?? '');
    setArchetype(record?.archetype ?? '');
  }, [record]);

  const save = useMutation({
    mutationFn: (payload: CheckinInput) => api.postDailyCheckin(token, payload),
    onSuccess: (saved) => {
      effect('checkin');
      qc.setQueryData(['daily-today', userId], saved);
      void qc.invalidateQueries({ queryKey: ['checkin-history', userId] });
    },
  });
  const finish = useMutation({
    mutationFn: () => api.completeDay(token),
    onSuccess: (result) => {
      if (result.newlyResolved) feedback({ effect: 'checkin', title: 'Den uzavřen', xp: result.totalXp });
      return Promise.all([
        qc.invalidateQueries({ queryKey: ['daily-today', userId] }),
        qc.invalidateQueries({ queryKey: ['checkin-history', userId] }),
        qc.invalidateQueries({ queryKey: ['progress-character'] }),
        qc.invalidateQueries({ queryKey: ['attributes'] }),
        qc.invalidateQueries({ queryKey: ['chronicle'] }),
        qc.invalidateQueries({ queryKey: ['inventory', userId] }),
      ]);
    },
  });
  const selectedQuest = selected ?? featured?.id ?? '';
  const choices = quests.filter((quest) => quest.status === 'ACTIVE' || quest.id === selectedQuest);
  const recorded = Object.values(storedStates(record));
  const publicDomains = DAILY_DOMAINS.filter((domain) => domain !== 'SEXUAL_DISCIPLINE');
  const done = recorded.filter((value) => value === 'DONE').length;
  const rest = recorded.filter((value) => value === 'REST').length;

  function domainField(domain: DailyDomainName) {
    return (
      <label key={domain}>{checkinLabels[domain]}
        <select value={states[domain] ?? ''} onChange={(event) => {
          const value = event.target.value as DailyState | '';
          setStates((previous) => ({ ...previous, [domain]: value || undefined }));
        }}>
          <option value="">Bez záznamu</option>
          {Object.entries(stateLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    );
  }

  return (
    <section className="panel daily-checkin" aria-labelledby="daily-checkin-heading">
      <div className="section-header"><h2 id="daily-checkin-heading" tabIndex={-1}>Rychlý check-in</h2><Link to="/checkins">Historie</Link></div>
      {pending ? <p>Načítám dnešní záznam…</p> : unavailable ? <p role="alert">Dnešní záznam se nepodařilo načíst.</p> : (
        <>
          <p className="dashboard-muted">Hotovo {done} · Odpočinek {rest} · Momentum {record?.momentum ?? 0}</p>
          <form onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const privateState = fields.get('privateState');
            const reflection = fields.get('privateReflection');
            save.mutate({ states, questId: selectedQuest || null, energy: energy === '' ? null : Number(energy),
              ...(typeof privateState === 'string' ? { privateState: privateState as DailyState || null } : {}),
              ...(typeof reflection === 'string' ? { reflection: reflection.trim() || null } : {}),
              archetype: archetype || null });
          }}>
            <fieldset disabled={save.isPending || finish.isPending || Boolean(record?.resolvedAt)}>
              <div className="form-grid">
                <label>Hlavní quest<select value={selectedQuest} onChange={(event) => setSelected(event.target.value)}>
                  <option value="">Bez hlavního questu</option>
                  {choices.map((quest) => <option key={quest.id} value={quest.id}>{quest.title}</option>)}
                </select></label>
                {favorites.filter((domain) => domain !== 'SEXUAL_DISCIPLINE').map(domainField)}
              </div>
              <details className="checkin-options">
                <summary>Další oblasti a energie</summary>
                <div className="form-grid">
                  {publicDomains.filter((domain) => !favorites.includes(domain)).map(domainField)}
                  <label>Energie<select value={energy} onChange={(event) => setEnergy(event.target.value)}>
                    <option value="">Bez hodnocení</option>
                    {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} / 5</option>)}
                  </select></label>
                  <label>Archetyp<select value={archetype} onChange={(event) => setArchetype(event.target.value as Archetype | '')}>
                    <option value="">Bez štítku</option>
                    {Object.entries(archetypes).map(([key, label]) => <option key={key} value={key}>{key} · {label}</option>)}
                  </select></label>
                </div>
              </details>
              <button type="button" aria-expanded={showPrivate && !privacy} disabled={privacy} onClick={() => setShowPrivate((visible) => !visible)}>
                {showPrivate && !privacy ? 'Skrýt soukromé údaje check-inu' : 'Otevřít soukromé údaje check-inu'}
              </button>
              {showPrivate && !privacy && <PrivateFields token={token} key={record?.entryDate ?? 'today'} />}
              <div className="form-actions"><button type="submit">Uložit check-in</button></div>
            </fieldset>
            {save.isSuccess && <p role="status">Check-in je uložený.</p>}
            {save.isError && <p role="alert">Check-in se nepodařilo uložit. {save.error.message}</p>}
          </form>
          {record?.resolvedAt ? <p>Den je uzavřený.</p> : record &&
            <button type="button" disabled={finish.isPending || save.isPending} onClick={() => {
              if (window.confirm('Uzavřít uložený check-in? Poté už dnešní záznam nepůjde měnit.')) finish.mutate();
            }}>{finish.isPending ? 'Uzavírám den…' : 'Uzavřít uložený den'}</button>}
          {finish.isSuccess && <p role="status">Den uzavřen · {finish.data.totalXp} XP</p>}
          {finish.isError && <p role="alert">{finish.error.message}</p>}
        </>
      )}
    </section>
  );
}
