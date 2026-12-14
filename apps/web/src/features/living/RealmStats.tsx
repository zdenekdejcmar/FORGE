import { useState } from 'react';
import { Link } from 'react-router-dom';
import { careerSkills, type RealmEntry, type RealmId } from '@forge/domain';
import { displayDate } from './WarriorPage';

const formatNumber = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 3 });

function sum(entries: RealmEntry[], key: string) {
  return entries.reduce((total, entry) => total + Number(entry.values[key] ?? 0), 0);
}

function Trend({ entries, label, metric }: { entries: RealmEntry[]; label: string; metric: string }) {
  const rows = entries.filter((entry) => typeof entry.values[metric] === 'number').slice().reverse();
  if (!rows.length) return <p>V tomto období nejsou data pro graf.</p>;
  const peak = rows.reduce((max, row) => Math.max(max, Number(row.values[metric])), 1);
  return <figure className="lift-chart">
    <figcaption>{label}</figcaption>
    {rows.map((entry) => <div key={entry.id}><time dateTime={entry.entryDate}>{displayDate(entry.entryDate)}</time>
      <span className="lift-bar" aria-hidden="true"><span style={{ width: `${Number(entry.values[metric]) * 100 / peak}%` }} /></span>
      <strong>{formatNumber.format(Number(entry.values[metric]))}</strong>
    </div>)}
  </figure>;
}

function NamedTrend({ entries, metrics, itemLabel }: {
  entries: RealmEntry[];
  metrics: [string, string][];
  itemLabel: string;
}) {
  const [chosen, setChosen] = useState('');
  const [metric, setMetric] = useState(metrics[0][0]);
  const names = [...new Set(entries.map(({ title }) => title))].sort((a, b) => a.localeCompare(b, 'cs'));
  const current = names.includes(chosen) ? chosen : names[0];
  if (!current) return <p>V tomto období nejsou data pro graf.</p>;
  return <>
    <div className="living-actions">
      <label>{itemLabel}<select value={current} onChange={(event) => setChosen(event.target.value)}>
        {names.map((name) => <option key={name}>{name}</option>)}
      </select></label>
      {metrics.length > 1 && <label>Metrika<select value={metric} onChange={(event) => setMetric(event.target.value)}>
        {metrics.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>}
    </div>
    <Trend entries={entries.filter(({ title }) => title === current)}
      metric={metric} label={metrics.find(([key]) => key === metric)?.[1] ?? ''} />
  </>;
}

function Finance({ entries }: { entries: RealmEntry[] }) {
  const currencies = ['CZK', 'EUR', 'USD'].filter((currency) => entries.some((entry) => entry.values.currency === currency));
  if (!currencies.length) return <p>V tomto období nejsou žádné částky.</p>;
  return <div className="realm-form-grid">{currencies.map((currency) => {
    const format = new Intl.NumberFormat('cs-CZ', { style: 'currency', currency });
    const rows = entries.filter((entry) => entry.values.currency === currency);
    const money = (kind: string) => rows.filter((entry) => entry.kind === kind)
      .reduce((total, entry) => total + Math.round(Number(entry.values.amount) * 100), 0) / 100;
    const income = money('income');
    const expenses = money('expense');
    return <dl key={currency} className="realm-finance">
      <div><dt>Příjmy</dt><dd>{format.format(income)}</dd></div>
      <div><dt>Výdaje</dt><dd>{format.format(expenses)}</dd></div>
      <div><dt>Rozdíl</dt><dd>{format.format(income - expenses)}</dd></div>
      {rows.some((entry) => entry.kind === 'budget') && <div><dt>Zapsané rozpočty</dt><dd>{format.format(money('budget'))}</dd></div>}
      {rows.some((entry) => entry.kind === 'reserve') && <div><dt>Poslední stav rezervy</dt>
        <dd>{format.format(Number(rows.find((entry) => entry.kind === 'reserve')!.values.amount))}</dd></div>}
    </dl>;
  })}</div>;
}

export default function RealmStats({ id, entries, allEntries }: {
  id: RealmId; entries: RealmEntry[]; allEntries: RealmEntry[];
}) {
  const byKind = (kind: string) => entries.filter((entry) => entry.kind === kind);
  switch (id) {
    case 'mystic':
      return <p>Záznamy snů {byKind('dream').length} · Meditace {sum(byKind('meditation'), 'minutes')} min · Reflexe {byKind('reflection').length}</p>;
    case 'warrior': {
      const exercises = byKind('exercise');
      const knownSets = exercises.filter(({ values }) => typeof values.sets === 'number');
      return <>
        <p>Tréninky {byKind('training').length} · Série {knownSets.length ? sum(knownSets, 'sets') : 'nezapsány'} · Regenerace {byKind('recovery').length} záznamů</p>
        <details><summary>Vývoj váhy u cviků</summary><NamedTrend entries={exercises.filter(({ values }) => typeof values.weight === 'number')} metrics={[[ 'weight', 'Váha v kg' ]]} itemLabel="Cvik" /></details>
        <details><summary>Vývoj tělesné hmotnosti</summary><Trend entries={byKind('bodyweight')} metric="weight" label="Tělesná hmotnost v kg" /></details>
      </>;
    }
    case 'developer': {
      const outputs = allEntries.filter(({ kind }) => kind === 'output' || kind === 'milestone');
      const evidenced = new Set(outputs.filter(({ values }) => values.status !== 'pending').map(({ values }) => values.skill));
      const complete = new Set<string>();
      return <>
        <p>Dokončené výstupy v období {byKind('output').length}</p>
        <h3>Career Skill Tree</h3>
        <ul className="realm-history">{careerSkills.map((skill) => {
          const requirements = skill.requires.filter((needed) => !complete.has(needed));
          if (!requirements.length && evidenced.has(skill.value)) complete.add(skill.value);
          const evidence = outputs.filter(({ values }) => values.skill === skill.value);
          return <li key={skill.value}><strong>{skill.label}</strong>
            {requirements.length > 0 ? <span> · Předpoklady {requirements.map((needed) =>
              careerSkills.find((candidate) => candidate.value === needed)?.label).join(', ')}</span>
              : complete.has(skill.value) ? <span> · Doloženo vlastním záznamem</span> : <span> · Zatím bez dokončené činnosti</span>}
            {evidence.length > 0 && <ul>{evidence.map((entry) => <li key={entry.id}>
              <Link to={`?focus=${entry.id}`}>{entry.title}</Link>
              {entry.values.status === 'pending' && <span> · Čeká na ověření nebo dokončení</span>}
              {entry.values.next && <span> · Další krok {entry.values.next}</span>}
            </li>)}</ul>}
            <div><Link to={`?new=milestone&skill=${skill.value}#zaznam`}>Přidat milník</Link></div>
          </li>;
        })}</ul>
      </>;
    }
    case 'rockstar':
      return <>
        <p>Videa {byKind('video').length} · Náměty {byKind('idea').length} · Hudební projekty {byKind('music').length}</p>
        <NamedTrend entries={byKind('analytics')} itemLabel="Video" metrics={[
          ['views', 'Zhlédnutí'], ['impressions', 'Zobrazení'], ['ctr', 'CTR %'],
          ['averageSeconds', 'Průměrná délka sledování v sekundách'], ['retention', 'Retence %'],
          ['likes', 'To se mi líbí'], ['comments', 'Komentáře'],
        ]} />
      </>;
    case 'sovereign':
      return <Finance entries={entries} />;
    case 'discipline': {
      const sleep = byKind('sleep');
      return <>
        {sleep.length > 0 && <p>Průměr záznamů spánku {formatNumber.format(sum(sleep, 'hours') / sleep.length)} h</p>}
        <p>Rutiny {byKind('routine').length} · Závazky {byKind('commitment').length}</p>
        <Trend entries={sleep} label="Hodiny spánku" metric="hours" />
      </>;
    }
  }
}
