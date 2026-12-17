// The half of Liatorps IP's pitch that is mown: cut into cells of about CELL metres, each mown once
// the mower has passed over its middle. Pure, tested.
import { PITCH } from './places.ts';

const CELL = 5, INSET = 2.5, REACH = 2.6;

const [ox, oz] = PITCH.o;
const lx = (PITCH.long[0] - ox) / 2, lz = (PITCH.long[1] - oz) / 2;      // half the long side: the south half
const sx = PITCH.short[0] - ox, sz = PITCH.short[1] - oz;
const lenL = Math.hypot(lx, lz), lenS = Math.hypot(sx, sz);
const ul = [lx / lenL, lz / lenL], us = [sx / lenS, sz / lenS];

export const NU = Math.max(1, Math.round((lenL - 2 * INSET) / CELL));
export const NV = Math.max(1, Math.round((lenS - 2 * INSET) / CELL));
export const CELLS = NU * NV;
const du = (lenL - 2 * INSET) / NU, dv = (lenS - 2 * INSET) / NV;

/** A point of cell i in the world: (fu, fv) from 0 to 1 across it, its middle by default. */
export function cellAt(i: number, fu = 0.5, fv = 0.5): { x: number; z: number } {
    const a = i % NU, b = Math.floor(i / NU);
    const u = INSET + (a + fu) * du, v = INSET + (b + fv) * dv;
    return { x: ox + ul[0]! * u + us[0]! * v, z: oz + ul[1]! * u + us[1]! * v };
}

/** Is (x, z) on the half that is mown (or within `margin` of it)? */
export function onField(x: number, z: number, margin = 0) {
    const px = x - ox, pz = z - oz;
    const u = px * ul[0]! + pz * ul[1]!, v = px * us[0]! + pz * us[1]!;
    return u >= -margin && u <= lenL + margin && v >= -margin && v <= lenS + margin;
}

/** The cells a mower at (x, z) cuts now. */
export function cellsUnder(x: number, z: number): number[] {
    const px = x - ox, pz = z - oz;
    const u = px * ul[0]! + pz * ul[1]! - INSET, v = px * us[0]! + pz * us[1]! - INSET;
    const out: number[] = [];
    const a0 = Math.max(0, Math.floor((u - REACH) / du)), a1 = Math.min(NU - 1, Math.floor((u + REACH) / du));
    const b0 = Math.max(0, Math.floor((v - REACH) / dv)), b1 = Math.min(NV - 1, Math.floor((v + REACH) / dv));
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
        const cu = (a + 0.5) * du, cv = (b + 0.5) * dv;
        if (Math.hypot(cu - u, cv - v) <= REACH) out.push(b * NU + a);
    }
    return out;
}
