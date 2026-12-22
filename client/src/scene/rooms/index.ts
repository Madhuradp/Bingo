import type { RoomId } from '../../../../shared/types.ts';
import type { BuildRoom } from './common.ts';
import { attic } from './attic.ts';
import { baithak } from './baithak.ts';
import { balcony } from './balcony.ts';
import { cabin } from './cabin.ts';
import { tatami } from './tatami.ts';

export const BUILDERS: Record<RoomId, BuildRoom> = { cabin, baithak, balcony, attic, tatami };
