// The bicycle stands of a tile (mapped ones, and the pipeline's by doors), their places and the
// bicycles that live there. Pure: heights are found in the tile worker (world/tileWork.ts).
import { bikeId } from '@elmhood/protocol';
import { hashString, type GenTile, type XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../world/terrain.ts';
import type { StreetData } from '../world/ground/streetPaint.ts';
import { FRONT, REAR, stance, type Under } from './pose.ts';
import { surfaceTops, type Surface } from '../world/ground/tops.ts';

export type { Surface };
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

/** Every stand of a tile, at height 0. */
export function standsOf(t: GenTile, streets?: StreetData): Stand[] {
    const at: [XZ, number][] = [];
    for (const p of t.props) if (p.kind === 'bicycle_parking') at.push([p.p, p.a ?? 0]);
    for (const q of streets?.things ?? []) if (q.k === 'rack') at.push([q.p, q.a]);
    return at.map(([p, a]) => ({ x: p[0], y: 0, z: p[1], a, slots: slotsIn(p, a) }));
}

/** Puts stands and their bicycles on the ground: the terrain, or the pavement over it. */
export function groundStands(stands: Stand[], grid: GenTile['terrain'][0], surfaces: (Surface | null)[]) {
    // every point asked about: the stands, and where the wheels are
    const xs: number[] = [], zs: number[] = [], top: number[] = [], at = new Map<string, number>();
    const key = (x: number, z: number) => `${x.toFixed(4)},${z.toFixed(4)}`;
    const ask = (x: number, z: number) => {
        const k = key(x, z);
        if (at.has(k)) return;
        at.set(k, xs.length);
        xs.push(x); zs.push(z); top.push(sampleGrid(grid, x, z));
    };
    for (const s of stands) {
        ask(s.x, s.z);
        for (const b of s.slots) for (const d of [FRONT, REAR]) ask(b.x + Math.sin(b.a) * d, b.z + Math.cos(b.a) * d);
    }
    if (!xs.length) return;
    const tops = surfaceTops(xs, zs, grid, surfaces);
    for (let i = 0; i < tops.length; i++) top[i] = tops[i]!;
    const under: Under = (x, _, z) => top[at.get(key(x, z))!] ?? null;
    for (const s of stands) {
        s.y = under(s.x, 0, s.z)!;
        for (const b of s.slots) stance(under, b.x, 0, b.z, b.a, b);
    }
}
