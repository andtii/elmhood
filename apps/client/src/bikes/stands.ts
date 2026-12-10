// The bicycle stands of a tile (mapped ones, and the pipeline's by doors), their places and the
// bicycles that live there. Pure: heights are found in the tile worker (world/tileWork.ts).
import { bikeId } from '@elmhood/protocol';
import { hashString, type GenTile, type XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../world/terrain.ts';
import type { StreetData } from '../world/ground/streetPaint.ts';
import { FRONT, REAR, stance, type Under } from './pose.ts';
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

/** A surface lying over the terrain: streets, pavements, bridges. */
export type Surface = { position: ArrayLike<number>; index: ArrayLike<number> };

/** Looks no higher over the terrain than this for a surface (m): a pavement, not a bridge. */
const OVER = 0.5;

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
    // points by square, so a triangle meets only those near it
    const CELL = 4, cells = new Map<number, number[]>(), cell = (i: number, j: number) => i * 100003 + j;
    const most = top.map((y) => y + OVER);
    xs.forEach((x, i) => {
        const c = cell(Math.floor(x / CELL), Math.floor(zs[i] / CELL)), l = cells.get(c);
        if (l) l.push(i); else cells.set(c, [i]);
    });
    for (const s of surfaces) {
        if (!s) continue;
        const v = s.position, ix = s.index;
        for (let t = 0; t < ix.length; t += 3) {
            const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
            const ax = v[a], az = v[a + 2], bx = v[b], bz = v[b + 2], cx = v[c], cz = v[c + 2];
            const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
            if (Math.abs(d) < 1e-7) continue; // upright
            const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
            for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
                for (const k of cells.get(cell(i, j)) ?? []) {
                    const x = xs[k], z = zs[k], u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
                    if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue;
                    const y = u * v[a + 1] + w * v[b + 1] + (1 - u - w) * v[c + 1];
                    if (y > top[k] && y < most[k]) top[k] = y;
                }
            }
        }
    }
    const under: Under = (x, _, z) => top[at.get(key(x, z))!] ?? null;
    for (const s of stands) {
        s.y = under(s.x, 0, s.z)!;
        for (const b of s.slots) stance(under, b.x, 0, b.z, b.a, b);
    }
}
