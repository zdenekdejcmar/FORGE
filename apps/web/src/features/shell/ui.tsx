import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';

const paths = {
  home:'M3 10 12 3l9 7v10H3z M9 20v-6h6v6',
  quest:'M4 20l5-5m1-4 8-8 3 3-8 8m-6-4 7 7M3 21l2-2',
  arena:'M3 21h18M5 21V10l7-7 7 7v11m-10 0v-7l3-3 3 3v7',
  character:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 8a8 8 0 0 1 16 0',
  inventory:'M3 7l9-4 9 4v11l-9 4-9-4zm0 0 9 4 9-4m-9 4v11m-4-17 9 4v4',
  trophy:'M8 3h8v8a4 4 0 0 1-8 0zm0 2H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 3v5m-4 1h8',
  stats:'M4 20h16M6 17v-6m6 6V7m6 10V4',
  journal:'M12 6c-3-3-6-3-9-2v15c3-1 6-1 9 2 3-3 6-3 9-2V4c-3-1-6-1-9 2Zm0 0v15',
  integrations:'M9 8 5 4m10 4 4-4M7 8h10v4a5 5 0 0 1-10 0zm5 9v4',
  settings:'M5 7h14M5 12h14M5 17h14m-9-12v4m4 1v4m-5 1v4',
  moon:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
  weight:'M3 12h18M5 8v8m3-10v12m8-12v12m3-10v8',
  gnosis:'M12 2 22 12 12 22 2 12Zm-5 10c3-4 7-4 10 0-3 4-7 4-10 0Zm6 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-4-10v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2m10-10 2-2',
  circle:'M19 5a9 9 0 1 0 1 13l1-7-6 2m3-8-4 1 1-4',
  search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5',
  shield:'M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z',
  check:'m5 12 4 4 10-10',
  more:'M5 12h.01M12 12h.01M19 12h.01',
  arrow:'M4 12h15m-6-6 6 6-6 6',
  collapse:'M5 5h14v14H5zM10 5v14m6-10-3 3 3 3',
  brand:'M12 2 4 7v9l8 6 8-6V7zm-5 7 5-3 5 3-5 4zm5 4v5',
} as const;

export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function ActionLink({ to, children, primary = false, className = '' }: { to: string; children: ReactNode; primary?: boolean; className?: string }) {
  return <Link className={`forge-button ${primary ? 'forge-button-primary' : 'forge-button-secondary'} ${className}`} to={to}>{children}</Link>;
}

export function ActionButton({ className = '', primary = false, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return <button type="button" className={`forge-button ${primary ? 'forge-button-primary' : 'forge-button-secondary'} ${className}`} {...props} />;
}

export function SectionHeading({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="obs-section-heading"><h2>{title}</h2>{children}</div>;
}

export function Meter({ label, value, max = 100 }: { label: string; value: number; max?: number }) {
  return <progress className="obs-meter" aria-label={label} max={max} value={value} />;
}
