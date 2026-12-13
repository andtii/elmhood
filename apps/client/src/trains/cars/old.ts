// Procedural train models in the cosy Kuller style, one BufferGeometry (vertex colours, no
// textures) per car type, drawn as InstancedMeshes with the figures' two-tone toon material.
// Car frame: x forward (the cab of an end car looks along +x), y up from the top of the rail,
// z across. Soft round roofs and noses, no logos.
//   Öresundståg (3 cars: #E4E8EE, Skymning window band, sea-blue stripe, pantograph in the
//   middle), Krösatåg (2 cars: Björkvit, green window band, Falu red stripe), Pågatåg (like the
//   Krösatåg in its own purple), X2000 (Skymning and Smörgul), red freight locos and container
//   wagons in the palette colours. Door leaves are separate (doorLeafGeometry) so they can open.
import { CarBuilder, surface, type V3 } from './build.ts';
import { bogie } from './shapes.ts';
import type { CarModel } from './car.ts';
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

export type CarType =
    | 'x31End' | 'x31Mid' | 'pagaEnd' | 'pagaEndP' | 'pagaMid' | 'krosaEnd' | 'krosaEndP' | 'krosaMid'
    | 'x2kPower' | 'x2kCoach' | 'x2kDvt' | 'locoGC' | 'locoTraxx'
    | 'wagonContainer' | 'wagonContainer2' | 'wagonVan' | 'wagonTank' | 'wagonTimber';

export type CarInfo = {
    len: number;            // over buffers / couplers
    bogie: number;          // distance from car centre to each bogie pivot
    cabFront: boolean;      // has a driving cab looking along +x
    lamps: { y: number; z: number; x: number }[];   // lamp positions on the +x face (cab cars) / tail
    doors?: number[];       // x centres of the side doors (both sides)
    leaf?: 'x31' | 'paga' | 'krosa' | 'x2k';   // which door leaf model
    w?: number;             // half width at the doors
};

type RGB = [number, number, number];
const hex = (h: string): RGB => {
    const n = parseInt(h.slice(1), 16);
    const lin = (c: number) => Math.pow(c / 255, 2.2); // vertex colours are linear
    return [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)];
};

class Geo {
    P: number[] = []; N: number[] = []; C: number[] = [];
    tri(a: number[], b: number[], c: number[], col: RGB, na?: number[], nb?: number[], nc?: number[]) {
        let n = na;
        if (!n) {
            const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
            const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
            n = [nx / l, ny / l, nz / l];
        }
        this.P.push(...a, ...b, ...c);
        this.N.push(...n, ...(nb ?? n), ...(nc ?? n));
        this.C.push(...col, ...col, ...col);
    }
    quad(a: number[], b: number[], c: number[], d: number[], col: RGB) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, col: RGB) {
        const v = (x: number, y: number, z: number) => [x, y, z];
        this.quad(v(x0, y1, z0), v(x0, y1, z1), v(x1, y1, z1), v(x1, y1, z0), col);   // top
        this.quad(v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1), col);   // bottom
        this.quad(v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), v(x1, y0, z1), col);   // +x
        this.quad(v(x0, y0, z0), v(x0, y0, z1), v(x0, y1, z1), v(x0, y1, z0), col);   // -x
        this.quad(v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1), col);   // +z
        this.quad(v(x0, y0, z0), v(x0, y1, z0), v(x1, y1, z0), v(x1, y0, z0), col);   // -z
    }
    /** Cylinder along x (tank) or z (wheels/axles). */
    cyl(axis: 'x' | 'z', cx: number, cy: number, cz: number, r: number, half: number, seg: number, col: RGB, capCol?: RGB) {
        const pt = (a: number, s: number) => {
            const c = Math.cos(a) * r, d = Math.sin(a) * r;
            return axis === 'x' ? [cx + s, cy + d, cz + c] : [cx + c, cy + d, cz + s];
        };
        const nrm = (a: number) => (axis === 'x' ? [0, Math.sin(a), Math.cos(a)] : [Math.cos(a), Math.sin(a), 0]);
        for (let i = 0; i < seg; i++) {
            const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
            const p00 = pt(a0, -half), p01 = pt(a0, half), p10 = pt(a1, -half), p11 = pt(a1, half);
            this.tri(p00, p10, p11, col, nrm(a0), nrm(a1), nrm(a1));
            this.tri(p00, p11, p01, col, nrm(a0), nrm(a1), nrm(a0));
            const cc = capCol ?? col;
            const c0 = axis === 'x' ? [cx - half, cy, cz] : [cx, cy, cz - half], c1 = axis === 'x' ? [cx + half, cy, cz] : [cx, cy, cz + half];
            this.tri(c0, p00, p10, cc);
            this.tri(c1, p11, p01, cc);
        }
    }
    /** Thin beam between two points (pantograph arms). */
    beam(a: number[], b: number[], r: number, col: RGB) {
        const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
        const l = Math.hypot(dx, dy, dz) || 1;
        // two perpendicular offsets
        let px = -dy, py = dx, pz = 0;
        if (Math.hypot(px, py) < 1e-3) { px = 0; py = -dz; pz = dy; }
        const pl = Math.hypot(px, py, pz) || 1; px = (px / pl) * r; py = (py / pl) * r; pz = (pz / pl) * r;
        const qx = (dy * pz - dz * py) / l, qy = (dz * px - dx * pz) / l, qz = (dx * py - dy * px) / l;
        const c = [[px, py, pz], [qx, qy, qz], [-px, -py, -pz], [-qx, -qy, -qz]];
        for (let i = 0; i < 4; i++) {
            const o = c[i], p = c[(i + 1) % 4];
            this.quad([a[0] + o[0], a[1] + o[1], a[2] + o[2]], [b[0] + o[0], b[1] + o[1], b[2] + o[2]], [b[0] + p[0], b[1] + p[1], b[2] + p[2]], [a[0] + p[0], a[1] + p[1], a[2] + p[2]], col);
        }
    }
    geometry() {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(this.P, 3));
        g.setAttribute('normal', new Float32BufferAttribute(this.N, 3));
        g.setAttribute('color', new Float32BufferAttribute(this.C, 3));
        g.computeBoundingSphere();
        return g;
    }
}

// ---- extruded car bodies ----
type Face = 'side' | 'roof' | 'front' | 'end' | 'bottom';
type Paint = (x: number, y: number, z: number, face: Face) => RGB;
type Nose = { len: number; slope: number; round: number; low: number; screen: [number, number] };
type BodySpec = {
    len: number; w: number; floor: number; roof: number;
    eave: number;                  // side height where the roof curve starts
    bands: number[];               // extra side heights to split at (paint lines)
    xBreaks: number[];             // extra x positions to split at (doors, windows)
    front?: Nose;                  // cab at +x
    rear?: Nose;                   // cab at -x (rare; usually the car is flipped instead)
    paint: Paint;
};

function profile(s: BodySpec): [number, number][] {
    const w = s.w;
    const side = [s.floor, s.floor + 0.18, ...s.bands, s.eave].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
    const right: [number, number][] = side.map((y) => [w, y]);
    right[0] = [w - 0.2, s.floor];               // soft underside
    right[1] = [w - 0.04, right[1][1]];
    const rr = s.roof - s.eave, rz = w * 0.8;    // a full, round roof (quarter ellipse)
    const roofPts: [number, number][] = [];
    for (let i = 1; i <= 7; i++) {
        const a = (i / 7) * (Math.PI / 2);
        roofPts.push([i === 7 ? 0 : w - rz * (1 - Math.cos(a)), s.eave + rr * Math.sin(a)]);
    }
    const half = [...right, ...roofPts];
    const left = half.slice(0, -1).reverse().map(([z, y]) => [-z, y] as [number, number]);
    return [...half, ...left];
}

function body(g: Geo, s: BodySpec) {
    const prof = profile(s);
    const L = s.len / 2;
    // setback of the cab face for a profile point: sloped windscreen, rounded corners
    const setback = (n: Nose | undefined, z: number, y: number) => {
        if (!n) return 0;
        const zz = Math.abs(z) / s.w;
        let sb = n.round * zz * zz;
        if (y > n.screen[0]) sb += (y - n.screen[0]) * n.slope;
        if (y < n.low) sb += (n.low - y) * 0.25;
        return Math.min(sb, n.len);
    };
    const xs = new Set<number>([-L, L, ...s.xBreaks.filter((x) => x > -L && x < L)]);
    for (const [n, sign] of [[s.front, 1], [s.rear, -1]] as const) {
        if (!n) continue;
        for (const f of [0, 0.2, 0.4, 0.6, 0.8, 0.92]) xs.add(sign * (L - n.len * (1 - f)));
    }
    const X = [...xs].sort((a, b) => a - b);
    const ringX = (x: number, z: number, y: number) => Math.max(-L + setback(s.rear, z, y), Math.min(L - setback(s.front, z, y), x));
    // smooth normals per profile vertex (hard where the outline turns sharply)
    const en = prof.map((p, i) => { const q = prof[(i + 1) % prof.length]; const dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1; return [dy / l, -dz / l]; });
    // profile runs right side bottom -> roof -> left side bottom: outward normal is (dy, -dz)
    for (let j = 0; j < prof.length; j++) {
        const k = (j + 1) % prof.length;
        const p = prof[j], q = prof[k];
        const isBottom = j === prof.length - 1;
        const nE = en[j];
        const smooth = (v: number) => {
            const a = en[(v - 1 + prof.length) % prof.length], b = en[v % prof.length];
            if (isBottom || a[0] * b[0] + a[1] * b[1] < 0.8) return nE;
            const nz = a[0] + b[0], ny = a[1] + b[1], l = Math.hypot(nz, ny) || 1;
            return [nz / l, ny / l];
        };
        const nP = smooth(j), nQ = smooth(k);
        for (let i = 0; i + 1 < X.length; i++) {
            const a = [ringX(X[i], p[0], p[1]), p[1], p[0]], b = [ringX(X[i + 1], p[0], p[1]), p[1], p[0]];
            const c = [ringX(X[i + 1], q[0], q[1]), q[1], q[0]], d = [ringX(X[i], q[0], q[1]), q[1], q[0]];
            if (Math.abs(a[0] - b[0]) < 1e-4 && Math.abs(c[0] - d[0]) < 1e-4) continue;
            const mx = (a[0] + b[0] + c[0] + d[0]) / 4, my = (p[1] + q[1]) / 2, mz = (p[0] + q[0]) / 2;
            // inside a nose the surface turns forward: estimate the face from the x slope
            const slope = Math.abs((b[0] - a[0]) - (X[i + 1] - X[i]));
            const ny = (nP[1] + nQ[1]) / 2;
            const face: Face = isBottom ? 'bottom' : slope > 0.05 && (X[i + 1] - X[i]) > 0 ? 'front' : ny > 0.6 ? 'roof' : 'side';
            const col = s.paint(mx, my, mz, face);
            const na = [0, nP[1], nP[0]], nq = [0, nQ[1], nQ[0]];
            if (face === 'front') {
                g.tri(a, b, c, col); g.tri(a, c, d, col);
            } else {
                g.tri(a, b, c, col, na, na, nq); g.tri(a, c, d, col, na, nq, nq);
            }
        }
    }
    // end caps: horizontal bands between the right and left outline (so paint follows heights),
    // split at the centre line and at +-0.55 m (gangway / windscreen pillars)
    const H = (prof.length + 1) / 2;               // right half incl. the roof apex
    const cols = [1, 0.55 / s.w, 0, -0.55 / s.w, -1];
    for (const sign of [1, -1]) {
        const n = sign > 0 ? s.front : s.rear;
        const pt = (j: number, f: number) => {
            const [z0, y] = prof[j];
            const z = z0 * f;
            return [sign * (L - setback(n, z, y)), y, z];
        };
        for (let j = 0; j < H - 1; j++) {
            for (let c = 0; c + 1 < cols.length; c++) {
                const a = pt(j, cols[c]), b = pt(j + 1, cols[c]), cc = pt(j + 1, cols[c + 1]), d = pt(j, cols[c + 1]);
                const my = (a[1] + b[1]) / 2, mz = (a[2] + cc[2] + b[2] + d[2]) / 4;
                const col = s.paint(sign * L, my, mz, n ? 'front' : 'end');
                if (sign > 0) { g.tri(a, cc, b, col); g.tri(a, d, cc, col); }
                else { g.tri(a, b, cc, col); g.tri(a, cc, d, col); }
            }
        }
    }
}

// ---- liveries ----
const K = {
    skymning: hex('#2E3A5C'), falurott: hex('#C9503A'), smorgul: hex('#F2C14E'), mossa: hex('#6FA36B'),
    mockeln: hex('#6FB3D2'), glod: hex('#FFB85C'), kind: hex('#F08F86'), bjorkvit: hex('#F6EFE4'),
    ore: hex('#E4E8EE'), krosaBand: hex('#4E8A5E'), paga: hex('#7B5AA0'), glass: hex('#4A5A80'),
    inside: hex('#3A3550'), roof: hex('#C9CED8'), under: hex('#3A3F52'), dark: hex('#262B3D'),
};
const C = {
    glass: K.glass, glassDoor: K.glass, black: K.dark, under: K.under,
    roofGrey: hex('#8e9295'), white: hex('#e6e7e5'), lightGrey: hex('#cdd0d2'), midGrey: hex('#9da2a6'),
    purple: hex('#6e3a91'), pagaPurple: hex('#6a2a88'), pagaDoor: hex('#8a4aa6'), blue: hex('#1f3f6b'), lime: hex('#8fbf3a'),
    charcoal: hex('#2c2f33'), red: hex('#b8241c'), gcGreen: hex('#3d7a46'), orange: hex('#df6d1f'),
    rust: hex('#6a4a36'), lamp: hex('#f2f2e8'),
};

/** Door / window layout helpers along x. */
const inAny = (x: number, spans: [number, number][]) => spans.some(([a, b]) => x > a && x < b);

type Layout = { doors: [number, number][]; windows: [number, number][] };
function emuLayout(len: number, cab: boolean, doors: number[]): Layout {
    const L = len / 2;
    const d: [number, number][] = doors.map((c) => [c - 0.65, c + 0.65]);
    const w: [number, number][] = [];
    const start = cab ? -L + 0.8 : -L + 0.8, end = cab ? L - 3.6 : L - 0.8;
    for (let x = start; x + 1.2 < end; x += 2.35) {
        const span: [number, number] = [x + 0.12, x + 2.2];
        if (!d.some(([a, b]) => span[1] > a - 0.25 && span[0] < b + 0.25)) w.push(span);
    }
    return { doors: d, windows: w };
}
function breaksOf(l: Layout) { return [...l.doors.flat(), ...l.windows.flat(), ...l.windows.map(([a, b]) => [a + 0.1, b - 0.1]).flat()]; }

// ---- doors: openings in the body, separate sliding leaves ----
const DOOR_TOP = 2.9, DOOR_BOTTOM = 1.17, LEAF_W = 0.62;
type DoorKind = keyof typeof LIVERY;
function doorsOf(doors: number[], leaf: DoorKind, w: number) { return { doors, leaf, w }; }

/** One door leaf (half a door) for a livery, centred on its origin, facing +z. */
export function doorLeafGeometry(kind: DoorKind) {
    const live = LIVERY[kind], g = new Geo();
    const h0 = DOOR_BOTTOM, h1 = DOOR_TOP, x = LEAF_W / 2, t = 0.03;
    g.box(-x, h0, -t, x, 1.95, t, live.door);
    g.box(-x, 1.95, -t, x, 2.65, t, C.glass);
    g.box(-x, 2.65, -t, x, h1, t, live.door);
    for (const side of [-1, 1]) g.box(side > 0 ? x - 0.06 : -x, 1.95, -t - 0.005, side > 0 ? x : -x + 0.06, 2.65, t + 0.005, live.door);
    return g.geometry();
}
export const LEAF = { w: LEAF_W, y: 0 };

function emuPaint(l: Layout, live: { body: RGB; band: RGB; stripe: RGB; door: RGB; lower: RGB; roof: RGB; front: RGB }, s: { floor: number; win: [number, number]; front?: Nose; len: number }): Paint {
    return (x, y, z, face) => {
        if (face === 'bottom') return C.under;
        if (face === 'end') return y > s.floor + 0.2 && y < 3.1 && Math.abs(z) < 0.55 ? C.black : live.body;
        if (face === 'roof') return live.roof;
        if (face === 'front') {
            const n = s.front;
            if (n && y > n.screen[0] && y < n.screen[1] && Math.abs(z) < 1.35) return C.glass;
            if (y < s.floor + 0.35) return live.lower;
            return live.front;
        }
        const door = inAny(x, l.doors);
        if (door) return y > s.floor + 0.05 && y < DOOR_TOP ? K.inside : live.body;   // the leaves are drawn on top
        if (y >= s.win[0] && y <= s.win[1]) {
            const inWin = inAny(x, l.windows.map(([a, b]) => [a + 0.1, b - 0.1] as [number, number]));
            return inWin && y > s.win[0] + 0.1 && y < s.win[1] - 0.08 ? C.glass : live.band;
        }
        if (y > s.win[0] - 0.3 && y < s.win[0]) return live.stripe;
        if (y < s.floor + 0.3) return live.lower;
        return live.body;
    };
}

function pantograph(g: Geo, x0: number, roof: number) {
    const dark = C.charcoal, ins = hex('#7a4b33');
    g.box(x0 - 0.9, roof, -0.7, x0 + 0.9, roof + 0.12, 0.7, dark);            // base frame
    for (const z of [-0.6, 0.6]) g.box(x0 - 0.12, roof - 0.02, z - 0.08, x0 + 0.12, roof + 0.32, z + 0.08, ins); // insulators
    const knee = [x0 - 1.15, 4.95, 0], head = [x0 + 0.1, 5.47, 0];
    g.beam([x0 + 0.7, roof + 0.2, -0.35], knee, 0.04, dark);
    g.beam([x0 + 0.7, roof + 0.2, 0.35], knee, 0.04, dark);
    g.beam(knee, [head[0], head[1], -0.25], 0.03, dark);
    g.beam(knee, [head[0], head[1], 0.25], 0.03, dark);
    g.box(head[0] - 0.12, head[1], -0.8, head[0] + 0.12, head[1] + 0.05, 0.8, dark);   // collector head
    g.beam([head[0], head[1] + 0.02, 0.8], [head[0], head[1] - 0.2, 1.0], 0.02, dark);    // horns
    g.beam([head[0], head[1] + 0.02, -0.8], [head[0], head[1] - 0.2, -1.0], 0.02, dark);
}

function roofKit(g: Geo, len: number, roof: number, col: RGB) {
    for (const x of [-len / 4, len / 4]) g.box(x - 1.4, roof - 0.05, -0.75, x + 1.4, roof + 0.32, 0.75, col);   // HVAC units
}

function underframe(g: Geo, len: number, floor: number, bogie: number) {
    // equipment boxes between the bogies, couplers
    const a = -bogie + 1.9, b = bogie - 1.9;
    if (b > a) g.box(a, floor - 0.55, -1.2, b, floor, 1.2, C.under);
    for (const s of [1, -1]) g.box(s * len / 2 - (s > 0 ? 0.6 : -0.6), 0.85, -0.18, s * len / 2, 1.05, 0.18, C.black);
}

// ---- car types ----
const EMU_FLOOR = 1.12, EMU_ROOF = 4.12, EMU_W = 1.6;
const emuNose: Nose = { len: 3.4, slope: 1.15, round: 1.7, low: 1.6, screen: [2.0, 3.0] };

export type Livery = { body: RGB; band: RGB; stripe: RGB; door: RGB; lower: RGB; roof: RGB; front: RGB };
export const LIVERY: Record<'x31' | 'paga' | 'krosa' | 'x2k', Livery> = {
    x31: { body: K.ore, band: K.skymning, stripe: K.mockeln, door: K.ore, lower: K.skymning, roof: K.roof, front: K.ore },
    krosa: { body: K.bjorkvit, band: K.krosaBand, stripe: K.falurott, door: K.falurott, lower: K.krosaBand, roof: K.roof, front: K.bjorkvit },
    paga: { body: K.bjorkvit, band: K.paga, stripe: K.smorgul, door: K.paga, lower: K.paga, roof: K.roof, front: K.bjorkvit },
    x2k: { body: K.skymning, band: hex('#232C47'), stripe: K.smorgul, door: K.smorgul, lower: K.smorgul, roof: hex('#5A6688'), front: K.skymning },
};

function emuCar(kind: 'x31' | 'paga' | 'krosa', cab: boolean, panto: boolean) {
    const len = kind === 'x31' ? (cab ? 26.4 : 25.5) : (cab ? 25.0 : 24.4);
    const L = len / 2;
    const doors = cab ? [-L + 3.2, L - 6.6] : [-L + 3.2, L - 3.2];
    const lay = emuLayout(len, cab, doors);
    const live = LIVERY[kind];
    const front = cab ? emuNose : undefined;
    const spec: BodySpec = {
        len, w: EMU_W, floor: EMU_FLOOR, roof: EMU_ROOF, eave: 3.0, bands: [1.17, 1.42, 1.72, 1.78, 1.88, 2.64, 2.72, 2.9],
        xBreaks: breaksOf(lay), front,
        paint: emuPaint(lay, live, { floor: EMU_FLOOR, win: [1.78, 2.72], front, len }),
    };
    const g = new Geo();
    body(g, spec);
    const bogie = L - 3.6;
    underframe(g, len, EMU_FLOOR, bogie);
    roofKit(g, len, EMU_ROOF, live.roof);
    if (panto) pantograph(g, 2.5, EMU_ROOF);
    return { g, info: { len, bogie, cabFront: cab, lamps: cab ? [{ y: 1.55, z: 0.8, x: L - 0.35 }, { y: 1.55, z: -0.8, x: L - 0.35 }, { y: 3.2, z: 0, x: L - 1.3 }] : [], ...doorsOf(doors, kind, EMU_W) } as CarInfo };
}

function x2kCar(type: 'power' | 'coach' | 'dvt') {
    const len = type === 'power' ? 17.3 : 24.4;
    const L = len / 2;
    const floor = 1.18, roof = 4.0;
    const nose: Nose | undefined = type === 'power' ? { len: 4.4, slope: 1.6, round: 1.9, low: 1.7, screen: [2.15, 2.9] }
        : type === 'dvt' ? { len: 2.0, slope: 0.7, round: 1.0, low: 1.5, screen: [2.1, 2.85] } : undefined;
    const doors = type === 'power' ? [] : type === 'dvt' ? [-L + 1.6] : [-L + 1.6, L - 1.6];
    const lay = type === 'power' ? { doors: [] as [number, number][], windows: [[L - 6.5, L - 5.6]] as [number, number][] } : emuLayout(len, type === 'dvt', doors);
    const live = LIVERY.x2k;
    const paint: Paint = (x, y, z, face) => {
        if (face === 'bottom') return C.under;
        if (face === 'roof') return live.roof;
        if (face === 'end') return y > floor + 0.2 && y < 3.0 && Math.abs(z) < 0.5 ? C.black : live.body;
        if (face === 'front') {
            if (nose && y > nose.screen[0] && y < nose.screen[1] && Math.abs(z) < 1.3) return C.glass;
            return y < 1.75 ? live.lower : live.front;
        }
        if (inAny(x, lay.doors)) return y > DOOR_BOTTOM && y < DOOR_TOP ? K.inside : live.body;
        if (y > 1.8 && y < 2.65) {
            const inWin = inAny(x, lay.windows.map(([a, b]) => [a + 0.1, b - 0.1] as [number, number]));
            return inWin && y > 1.9 && y < 2.57 ? C.glass : live.band;
        }
        if (y > 1.5 && y < 1.75) return live.stripe;
        return live.body;
    };
    const spec: BodySpec = { len, w: 1.55, floor, roof, eave: 2.95, bands: [1.17, 1.5, 1.75, 1.8, 1.9, 2.57, 2.65, 2.9], xBreaks: breaksOf(lay), front: nose, paint };
    const g = new Geo();
    body(g, spec);
    const bogie = type === 'power' ? L - 3.4 : L - 2.7;
    underframe(g, len, floor, bogie);
    if (type === 'power') { pantograph(g, -2.5, roof); g.box(-6, roof - 0.05, -0.6, -3.8, roof + 0.25, 0.6, live.roof); }
    else roofKit(g, len, roof, live.roof);
    const lamps = nose ? [{ y: 1.5, z: 0.8, x: L - (type === 'power' ? 1.1 : 0.4) }, { y: 1.5, z: -0.8, x: L - (type === 'power' ? 1.1 : 0.4) }, { y: 3.3, z: 0, x: L - (type === 'power' ? 3.0 : 1.0) }] : [];
    return { g, info: { len, bogie, cabFront: !!nose, lamps, ...(type === 'power' ? {} : doorsOf(doors, 'x2k', 1.55)) } as CarInfo };
}

function loco(livery: 'gc' | 'traxx') {
    const len = 18.9, L = len / 2, floor = 1.2, roof = 3.95;
    const nose: Nose = { len: 1.6, slope: 0.45, round: 1.0, low: 1.5, screen: [2.35, 3.1] };
    const body1 = K.falurott;
    const accent = livery === 'gc' ? K.bjorkvit : K.smorgul;
    const paint: Paint = (x, y, z, face) => {
        if (face === 'bottom') return C.under;
        if (face === 'roof') return hex('#8A93A8');
        if (face === 'front' || face === 'end') {
            if (y > nose.screen[0] && y < nose.screen[1] && Math.abs(z) < 1.25) return C.glass;
            return y < 1.9 ? accent : body1;
        }
        // cab side windows / doors near each end, grilles in the middle
        const ax = Math.abs(x);
        if (ax > L - 3.0 && ax < L - 1.9 && y > 2.35 && y < 3.0) return C.glass;
        if (ax > L - 3.1 && ax < L - 2.3 && y > 1.3 && y < 2.3) return C.black;
        if (ax < L - 3.6 && y > 2.4 && y < 3.05 && Math.floor((x + 20) / 0.9) % 2 === 0) return hex('#A84432');
        if (y > 1.5 && y < 1.8) return accent;
        return body1;
    };
    const g = new Geo();
    body(g, { len, w: 1.5, floor, roof, eave: 3.3, bands: [1.3, 1.5, 1.8, 2.35, 2.4, 3.0, 3.05], xBreaks: [-L + 1.9, -L + 2.3, -L + 3.0, -L + 3.1, -L + 3.6, L - 1.9, L - 2.3, L - 3.0, L - 3.1, L - 3.6, ...Array.from({ length: 13 }, (_, i) => -L + 3.6 + i * 0.9)], front: nose, rear: nose, paint });
    underframe(g, len, floor, L - 4.6);
    pantograph(g, 4.2, roof);
    g.box(-2.5, roof - 0.05, -0.7, 2.5, roof + 0.3, 0.7, hex('#8A93A8'));
    const lamps = [{ y: 1.6, z: 0.85, x: L - 0.35 }, { y: 1.6, z: -0.85, x: L - 0.35 }, { y: 3.35, z: 0, x: L - 0.9 }];
    return { g, info: { len, bogie: L - 4.6, cabFront: true, lamps } as CarInfo };
}

function wagon(type: 'container' | 'container2' | 'van' | 'tank' | 'timber') {
    const g = new Geo();
    const len = type === 'tank' ? 15.6 : type === 'van' ? 23.0 : type === 'timber' ? 19.6 : 19.7;
    const L = len / 2;
    const deck = 1.2;
    // frame + buffers
    g.box(-L + 0.4, deck - 0.4, -1.3, L - 0.4, deck, 1.3, C.under);
    for (const s of [1, -1]) for (const z of [-0.88, 0.88]) g.cyl('x', s * (L - 0.25), 1.06, z, 0.17, 0.25, 8, C.black);
    if (type === 'container' || type === 'container2') {
        const cols = type === 'container' ? [K.mockeln, K.falurott, K.smorgul] : [K.mossa, K.bjorkvit, K.kind];
        const n = 3;
        for (let i = 0; i < n; i++) {
            const x0 = -L + 0.6 + i * ((len - 1.2) / n), x1 = x0 + (len - 1.2) / n - 0.25;
            g.box(x0, deck, -1.22, x1, deck + 2.59, 1.22, cols[i % cols.length]);
            for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.6) g.box(x, deck + 0.1, 1.22, x + 0.08, deck + 2.5, 1.25, cols[i % cols.length].map((c) => c * 0.7) as RGB);
            for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.6) g.box(x, deck + 0.1, -1.25, x + 0.08, deck + 2.5, -1.22, cols[i % cols.length].map((c) => c * 0.7) as RGB);
        }
    } else if (type === 'van') {
        const steel = hex('#7d8a96'), dark = hex('#56616b');
        g.box(-L + 0.5, deck, -1.45, L - 0.5, deck + 2.6, 1.45, steel);
        for (let x = -L + 0.5; x < L - 0.5; x += 2.75) { g.box(x, deck + 0.05, 1.45, x + 0.07, deck + 2.55, 1.48, dark); g.box(x, deck + 0.05, -1.48, x + 0.07, deck + 2.55, -1.45, dark); }
        g.cyl('x', 0, deck + 2.6, 0, 1.45, L - 0.5, 12, hex('#9aa5ae'));  // curved roof (squashed below by the box)
    } else if (type === 'tank') {
        const tank = hex('#3a3b3d');
        g.cyl('x', 0, deck + 1.45, 0, 1.4, L - 0.6, 16, tank, hex('#303133'));
        g.box(-0.6, deck + 2.8, -0.6, 0.6, deck + 3.05, 0.6, tank);
        g.box(-L + 0.6, deck + 0.0, 1.38, L - 0.6, deck + 0.12, 1.45, hex('#c9a227'));
        g.box(-L + 0.6, deck + 0.0, -1.45, L - 0.6, deck + 0.12, -1.38, hex('#c9a227'));
    } else {
        const wood = hex('#8a6a45'), cut = hex('#c9a77a'), stake = hex('#3c3f42');
        for (let i = 0; i < 2; i++) {
            const x0 = -L + 0.8 + i * (L - 0.4), x1 = x0 + L - 1.2;
            g.box(x0, deck, -1.2, x1, deck + 2.2, 1.2, wood);
            g.box(x1, deck, -1.2, x1 + 0.02, deck + 2.2, 1.2, cut);
            g.box(x0 - 0.02, deck, -1.2, x0, deck + 2.2, 1.2, cut);
        }
        for (let x = -L + 0.6; x < L - 0.4; x += 2.3) { g.box(x, deck, 1.25, x + 0.12, deck + 2.6, 1.35, stake); g.box(x, deck, -1.35, x + 0.12, deck + 2.6, -1.25, stake); }
    }
    return { g, info: { len, bogie: L - 2.0, cabFront: false, lamps: [] } as CarInfo };
}

// ---- bogies and wheelsets (shared) ----
export const WHEEL_R = 0.43;
export const AXLE_HALF = 1.3;  // half wheelbase of a bogie

export function bogieGeometry() {
    const g = new Geo();
    const d = hex('#2b2c2d'), s = hex('#4a4b4c');
    for (const z of [-1.0, 1.0]) g.box(-1.6, 0.45, z - 0.07, 1.6, 0.78, z + 0.07, d);       // side frames
    g.box(-0.25, 0.5, -1.0, 0.25, 0.85, 1.0, d);                                               // transom
    for (const z of [-1.0, 1.0]) for (const x of [-AXLE_HALF, AXLE_HALF]) g.cyl('z', x, WHEEL_R, z * 1.01, 0.16, 0.09, 8, s); // axle boxes
    for (const z of [-0.95, 0.95]) g.cyl('z', 0, 0.95, z, 0.14, 0.12, 8, s);                   // secondary springs
    return g.geometry();
}

export function wheelsetGeometry() {
    const g = new Geo();
    const steel = hex('#4b4642'), tread = hex('#8d8a85'), disc = hex('#6c6964');
    for (const z of [-0.7535, 0.7535]) {
        g.cyl('z', 0, 0, z, WHEEL_R, 0.065, 14, steel, steel);
        g.cyl('z', 0, 0, z + Math.sign(z) * 0.07, WHEEL_R - 0.12, 0.012, 10, disc, disc);
        // a mark so the rotation is visible
        g.box(WHEEL_R * 0.35, -0.04, z + Math.sign(z) * 0.08 - 0.01, WHEEL_R * 0.7, 0.04, z + Math.sign(z) * 0.08 + 0.01, tread);
    }
    g.cyl('z', 0, 0, 0, 0.085, 0.75, 8, steel);
    return g.geometry();
}

/** Lamp: a small bright box (headlight or tail light). */
export function lampGeometry() {
    const g = new Geo();
    g.box(-0.03, -0.09, -0.09, 0.03, 0.09, 0.09, C.lamp);
    return g.geometry();
}

const conv = (m: { g: Geo; info: CarInfo }): CarModel => {
    const b = new CarBuilder(), { P, N, C } = m.g, v = (i: number): V3 => [P[i]!, P[i + 1]!, P[i + 2]!];
    for (let i = 0; i < P.length; i += 9) b.tri(v(i), v(i + 3), v(i + 6), { ...surface('#000'), c: new Color(C[i], C[i + 1], C[i + 2]) }, [N[i]!, N[i + 1]!, N[i + 2]!]);
    bogie(b, m.info.bogie, false); bogie(b, -m.info.bogie, true);
    return { geo: b.geometry(), len: m.info.len, front: m.info.bogie, rear: -m.info.bogie, cab: m.info.cabFront, doors: [], width: 1.6, box: { x0: -m.info.len / 2, x1: m.info.len / 2, y0: 0.2, y1: 4 } };
};
export const old = {
    krosaEnd: () => conv(emuCar('krosa', true, false)), krosaEndP: () => conv(emuCar('krosa', true, true)),
    x2kPower: () => conv(x2kCar('power')), x2kCoach: () => conv(x2kCar('coach')), x2kDvt: () => conv(x2kCar('dvt')),
    locoGC: () => conv(loco('gc')), locoTraxx: () => conv(loco('traxx')),
    wagonContainer: () => conv(wagon('container')), wagonContainer2: () => conv(wagon('container2')),
};
