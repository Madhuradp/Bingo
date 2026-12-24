import { useSyncExternalStore } from 'react';
import { local, saved } from './net.ts';

/** Small choices that belong to this device, not to the room. */
interface Ui { simple: boolean; canInstall: boolean; installed: boolean }
let ui: Ui = {
  simple: saved.get(local, 'simple') === '1',
  canInstall: false,
  installed: matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
};
const watchers = new Set<() => void>();
const set = (patch: Partial<Ui>) => { ui = { ...ui, ...patch }; watchers.forEach((w) => w()); };
export const useUi = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => ui);

export function setSimple(simple: boolean, remember = true) {
  if (remember) saved.set(local, 'simple', simple ? '1' : '0');
  set({ simple });
}

/** Too small for the laptop layout: a phone, held either way. style.css draws the same line for its wide layout. */
const roomy = matchMedia('(min-width: 860px) and (min-height: 501px)');
export const usePhone = () => useSyncExternalStore((w) => { roomy.addEventListener('change', w); return () => roomy.removeEventListener('change', w); }, () => !roomy.matches);

// ---- installing as an app ----
let prompt: (Event & { prompt(): Promise<unknown> }) | null = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e as typeof prompt; set({ canInstall: true }); });
addEventListener('appinstalled', () => set({ canInstall: false, installed: true }));
export async function install() { await prompt?.prompt(); prompt = null; set({ canInstall: false }); }
/** iPhones have no install prompt; people add the page from the Share menu. */
export const isApple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

/** Stop the phone from going to sleep in the middle of a round. */
let lock: WakeLockSentinel | null = null, wantLock = false;
export async function stayAwake(want: boolean) {
  wantLock = want;
  if (!want) { await lock?.release().catch(() => {}); lock = null; return; }
  if (!lock && !document.hidden) try {
    lock = await navigator.wakeLock?.request('screen') ?? null;
    lock?.addEventListener('release', () => { lock = null; });
  } catch { /* not allowed right now */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && wantLock) void stayAwake(true); });
