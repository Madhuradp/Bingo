import type { RoomId } from '../../../../shared/types.ts';
import type { BuildRoom } from './common.ts';
import { attic } from './attic.ts';
import { baithak } from './baithak.ts';
import { balcony } from './balcony.ts';
import { beach } from './beach.ts';
import { cabin } from './cabin.ts';
import { hostel } from './hostel.ts';
import { playground } from './playground.ts';
import { rooftop } from './rooftop.ts';
import { sakura } from './sakura.ts';
import { tatami } from './tatami.ts';

export const BUILDERS: Record<RoomId, BuildRoom> = { cabin, baithak, hostel, attic, tatami, balcony, sakura, playground, beach, rooftop };
