import type { ReactNode } from 'react';

/** One setting: what it is on the left, and how to change it, or what it is set to, on the right. */
export function Row({ label, hint, value, children }: { label: string; hint?: string; value: ReactNode; children?: ReactNode }) {
  return (
    <div className="row">
      <div><span>{label}</span>{hint && <small>{hint}</small>}</div>
      <div className="control">{children || <b>{value}</b>}</div>
    </div>
  );
}
export function Stepper({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button aria-label="Less" disabled={value <= min} onClick={() => onChange(value - step)}>−</button>
      <b aria-live="polite">{value}</b>
      <button aria-label="More" disabled={value >= max} onClick={() => onChange(value + step)}>+</button>
    </span>
  );
}
export function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <span className="choice" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </span>
  );
}
export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return <button className="toggle" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><i /></button>;
}
