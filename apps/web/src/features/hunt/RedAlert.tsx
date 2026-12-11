import { useEffect, useRef, useState } from 'react';
import { ActionButton, Icon } from '../shell/ui';

export default function RedAlert({ privacy, requested, owner }: { privacy: boolean; requested?: string; owner: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open,setOpen] = useState(false);
  const [situation,setSituation] = useState('');
  const [intensity,setIntensity] = useState('');
  const [later,setLater] = useState('');
  const [seconds,setSeconds] = useState<number>();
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
    if (!open || seconds === undefined || seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1),1000);
    return () => window.clearTimeout(timer);
  }, [open,seconds]);

  function close() {
    setOpen(false);
    setSituation('');
    setIntensity('');
    setLater('');
    setSeconds(undefined);
    setStatus('');
    trigger.current?.focus();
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
      onClick={() => { dialog.current?.showModal(); setOpen(true); }}><Icon name="shield" size={16}/> <span>RED ALERT</span></button>
    <dialog ref={dialog} onClose={close} className="obs-dialog forge-alert" aria-labelledby="forge-alert-title">
      {open && <>
        <div className="obs-section-heading"><h2 id="forge-alert-title">RED ALERT</h2><ActionButton onClick={() => dialog.current?.close()}>Zavřít</ActionButton></div>
        <p>Dej si chvíli na rozhodnutí. K dalšímu kroku se můžeš vrátit, až budeš chtít.</p>
        {!privacy && <label>Co se právě děje? (volitelné)<textarea maxLength={1200} value={situation} onChange={(e) => setSituation(e.target.value)}/></label>}
        {!privacy && <label>Intenzita nutkání (volitelné)<select value={intensity} onChange={(e) => setIntensity(e.target.value)}>
          <option value="">Nevybráno</option>{Array.from({length:10},(_,i) => <option key={i+1}>{i+1}</option>)}
        </select></label>}
        <ol>
          <li>Uvolni ramena a opři chodidla o zem. Zkus několik klidných nádechů a výdechů vlastním tempem.</li>
          <li>Pokud chceš, odlož telefon nebo na chvíli přejdi do jiné místnosti.</li>
          <li>Vyber krátkou alternativu, třeba sklenici vody, procházku nebo malý krok v rozepsaném úkolu.</li>
          <li>Připomeň si, co sis dobrovolně zvolil a na čem ti dnes záleží.</li>
        </ol>
        <ActionButton onClick={() => setSeconds(30)}>{seconds === undefined ? 'Dát si 30 sekund' : 'Spustit pauzu znovu'}</ActionButton>
        {seconds !== undefined && <p>{seconds > 0 ? seconds + ' s' : 'Pauza skončila. Vyber, co teď potřebuješ.'}</p>}
        {!privacy && <>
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
        </>}
        {status && <p role="status">{status}</p>}
      </>}
    </dialog>
  </>;
}
