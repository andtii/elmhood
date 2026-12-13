// Builds a car's geometry: triangles with a colour, what they are (paint, a pane, a mark…) and how
// they move (a door's leaf, a bogie, a wheel); material.ts draws and moves them. A car has two
// models in one set of vertices, told apart by their range of the index: the near one and the far
// one, which also throws the near one's shadow.
// Car frame: x forward (a cab looks along +x), y up from the top of the rail, z to the right.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute } from 'three';

export type V3 = [number, number, number];
type V4 = [number, number, number, number];

/** What a surface is (material.ts). */
export const PAINT = 0, PANE = 1, HEAD = 2, TAIL = 3, INSIDE = 4, MARK = 5, SIGN = 6, NUMBER = 7, RIBS = 8, STRIPES = 9, /** letters in the surface's colour, on the paint of its livery */ WORD = 10;
/** Whose paint it is: the plain colour, or one the shader works out from the place on the car. */
export const PLAIN = 0, PAGATAG = 1, KROSATAG = 2, X2000 = 3, SJBLACK = 4, SNALL = 5;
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

export class CarBuilder {
    private lists: { near: Tri[]; both: Tri[]; far: Tri[] } = { near: [], both: [], far: [] };
    /** which model what comes next belongs to */
    into: 'near' | 'both' | 'far' = 'both';
    private part: Part = STILL;
    /** where the car's nose ends (x), for paint that goes by it; a car without: -1 when the nearer end of the train is ahead of it, -2 when behind */
    nose = 0;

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
        const at = (p: V3, u: number, v: number): Corner => ({ p, d: [u, v, this.nose, 0] });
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

    /** A round bar or disc along x or z: `n` sides, its ends closed. */
    cylinder(axis: 'x' | 'z', cx: number, cy: number, cz: number, r: number, half: number, n: number, s: Surface, cap: Surface = s) {
        const pt = (i: number, e: number): V3 => {
            const a = (i / n) * Math.PI * 2, c = Math.cos(a) * r, d = Math.sin(a) * r;
            return axis === 'x' ? [cx + e * half, cy + d, cz + c] : [cx + c, cy + d, cz + e * half];
        };
        for (let i = 0; i < n; i++) {
            const a = ((i + 0.5) / n) * Math.PI * 2, o: V3 = axis === 'x' ? [0, Math.sin(a), Math.cos(a)] : [Math.cos(a), Math.sin(a), 0];
            this.quad(pt(i, -1), pt(i + 1, -1), pt(i + 1, 1), pt(i, 1), s, o);
            for (const e of [-1, 1]) this.tri(axis === 'x' ? [cx + e * half, cy, cz] : [cx, cy, cz + e * half], pt(i, e), pt(i + 1, e), cap, axis === 'x' ? [e, 0, 0] : [0, 0, e]);
        }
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
        const seen = new Map<string, number>();
        for (const list of [near, both, far]) {
            const at = new Map<string, V3[]>();
            const faces = list.map((t) => normalOf(t.v[0].p, t.v[1].p, t.v[2].p));
            const key = (p: V3, t: Tri) => `${p.map((v) => Math.round(v * 2000)).join()},${t.part.how},${t.part.dir},${t.part.x}`;
            list.forEach((t, i) => { for (const { p } of t.v) { const k = key(p, t); let l = at.get(k); if (!l) at.set(k, (l = [])); l.push(faces[i]!); } });
            list.forEach((t, i) => {
                const f = faces[i]!, fl = Math.hypot(...f) || 1, m = t.part;
                for (const { p, d } of t.v) {
                    let x = 0, y = 0, z = 0;
                    for (const n of at.get(key(p, t))!) {
                        const nl = Math.hypot(...n) || 1;
                        if ((n[0] * f[0] + n[1] * f[1] + n[2] * f[2]) / (nl * fl) >= SMOOTH) { x += n[0]; y += n[1]; z += n[2]; }
                    }
                    const l = Math.hypot(x, y, z) || 1;
                    const q = m.how >= BOGIE ? [m.x, m.y, m.pivot, m.turn] : d;
                    const row = [p[0], p[1], p[2], ...[x / l, y / l, z / l].map((v) => Math.round(v * 127)), t.s.c.r, t.s.c.g, t.s.c.b, t.s.kind, m.how, m.how === LEAF ? m.dir + 1 + 4 * t.s.livery : t.s.livery, Math.round(m.far * 100), ...q];
                    const k = row.map((v) => Math.round(v * 5000)).join();
                    let v = seen.get(k);
                    if (v === undefined) {
                        seen.set(k, (v = pos.length / 3));
                        pos.push(...p); nrm.push(row[3]!, row[4]!, row[5]!, 0);
                        col.push(...[t.s.c.r, t.s.c.g, t.s.c.b].map((c) => Math.round(c * 65535)), 65535);
                        kind.push(row[9]!, row[10]!, row[11]!, row[12]!);
                        data.push(...(q as number[]));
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
