// The mid and far layers (BlockLayer.tsx): the town from where the full tiles end out into the haze
// in 1 km blocks, and beyond it the region round the town in 5 km blocks. `?mid=off`, `?far=off`
// leave them out.
import { tileId } from '@elmhood/protocol';
import { tiles } from '../../meter/timing.ts';
import { PHONE, TOUCH } from '../../device.ts';
import { tileData } from '../tileIndex.ts';
import type { Level } from '../stream/plan.ts';
import { MID } from './format.ts';
import { blockId, blockLayer } from './BlockLayer.tsx';

/** Out to where the fog closes on a clear day. */
export const MID_LEVEL: Level = PHONE
    ? { size: MID, load: 700, unload: 1100, cap: 9, perPlan: 1, ahead: 4 }
    : TOUCH ? { size: MID, load: 800, unload: 1200, cap: 12, perPlan: 1, ahead: 4 }
        : { size: MID, load: 900, unload: 1400, cap: 16, perPlan: 1, ahead: 4 };

/** A far block's side (m), and its sub-cells (1 km, a mid block each) along it. */
export const FAR = 5000, FAR_SUBS = 5;
/** From the mid layer out to the end of the view (the camera sees VIEW). */
export const FAR_LEVEL: Level = PHONE
    ? { size: FAR, load: 2500, unload: 4500, cap: 6, perPlan: 1, ahead: 4 }
    : TOUCH ? { size: FAR, load: 3000, unload: 5000, cap: 9, perPlan: 1, ahead: 4 }
        : { size: FAR, load: 4500, unload: 6500, cap: 12, perPlan: 1, ahead: 4 };

/** Which of a mid block's 16 sub-tiles a full tile draws now. */
function tilesShown(bx: number, by: number) {
    let mask = 0;
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) if (tileData.has(tileId(bx * 4 + col, by * 4 + 3 - row))) mask |= 1 << (row * 4 + col);
    return mask;
}

const mid = blockLayer({ name: 'mid', letter: 'm', level: MID_LEVEL, label: 'mellanavstånd', hidden: tilesShown, waiting: () => tiles.coming > 0 });

/** Which of far block (bx, by)'s 25 sub-cells (1 km each, row 0 north) are drawn nearer: `near(mx, my)`
 *  says whether mid block (mx, my), or a full tile in it, is shown. Pure. */
export function farHidden(bx: number, by: number, near: (mx: number, my: number) => boolean) {
    let mask = 0;
    for (let row = 0; row < FAR_SUBS; row++) for (let col = 0; col < FAR_SUBS; col++) {
        if (near(bx * FAR_SUBS + col, by * FAR_SUBS + FAR_SUBS - 1 - row)) mask |= 1 << (row * FAR_SUBS + col);
    }
    return mask;
}
const nearerShown = (bx: number, by: number) => farHidden(bx, by, (mx, my) => mid.state.shown.has(blockId('m', mx, my)) || tilesShown(mx, my) !== 0);

const far = blockLayer({ name: 'far', letter: 'f', level: FAR_LEVEL, label: 'fjärran', hidden: nearerShown, waiting: () => tiles.coming > 0 || mid.state.coming.size > 0 });

export const MidLayer = mid.Layer;
export const FarLayer = far.Layer;
