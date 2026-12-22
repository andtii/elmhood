import type { Color } from 'three';
import { type LocalFrame, type Wall, frameBox } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { wallFan } from './wall-fan.ts';

/**
 * A curved, scalloped gable rising above a wall's eave (the late-1800s brick style): a centre half
 * round between two smaller ones, each with a coping ring, and piers at its ends. Centred at a on
 * wall w, standing on `top`, `wd` wide; drawn on the wall's face (out = 0).
 */
export function scallopGable(m: MeshBuilder, f: LocalFrame, w: Wall, a: number, top: number, wd: number, col: Color, coping: Color) {
    const r = Math.min(1.15, wd / 4), rs = r * 0.52, side = wd / 2 - rs - 0.15;
    w.block(a - wd / 2, a + wd / 2, top - 0.6, top, 0, 0.002, col);
    wallFan(w, a, top, r, 0, Math.PI, 0, col, 16);
    wallFan(w, a, top, r + 0.12, 0, Math.PI, -0.01, coping, 16);
    for (const s of [-1, 1]) {
        wallFan(w, a + s * side, top, rs, 0, Math.PI, 0, col, 10);
        wallFan(w, a + s * side, top, rs + 0.1, 0, Math.PI, -0.01, coping, 10);
        const [pu, pv] = w.uv(a + s * (wd / 2 - 0.05), -0.12);
        frameBox(m, f, pu - 0.12, pu + 0.12, pv - 0.12, pv + 0.12, top - 0.5, top + 0.45, coping);
    }
    // the coping's back: the gable has some thickness
    w.block(a - r, a + r, top, top + 0.02, -0.3, -0.01, coping);
}
