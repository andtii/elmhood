// The bicycle stands of a tile, their places and the bicycles that live there, at height 0. Pure, and
// read by plain node too (tools/scripts/loadtown.ts): it imports none of the town kit's code.
import { bikeId, hashString } from '@elmhood/protocol';
import type { GenTile, XZ } from '@elmhood/town-kit';
import type { StreetData } from '../world/ground/streetPaint.ts';
import { movedAside } from './aside.ts';
import type { Slot } from './store.ts';

export type Stand = { x: number; y: number; z: number; a: number; slots: Slot[] };

const HOOPS = 5;

/** The places in a stand of five hoops at `p` facing `a`, at height 0. */
export function slotsIn(p: XZ, a: number): Slot[] {
    const out: Slot[] = [];
    for (let i = 0; i < HOOPS; i++) {
        const h = hashString(`${p[0]},${p[1]}:${i}`);
        const x = (i - 2) * 0.75 + 0.22, z = 0.12;
        const px = p[0] + x * Math.cos(a) + z * Math.sin(a), pz = p[1] - x * Math.sin(a) + z * Math.cos(a);
        out.push({
            id: bikeId(px, pz), x: px, y: 0, z: pz,
            a: a + ((h >>> 12) % 2 ? Math.PI : 0) + (((h >>> 16) % 11) - 5) * 0.012, pitch: 0,
            bike: h % 100 <= 45,
        });
    }
    return out;
}

/** A stand of five hoops at `p` facing `a`, at height 0. */
export const standAt = (p: XZ, a: number): Stand => ({ x: p[0], y: 0, z: p[1], a, slots: slotsIn(p, a) });

/** Every stand of a tile, at height 0: clear of its walls and houses (aside.ts). */
export function standsOf(t: GenTile, streets?: StreetData): Stand[] {
    const at: [XZ, number][] = [];
    for (const p of t.props) if (p.kind === 'bicycle_parking') at.push([p.p, p.a ?? 0]);
    for (const q of streets?.things ?? []) if (q.k === 'rack') at.push([q.p, q.a]);
    return at.map(([p, a]) => standAt(movedAside(t, p, a, slotsIn), a));
}
