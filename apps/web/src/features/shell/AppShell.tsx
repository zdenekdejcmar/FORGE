import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { realmIds, realms, type RealmId } from '@forge/domain';
import { navigation, quickActions } from './navigation';
import { ActionButton, Icon } from './ui';
import RedAlert from '../hunt/RedAlert';
import { useExperience } from '../cinematic/LivingExperience';
import { useVisibleDecoration } from '../cinematic/Emblem';
import './obsidian.css';

const kingdomArt = '/art/living-world/living-kingdom.jpg';

function RealmBackdrop({ art }: { art: string }) {
  const [frame, setFrame] = useState<{ current: string; previous?: string }>({ current: art });
  useEffect(() => {
    const image = new Image();
    image.onload = () => setFrame((value) => value.current === art ? value : { current: art, previous: value.current });
    image.src = art;
    return () => { image.onload = null; };
  }, [art]);
  return <div className="obs-realm-backdrop" aria-hidden="true">
    {[...new Set([frame.previous, frame.current])].filter(Boolean).map((src) => <img key={src} src={src} alt=""
      className={src === frame.current ? 'obs-realm-art-current' : src === frame.previous ? 'obs-realm-art-previous' : undefined}
      onAnimationEnd={() => setFrame((value) => value.current === src && value.previous ? { current: src } : value)} />)}
  </div>;
}

function locationGroup(path: string) {
  if (path.startsWith('/realms')) return '/arenas';
  if (path.startsWith('/warrior') || path === '/checkins') return '/stats';
  if (path === '/map' || path === '/trophies' || path === '/campaigns' || path === '/talents') return '/citadel';
  return path;
}

export default function AppShell({ children, privacy, onPrivacy, onSearch, owner }: {
  children: ReactNode; privacy: boolean; onPrivacy: () => void; onSearch: () => void; owner: string;
}) {
  const { pathname, hash, search, key } = useLocation();
  const experience = useExperience();
  const ambient = useVisibleDecoration();
  const group = locationGroup(pathname);
  const title = navigation.find(({ path }) => path === group)?.title ?? 'Postava';
  const deepRealm = pathname.split('/')[2] as RealmId;
  const citadelRoom = pathname === '/map' ? 'Mapa Obsidiánové říše' : pathname === '/trophies' ? 'Síň trofejí' : undefined;
  const back = pathname.startsWith('/realms/') ? '/arenas' : pathname.startsWith('/warrior/') ? '/warrior'
    : pathname === '/warrior' || pathname === '/checkins' ? '/stats' : citadelRoom ? '/citadel' : null;
  const deepTitle = citadelRoom ?? (realmIds.includes(deepRealm) ? realms[deepRealm].name : pathname.startsWith('/warrior') ? 'Silové rekordy' : 'Check-in');
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('forge-sidebar') === 'compact'; } catch { return false; }
  });
  const more = useRef<HTMLDialogElement>(null);
  const quick = useRef<HTMLDialogElement>(null);
  const privacyHelp = useRef<HTMLDialogElement>(null);
  const [wallpaper,setWallpaper] = useState(() => {
    try { return localStorage.getItem('forge-wallpaper:' + owner) ?? 'normal'; } catch { return 'normal'; }
  });
  const scene = realmIds.includes(deepRealm) ? deepRealm : pathname.startsWith('/warrior') ? 'warrior'
    : pathname === '/hunt' ? 'hunt' : pathname === '/inventory' ? 'inventory' : 'home';
  const sceneArt = experience.wallpaper === 'moonrise' ? '/art/living-world/moonrise.jpg'
    : experience.wallpaper === 'steel' || scene === 'hunt' ? '/art/living-world/dragon-wallpaper.jpg'
    : scene === 'home' ? kingdomArt : `/art/${scene === 'inventory' ? 'warrior' : scene}.jpg`;
  const appNav = navigation.map(({ path, title: label, icon }) =>
    <Link key={path} to={path} aria-current={path === group ? 'page' : undefined} title={label}
      aria-label={label} className={path === group ? 'obs-nav-link current' : 'obs-nav-link'} onClick={() => more.current?.close()}>
      <Icon name={icon} /><span>{label}</span>
    </Link>,
  );
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    more.current?.close();
    quick.current?.close();
  }, [pathname, hash]);

  return <div className={`obs-shell${collapsed ? ' obs-shell-compact' : ''}`} lang="cs" data-scene={scene} data-wallpaper={wallpaper}
    data-wallpaper-variant={experience.wallpaper} data-atmosphere={experience.phase} data-decor-motion={experience.motion&&experience.active}
    data-material={experience.settings.material} data-ambient={experience.settings.ambient} data-ornament={experience.variant}>
    {wallpaper !== 'off' && <RealmBackdrop art={sceneArt} />}
    <aside className="obs-sidebar">
      <Link to="/" className="obs-brand" aria-label="FORGE – Domů"><span className="obs-brand-mark"><Icon name="brand" size={25} /></span><strong>FORGE</strong></Link>
      <nav aria-label="Hlavní navigace">{appNav}</nav>
      <ActionButton aria-label={collapsed ? 'Rozbalit navigaci' : 'Zmenšit navigaci'} className="obs-collapse"
        onClick={() => {
          const next = !collapsed;
          setCollapsed(next);
          try { localStorage.setItem('forge-sidebar', next ? 'compact' : 'expanded'); } catch { /* In-memory state still works. */ }
        }}><Icon name="collapse" /><span>Zmenšit navigaci</span></ActionButton>
    </aside>
    <div className="obs-workspace">
      <span ref={ambient.ref} aria-hidden="true" className="cinematic-ambient" data-visible={ambient.visible}/>
      <header className="obs-topbar">
        <Link to="/" className="obs-mobile-brand" aria-label="FORGE – Domů"><Icon name="brand" /><strong>FORGE</strong></Link>
        <div className="obs-crumbs" aria-label="Drobečková navigace">
          {back ? <><Link to={back}>‹ Zpět</Link><span aria-hidden="true">/</span><strong>{deepTitle}</strong></> : <strong>{title}</strong>}
        </div>
        <div className="obs-tools">
          <ActionButton aria-haspopup="dialog" aria-label="Hledat" onClick={onSearch}><Icon name="search" /><span>Hledat</span><kbd>Ctrl K</kbd></ActionButton>
          <ActionButton aria-label="Režim soukromí" title="Skrýt soukromé panely a metriky při sdílení obrazovky" aria-pressed={privacy} onClick={onPrivacy}><Icon name="shield" /><span>Soukromí</span></ActionButton>
          <RedAlert owner={owner} privacy={privacy} requested={new URLSearchParams(search).get('alert') === '1' ? key : undefined}/>
          <ActionButton className="obs-quick-trigger" primary aria-haspopup="dialog" aria-label="Rychlé akce" onClick={() => quick.current?.showModal()}>＋ <span>Rychlé akce</span></ActionButton>
        </div>
      </header>
      {children}
    </div>
    <nav className="obs-mobile-nav" aria-label="Mobilní navigace">
      {navigation.filter(({path}) => ['/', '/quests', '/arenas', '/journal'].includes(path)).map(({path,title: label,icon}) =>
        <Link key={path} to={path} aria-current={path === group ? 'page' : undefined} className={path === group ? 'current' : ''}><Icon name={icon}/><span>{label}</span></Link>,
      )}
      <button type="button" aria-haspopup="dialog" onClick={() => more.current?.showModal()}><Icon name="more"/><span>Další</span></button>
    </nav>
    <dialog className="obs-dialog" ref={more} aria-labelledby="obs-more-title">
      <div className="obs-section-heading"><h2 id="obs-more-title">Další sekce</h2><ActionButton onClick={() => more.current?.close()}>Zavřít</ActionButton></div>
      <nav aria-label="Všechny sekce">{appNav}</nav>
      <ActionButton onClick={() => { more.current?.close(); quick.current?.showModal(); }}>Rychlé akce</ActionButton>
    </dialog>
    <dialog className="obs-dialog" ref={quick} aria-labelledby="obs-quick-title">
      <div className="obs-section-heading"><h2 id="obs-quick-title">Rychlé akce</h2><ActionButton onClick={() => quick.current?.close()}>Zavřít</ActionButton></div>
      <nav aria-label="Rychlé akce">{quickActions.map(({path,title: label,icon}) =>
        <Link className="obs-nav-link" to={path} key={path} onClick={() => quick.current?.close()}><Icon name={icon}/>{label}</Link>,
      )}</nav>
      <label>Pozadí lokací<select value={wallpaper} onChange={(e) => {
        setWallpaper(e.target.value);
        try { localStorage.setItem('forge-wallpaper:' + owner,e.target.value); } catch { /* The preference still applies in this tab. */ }
      }}><option value="normal">Výrazné</option><option value="soft">Jemné</option><option value="off">Vypnuto</option></select></label>
      <ActionButton onClick={() => {quick.current?.close(); privacyHelp.current?.showModal();}}>Co skrývá Soukromí</ActionButton>
    </dialog>
    <dialog className="obs-dialog" ref={privacyHelp} aria-labelledby="privacy-help-title">
      <div className="obs-section-heading"><h2 id="privacy-help-title">Soukromí při sdílení</h2><ActionButton onClick={() => privacyHelp.current?.close()}>Zavřít</ActionButton></div>
      <p>Soukromí skryje osobní deníky, finance, reflexe, Daily Hunt, sociální metriky a soukromý tracker. RED ALERT zůstane dostupný s praktickými kroky a bez osobních polí.</p>
      <p>Po vypnutí soukromí zůstane čas závazku zakrytý, dokud znovu nestiskneš Odkrýt. Přístup k uloženým datům dál řídí tvůj účet.</p>
      <ActionButton aria-pressed={privacy} onClick={onPrivacy}>{privacy ? 'Ukončit soukromí' : 'Připravit sdílení obrazovky'}</ActionButton>
    </dialog>
  </div>;
}
