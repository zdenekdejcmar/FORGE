import { useEffect, useRef, useState } from 'react';
import { creatureIds, creatureSource, huntDifficulties, huntSlots, type HuntStored, type MorningVision } from '@forge/domain';
import { ApiError } from '../../lib/api';

type Draft = { values: MorningVision; revision: number };
type Phase = 'idle' | 'draft' | 'saving' | 'saved' | 'error' | 'conflict';

function confirmedAt(key: string, server: HuntStored<MorningVision> | null) {
  if (server?.savedAt) return new Date(server.savedAt);
  try {
    const raw = localStorage.getItem(key + ':confirmed');
    if (!raw || !server) return undefined;
    const receipt = JSON.parse(raw) as { revision: number; time: number };
    if (receipt.revision === server.revision && Number.isFinite(receipt.time)) return new Date(receipt.time);
  } catch { /* The server revision remains authoritative. */ }
}

export function morningPayload(values: MorningVision) {
  const targets = huntSlots.flatMap(slot => values[slot] ? [[slot, values[slot]]] as const : []);
  const used = targets.filter(([, target]) => target.title.trim() || target.condition.trim() || target.questId);
  if (used.some(([, target]) => !target.title.trim() || !target.condition.trim())) return undefined;
  return Object.fromEntries(used) as MorningVision;
}

function readDraft(key: string): Draft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const draft: Draft = JSON.parse(raw);
    if (!Number.isInteger(draft?.revision) || draft.revision < 0 || !draft.values || typeof draft.values !== 'object') return null;
    const values: MorningVision = {};
    for (const slot of huntSlots) {
      const target = draft.values[slot];
      if (!target) continue;
      if (typeof target.title !== 'string' || typeof target.condition !== 'string' ||
          target.title.length > 140 || target.condition.length > 500 ||
          !(target.arenaId === null || typeof target.arenaId === 'string') ||
          !(target.questId === null || typeof target.questId === 'string') ||
          !creatureIds.includes(target.creatureId) || !huntDifficulties.includes(target.difficulty) || target.source !== creatureSource) return null;
      values[slot] = target;
    }
    return { values, revision: draft.revision };
  } catch {
    return null;
  }
}

export function useMorningDraft(
  key: string, server: HuntStored<MorningVision> | null,
  save: (value: MorningVision, revision: number) => Promise<HuntStored<MorningVision>>,
) {
  const [restored] = useState(() => readDraft(key));
  const [values, setValues] = useState<MorningVision>(() => restored?.values ?? server?.value ?? {});
  const [phase, setPhase] = useState<Phase>(() => restored ? 'draft' : server ? 'saved' : 'idle');
  const [local, setLocal] = useState(!!restored);
  const [savedAt, setSavedAt] = useState(() => confirmedAt(key, server));
  const [error, setError] = useState('');
  const revision = useRef(restored?.revision ?? server?.revision ?? 0);
  const current = useRef(values);
  const storageValue = useRef(restored ? JSON.stringify(restored) : undefined);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const automaticSave = useRef<() => void>(() => undefined);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function persist(next: MorningVision) {
    try {
      const data = JSON.stringify({values:next, revision:revision.current});
      localStorage.setItem(key, data);
      storageValue.current = data;
      if (mounted.current) setLocal(true);
    } catch {
      if (mounted.current) setLocal(false);
    }
  }

  function clearDraft() {
    try {
      if (localStorage.getItem(key) === storageValue.current) localStorage.removeItem(key);
    } catch { /* The confirmed server revision remains available if storage is blocked. */ }
    storageValue.current = undefined;
    if (mounted.current) setLocal(false);
  }

  function edit(next: MorningVision) {
    current.current = next;
    setValues(next);
    persist(next);
    if (!inFlight.current) setPhase(phase === 'conflict' ? 'conflict' : 'draft');
  }

  async function submit(overwrite = false) {
    const value = morningPayload(current.current);
    if (!value || inFlight.current || (phase === 'conflict' && !overwrite)) return;
    const priorRevision = overwrite ? server?.revision ?? 0 : revision.current;
    const pending = current.current;
    inFlight.current = true;
    setPhase('saving');
    try {
      const stored = await save(value, priorRevision);
      revision.current = stored.revision;
      const time = stored.savedAt ? Date.parse(stored.savedAt) : Date.now();
      try {
        localStorage.setItem(key + ':confirmed', JSON.stringify({ revision: stored.revision, time }));
      } catch { /* The current session can still show the time of confirmation. */ }
      if (current.current === pending) {
        clearDraft();
        if (mounted.current) setPhase('saved');
      } else {
        // A tab which has taken over the local draft must keep its own contents.
        try {
          if (localStorage.getItem(key) === storageValue.current) persist(current.current);
        } catch { /* The next visible edit can retry browser storage. */ }
        if (mounted.current) setPhase('draft');
      }
      if (mounted.current) setSavedAt(new Date(time));
    } catch (reason) {
      if (mounted.current) {
        setError(reason instanceof Error ? reason.message : 'Server plán nepotvrdil.');
        setPhase(reason instanceof ApiError && reason.status === 409 ? 'conflict' : 'error');
      }
    } finally { inFlight.current = false; }
  }

  useEffect(() => {
    automaticSave.current = () => { void submit(); };
  });

  useEffect(() => {
    if (phase !== 'draft') return;
    const value = morningPayload(values);
    // Keep an empty draft local so clearing every field is always deliberate.
    if (!value || !Object.keys(value).length) return;
    const timer = window.setTimeout(() => automaticSave.current(), 900);
    return () => window.clearTimeout(timer);
  }, [phase, values]);

  function useServer() {
    const next = server?.value ?? {};
    clearDraft();
    current.current = next;
    revision.current = server?.revision ?? 0;
    setValues(next);
    setSavedAt(confirmedAt(key, server));
    setPhase(server ? 'saved' : 'idle');
  }

  return { values, phase, local, savedAt, error, edit, submit, useServer };
}
