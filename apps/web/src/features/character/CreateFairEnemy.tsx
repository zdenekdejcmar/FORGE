import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api, type FairEnemyInput } from '../../lib/api';

export default function CreateFairEnemy({ attributes, onCreated, token, questId }: {
  attributes: { id: string; name: string }[];
  onCreated: () => void;
  token: string;
  questId?: string;
}) {
  const [name, setName] = useState('');
  const [action, setAction] = useState('');
  const [difficulty, setDifficulty] = useState<NonNullable<FairEnemyInput['difficulty']>>('NORMAL');
  const [primary, setPrimary] = useState('DISCIPLINE');
  const [xp, setXp] = useState(10);
  const [linked, setLinked] = useState(true);
  const create = useMutation({
    mutationFn: () => api.createFairEnemy(token, {
      name, action, questId: linked ? questId : undefined, difficulty, xpReward: xp,
      primaryAttribute: attributes.some((attribute) => attribute.name === primary) ? primary : attributes[0]?.name,
    }),
    onSuccess: onCreated,
  });

  return (
    <details className="fair-options">
      <summary>Zvolit překážku</summary>
      <form className="create-fair" onSubmit={(event) => {
        event.preventDefault();
        create.mutate();
      }}>
        <label>Překážka<input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required placeholder="Např. roztříštěná pozornost" /></label>
        <label>Konstruktivní akce<input value={action} onChange={(event) => setAction(event.target.value)} maxLength={240} required placeholder="Např. jeden blok práce bez přepínání" /></label>
        {questId && <label><input type="checkbox" checked={linked} onChange={(event) => setLinked(event.target.checked)} /> Propojit s dnešní misí</label>}
        <details>
          <summary>Nastavení protivníka</summary>
          <div className="form-grid">
            <label>Obtížnost<select value={difficulty} onChange={(event) => setDifficulty(event.target.value as typeof difficulty)}>
              <option value="NORMAL">Běžná</option><option value="HARD">Náročná</option><option value="EPIC">Epická</option>
            </select></label>
            <label>Atribut<select value={primary} onChange={(event) => setPrimary(event.target.value)}>
              {attributes.map((attribute) => <option key={attribute.id} value={attribute.name}>{attribute.name}</option>)}
            </select></label>
            <label>Odměna XP<input type="number" min={0} max={10000} step={1} value={xp} onChange={(event) => setXp(Number(event.target.value))} /></label>
          </div>
        </details>
        <div className="form-actions"><button type="submit" disabled={create.isPending || !name.trim() || !action.trim()}>Uložit protivníka</button></div>
        {create.isError && <p role="alert">Protivníka se nepodařilo uložit. {create.error.message}</p>}
      </form>
    </details>
  );
}
