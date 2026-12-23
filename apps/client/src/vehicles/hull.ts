// A boat's hull and its wake, for any boat (the passenger boat; its frame: x to the right, y up from the water, -z ahead).
import { BufferAttribute, BufferGeometry, MeshStandardMaterial, type Color } from 'three';
import type { MeshBuilder } from '@elmhood/town-kit';

/** `w`, `l`: half its width and length; `back`: z from where it draws in to the stem; `deck`: the deck's height. */
export type HullSize = { w: number; l: number; back: number; deck: number };
/** Half the hull's width at `z`: full from the middle back, drawn in to the stem. */
const half = (s: HullSize, z: number) => { const u = Math.max(0, (-z + s.back) / (s.l + s.back)); return s.w * Math.sqrt(Math.max(0, 1 - u ** 2.4)); };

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

/** The wake: two arms from the bow and the wash behind, flat on the water, fading out. Drawn longer the faster it goes. */
export function wakeGeometry({ w, l }: Pick<HullSize, 'w' | 'l'>): BufferGeometry {
    const pos: number[] = [], col: number[] = [], strip = (pts: [number, number, number, number][]) => {
        for (let i = 1; i < pts.length; i++) {
            const [x0, z0, w0, a0] = pts[i - 1]!, [x1, z1, w1, a1] = pts[i]!;
            // whitest along its middle, nothing at its edges
            for (const [e, r] of [[-1, 0], [0, 1]] as const) {
                const A = [x0 + e * w0, z0, e ? 0 : a0], C = [x0 + r * w0, z0, r ? 0 : a0], D = [x1 + e * w1, z1, e ? 0 : a1], E = [x1 + r * w1, z1, r ? 0 : a1];
                for (const [x, z, a] of [A, E, C, A, D, E]) { pos.push(x!, 0, z!); col.push(1, 1, 1, a!); }
            }
        }
    };
    for (const s of [-1, 1]) strip([[s * 0.5, -l + 0.3, 0.1, 0], [s * w, -l / 3, 0.35, 0.9], [s * (w + 0.8), l - 1, 0.6, 0.6], [s * (w + 3.2), l + 12, 1, 0.28], [s * (w + 6.7), l + 32, 1.6, 0]]);
    strip([[0, l - 0.4, w, 0.95], [0, l + 6, w + 0.4, 0.55], [0, l + 18, w + 1, 0.25], [0, l + 40, w + 2, 0]]);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 4));
    return g;
}
/** What it is drawn with: lit by the scene, so it doesn't glow at night. */
export function wakeMaterial(): MeshStandardMaterial {
    const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.defines = { NO_WEATHER: '' };
    return m;
}
