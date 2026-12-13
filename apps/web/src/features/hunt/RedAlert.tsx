import { useEffect, useRef, useState } from 'react';
import { ActionButton, Icon } from '../shell/ui';
import { useForgeAudio } from '../audio/ForgeAudio';

const protocol = [
  { title: 'Odlož telefon', instruction: 'Zavři spouštěč. Polož telefon mimo dosah.' },
  { title: 'Změň prostředí', instruction: 'Vstaň. Přesuň se na jiné místo.' },
  { title: 'Zklidni tělo', instruction: 'Uvolni ramena. Pomalu se nadechni a vydechni vlastním tempem.' },
  { title: 'Získej odstup', instruction: 'Dej si deset minut bez okamžité reakce na nutkání.' },
  { title: 'Rozhodni se vědomě', instruction: 'Připomeň si svůj dobrovolný závazek. Rozhodni se v klidu.' },
] as const;

export default function RedAlert({ privacy, requested, owner }: { privacy: boolean; requested?: string; owner: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { alert } = useForgeAudio();
  const [open,setOpen] = useState(false);
  const [situation,setSituation] = useState('');
  const [intensity,setIntensity] = useState('');
  const [later,setLater] = useState('');
  const [step, setStep] = useState(0);
  const [breathing, setBreathing] = useState(false);
  const [deadline, setDeadline] = useState<number>();
  const [now, setNow] = useState(() => Date.now());
  const [status,setStatus] = useState('');
  const savedKey = 'forge-alert-session:' + owner;
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (requested && !dialog.current?.open) {
      dialog.current?.showModal();
      setOpen(true);
    }
  }, [requested]);
  useEffect(() => {
    if (privacy) { setSituation(''); setIntensity(''); setLater(''); setStatus(''); }
  }, [privacy]);
  useEffect(() => {
    if (!open || deadline === undefined) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, deadline]);

  const seconds = deadline === undefined ? undefined : Math.max(0, Math.ceil((deadline - now) / 1000));
  const remaining = seconds === undefined ? '' : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  function close() {
    alert.stop();
    setOpen(false);
    setSituation('');
    setIntensity('');
    setLater('');
    setStep(0);
    setBreathing(false);
    setDeadline(undefined);
    setStatus('');
    trigger.current?.focus();
  }
  function startPause(seconds: number) {
    const current = Date.now();
    setNow(current);
    setDeadline(current + seconds * 1000);
  }
  function contextText() {
    return [
      'Chci si dát chvíli odstup a vybrat další krok.',
      situation && 'Situace: ' + situation,
      intensity && 'Intenzita nutkání (1–10): ' + intensity,
      later && 'Následné zhodnocení: ' + later,
    ].filter(Boolean).join('\n');
  }
  return <>
    <button className="forge-button obs-alert-trigger" type="button" ref={trigger} aria-haspopup="dialog" aria-label="RED ALERT"
      onClick={() => { dialog.current?.showModal(); setOpen(true); alert.play(); }}><Icon name="shield" size={16}/> <span>RED ALERT</span></button>
    <dialog ref={dialog} onClose={close} className="obs-dialog forge-alert" aria-labelledby="forge-alert-title">
      {open && <>
        <div className="obs-section-heading"><h2 id="forge-alert-title">RED ALERT</h2><ActionButton onClick={() => dialog.current?.close()}>Zavřít</ActionButton></div>
        <div className="obs-progress-links">
          <label><input type="checkbox" checked={alert.enabled}
            onChange={(event) => alert.configure(event.target.checked, alert.volume)}/> Siréna při otevření tlačítkem</label>
          {alert.enabled && <label>Hlasitost sirény<input type="range" min="0" max="100" value={alert.volume}
            onChange={(event) => alert.configure(true, event.target.valueAsNumber)}/></label>}
          {alert.playing
            ? <ActionButton onClick={alert.stop}>Zastavit sirénu</ActionButton>
            : <ActionButton disabled={!alert.enabled || alert.silent || !alert.volume} onClick={alert.play}>Přehrát sirénu</ActionButton>}
        </div>
        <section className="forge-alert-protocol" aria-label="Obsidiánový protokol">
          <div className="forge-alert-step-count"><span>Krok {step + 1} z {protocol.length}</span>
            <progress className="obs-meter" value={step + 1} max={protocol.length} aria-label="Postup protokolem"/></div>
          <div aria-live="polite" aria-atomic="true"><h3>{protocol[step].title}</h3><p>{protocol[step].instruction}</p></div>
          {step === 2 && <>
            <ActionButton aria-pressed={breathing} onClick={() => setBreathing(!breathing)}>{breathing ? 'Vypnout dechový průvodce' : 'Zapnout dechový průvodce'}</ActionButton>
            {breathing && <p className="forge-alert-breath"><span aria-hidden="true"/>Nádech · Výdech</p>}
          </>}
          {step === 3 && <div className="obs-progress-links">
            <ActionButton onClick={() => startPause(600)}>Spustit 10 minut</ActionButton>
            <ActionButton onClick={() => startPause(30)}>Dát si 30 sekund</ActionButton>
          </div>}
          {seconds !== undefined && <div className="forge-alert-timer">
            {seconds > 0 ? <><time aria-label="Zbývající čas">{remaining}</time><ActionButton onClick={() => setDeadline(undefined)}>Zastavit časovač</ActionButton></>
              : <p role="status">Pauza skončila. Vyber další krok.</p>}
          </div>}
          <div className="obs-progress-links">
            {step > 0 && <ActionButton onClick={() => setStep(step - 1)}>Zpět</ActionButton>}
            {step < protocol.length - 1 && <ActionButton onClick={() => setStep(step + 1)}>Přeskočit krok</ActionButton>}
            <ActionButton primary onClick={() => step === protocol.length - 1 ? dialog.current?.close() : setStep(step + 1)}>
              {step === protocol.length - 1 ? 'Ukončit protokol' : 'Pokračovat'}</ActionButton>
          </div>
        </section>
        {!privacy && <details className="forge-alert-notes"><summary>Soukromá poznámka</summary>
        <label>Co se právě děje? (volitelné)<textarea maxLength={1200} value={situation} onChange={(e) => setSituation(e.target.value)}/></label>
        <label>Intenzita nutkání (volitelné)<select value={intensity} onChange={(e) => setIntensity(e.target.value)}>
          <option value="">Nevybráno</option>{Array.from({length:10},(_,i) => <option key={i+1}>{i+1}</option>)}
        </select></label>
          <label>Co mi pomohlo? (volitelné)<textarea maxLength={1200} value={later} onChange={(e) => setLater(e.target.value)}/></label>
          <p>Text se ukládá jen po kliknutí. Záznam v relaci lze znovu načíst v této kartě.</p>
          <div className="obs-progress-links">
            <ActionButton onClick={() => {
              try { sessionStorage.setItem(savedKey, JSON.stringify({situation,intensity,later})); setStatus('Uloženo v této kartě.'); }
              catch { setStatus('Záznam se nepodařilo uložit.'); }
            }}>Uložit v této kartě</ActionButton>
            <ActionButton onClick={() => {
              try {
                const raw = sessionStorage.getItem(savedKey);
                if (!raw) { setStatus('V této kartě není uložený záznam.'); return; }
                const saved = JSON.parse(raw) as {situation:string;intensity:string;later:string};
                setSituation(saved.situation); setIntensity(saved.intensity); setLater(saved.later);
                setStatus('Záznam načten.');
              } catch { setStatus('Záznam se nepodařilo načíst.'); }
            }}>Načíst záznam</ActionButton>
            <ActionButton onClick={() => {
              try { sessionStorage.removeItem(savedKey); setStatus('Záznam odstraněn.'); }
              catch { setStatus('Záznam se nepodařilo odstranit.'); }
            }}>Smazat uložené</ActionButton>
            <ActionButton onClick={async () => {
              try { await navigator.clipboard.writeText(contextText()); setStatus('Kontext je ve schránce.'); }
              catch { setStatus('Schránka není dostupná.'); }
            }}>Zkopírovat kontext</ActionButton>
          </div>
        {status && <p role="status">{status}</p>}
        </details>}
      </>}
    </dialog>
  </>;
}
