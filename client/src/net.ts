import { useSyncExternalStore } from 'react';
import { io } from 'socket.io-client';
import { cardName } from '../../shared/cards.ts';
import type { Ack, RoomEvent, RoomView } from '../../shared/types.ts';
import { sound } from './sound.ts';

const socket = io({ autoConnect: true });

interface Store {
  online: boolean;
  view: RoomView | null;
  /** Shown on the first screen, e.g. after being removed from a room. */
  notice: string;
  toast: { text: string; key: number } | null;
}
let store: Store = { online: false, view: null, notice: '', toast: null };
const watchers = new Set<() => void>();
const set = (patch: Partial<Store>) => { store = { ...store, ...patch }; watchers.forEach((w) => w()); };
export const useStore = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => store);

/** The room as it is this moment, for things that happen outside a component. */
export const seen = () => store.view;

const listeners = new Set<(e: RoomEvent) => void>();
export const onEvent = (fn: (e: RoomEvent) => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

let toastKey = 0;
export function toast(text: string) {
  const key = ++toastKey;
  set({ toast: { text, key } });
  setTimeout(() => { if (store.toast?.key === key) set({ toast: null }); }, 3500);
}

// ---- browser storage (may be blocked; the game works without it) ----
export const saved = {
  get(area: Storage | undefined, key: string) { try { return area?.getItem(key) ?? ''; } catch { return ''; } },
  set(area: Storage | undefined, key: string, v: string) { try { area?.setItem(key, v); } catch { /* fine */ } },
};
const area = (name: 'localStorage' | 'sessionStorage') => { try { return window[name]; } catch { return undefined; } };
export const local = area('localStorage');
const tab = area('sessionStorage');

// ---- talking to the server ----

export function ask<T = object>(name: string, data: object = {}): Promise<Ack<T>> {
  return new Promise((done) => {
    socket.timeout(6000).emit(name, data, (err: Error | null, res: Ack<T>) =>
      done(err ? { ok: false, error: 'No answer from the game. Check your internet.' } : res));
  });
}
/** Ask, and show the reason if it didn't work. */
export async function act(name: string, data: object = {}) {
  const res = await ask(name, data);
  if (!res.ok) toast(res.error);
  return res.ok;
}

let session: { code: string; token: string } | null = null;
export const codeInUrl = () => location.pathname.match(/^\/r\/([a-z]{5})\/?$/i)?.[1].toUpperCase() ?? '';
export const savedToken = (code: string) => saved.get(tab, 'seat.' + code) || saved.get(local, 'seat.' + code);

export async function enter(name: 'create' | 'join' | 'rejoin', data: object): Promise<string> {
  const res = await ask<{ code: string; token: string }>(name, data);
  if (!res.ok) return res.error;
  session = { code: res.code, token: res.token };
  // Each tab keeps its own seat, so you can open several tabs to try the game alone.
  saved.set(tab, 'seat.' + res.code, res.token);
  saved.set(local, 'seat.' + res.code, res.token);
  if (codeInUrl() !== res.code) history.replaceState(null, '', '/r/' + res.code);
  if (name === 'create') for (const d of myDecks()) await ask('saveDeck', d);
  return '';
}

function exit(notice: string) {
  if (session) saved.set(tab, 'seat.' + session.code, '');
  session = null;
  set({ view: null, notice });
}
export async function leave() {
  await ask('leave');
  if (session) saved.set(local, 'seat.' + session.code, '');
  exit('');
  history.replaceState(null, '', '/');
}

socket.on('connect', async () => {
  const code = session?.code ?? codeInUrl();
  const token = session?.token ?? saved.get(tab, 'seat.' + code);
  if (code && token) {
    const error = await enter('rejoin', { code, token });
    if (error && session) exit(error);
  }
  set({ online: true });
});
socket.on('disconnect', () => set({ online: false }));
socket.on('lag', (reply: () => void) => reply());
socket.on('removed', () => { exit('The host removed you from the room.'); history.replaceState(null, '', '/'); socket.connect(); });
socket.on('replaced', () => { exit('You opened this game in another tab, so it stopped here.'); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !socket.connected && session) socket.connect(); });

/** When the bingo alert appeared on this screen, by this device's own clock. */
let alertAt: number | null = null;
socket.on('state', (view: RoomView) => {
  const before = store.view;
  if (!view.claim) alertAt = null;
  else if (!before?.claim) requestAnimationFrame(() => { alertAt = performance.now(); });

  if (before) {
    const mine = (v: RoomView) => v.turn?.playerId === v.meId;
    if (view.phase === 'bingo' && before.phase !== 'bingo') { sound.bingo(); buzz(250); }
    else if (mine(view) && !view.pause && (!mine(before) || before.pause) && !view.claim?.tapped.includes(view.meId)) { sound.turn(); buzz(40); }
    if (view.phase === 'pick' && before.phase !== 'pick') sound.toss();
    if (view.phase === 'open' && before.phase === 'pick') sound.pass();
    if (view.phase === 'open' && before.phase !== 'open' && view.cards) sound.deal();
    if (view.cards?.silentId === view.meId && before.cards?.silentId !== view.meId) buzz(30);
    if (view.phase === 'gameEnd' && before.phase !== 'gameEnd') sound.win();
    if (view.pause?.msLeft === null && before.pause?.msLeft !== null) sound.move();
    if (view.hostId === view.meId && !view.pause && ['pick', 'open', 'play'].includes(view.phase)) {
      const gone = view.players.find((p) => !p.isBot && !p.connected && !p.left && before.players.some((q) => q.id === p.id && q.connected));
      if (gone) toast(`${gone.name} is away. Press Pause to wait for them.`);
    }
  }
  set({ view });
});
socket.on('event', (e: RoomEvent) => {
  if (e.type === 'passed') sound.pass();
  if (e.type === 'reaction') sound.react();
  if (e.type === 'treat') sound[e.kind](e.playerId === store.view?.meId);
  if (e.type === 'falseTap' && e.playerId === store.view?.meId) { sound.wrong(); toast('Too early! You don’t have a full set. −50'); }
  if (e.type === 'more') {
    const host = e.byId === store.view?.meId, idle = !!store.view && ['roundEnd', 'gameEnd'].includes(store.view.phase);
    sound.move();
    if (!host) toast(`${store.view?.players.find((p) => p.id === e.byId)?.name ?? 'The host'} added one more round.`); else if (!idle) toast('One more round after this.');
  }
  cardSounds(e);
  listeners.forEach((l) => l(e));
});
/** Last Card: what you hear, and a line about whoever was doubted or caught. */
function cardSounds(e: RoomEvent) {
  const me = store.view?.meId, who = (id: string) => (id === me ? 'You' : store.view?.players.find((p) => p.id === id)?.name ?? 'Someone');
  if (e.type === 'played') {
    if (e.card.kind === 'draw2' || e.card.kind === 'wild4') sound.hit(e.card.kind === 'wild4'); else if (e.card.kind === 'wild') sound.wild(); else if (e.card.kind === 'reverse') sound.reverse(); else if (e.skipped) sound.skip(); else sound.card();
    if (e.skipped === me) buzz(30);
  }
  if (e.type === 'drew') { sound.draw(Math.min(e.count, 8)); if (e.playerId === me && e.why !== 'turn') buzz(120); }
  if (e.type === 'called') sound.call();
  if (e.type === 'swapped') sound.toss();
  if (e.type === 'caught') { sound.wrong(); if (e.playerId === me) toast(`${who(e.byId)} caught you not saying “Last card!” You pick up 2.`); }
  if (e.type === 'doubted') {
    sound[e.bluff ? 'wrong' : 'tapped']();
    toast(e.bluff ? `${who(e.playerId)} ${e.playerId === me ? 'were' : 'was'} bluffing${e.proof ? ` and still had a ${cardName(e.proof)}` : ''}!` : `${who(e.playerId)} really had nothing else. ${who(e.byId)} ${e.byId === me ? 'pick' : 'picks'} up two more.`);
  }
}
export const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

export function tap() {
  const seen = alertAt !== null;
  if (seen) sound.tapped();
  return act('tap', { seen, reactionMs: seen ? performance.now() - alertAt! : 0 });
}

// ---- your own decks, remembered on this device ----

type SavedDeck = { name: string; words: string[] };
export function myDecks(): SavedDeck[] {
  try {
    const list = JSON.parse(saved.get(local, 'decks') || '[]');
    return Array.isArray(list) ? list.slice(0, 20) : [];
  } catch { return []; }
}
export function rememberDeck(oldName: string | null, deck: SavedDeck | null) {
  const rest = myDecks().filter((d) => d.name !== oldName && d.name !== deck?.name);
  saved.set(local, 'decks', JSON.stringify(deck ? [...rest, deck] : rest));
}
