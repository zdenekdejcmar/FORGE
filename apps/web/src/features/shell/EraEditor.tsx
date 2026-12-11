import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type Era } from '../../lib/api';
import { usePrivacyMode } from '../journal/ForgeTools';
import { ActionButton, SectionHeading } from './ui';

export function useEras(token: string | null) {
  return useQuery({ queryKey: ['character-eras'], queryFn: () => api.eras(token!), enabled: !!token });
}

export default function EraEditor({ token }: { token: string }) {
  const eras = useEras(token);
  const privacy = usePrivacyMode();
  const client = useQueryClient();
  const [mode, setMode] = useState<'edit' | 'start'>();
  const [privateOpen, setPrivateOpen] = useState(false);
  const [privateEras, setPrivateEras] = useState<Era[]>();
  const [error, setError] = useState(false);
  const revealVersion = useRef(0);
  const active = eras.data?.find(({ endsOn }) => !endsOn);
  useEffect(() => {
    if (privacy) { revealVersion.current++; setPrivateOpen(false); setPrivateEras(undefined); }
  }, [privacy]);
  const save = useMutation({
    mutationFn: (data: Parameters<typeof api.changeEra>[1]) => api.changeEra(token, data),
    onSuccess: async () => {
      setMode(undefined);
      revealVersion.current++;
      setPrivateOpen(false);
      setPrivateEras(undefined);
      await client.invalidateQueries({ queryKey: ['character-eras'] });
    },
  });
  async function togglePrivate() {
    const version = ++revealVersion.current;
    setPrivateEras(undefined);
    if (privacy || privateOpen) { setPrivateOpen(false); return; }
    setPrivateOpen(true);
    setError(false);
    try {
      const data = await api.privateEras(token);
      if (version === revealVersion.current) setPrivateEras(data);
    } catch {
      if (version === revealVersion.current) setError(true);
    }
  }
  return <section className="panel" id="ery">
    <SectionHeading title="Éry postavy">
      {active && <ActionButton onClick={() => setMode(mode === 'edit' ? undefined : 'edit')}>Upravit aktuální éru</ActionButton>}
      <ActionButton primary onClick={() => setMode(mode === 'start' ? undefined : 'start')}>Zahájit novou éru</ActionButton>
    </SectionHeading>
    {eras.isPending && <p role="status">Načítám éry…</p>}
    {eras.isError && <p role="alert">Éry se nepodařilo načíst. <ActionButton onClick={() => void eras.refetch()}>Načíst znovu</ActionButton></p>}
    {eras.data?.length === 0 && <p className="obs-empty">Éru můžeš založit s vlastním datem nebo začátek nechat otevřený.</p>}
    <ul className="living-list">{eras.data?.map((era) => <li key={era.id}><strong>{era.name}</strong>
      <span>{era.startsOn || 'Začátek neurčen'} · {era.endsOn || 'Aktivní'}</span>
      {era.motto && <span>{era.motto}</span>}
      {!privacy && privateOpen && privateEras?.find(({id}) => id === era.id)?.reflection && <p>{privateEras.find(({id}) => id === era.id)?.reflection}</p>}
    </li>)}</ul>
    <ActionButton disabled={privacy} aria-expanded={!privacy && privateOpen} onClick={() => void togglePrivate()}>
      {!privacy && privateOpen ? 'Skrýt soukromé reflexe' : 'Odkrýt soukromé reflexe'}
    </ActionButton>
    {!privacy && privateOpen && error && <p role="alert">Reflexe se nepodařilo načíst.</p>}
    {mode && <form className="obs-page-grid" key={mode} onSubmit={(event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const reflection = fields.get('reflection');
      save.mutate({ mode, activeId: active?.id ?? null, name: String(fields.get('name')),
        startsOn: String(fields.get('startsOn')) || null, motto: String(fields.get('motto')) || null,
        ...(reflection === null || (!String(reflection).trim() && (!privateOpen || !privateEras)) ? {} : { reflection: String(reflection).trim() || null }),
      });
    }}>
      <label>Název éry<input name="name" required maxLength={100} defaultValue={mode === 'edit' ? active?.name : ''}/></label>
      <label>Začátek éry<input type="date" name="startsOn" required={mode === 'start' && !!active} defaultValue={mode === 'edit' ? active?.startsOn ?? '' : ''}/></label>
      <label>Motto éry<input name="motto" maxLength={250} defaultValue={mode === 'edit' ? active?.motto ?? '' : ''}/></label>
      {!privacy && <label>Soukromá reflexe éry<textarea key={privateEras ? 'revealed' : 'hidden'} name="reflection" maxLength={3000}
        defaultValue={mode === 'edit' && privateOpen ? privateEras?.find(({id}) => id === active?.id)?.reflection ?? '' : ''}/></label>}
      <ActionButton primary type="submit" disabled={save.isPending}>Uložit éru</ActionButton>
      {save.isError && <p role="alert">{save.error.message}</p>}
    </form>}
  </section>;
}
