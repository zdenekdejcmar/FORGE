import { creatures, creatureIds, type CreatureId } from '@forge/domain';
import { useState } from 'react';
import { ActionButton } from '../shell/ui';

export type OpponentPreset = { id:string; title:string; condition:string; creatureId:CreatureId };

function readPresets(key:string): OpponentPreset[] {
  try {
    const saved:unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((entry): entry is OpponentPreset =>
      typeof entry?.id === 'string' && typeof entry.title === 'string' && entry.title.trim().length > 0 && entry.title.length <= 140
      && typeof entry.condition === 'string' && entry.condition.trim().length > 0 && entry.condition.length <= 500
      && creatureIds.includes(entry.creatureId)).slice(0, 40);
  } catch { return []; }
}

export default function CustomOpponents({owner, onApply, selected}: {
  owner:string; onApply?:(preset:OpponentPreset) => void; selected?:CreatureId;
}) {
  const key = 'forge-hunt-opponent-presets:' + owner;
  const [presets, setPresets] = useState(() => readPresets(key));
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<OpponentPreset>();
  const [titleInput, setTitle] = useState('');
  const [conditionInput, setCondition] = useState('');
  const [creatureId, setCreature] = useState<CreatureId>(selected ?? 'construct');
  const save = (next:OpponentPreset[], success:string) => {
    try {
      localStorage.setItem(key,JSON.stringify(next));
      setPresets(next);
      setNotice(success);
      return true;
    } catch { setNotice('Šablonu se nepodařilo uložit v prohlížeči.'); return false; }
  };
  function edit(preset?:OpponentPreset) {
    setEditing(preset);
    setTitle(preset?.title ?? '');
    setCondition(preset?.condition ?? '');
    setCreature(preset?.creatureId ?? selected ?? 'construct');
  }
  function submit() {
    const title = titleInput.trim();
    const condition = conditionInput.trim();
    if (!title || !condition) { setNotice('Doplň název a podmínku.'); return; }
    if (!editing && presets.length >= 40) { setNotice('Uprav nebo odeber existující šablonu.'); return; }
    const entry = { id:editing?.id ?? crypto.randomUUID(), title, condition, creatureId };
    const next = editing ? presets.map(preset => preset.id === editing.id ? entry : preset) : [...presets,entry];
    if (save(next,'Vlastní protivník uložen.')) edit();
  }
  return <details>
    <summary>Vlastní protivníci</summary>
    <p>Šablony jsou uložené v tomto prohlížeči. Po použití uloží Daily Hunt název, podmínku a zvolenou podobu do plánu.</p>
    <div className="hunt-slot">
      <label>Název vlastního protivníka<input maxLength={140} value={titleInput} onChange={event => setTitle(event.target.value)}/></label>
      <label>Podmínka vlastního protivníka<textarea maxLength={500} value={conditionInput} onChange={event => setCondition(event.target.value)}/></label>
      <label>Podoba protivníka<select value={creatureId} onChange={event => setCreature(event.target.value as CreatureId)}>
        {creatures.map(({id,name}) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <ActionButton onClick={submit} primary>{editing ? 'Uložit změny' : 'Přidat vlastního protivníka'}</ActionButton>
      {editing && <ActionButton onClick={() => edit()}>Zrušit úpravu</ActionButton>}
    </div>
    {notice && <p role="status">{notice}</p>}
    {presets.length > 0 && <ul>{presets.map(preset => <li key={preset.id}>
      <strong>{preset.title}</strong><p>{preset.condition}</p>
      <div className="obs-progress-links">
        {onApply && <ActionButton onClick={() => { onApply(preset); setNotice('Šablona byla vložena do ranního plánu.'); }}
          aria-label={'Použít šablonu ' + preset.title}>Použít v plánu</ActionButton>}
        <ActionButton onClick={() => edit(preset)} aria-label={'Upravit šablonu ' + preset.title}>Upravit</ActionButton>
        <ActionButton onClick={() => {
          if (save(presets.filter(item => item.id !== preset.id),'Šablona odebrána.') && editing?.id === preset.id) edit();
        }} aria-label={'Odebrat šablonu ' + preset.title}>Odebrat</ActionButton>
      </div>
    </li>)}</ul>}
  </details>;
}
