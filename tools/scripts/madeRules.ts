// The town audit's rules for what is made by hand (a building.tsx, a tile.tsx): it draws itself as it likes, so they go by
// its triangles as they stand on the drawn ground, never by the map's data. Pure; town-audit.ts builds the things.
import { edgeDist, outsideDist } from '../../packages/protocol/src/segment.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import type { XZ } from '../../packages/protocol/src/street.ts';
import { along, called, doorFaults, isOpen, joined, triangle, type Fault, type House, type Kind, type Mesh } from './townRules.ts';

/** Meshes one asks for their height at many places. */
export class Heights {
    private readonly cells = new Map<number, ((x: number, z: number) => number | null)[]>();
    private readonly size = 2;
    private key(i: number, j: number) { return i * 100003 + j; }
    add({ position, index }: Mesh): this {
        for (let t = 0; t < index.length; t += 3) triangle(position, index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3, (x0, z0, x1, z1, y) => {
            for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++) for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) {
                const k = this.key(i, j), l = this.cells.get(k);
                if (l) l.push(y); else this.cells.set(k, [y]);
            }
        });
        return this;
    }
    /** The highest at (x, z) that is no higher than `most`; -Infinity where there is none. */
    top(x: number, z: number, most = Infinity): number {
        let top = -Infinity;
        for (const y of this.cells.get(this.key(Math.floor(x / this.size), Math.floor(z / this.size))) ?? []) { const h = y(x, z); if (h !== null && h <= most && h > top) top = h; }
        return top;
    }
}

// ---------------------------------------------------------------- pieces

/** The ways a piece is measured along: eight round the compass, then up. */
const WAYS = Array.from({ length: 8 }, (_, i): XZ => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]), UP = 16;
/** Triangles that share corners: a box, a wheel, a roof. `span`: from and to along each of WAYS, then its foot and top. */
export type Piece = { span: Float64Array; /** its corners, x y z x y z … */ at: number[] };

export function piecesOf({ position: p, index }: Mesh): Piece[] {
    const n = p.length / 3, up = new Int32Array(n), first = new Map<string, number>(), out = new Map<number, Piece>();
    const root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; };
    for (let i = 0; i < n; i++) {
        const k = `${Math.round(p[i * 3]! * 500)} ${Math.round(p[i * 3 + 1]! * 500)} ${Math.round(p[i * 3 + 2]! * 500)}`, o = first.get(k);
        up[i] = o ?? i;
        if (o === undefined) first.set(k, i);
    }
    for (let t = 0; t < index.length; t += 3) { const a = root(index[t]!); up[root(index[t + 1]!)] = a; up[root(index[t + 2]!)] = a; }
    const used = new Set<number>();
    for (let t = 0; t < index.length; t++) used.add(first.get(`${Math.round(p[index[t]! * 3]! * 500)} ${Math.round(p[index[t]! * 3 + 1]! * 500)} ${Math.round(p[index[t]! * 3 + 2]! * 500)}`)!);
    for (const i of used) {
        const r = root(i), x = p[i * 3]!, y = p[i * 3 + 1]!, z = p[i * 3 + 2]!;
        let c = out.get(r);
        if (!c) { c = { span: Float64Array.from({ length: UP + 2 }, (_, k) => (k % 2 ? -Infinity : Infinity)), at: [] }; out.set(r, c); }
        c.at.push(x, y, z);
        for (let k = 0; k <= 8; k++) { const v = k < 8 ? x * WAYS[k]![0] + z * WAYS[k]![1] : y; c.span[2 * k] = Math.min(c.span[2 * k]!, v); c.span[2 * k + 1] = Math.max(c.span[2 * k + 1]!, v); }
    }
    return [...out.values()];
}
/** Do they touch, give or take `e` m to the sides and `ey` up and down? */
const touch = (a: Piece, b: Piece, e: number, ey = e) => {
    for (let k = 0; k <= UP; k += 2) { const d = k < UP ? e : ey; if (a.span[k]! > b.span[k + 1]! + d || b.span[k]! > a.span[k + 1]! + d) return false; }
    return true;
};

/** Pieces by the squares they reach over. */
class Around {
    private readonly cells = new Map<number, number[]>();
    readonly list: readonly Piece[];
    constructor(list: readonly Piece[]) {
        this.list = list;
        list.forEach((p, i) => this.each(p, 0, (k) => { const l = this.cells.get(k); if (l) l.push(i); else this.cells.set(k, [i]); }));
    }
    private each(p: Piece, e: number, f: (k: number) => void) {
        for (let i = Math.floor((p.span[0]! - e) / 4); i <= Math.floor((p.span[1]! + e) / 4); i++) for (let j = Math.floor((p.span[8]! - e) / 4); j <= Math.floor((p.span[9]! + e) / 4); j++) f(i * 100003 + j);
    }
    touching(p: Piece, e: number, ey: number, f: (i: number) => void) { this.each(p, e, (k) => { for (const i of this.cells.get(k) ?? []) if (touch(p, this.list[i]!, e, ey)) f(i); }); }
}

/** Pieces that nearly touch hold together (m). */
const JOINT = 0.03;
/** A thing hangs when all of it is this much over the ground (m): less isn't seen. */
const OFF = 0.15;
/** What is over a thing on the ground, this near it, is held by it in some way too fine to follow: a table top, a bench's back (m). */
const HELD = 0.15, HELD_UP = 1.2;

/** Things that hang in the air: nothing of them stands on the ground, touches what does, or is over something that does. `rest`: what else they
 *  may be fixed to (the generated houses), itself never looked at. Beyond the tile, where `ground` has none, nobody can say, nor where a street runs over another
 *  (`onBridge`): there it may stand on the deck. */
export function hangFaults(tile: string, own: readonly Piece[], rest: readonly Piece[], ground: Heights, onBridge: (p: XZ) => boolean = () => false): Fault[] {
    const all = [...own, ...rest], around = new Around(all), out: Fault[] = [];
    const gap = all.map((p, i) => {
        if (i >= own.length) return 0;
        let g = Infinity;
        for (let k = 0; k < p.at.length; k += 3) { const h = ground.top(p.at[k]!, p.at[k + 2]!, p.at[k + 1]! + 0.6); if (h === -Infinity) return 0; g = Math.min(g, p.at[k + 1]! - h); }
        return g;
    });
    const held = new Uint8Array(all.length);
    const spread = (from: number[], mark: number) => { for (const i of from) around.touching(all[i]!, JOINT, JOINT, (j) => { if (!held[j]) { held[j] = mark; from.push(j); } }); return from; };
    spread(gap.flatMap((g, i) => (g < OFF ? (held[i] = 1, [i]) : [])), 1);
    for (let i = 0; i < own.length; i++) {
        if (held[i]) continue;
        held[i] = 2;
        const thing = spread([i], 2), low = Math.min(...thing.map((j) => all[j]!.span[UP]!)), g = Math.min(...thing.map((j) => gap[j]!));
        let over = false;
        for (const j of thing) around.touching(all[j]!, HELD, HELD_UP, (q) => { if (held[q] === 1) over = true; });
        if (over || low === Infinity) continue;
        const mid = (k: number) => (Math.min(...thing.map((j) => all[j]!.span[k]!)) + Math.max(...thing.map((j) => all[j]!.span[k + 1]!))) / 2;
        if (!onBridge([mid(0), mid(8)])) out.push({ kind: 'hangs', tile, x: mid(0), z: mid(8), size: g, what: `something made by hand hangs ${g.toFixed(2)} m over the ground` });
    }
    return joined(out, 3);
}

// ---------------------------------------------------------------- houses

/** So much air under a wall (m), so far along it, is seen. */
const AIR = 0.15, AIR_LONG = 2, STEP = 0.5;
/** Higher than this (m) it is a roof or a gate one walks in under. */
const ROOF = 1.8;

/** Air under a hand-made building's walls: how far down what it draws goes along its outline. */
export function airFaults(tile: string, b: House, meshes: readonly Mesh[], ground: Heights): Fault[] {
    if (isOpen(b) || /garage/.test(b.kind)) return [];
    const low = new Map<string, number>(), key = (x: number, z: number, i = 0, j = 0) => `${Math.round(x / STEP) + i} ${Math.round(z / STEP) + j}`;
    for (const { position: p, index } of meshes) for (let t = 0; t < index.length; t += 3) for (const [i, j] of [[0, 1], [1, 2], [2, 0]] as const) {
        const a = index[t + i]! * 3, c = index[t + j]! * 3, n = Math.max(1, Math.ceil(Math.hypot(p[c]! - p[a]!, p[c + 2]! - p[a + 2]!) / (STEP / 2)));
        for (let k = 0; k <= n; k++) { const s = k / n, y = p[a + 1]! + (p[c + 1]! - p[a + 1]!) * s, q = key(p[a]! + (p[c]! - p[a]!) * s, p[a + 2]! + (p[c + 2]! - p[a + 2]!) * s); if (y < (low.get(q) ?? Infinity)) low.set(q, y); }
    }
    let worst = 0, at: XZ = b.footprint[0]!, long = 0;
    for (const [x, z] of along(b.footprint, STEP)) {
        let y = Infinity, g = Infinity;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) y = Math.min(y, low.get(key(x, z, i, j)) ?? Infinity);
        for (const [dx, dz] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]] as const) if (outsideDist(b.footprint, x + dx, z + dz) > 0) { const h = ground.top(x + dx, z + dz, y + 1); if (h > -Infinity) g = Math.min(g, h); }
        const gap = y - g;
        if (!(gap > AIR && gap < ROOF)) continue;
        long += STEP;
        if (gap > worst) { worst = gap; at = [x, z]; }
    }
    return long < AIR_LONG ? [] : [{ kind: 'floating', tile, x: at[0], z: at[1], size: worst, what: `${called(b)}: ${worst.toFixed(1)} m of air under a wall, ${long.toFixed(0)} m along it` }];
}

export type MadeDoor = { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number };
/** A made door may stand so much over what one steps out on, or under it (m); one higher up than BALCONY has a railing before it. */
const SILL_UP = 0.3, SILL_DOWN = 0.2, BALCONY = 2.2;

/** The doors a hand-made building has, each as it stands over what one steps out on: the ground, or what is `made` there. `inWay`: what stands before one. */
export function madeDoorFaults(tile: string, b: House, doors: readonly MadeDoor[], ground: Heights, made: Heights, inWay: (d: MadeDoor) => string | undefined): Fault[] {
    return doors.flatMap((d) => {
        const at = (m: number): XZ => [d.x + d.nx * m, d.z + d.nz * m], over = ground.top(...at(0.4), d.y + 1);
        if (over === -Infinity || d.y - over > BALCONY) return [];
        const before = over > d.y ? over : Math.max(made.top(...at(0.5), d.y + 0.12), ground.top(...at(0.5), d.y + 0.12), over);
        return doorFaults(tile, b, [d.x, d.z], d, { sill: d.y, before, wall: inWay(d), up: SILL_UP, down: SILL_DOWN });
    });
}

// ---------------------------------------------------------------- things in the way

/** What of a thing one walks or drives into (m over the ground). */
const LOW = 0.15, HIGH = 1.8;
/** So far into a house (m) a thing goes through its wall; a bush by it may touch it. */
const INTO = 0.4;
/** How far out of a door it must be free (m), and how low what lies there may be: a step, a mat. */
const FREE = [0.25, 1] as const, SILL = 0.3;

/** The corners of a tile's own things that one meets, by piece: x, z and the height. */
export const met = (own: readonly Piece[], ground: Heights): [number, number, number][][] => own.map(({ at }) => {
    const out: [number, number, number][] = [];
    for (let k = 0; k < at.length; k += 3) { const x = at[k]!, y = at[k + 1]!, z = at[k + 2]!, h = y - ground.top(x, z, y); if (h > LOW && h < HIGH) out.push([x, z, y]); }
    return out;
}).filter((l) => l.length);
/** Things a tile puts in a roadway, or through a house's wall (what is all inside nobody sees). */
export function wayFaults(tile: string, things: readonly (readonly [number, number, number][])[], onRoad: (p: XZ) => string | undefined, houses: readonly (House & { holes?: XZ[][] })[]): Fault[] {
    const out: Fault[] = [], add = (kind: Kind, x: number, z: number, what: string) => out.push({ kind, tile, x, z, size: 1, what: `something the tile puts there ${what}` });
    for (const at of things) for (const [x, z] of at) {
        const road = onRoad([x, z]), b = houses.find((q) => !isOpen(q) && inRing(q.footprint, x, z) && edgeDist(q.footprint, x, z) > INTO && !q.holes?.some((h) => inRing(h, x, z)));
        if (road) add('on-road', x, z, road);
        if (b && at.some((p) => outsideDist(b.footprint, p[0], p[1]) > 0)) add('thing-house', x, z, `in ${called(b)}`);
    }
    return joined(out, 3);
}
/** Does what is at (x, z), as high as `y` (left out: high enough), stand right before a door? */
export const beforeDoor = (d: MadeDoor, x: number, z: number, y = Infinity) => { const dx = x - d.x, dz = z - d.z, out = dx * d.nx + dz * d.nz, side = Math.abs(dx * d.nz - dz * d.nx); return out > FREE[0] && out < FREE[1] && side < d.w / 2 - 0.1 && y > d.y + SILL; };
