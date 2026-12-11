import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ActionButton, Icon } from './ui';

export default function Guide({ auto = false }: { auto?: boolean }) {
  const { user } = useAuth();
  const key = `forge-guide:dismissed:${user?.id}`;
  const dialog = useRef<HTMLDialogElement>(null);
  const [unseen, setUnseen] = useState(() => {
    try { return !localStorage.getItem(key); } catch { return false; }
  });
  const welcome = auto && unseen;
  function dismiss() {
    try { localStorage.setItem(key, '1'); } catch { /* The guide remains dismissed in memory. */ }
    setUnseen(false);
  }
  return <>
    {welcome && <section className="panel obs-welcome"><div><h2>První den ve FORGE?</h2>
      <p className="obs-empty">Začni check-inem a vyber jednu hlavní misi.</p></div>
      <div className="obs-progress-links"><ActionButton onClick={() => dialog.current?.showModal()}>Otevřít průvodce</ActionButton>
        <ActionButton onClick={dismiss}>Přeskočit průvodce</ActionButton></div></section>}
    {!auto && <ActionButton aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}><Icon name="journal" /> Otevřít průvodce</ActionButton>}
    <dialog className="obs-dialog" ref={dialog} onClose={dismiss} aria-labelledby="guide-title">
      <div className="obs-section-heading"><h2 id="guide-title">První den ve FORGE</h2>
        <ActionButton onClick={() => dialog.current?.close()}>Přeskočit</ActionButton></div>
      <p>FORGE proměňuje skutečné kroky v příběh postavy. Začni jednou akcí, kterou dnes zvládneš.</p>
      <ol className="guide-steps">
        <li><Link to="/#daily-checkin-heading" onClick={() => dialog.current?.close()}>Ranní check-in</Link> pomůže zvolit tempo. Regenerace je platná volba.</li>
        <li><Link to="/quests?mission=1" onClick={() => dialog.current?.close()}>Vyber hlavní misi</Link>. Dokončením questu získáš XP a postup k další úrovni.</li>
        <li><Link to="/arenas" onClick={() => dialog.current?.close()}>Vstup do arény</Link> a zapiš skutečný výkon či výstup. Dlouhodobý vývoj najdeš ve statistikách.</li>
        <li>Hudbu a efekty ovládáš ve spodním přehrávači. Režim soukromí v horní liště zavře soukromé panely.</li>
        <li><Link to="/integrations" onClick={() => dialog.current?.close()}>V integracích</Link> uvidíš dostupné služby a nastavení.</li>
      </ol>
      <ActionButton primary onClick={() => dialog.current?.close()}>Rozumím</ActionButton>
    </dialog>
  </>;
}
