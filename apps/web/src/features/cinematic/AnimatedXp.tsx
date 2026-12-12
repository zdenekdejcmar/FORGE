import { useEffect, useRef } from 'react';

export default function AnimatedXp({xp,motion,delay=0}:{xp:number;motion:boolean;delay?:number}) {
  const count = useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const target=count.current;
    if (!target || !motion) return;
    let frame=0;
    const start=performance.now()+delay*1000;
    const paint=(time:number)=>{
      const progress=Math.min(1,Math.max(0,(time-start)/520));
      target.textContent='+'+Math.round(xp*(1-(1-progress)**3))+' XP';
      if (progress<1) frame=requestAnimationFrame(paint);
    };
    frame=requestAnimationFrame(paint);
    return ()=>{cancelAnimationFrame(frame);target.textContent='+'+xp+' XP';};
  },[xp,motion,delay]);
  return <span className="cinematic-reward-xp" aria-label={'+'+xp+' XP'}>
    <span ref={count} aria-hidden="true">+{xp} XP</span>
  </span>;
}
