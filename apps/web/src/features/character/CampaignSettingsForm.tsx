import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DAILY_DOMAINS, type CampaignSettings, type CampaignView } from '@forge/domain';
import { api } from '../../lib/api';
import { checkinLabels } from './checkin-labels';

export default function CampaignSettingsForm({ settings, token, userId, expanded }: {
  settings: CampaignView;
  token: string;
  userId: string;
  expanded?: boolean;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState(settings.phase?.name ?? '');
  const [startsOn, setStartsOn] = useState(settings.phase?.startsOn ?? '');
  const [checkpointOn, setCheckpointOn] = useState(settings.phase?.checkpointOn ?? '');
  const [themeKey, setThemeKey] = useState(settings.themeKey);
  const [hearthstoneEnabled, setHearthstoneEnabled] = useState(settings.hearthstoneEnabled);
  const [timeZone, setTimeZone] = useState(settings.timeZone);
  const [favorites, setFavorites] = useState(settings.favoriteDomains);
  const save = useMutation({
    mutationFn: (payload: CampaignSettings) => api.saveCampaign(token, payload, Boolean(settings.azure)),
    onSuccess: async (result) => {
      qc.setQueryData(['campaign-settings', userId], result);
      if (result.timeZone !== settings.timeZone) {
        await Promise.all([
          qc.invalidateQueries({ queryKey: ['daily-today', userId] }),
          qc.invalidateQueries({ queryKey: ['fair-today', userId] }),
        ]);
      }
    },
  });
  const hasPhase = Boolean(name.trim() || startsOn || checkpointOn);

  return (
    <details className="panel campaign-settings" open={expanded}>
      <summary>Nastavení kampaně</summary>
      <form onSubmit={(event) => {
        event.preventDefault();
        save.mutate({
          phase: hasPhase ? { name: name.trim(), startsOn, checkpointOn: checkpointOn || null } : null,
          themeKey, timeZone: timeZone.trim(), hearthstoneEnabled, favoriteDomains: favorites,
        });
      }}>
        <div className="form-grid">
          <label>Název fáze<input value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required={hasPhase} /></label>
          <label>Začátek fáze<input type="date" value={startsOn} onChange={(event) => setStartsOn(event.target.value)} required={hasPhase} /></label>
          <label>Checkpoint<input type="date" min={startsOn || undefined} value={checkpointOn} onChange={(event) => setCheckpointOn(event.target.value)} /></label>
          <label>Časové pásmo check-inu<input value={timeZone} onChange={(event) => setTimeZone(event.target.value)} list="campaign-zones" required maxLength={64} /></label>
          <datalist id="campaign-zones"><option value="Europe/Prague" /><option value="UTC" /><option value="America/Los_Angeles" /></datalist>
          <label>Motiv<select value={themeKey} onChange={(event) => setThemeKey(event.target.value as CampaignSettings['themeKey'])}>
            <option value="azure-dragon">Azure Dragon</option>
            <option value="obsidian-dragon">Obsidian Dragon</option>
            <option value="classic">Klasický FORGE</option>
          </select></label>
          <label className="inline-check"><input type="checkbox" checked={hearthstoneEnabled} onChange={(event) => setHearthstoneEnabled(event.target.checked)} />Sezónní výzdoba Hearthstone</label>
        </div>
        <details>
          <summary>Oblíbené oblasti check-inu</summary>
          <div className="form-grid">
            {DAILY_DOMAINS.map((key) => (
              <label key={key} className="inline-check">
                <input type="checkbox" checked={favorites.includes(key)} onChange={(event) => {
                  setFavorites(event.target.checked ? [...favorites, key] : favorites.filter((domain) => domain !== key));
                }} />{checkinLabels[key]}
              </label>
            ))}
          </div>
        </details>
        <div className="form-actions"><button type="submit" disabled={save.isPending}>Uložit nastavení</button></div>
        {save.isSuccess && <p role="status">Nastavení je uložené.</p>}
        {save.isError && <p role="alert">Nastavení se nepodařilo uložit. {save.error.message}</p>}
      </form>
    </details>
  );
}
