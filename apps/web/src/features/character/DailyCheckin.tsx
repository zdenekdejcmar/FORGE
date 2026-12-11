import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { archetypes, DAILY_DOMAINS, type Archetype, type CheckinInput, type DailyDomainName, type DailyState } from '@forge/domain';
import { api, type Checkin, type Quest } from '../../lib/api';
import { checkinLabels, stateLabels } from './checkin-labels';

function storedStates(record?: Checkin | null): NonNullable<CheckinInput['states']> {
  try {
    const states = JSON.parse(record?.states ?? '{}');
    return Object.fromEntries(DAILY_DOMAINS.filter((domain) => Object.prototype.hasOwnProperty.call(stateLabels, states?.[domain]))
      .map((domain) => [domain, states[domain]]));
  } catch {
    return {};
  }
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
  const [states, setStates] = useState(() => storedStates(record));
  const [selected, setSelected] = useState<string>();
  const [energy, setEnergy] = useState(record?.energy ?? '');
  const [reflection, setReflection] = useState(record?.reflection ?? '');
  const [archetype, setArchetype] = useState<Archetype | ''>(record?.archetype ?? '');

  useEffect(() => {
    setStates(storedStates(record));
    setSelected(record ? record.questId ?? '' : undefined);
    setEnergy(record?.energy ?? '');
    setReflection(record?.reflection ?? '');
    setArchetype(record?.archetype ?? '');
  }, [record]);

  const save = useMutation({
    mutationFn: (payload: CheckinInput) => api.postDailyCheckin(token, payload),
    onSuccess: (saved) => qc.setQueryData(['daily-today', userId], saved),
  });
  const selectedQuest = selected ?? featured?.id ?? '';
  const choices = quests.filter((quest) => quest.status === 'ACTIVE' || quest.id === selectedQuest);
  const recorded = Object.values(storedStates(record));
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
      <div className="section-header"><h2 id="daily-checkin-heading">Rychlý check-in</h2></div>
      {pending ? <p>Načítám dnešní záznam…</p> : unavailable ? <p role="alert">Dnešní záznam se nepodařilo načíst.</p> : (
        <>
          <p className="dashboard-muted">Hotovo {done} · Odpočinek {rest} · Momentum {record?.momentum ?? 0}</p>
          <form onSubmit={(event) => {
            event.preventDefault();
            save.mutate({ states, questId: selectedQuest || null, energy: energy === '' ? null : Number(energy),
              reflection: reflection.trim() || null, archetype: archetype || null });
          }}>
            <fieldset disabled={save.isPending || Boolean(record?.resolvedAt)}>
              <div className="form-grid">
                <label>Hlavní quest<select value={selectedQuest} onChange={(event) => setSelected(event.target.value)}>
                  <option value="">Bez hlavního questu</option>
                  {choices.map((quest) => <option key={quest.id} value={quest.id}>{quest.title}</option>)}
                </select></label>
                {favorites.map(domainField)}
              </div>
              <details className="checkin-options">
                <summary>Další oblasti, energie a reflexe</summary>
                <div className="form-grid">
                  {DAILY_DOMAINS.filter((domain) => !favorites.includes(domain)).map(domainField)}
                  <label>Energie<select value={energy} onChange={(event) => setEnergy(event.target.value)}>
                    <option value="">Bez hodnocení</option>
                    {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} / 5</option>)}
                  </select></label>
                  <label>Archetyp<select value={archetype} onChange={(event) => setArchetype(event.target.value as Archetype | '')}>
                    <option value="">Bez štítku</option>
                    {Object.entries(archetypes).map(([key, label]) => <option key={key} value={key}>{key} · {label}</option>)}
                  </select></label>
                  <label className="full-field">Soukromá reflexe<textarea value={reflection} maxLength={800} onChange={(event) => setReflection(event.target.value)} /></label>
                </div>
              </details>
              <div className="form-actions"><button type="submit">Uložit check-in</button></div>
            </fieldset>
            {record?.resolvedAt && <p>Den je uzavřený.</p>}
            {save.isSuccess && <p role="status">Check-in je uložený.</p>}
            {save.isError && <p role="alert">Check-in se nepodařilo uložit. {save.error.message}</p>}
          </form>
        </>
      )}
    </section>
  );
}
