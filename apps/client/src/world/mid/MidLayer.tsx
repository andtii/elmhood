// The mid and far layers (BlockLayer.tsx): the town from where the full tiles end out into the haze
// in 1 km blocks, and beyond it the region round the town in 5 km blocks. `?mid=off`, `?far=off`
// leave them out.
import { tileId } from '@elmhood/protocol';
import { tiles } from '../../meter/timing.ts';
import { PHONE, TOUCH } from '../../device.ts';
import { tileData, tileVersion } from '../tileIndex.ts';
import type { Level } from '../stream/plan.ts';
import { MID, subOf } from './format.ts';
import { light } from '../light/state.ts';
import { cellShown } from '../border.ts';
import { blockId, blockLayer } from './BlockLayer.tsx';
import { WALL } from './mesh.ts';

/** Out to where the fog closes on a clear day. */
export const MID_LEVEL: Level = PHONE
    ? { size: MID, load: 700, unload: 1100, cap: 9, perPlan: 1, ahead: 4 }
    : TOUCH ? { size: MID, load: 800, unload: 1200, cap: 12, perPlan: 1, ahead: 4 }
        : { size: MID, load: 900, unload: 1400, cap: 16, perPlan: 1, ahead: 4 };

/** A far block's side (m), and its sub-cells (250 m, a tile each) along it. */
export const FAR = 5000, FAR_SUBS = 20;
/** From the mid layer out to the end of the view (the camera sees VIEW). */
export const FAR_LEVEL: Level = PHONE
    ? { size: FAR, load: 2500, unload: 4500, cap: 6, perPlan: 1, ahead: 4 }
    : TOUCH ? { size: FAR, load: 3000, unload: 5000, cap: 9, perPlan: 1, ahead: 4 }
        : { size: FAR, load: 4500, unload: 6500, cap: 12, perPlan: 1, ahead: 4 };

/** Sets bit k of a mask held in words of 32. */
const setBit = (out: Int32Array, k: number) => { out[k >> 5]! |= 1 << (k & 31); };

/** Which of a mid block's 16 sub-tiles a full tile draws now. */
function tilesShown(bx: number, by: number, out: Int32Array) {
    for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) if (tileData.has(tileId(bx * 4 + col, by * 4 + 3 - row))) setBit(out, row * 4 + col);
}

const mid = blockLayer({ name: 'mid', letter: 'm', level: MID_LEVEL, label: 'mellanavstånd', mesh: { stride: TOUCH ? 2 : 1 }, hidden: tilesShown, waiting: () => tiles.coming > 0, nearer: () => tileVersion.n });

/** Which of far block (bx, by)'s 400 sub-cells (a 250 m tile each, row 0 north) are drawn nearer:
 *  `near(tx, ty)` says whether tile (tx, ty) is, by itself or in a mid block. Pure. */
export function farHidden(bx: number, by: number, near: (tx: number, ty: number) => boolean, out: Int32Array) {
    for (let row = 0; row < FAR_SUBS; row++) for (let col = 0; col < FAR_SUBS; col++) {
        if (near(bx * FAR_SUBS + col, by * FAR_SUBS + FAR_SUBS - 1 - row)) setBit(out, row * FAR_SUBS + col);
    }
}

/** Which edges of far block (bx, by)'s sub-cells have light ground beside them and never any of their own: where the light
 *  ground ends for good, past the kommun's border (`lit`: cellShown of a cell's middle). The far ground is coarse, so by a
 *  shore it starts metres over the lake's water there, and one would look in under it: a wall hangs down from it.
 *  Null: none. Pure. */
export function farWalls(bx: number, by: number, lit: (x: number, z: number) => boolean): Uint8Array | null {
    const c = FAR / FAR_SUBS, out = new Uint8Array(FAR_SUBS * FAR_SUBS);
    let any = false;
    for (let row = 0; row < FAR_SUBS; row++) for (let col = 0; col < FAR_SUBS; col++) {
        const x = bx * FAR + (col + 0.5) * c, z = -(by + 1) * FAR + (row + 0.5) * c;
        if (lit(x, z)) continue;
        const w = (lit(x, z - c) ? WALL.n : 0) | (lit(x, z + c) ? WALL.s : 0) | (lit(x - c, z) ? WALL.w : 0) | (lit(x + c, z) ? WALL.e : 0);
        if (w) { out[row * FAR_SUBS + col] = w; any = true; }
    }
    return any ? out : null;
}

/** Whether tile (tx, ty) is drawn nearer than the far layer: in full, in a mid block that has it, or as light ground. */
function nearer(tx: number, ty: number) {
    if (tileData.has(tileId(tx, ty)) || light.shown.has(tileId(tx, ty))) return true;
    const mx = Math.floor(tx / 4), my = Math.floor(ty / 4), cells = mid.state.shown.get(blockId('m', mx, my));
    return cells != null && ((cells >>> subOf(mx, my, tx, ty)) & 1) === 1;
}

const far = blockLayer({
    name: 'far', letter: 'f', level: FAR_LEVEL, label: 'fjärran',
    // 100 m apart; no skirts but where the light ground ends (farWalls), a little lower: what is nearer always lies over it at the seams
    // (on phones and iPads 200 m apart, and only the bigger buildings: a house is a pixel or two at 1.5 km)
    mesh: { stride: TOUCH ? 4 : 2, sink: 1.5, skirts: false, minArea: TOUCH ? 160 : 0 },
    walls: (bx, by) => farWalls(bx, by, cellShown),
    hidden: (bx, by, out) => farHidden(bx, by, nearer, out),
    waiting: () => tiles.coming > 0 || mid.state.coming.size > 0,
    // all only grow: the sum changes whenever any does
    nearer: () => tileVersion.n + mid.state.version + light.version,
});

export const MidLayer = mid.Layer;
export const FarLayer = far.Layer;
