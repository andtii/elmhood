// A boat's hull, for any boat (the passenger boat; its frame: x to the right, y up from the water, -z ahead).
import type { Color } from 'three';
import type { MeshBuilder } from '@elmhood/town-kit';

/** `w`, `l`: half its width and length; `back`: z from where it draws in to the stem; `deck`: the deck's height. */
export type HullSize = { w: number; l: number; back: number; deck: number };
/** Half the hull's width at `z`: full from the middle back, drawn in to the stem. */
export const half = (s: HullSize, z: number) => { const u = Math.max(0, (-z + s.back) / (s.l + s.back)); return s.w * Math.sqrt(Math.max(0, 1 - u ** 2.4)); };

/** The hull: strips between two heights, each [height, share of the width], in a colour; and the deck on it, if it has a colour. */
export function hull(m: MeshBuilder, s: HullSize, strips: readonly { lo: [number, number]; hi: [number, number]; c: Color }[], deck: Color | null, stern: Color) {
    const keel = strips[0]!;
    const [bottom, beam] = keel.lo;
    const zs: number[] = [];
    for (let i = 0; i <= 12; i++) zs.push(-s.l + (i / 12) ** 1.7 * (s.l + s.back));
    zs.push(s.l);
    for (let i = 1; i < zs.length; i++) {
        const a = zs[i - 1]!, b = zs[i]!, wa = half(s, a), wb = half(s, b);
        for (const d of [-1, 1]) for (const { lo: [y0, k0], hi: [y1, k1], c } of strips)
            m.quad([d * wa * k0, y0, a], [d * wb * k0, y0, b], [d * wb * k1, y1, b], [d * wa * k1, y1, a], c, [d, -(k1 - k0) * (wa + wb) / (2 * (y1 - y0)), -(wb - wa) * (k0 + k1) / (2 * (b - a))]);
        // Both the underside and the transom are seen from a dive.
        m.quad([-wa * beam, bottom, a], [wa * beam, bottom, a], [wb * beam, bottom, b], [-wb * beam, bottom, b], keel.c, [0, -1, 0]);
        if (deck) m.quad([-wa, s.deck, a], [wa, s.deck, a], [wb, s.deck, b], [-wb, s.deck, b], deck, [0, 1, 0]);
    }
    for (const { lo: [y0, k0], hi: [y1, k1], c } of strips)
        m.quad([-s.w * k0, y0, s.l], [s.w * k0, y0, s.l], [s.w * k1, y1, s.l], [-s.w * k1, y1, s.l], y0 < 0 ? c : stern, [0, 0, 1]);
}
