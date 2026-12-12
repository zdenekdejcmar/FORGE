import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { symbols, type SymbolId } from './variants';

const engravings: Record<SymbolId,string> = {
  forge:'M16 40 40 16 64 40 40 64ZM22 40q18-20 36 0-18 20-36 0ZM46 40a6 6 0 1 0-12 0 6 6 0 0 0 12 0Z',
  ouroboros:'M53 19C69 28 68 51 51 61 38 68 23 62 18 48c-6-14 3-29 17-31l11 1-7 11 14-10ZM23 32l7 3m-10 6 7 1m-5 9 6-4m0 12 5-6m6 11 1-7m10 4-2-7m10 2-4-6m9-1-6-4m7-5-7-2m4-7-6 2',
  abraxas:'M40 11l-5 8-7-1 5 7-3 5 10 5 10-5-3-7 4-5-8 1zM31 33l-7 6-12-7m37 1 7 6 11-7m-38 7 4 11h14l4-11M32 50c0 11-17 5-15 17 2 7 12 4 10-2m21-15c0 11 17 5 15 17-2 7-12 4-10-2',
  caduceus:'M40 13v55m-2-41C30 17 23 19 14 19l9 8 10 2m9-2c8-10 15-8 24-8l-9 8-10 2M29 34c-14 8 20 9 20 17 0 6-9 9-9 14m11-31c14 8-20 9-20 17 0 6 9 9 9 14',
  asclepius:'M41 12v56M48 20c-18-5-26 10-13 16 10 5 20 9 12 17l-13 9m14-42 7-1-1 6',
  sun:'M53 40a13 13 0 1 0-26 0 13 13 0 0 0 26 0ZM40 9v12m0 38v12M9 40h12m38 0h12M18 18l9 9m26 26 9 9m-44 0 9-9m26-26 9-9M32 40q8-11 16 0-8 11-16 0Z',
  dragon:'M56 19 65 12l-2 16-10 14-11 5c-8 3-8 10 0 13 8 4 18-3 19-9 4 13-7 20-18 18-14-2-21-13-17-23l10-17-13 8-8-7 14-3 8-11 5 7zM48 33l6-3m-20 9 5 4',
};

export function useVisibleDecoration<Element extends HTMLElement = HTMLSpanElement>() {
  const ref = useRef<Element>(null);
  const [visible,setVisible] = useState(false);
  useEffect(()=>{
    if (!ref.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));
    observer.observe(ref.current);
    return ()=>observer.disconnect();
  },[]);
  return {ref,visible};
}

export function Emblem({id,quiet=false}:{id:SymbolId;quiet?:boolean}) {
  const gradient = useId();
  const {ref,visible} = useVisibleDecoration();
  const symbol = symbols.find((item)=>item.id===id)!;
  return <span ref={ref} className="cinematic-emblem" data-symbol={id} data-visible={visible&&!quiet}
    role="img" aria-label={symbol.name} style={{'--emblem':symbol.color} as CSSProperties}>
    <svg viewBox="0 0 80 80" aria-hidden="true">
      <defs><linearGradient id={gradient} x2="0.74" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#fff5df"/><stop offset=".37" stopColor={symbol.color}/><stop offset=".52" stopColor="#554235"/>
        <stop offset=".68" stopColor={symbol.color}/><stop offset="1" stopColor="#fff7dc"/>
      </linearGradient></defs>
      <circle cx="40" cy="40" r="36" fill="#17121d" stroke={'url(#'+gradient+')'} strokeWidth="2"/>
      <circle cx="40" cy="40" r="34" fill="none" stroke="#e9b880" strokeWidth=".32" opacity=".55"/>
      <path d="M40 3l2 3-2 2-2-2Zm37 37-3 2-2-2 2-2ZM40 77l-2-3 2-2 2 2ZM3 40l3-2 2 2-2 2Z"
        fill={'url(#'+gradient+')'}/>
      <circle className="cinematic-runes" cx="40" cy="40" r="32" fill="none" stroke={symbol.color} strokeDasharray="1 3 3 6" opacity=".8"/>
      <circle cx="40" cy="40" r="28" fill="none" stroke="#a8786e" strokeWidth=".4" opacity=".53"/>
      <path d={engravings[id]} fill="none" stroke="#08060b" strokeWidth="4" strokeLinejoin="round" transform="translate(0 1)"/>
      <path d={engravings[id]} fill="none" stroke={'url(#'+gradient+')'} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  </span>;
}
