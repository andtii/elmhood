// Builds a car's geometry: triangles with a colour, what they are (paint, a pane, a mark…) and how
// they move (a door's leaf, a bogie, a wheel); material.ts draws and moves them. A car has two
// models in one set of vertices, told apart by their range of the index: the near one and the far
// one, which also throws the near one's shadow.
// Car frame: x forward (a cab looks along +x), y up from the top of the rail, z to the right.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { wearAt } from './wear.ts';

export type V3 = [number, number, number];
type V4 = [number, number, number, number];

/** What a surface is (material.ts). */
export const PAINT = 0, PANE = 1, HEAD = 2, TAIL = 3, INSIDE = 4, MARK = 5, SIGN = 6, NUMBER = 7, RIBS = 8, STRIPES = 9, /** letters in the surface's colour, on the paint of its livery */ WORD = 10, /** what is in the car, in its own light; the livery says what is drawn on it (inside/draw.ts) */ ROOM = 11, /** something small on a wall, drawn on its paint: which one is in its data (under.ts) */ FITTING = 12;
/** Whose paint it is: the plain colour, or one the shader works out from the place on the car. */
export const PLAIN = 0, PAGATAG = 1, KROSATAG = 2, X2000 = 3, SJBLACK = 4, SNALL = 5, /** a container's corrugated walls (with RIBS) */ BOX = 6, X55 = 7, /** the plain colour of what has no paint: canvas */ MATT = 8, /** ... and of logs, with their bark */ BARK = 9;
/** How a part moves: with the car, a door's leaf, the front or the rear bogie, their wheels. */
export const FIXED = 0, LEAF = 1, BOGIE = 2, WHEELS = 4;

export type Surface = { c: Color; kind: number; livery: number };
export const surface = (c: string, kind = PAINT, livery = PLAIN): Surface => ({ c: new Color(c), kind, livery });
export const as = (s: Surface, kind: number): Surface => ({ ...s, kind });

/** how, which way a leaf slides (-1 | 1) and how far (m); a bogie's pivot (x), a wheel's middle and how fast it turns */
type Part = { how: number; dir: number; far: number; pivot: number; x: number; y: number; turn: number };
const STILL: Part = { how: FIXED, dir: 0, far: 0, pivot: 0, x: 0, y: 0, turn: 0 };
type Corner = { p: V3; d: V4 };
type Tri = { v: [Corner, Corner, Corner]; s: Surface; part: Part };

/** Faces meeting at less than this are one smooth surface. */
const SMOOTH = Math.cos(40 * Math.PI / 180);
const NONE: V4 = [0, 0, 0, 0];

const normalOf = (a: V3, b: V3, c: V3): V3 => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};

/** A window in a wall: its place in the wall's own frame (u along, v up), half its size; `cab`: no seats behind it. */
export type Pane = { u: number; v: number; hw: number; hh: number; cab?: boolean };

/** Numbers rows of whole numbers in the order they first come. */
class Table {
    size = 0;
    private rows: number[] = [];
    private first = new Map<number, number>();
    private next: number[] = [];
    constructor(private wide: number) {}
    of(row: readonly number[]): number {
        const { wide, rows } = this;
        let h = 0;
        for (let i = 0; i < wide; i++) h = Math.imul(h ^ (row[i]! | 0), 0x01000193) + (h >>> 15) | 0;
        for (let k = this.first.get(h) ?? -1; k >= 0; k = this.next[k]!) {
            let i = 0;
            while (i < wide && rows[k * wide + i] === row[i]) i++;
            if (i === wide) return k;
        }
        for (let i = 0; i < wide; i++) rows.push(row[i]!);
        this.next.push(this.first.get(h) ?? -1);
        this.first.set(h, this.size);
        return this.size++;
    }
}

export class CarBuilder {
    private lists: { near: Tri[]; both: Tri[]; far: Tri[] } = { near: [], both: [], far: [] };
    /** which model what comes next belongs to */
    into: 'near' | 'both' | 'far' = 'both';
    private part: Part = STILL;
    /** where the car's nose ends (x), for paint that goes by it; a car without: -1 when the nearer end of the train is ahead of it, -2 when behind */
    nose = 0;
    /** which fitting `sheet` draws */
    fit = 0;

    private put(a: Corner, b: Corner, c: Corner, s: Surface, out: V3) {
        const n = normalOf(a.p, b.p, c.p);
        if (Math.hypot(...n) < 1e-9) return;
        const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
        this.lists[this.into].push({ v: flip ? [a, c, b] : [a, b, c], s, part: this.part });
    }
    /** A triangle facing `out`. */
    tri(a: V3, b: V3, c: V3, s: Surface, out: V3) {
        const d: V4 = s.kind === PAINT ? [0, 0, this.nose, 0] : NONE;
        this.put({ p: a, d }, { p: b, d }, { p: c, d }, s, out);
    }
    quad(a: V3, b: V3, c: V3, d: V3, s: Surface, out: V3) { this.tri(a, b, c, s, out); this.tri(a, c, d, s, out); }

    /** A quad with a piece of the atlas on it, corners from the bottom left as seen from in front: [u0, v0, u1, v1]. */
    sheet(q: [V3, V3, V3, V3], uv: V4, s: Surface, out: V3) {
        const at = (p: V3, u: number, v: number): Corner => ({ p, d: [u, v, this.nose, this.fit] });
        const [a, b, c, d] = [at(q[0], uv[0], uv[1]), at(q[1], uv[2], uv[1]), at(q[2], uv[2], uv[3]), at(q[3], uv[0], uv[3])];
        this.put(a, b, c, s, out); this.put(a, c, d, s, out);
    }
    /** A piece of a window (the shader rounds its corners and draws its rubber). `c` is what is round it. */
    glass(q: [V3, V3, V3, V3], at: (p: V3) => [number, number], w: Pane, s: Surface, out: V3) {
        const [a, b, c, d] = q.map((p): Corner => { const [u, v] = at(p); return { p, d: [u - w.u, v - w.v, w.cab ? -w.hw : w.hw, w.hh] }; }) as [Corner, Corner, Corner, Corner];
        this.put(a, b, c, as(s, PANE), out); this.put(a, c, d, as(s, PANE), out);
    }

    /** What `draw` draws is a door's leaf, which comes out of the side and slides `far` metres along it. */
    leaf(dir: 1 | -1, far: number, draw: () => void) { this.moving({ ...STILL, how: LEAF, dir, far }, draw); }
    /** What `draw` draws turns with the bogie whose pivot is at x = `pivot`. */
    bogie(pivot: number, rear: boolean, draw: () => void) { this.moving({ ...STILL, how: BOGIE + (rear ? 1 : 0), pivot }, draw); }
    /** A wheelset on that bogie: turns about (x, y) too, `turn` times as fast as an ordinary one (a number of thirds: Trains.tsx). */
    wheels(pivot: number, rear: boolean, x: number, y: number, draw: () => void, turn = 1) { this.moving({ ...STILL, how: WHEELS + (rear ? 1 : 0), pivot, x, y, turn }, draw); }
    /** What `draw` draws meets what is beside it at a crease, however small the angle between them (`n`: any number of its own). */
    crease(n: number, draw: () => void) { this.moving({ ...STILL, x: n }, draw); }
    private moving(p: Part, draw: () => void) { const was = this.part; this.part = p; draw(); this.part = was; }

    /** An axis-aligned box; `skip` leaves out faces by name: t(op) b(ottom) f(ront, +x) r(ear) R(ight, +z) L(eft). */
    box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: Surface, skip = '') {
        const has = (k: string) => !skip.includes(k);
        if (has('t')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], s, [0, 1, 0]);
        if (has('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], s, [0, -1, 0]);
        if (has('f')) this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], s, [1, 0, 0]);
        if (has('r')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s, [-1, 0, 0]);
        if (has('R')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], s, [0, 0, 1]);
        if (has('L')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], s, [0, 0, -1]);
    }

    /** A round bar or disc along x, y or z: `n` sides, its ends closed (`cap` null: open, where nobody sees them). */
    cylinder(axis: 'x' | 'y' | 'z', cx: number, cy: number, cz: number, r: number, half: number, n: number, s: Surface, cap: Surface | null = s) {
        const pt = (i: number, e: number): V3 => {
            const a = (i / n) * Math.PI * 2, c = Math.cos(a) * r, d = Math.sin(a) * r;
            return axis === 'x' ? [cx + e * half, cy + d, cz + c] : axis === 'y' ? [cx + c, cy + e * half, cz + d] : [cx + c, cy + d, cz + e * half];
        };
        for (let i = 0; i < n; i++) {
            const a = ((i + 0.5) / n) * Math.PI * 2, o: V3 = axis === 'x' ? [0, Math.sin(a), Math.cos(a)] : axis === 'y' ? [Math.cos(a), 0, Math.sin(a)] : [Math.cos(a), Math.sin(a), 0];
            this.quad(pt(i, -1), pt(i + 1, -1), pt(i + 1, 1), pt(i, 1), s, o);
            // (a lamp's face knows its middle and its rim: what is behind the glass is drawn)
            if (cap && axis === 'x' && (cap.kind === HEAD || cap.kind === TAIL)) {
                const rim = (j: number): Corner => { const w = (j / n) * Math.PI * 2; return { p: pt(j, 1), d: [Math.cos(w), Math.sin(w), this.nose, 1] }; };
                this.put({ p: [cx + half, cy, cz], d: [0, 0, this.nose, 1] }, rim(i), rim(i + 1), cap, [1, 0, 0]);
            } else if (cap) for (const e of [-1, 1]) this.tri(axis === 'x' ? [cx + e * half, cy, cz] : axis === 'y' ? [cx, cy + e * half, cz] : [cx, cy, cz + e * half], pt(i, e), pt(i + 1, e), cap, axis === 'x' ? [e, 0, 0] : axis === 'y' ? [0, e, 0] : [0, 0, e]);
        }
    }

    /** The sawn end of a log at (x, y, z), of radius r, facing `dir` along x (its rings are drawn: under.ts): `n` sides, from `from` to `to` of them. */
    logEnd(x: number, y: number, z: number, r: number, dir: number, n: number, s: Surface) {
        const at = (i: number): Corner => { const a = (i / n) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); return { p: [x, y + d * r, z + c * r], d: [c, d, 0, 5] }; };
        for (let i = 1; i + 1 < n; i++) this.put(at(0), at(i), at(i + 1), { ...s, kind: FITTING }, [dir, 0, 0]);
    }

    /** A thin square beam between two points. */
    beam(a: V3, b: V3, r: number, s: Surface) {
        const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
        let p: V3 = Math.abs(d[2]) < l * 0.9 ? [-d[1], d[0], 0] : [0, -d[2], d[1]];
        const pl = Math.hypot(...p) || 1;
        p = [p[0] / pl * r, p[1] / pl * r, p[2] / pl * r];
        const q: V3 = [(d[1] * p[2] - d[2] * p[1]) / l, (d[2] * p[0] - d[0] * p[2]) / l, (d[0] * p[1] - d[1] * p[0]) / l];
        const c: V3[] = [[p[0] + q[0], p[1] + q[1], p[2] + q[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]], [-p[0] - q[0], -p[1] - q[1], -p[2] - q[2]], [p[0] - q[0], p[1] - q[1], p[2] - q[2]]];
        const on = (e: V3, o: V3): V3 => [e[0] + o[0], e[1] + o[1], e[2] + o[2]];
        for (let i = 0; i < 4; i++) { const o = c[i]!, n = c[(i + 1) % 4]!; this.quad(on(a, o), on(b, o), on(b, n), on(a, n), s, [o[0] + n[0], o[1] + n[1], o[2] + n[2]]); }
    }

    /** The vertices; `userData.near` and `userData.far` are the models' [start, count] in the index. */
    geometry(): BufferGeometry {
        const { near, both, far } = this.lists;
        const pos: number[] = [], nrm: number[] = [], col: number[] = [], kind: number[] = [], data: number[] = [], index: number[] = [];
        // (found again by numbers, not by text made of them: a car's inside has some 25,000 corners)
        const vertex = new Table(17), parts = new Map<string, number>(), ints = new Array<number>(17), q = new Array<number>(4);
        for (const list of [near, both, far]) {
            const places = new Table(4), faces = list.map((t) => normalOf(t.v[0].p, t.v[1].p, t.v[2].p)), size = faces.map((f) => Math.hypot(...f) || 1), meet: number[][] = [];
            // where each corner is, and the faces that meet there (of one part)
            const spot = new Int32Array(list.length * 3), place = new Array<number>(4);
            list.forEach((t, i) => {
                const k = `${t.part.how},${t.part.dir},${t.part.x}`;
                let part = parts.get(k);
                if (part === undefined) parts.set(k, (part = parts.size));
                for (let c = 0; c < 3; c++) {
                    const p = t.v[c]!.p;
                    for (let j = 0; j < 3; j++) place[j] = Math.round(p[j]! * 2000);
                    place[3] = part;
                    const at = places.of(place);
                    spot[i * 3 + c] = at;
                    (meet[at] ??= []).push(i);
                }
            });
            list.forEach((t, i) => {
                const f = faces[i]!, fl = size[i]!, m = t.part;
                for (let c = 0; c < 3; c++) {
                    const { p, d } = t.v[c]!;
                    let x = 0, y = 0, z = 0;
                    for (const j of meet[spot[i * 3 + c]!]!) {
                        const n = faces[j]!;
                        if ((n[0] * f[0] + n[1] * f[1] + n[2] * f[2]) / (size[j]! * fl) >= SMOOTH) { x += n[0]; y += n[1]; z += n[2]; }
                    }
                    const l = Math.hypot(x, y, z) || 1, nx = Math.round(x / l * 127), ny = Math.round(y / l * 127), nz = Math.round(z / l * 127);
                    if (m.how >= BOGIE) { q[0] = m.x; q[1] = m.y; q[2] = m.pivot; q[3] = m.turn; } else for (let j = 0; j < 4; j++) q[j] = d[j]!;
                    const paint = m.how === LEAF ? m.dir + 1 + 4 * t.s.livery : t.s.livery, slide = Math.round(m.far * 100);
                    ints[0] = Math.round(p[0] * 5000); ints[1] = Math.round(p[1] * 5000); ints[2] = Math.round(p[2] * 5000);
                    ints[3] = nx; ints[4] = ny; ints[5] = nz;
                    ints[6] = Math.round(t.s.c.r * 5000); ints[7] = Math.round(t.s.c.g * 5000); ints[8] = Math.round(t.s.c.b * 5000);
                    ints[9] = t.s.kind; ints[10] = m.how; ints[11] = paint; ints[12] = slide;
                    for (let j = 0; j < 4; j++) ints[13 + j] = Math.round(q[j]! * 5000);
                    const had = vertex.size, v = vertex.of(ints);
                    if (v === had) {
                        pos.push(p[0], p[1], p[2]); nrm.push(nx, ny, nz, 0);
                        col.push(Math.round(t.s.c.r * 65535), Math.round(t.s.c.g * 65535), Math.round(t.s.c.b * 65535), Math.round(wearAt(t.s.kind, p, nx / 127, m.how >= BOGIE) * 65535));
                        kind.push(t.s.kind, m.how, paint, slide);
                        data.push(q[0]!, q[1]!, q[2]!, q[3]!);
                    }
                    index.push(v);
                }
            });
        }
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new BufferAttribute(Int8Array.from(nrm), 4, true));
        g.setAttribute('color', new BufferAttribute(Uint16Array.from(col), 4, true));
        g.setAttribute('aKind', new BufferAttribute(Uint8Array.from(kind), 4));
        g.setAttribute('aData', new Float32BufferAttribute(data, 4));
        g.setIndex(index);
        g.userData.near = [0, (near.length + both.length) * 3];
        g.userData.far = [near.length * 3, (both.length + far.length) * 3];
        this.lists = { near: [], both: [], far: [] };
        return g;
    }
}
