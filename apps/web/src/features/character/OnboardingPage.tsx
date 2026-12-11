import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../../lib/api';

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [step, setStep] = useState(1);
  const [character, setCharacter] = useState({ name: '', title: '', archetype: '', lore: '', avatarUrl: '' });
  const [arenaName, setArenaName] = useState('');
  const [questTitle, setQuestTitle] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const createCharacter = async () => {
    if (!token) return;
    setLoading(true);
    try {
      await api.createCharacter(token, character);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Postavu se nepodařilo vytvořit.');
    } finally {
      setLoading(false);
    }
  };

  const createArenaAndQuest = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const arena = await api.createArena(token, { name: arenaName, slug: arenaName.toLowerCase() });
      if (!arena?.id) {
        throw new Error('Arénu se nepodařilo vytvořit.');
      }

      await api.createQuest(token, {
        title: questTitle,

        arenaId: arena.id,
        type: 'MAIN',
        difficulty: 'HARD',
        xpReward: 50,
        status: 'ACTIVE',
      });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'První quest se nepodařilo vytvořit.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-shell obs-page">
      <div className="panel">
        <h1>{step === 1 ? 'Vytvoř postavu' : 'První quest'}</h1>
        {error && <div className="alert error">{error}</div>}

        {step === 1 && (
          <div className="stack">
            <label>Jméno<input value={character.name} onChange={(e) => setCharacter({ ...character, name: e.target.value })} /></label>
            <label>Titul<input value={character.title} onChange={(e) => setCharacter({ ...character, title: e.target.value })} /></label>
            <label>Třída<input value={character.archetype} onChange={(e) => setCharacter({ ...character, archetype: e.target.value })} /></label>
            <label>Příběh postavy<textarea value={character.lore} onChange={(e) => setCharacter({ ...character, lore: e.target.value })} /></label>
            <button onClick={createCharacter} disabled={loading || !character.name}>{loading ? 'Vytvářím…' : 'Vytvořit postavu'}</button>
          </div>
        )}

        {step === 2 && (
          <div className="stack">
            <label>První aréna<input value={arenaName} onChange={(e) => setArenaName(e.target.value)} /></label>
            <label>Název prvního questu<input value={questTitle} onChange={(e) => setQuestTitle(e.target.value)} /></label>
            <button onClick={createArenaAndQuest} disabled={loading || !questTitle.trim() || !arenaName.trim()}>{loading ? 'Vytvářím…' : 'Vytvořit první quest'}</button>
            <button type="button" disabled={loading} onClick={() => navigate('/')}>Přeskočit první quest</button>
          </div>
        )}
      </div>
    </main>
  );
}
