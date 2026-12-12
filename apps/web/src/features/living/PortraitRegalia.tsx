import { useId } from 'react';

export function WardenNecklace() {
  const gold = useId();
  const ruby = useId();
  const chain = 'M43.7 20.1C44.6 24.9 48.8 28.7 52.3 30.8C55.9 27.1 56.9 23.8 55.8 21.3';
  return <svg viewBox="0 0 100 150" className="cinematic-armor living-character-necklace" role="img"
    aria-label="Nasazený náhrdelník Strážce výhně">
    <defs>
      <linearGradient id={gold} x2=".7" y2="1"><stop stopColor="#fff1b7"/><stop offset=".35" stopColor="#b87839"/>
        <stop offset=".6" stopColor="#fff1bd"/><stop offset="1" stopColor="#985229"/></linearGradient>
      <linearGradient id={ruby} x2=".4" y2="1"><stop stopColor="#ffc1a8"/><stop offset=".3" stopColor="#ef846b"/>
        <stop offset=".68" stopColor="#a12d2c"/><stop offset="1" stopColor="#43141d"/></linearGradient>
    </defs>
    <path d={chain} fill="none" stroke="#271218" strokeWidth="1.15"/>
    <path d={chain} fill="none" stroke={'url(#' + gold + ')'} strokeWidth=".66" strokeDasharray=".6 .26" strokeLinecap="round"/>
    <path d="M52.3 30.4 54.5 31.7 55.1 34.2 52.4 37.5 49.6 34.2 50.2 31.7Z" fill="#412821" stroke={'url(#' + gold + ')'} strokeWidth=".8"/>
    <path d="M52.3 31.8 54 33.2 52.4 35.9 50.8 33.2Z" fill={'url(#' + ruby + ')'} stroke="#f2a66f" strokeWidth=".2"/>
    <path d="M52.3 32.1 51.3 33.1 52.5 33.3Z" fill="#fff1c8"/>
  </svg>;
}
