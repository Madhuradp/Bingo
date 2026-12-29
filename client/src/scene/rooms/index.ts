import type { RoomId } from '../../../../shared/types.ts';
import type { BuildRoom } from './common.ts';

/** Each place is its own small file, fetched the first time someone sits there. */
const FILES: Record<RoomId, () => Promise<BuildRoom>> = {
  cabin: () => import('./cabin.ts').then((m) => m.cabin),
  baithak: () => import('./baithak.ts').then((m) => m.baithak),
  hostel: () => import('./hostel.ts').then((m) => m.hostel),
  attic: () => import('./attic.ts').then((m) => m.attic),
  tatami: () => import('./tatami.ts').then((m) => m.tatami),
  balcony: () => import('./balcony.ts').then((m) => m.balcony),
  sakura: () => import('./sakura.ts').then((m) => m.sakura),
  playground: () => import('./playground.ts').then((m) => m.playground),
  beach: () => import('./beach.ts').then((m) => m.beach),
  rooftop: () => import('./rooftop.ts').then((m) => m.rooftop),
  grandparents: () => import('./grandparents.ts').then((m) => m.grandparents),
  camp: () => import('./camp.ts').then((m) => m.camp),
};
/** The places that have arrived. */
export const BUILDERS = new Map<RoomId, BuildRoom>();
export async function loadRoom(id: RoomId) { if (!BUILDERS.has(id)) BUILDERS.set(id, await FILES[id]()); }
