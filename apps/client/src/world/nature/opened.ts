// The strips where a wood is kept down: under the power lines (power/lines.ts) and along the main line (rail/lineside.ts). No scattered tree stands there, and the
// ground is grass and scrub instead of a wood's floor: in the tiles (tileIndex.ts, ground.ts) and between the towns (light/lightWork.ts). Pure.
import { POWER_CLEARINGS } from '../../power/lines.ts';
import { LINE_CLEARINGS } from '../rail/lineside.ts';
import type { Clearing } from './clearings.ts';

export const OPENED: Clearing[] = [...POWER_CLEARINGS, ...LINE_CLEARINGS];
/** Those that reach within `more` m of a box. */
export const openedNear = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, more = 0) => OPENED.filter(({ pts: [p, q], r }) => {
    const m = r + more;
    return Math.max(p![0], q![0]) > b.minX - m && Math.min(p![0], q![0]) < b.maxX + m && Math.max(p![1], q![1]) > b.minZ - m && Math.min(p![1], q![1]) < b.maxZ + m;
});
/** What grows there, as the ground is painted: paler and drier than a lawn. */
export const SCRUB = '#7a8450';
