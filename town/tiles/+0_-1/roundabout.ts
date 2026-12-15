// The roundabout where Hallandsvägen meets the Esplanaden streets: its nine flagpoles, the black
// stands with an arrow, the signs on their striped posts, the bollards and what is painted on the
// asphalt. The asphalt, the cobbled islands and the lamps are the pipeline's (area-fixes.ts). See refs.md.
import { Color, Group, Mesh } from 'three';
import { LocalFrame, cylinder, frameBox, lathe, spot, type GenTile, type V3, type Yard } from '@elmhood/town-kit';
import { SurfaceBuilder, tint } from '../../../apps/client/src/world/ground/builder.ts';
import { markingMaterial } from '../../../apps/client/src/world/ground/materials.ts';
import { SURF } from '../../../apps/client/src/world/ground/surf.ts';
import { buildSigns, type Sign } from '../../../apps/client/src/world/props/signs.ts';
import { flags, type Hoist } from './flags.ts';

type P2 = [number, number];
type HeightAt = (x: number, z: number) => number;

/** The middle of the roundabout, its outer kerb's radius, and the ring the flagpoles stand in. */
const C: P2 = [181.05, 143.4], OUTER = 18.2, POLES = 5.45;
const WHITE = new Color('#f1f0ec'), GOLD = new Color('#c79a3c'), BLACK = new Color('#1b1c1e'), BLUE = new Color('#1457a8');
const PAINT = tint('#ecebe4');

const round = (r: number, a: number): P2 => [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r];
const deg = (d: number) => (d * Math.PI) / 180;

/** Built in parts, a yield between them (world/steps.ts); what it made is freed if it is stopped half way. */
export function* roundabout(b: Yard, heightAt: HeightAt, tile: GenTile): Generator<void, { object: Group; dispose(): void }> {
    const object = new Group(), trash: { dispose(): void }[] = [];
    object.name = 'roundabout';
    let whole = false;
    try {

        const cloth = flags(poles(b));
        if (cloth) { object.add(cloth.object); trash.push(cloth); }

        // an arrow to the right before each way in
        for (const a of [-7, 80, 180, 260]) arrowStand(b, ...round(8.9, deg(a)), deg(a));

        yield;
        const posts = signs();
        const made = buildSigns({ ...tile, props: [] }, posts);
        if (made) {
            object.add(...made.objects);
            trash.push(made);
            for (const p of made.posts) frameBox(b.solid, new LocalFrame(p.x, p.z, 0, p.y), -0.05, 0.05, -0.05, 0.05, -0.2, p.h, BLACK);
        }
        yield;
        for (const s of posts) stripes(b, ...s.p, 's' in s && s.s[0] === 'keepright' ? 0.7 : 1.9);
        for (const p of GENERATED) stripes(b, ...p, 1.9);

        for (const p of BOLLARDS) bollard(b, ...p);

        yield;
        const geo = paint(heightAt, tile).geometry();
        if (geo) {
            const m = new Mesh(geo, markingMaterial);
            m.receiveShadow = true;
            object.add(m);
            trash.push(geo);
        }
        whole = true;
        return { object, dispose: () => trash.forEach((d) => d.dispose()) };
    } finally {
        if (!whole) trash.forEach((d) => d.dispose());
    }
}

// ---- the island

/** Nine white poles 10 m tall with a gilt ball on top, in a ring; where their flags are tied. */
function poles(b: Yard): Hoist[] {
    return Array.from({ length: 9 }, (_, i) => {
        const [x, z] = round(POLES, deg(2.7 + i * 40)), f = spot(b, x, z, 0);
        lathe(b.m, f, 0, 0, [[0.16, -0.05], [0.16, 0.04], [0.085, 0.05], [0.08, 2], [0.045, 10]], WHITE, 8);
        lathe(b.m, f, 0, 0, [[0.03, 10], [0.11, 10.07], [0.12, 10.14], [0.08, 10.22], [0.005, 10.26]], GOLD, 8);
        frameBox(b.solid, f, -0.09, 0.09, -0.09, 0.09, -0.3, 3, WHITE);
        return { x, y: f.base + 9.75, z };
    });
}

/** A black hoop with a blue disc, its white arrow pointing right, that faces along `face` (radians from east towards south). */
function arrowStand(b: Yard, x: number, z: number, face: number) {
    const f = spot(b, x, z, face - Math.PI / 2), m = b.m, R = 0.52, TOP = 1.66, LOW = 1.12, n = 12;   // u is to the reader's right
    const out = f.N(0, 1, 0), back = f.N(0, -1, 0);
    const rim = (i: number): P2 => [Math.cos((i / n) * Math.PI) * R, TOP + Math.sin((i / n) * Math.PI) * R];
    for (const s of [-1, 1]) frameBox(m, f, s * R - 0.045, s * R + 0.045, -0.05, 0.05, -0.2, TOP, BLACK);
    frameBox(m, f, -R, R, -0.03, 0.03, LOW, TOP, BLACK);
    for (let i = 0; i < n; i++) {
        const [u0, y0] = rim(i), [u1, y1] = rim(i + 1), k = 1.09, K = (u: number, y: number): P2 => [u * k, TOP + (y - TOP) * k];
        for (const [v, d] of [[0.03, out], [-0.03, back]] as [number, V3][]) m.tri(f.P(0, v, TOP), f.P(u0, v, y0), f.P(u1, v, y1), BLACK, d);
        const [a0, e0] = K(u0, y0), [a1, e1] = K(u1, y1);
        m.quad(f.P(a0, -0.05, e0), f.P(a1, -0.05, e1), f.P(a1, 0.05, e1), f.P(a0, 0.05, e0), BLACK, f.N(u0 + u1, 0, y0 + y1 - 2 * TOP));
        for (const [v, d] of [[0.05, out], [-0.05, back]] as [number, V3][]) m.quad(f.P(u0 * 0.9, v, TOP + (y0 - TOP) * 0.9), f.P(u1 * 0.9, v, TOP + (y1 - TOP) * 0.9), f.P(a1, v, e1), f.P(a0, v, e0), BLACK, d);
    }
    const disc = (r: number, v: number, col: Color) => {
        for (let i = 0; i < 24; i++) {
            const t = (i / 24) * Math.PI * 2, t1 = ((i + 1) / 24) * Math.PI * 2;
            m.tri(f.P(0, v, TOP), f.P(Math.cos(t) * r, v, TOP + Math.sin(t) * r), f.P(Math.cos(t1) * r, v, TOP + Math.sin(t1) * r), col, out);
        }
    };
    disc(0.42, 0.055, WHITE); disc(0.39, 0.06, BLUE);
    const stroke = (u0: number, y0: number, u1: number, y1: number, hw: number) => {
        const L = Math.hypot(u1 - u0, y1 - y0), du = (-(y1 - y0) / L) * hw, dy = ((u1 - u0) / L) * hw, P = (u: number, y: number) => f.P(u, 0.068, TOP + y);
        m.quad(P(u0 - du, y0 - dy), P(u1 - du, y1 - dy), P(u1 + du, y1 + dy), P(u0 + du, y0 + dy), WHITE, out);
    };
    stroke(-0.26, 0, 0.2, 0, 0.04);
    for (const s of [-1, 1]) stroke(0.08, s * 0.17, 0.26, -s * 0.02, 0.042);
    frameBox(b.solid, f, -R, R, -0.06, 0.06, -0.2, TOP + R, BLACK);
}

// ---- the signs

/** The pipeline's own give-way signs at the four ways in. */
const GENERATED: P2[] = [[202.25, 138.71], [156.95, 145.08], [176.95, 121.2], [186, 168.45]];

/** A sign's yaw for a driver coming along (dx, dz). */
const against = (dx: number, dz: number) => Math.atan2(-dx, -dz);

function signs(): Sign[] {
    const out: Sign[] = [];
    const put = (s: string[], a: number, ...at: P2[]) => { for (const p of at) out.push({ p, a, s }); };
    // give way, on the left of each way in too
    put(['yield', 'roundabout'], 1.108, [200.1, 142.9]);
    put(['yield', 'roundabout'], -1.98, [159, 137.5], [158.2, 154.1]);
    put(['yield', 'roundabout'], 2.747, [181, 123.6]);
    put(['yield', 'roundabout'], -0.429, [182.9, 164.2]);
    // keep right, on each island's nose towards the ring
    put(['keepright'], -Math.PI / 2, [199.3, 147.6]);
    put(['keepright'], 0.1, [187.4, 125.6]);
    put(['keepright'], Math.PI - 0.1, [172, 160.2]);
    put(['keepright'], Math.PI / 2, [164.2, 134.4]);
    // the zebra crossings: one sign on each side of each lane
    put(['crossing'], against(-1, -0.4), [206.6, 140.4], [205.5, 145.2]);
    put(['crossing'], against(1, 0), [205.5, 148.3], [206, 153.5]);
    put(['crossing'], against(-0.35, 1), [177.1, 117.6], [182.9, 119.1]);
    put(['crossing'], against(-0.05, -1), [188.2, 119.9], [193.4, 119.4]);
    put(['crossing'], against(0.45, -0.9), [183.1, 174.6], [177.1, 175.5]);
    put(['crossing'], against(0.05, 1), [172.2, 170.8], [166.9, 173.4]);
    put(['crossing'], against(0.9, 0.35), [154.4, 135.4], [157, 146.3], [152.2, 151.2]);
    put(['crossing'], against(-1, 0), [158.7, 134.2], [156.8, 125.4]);
    return out;
}

/** The blue and white bands of a post that stands in the traffic. */
function stripes(b: Yard, x: number, z: number, h: number) {
    const f = spot(b, x, z, 0);
    for (let i = 0; i * 0.26 < h; i++) cylinder(b.m, f, 0, 0, 0.05, i * 0.26 - 0.1, (i + 1) * 0.26 - 0.1, 0, Math.PI * 2, i % 2 ? WHITE : BLUE, 8);
}

// ---- the crossings' ends

const BOLLARDS: P2[] = [
    [205.6, 146.2], [205.6, 147.6], [209.4, 146.7], [209.4, 148], [184.6, 119.4], [186.6, 119.7], [184.9, 115.4], [186.9, 115.7],
    [173.8, 171], [177, 171.3], [173.4, 175], [175.6, 175.2], [158.4, 136.6], [158.6, 135.3], [154.6, 134.4],
];

/** A black bollard with a white band. */
function bollard(b: Yard, x: number, z: number) {
    const f = spot(b, x, z, 0);
    lathe(b.m, f, 0, 0, [[0.075, -0.1], [0.075, 0.98], [0.05, 1.04], [0.005, 1.06]], BLACK, 8);
    cylinder(b.m, f, 0, 0, 0.08, 0.76, 0.88, 0, Math.PI * 2, WHITE, 8);
    frameBox(b.solid, f, -0.07, 0.07, -0.07, 0.07, -0.2, 1.05, BLACK);
}

// ---- the paint

/** Ray casting: is (x, z) inside the ring? */
function inside(ring: readonly (readonly [number, number])[], x: number, z: number) {
    let on = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[j];
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) on = !on;
    }
    return on;
}

/** A zebra crossing over one lane: its middle, the way the traffic goes, and the lane's width. */
const ZEBRAS: { at: P2; along: P2; w: number }[] = [
    { at: [207.5, 143.4], along: [-1, -0.2], w: 3.7 }, { at: [207.5, 150.7], along: [1, 0], w: 3.4 },
    { at: [180.8, 117.2], along: [-0.17, 0.98], w: 3 }, { at: [190.3, 118.2], along: [-0.17, 0.98], w: 3.7 },
    { at: [170, 172.6], along: [0.1, 1], w: 3.4 }, { at: [180, 173.6], along: [0.1, 1], w: 3.8 },
    { at: [156.6, 130.1], along: [1, 0], w: 6.4 }, { at: [156.2, 140.5], along: [0.98, 0.18], w: 6 }, { at: [154.6, 148.4], along: [0.86, 0.5], w: 3.8 },
];

/** From an outer island's tip to where its painted tail ends. */
const TAILS: [P2, P2, P2][] = [
    [[213.2, 147.3], [213.2, 148.2], [221, 147.55]], [[187.1, 103.5], [188, 103.5], [187.7, 96]],
    [[172.9, 187], [174, 187], [173.7, 194]], [[147.5, 133.3], [147.5, 134.2], [140.5, 131.6]],
];

function paint(heightAt: HeightAt, tile: GenTile): SurfaceBuilder {
    const b = new SurfaceBuilder();
    const at = (x: number, z: number) => b.v(x, heightAt(x, z) + 0.066, z, 0, 1, 0, PAINT, x, z, SURF.paint, 0.8);
    const quad = (p: P2, q: P2, r: P2, s: P2) => { const v = [p, q, r, s].map((c) => at(...c)); b.triUp(v[0], v[1], v[2]); b.triUp(v[0], v[2], v[3]); };
    /** A line from p to q, in pieces short enough to follow the ground. */
    const line = (p: P2, q: P2, w: number) => {
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (L < 0.05) return;
        const n = Math.ceil(L), nx = (-(q[1] - p[1]) / L) * (w / 2), nz = ((q[0] - p[0]) / L) * (w / 2);
        const on = (t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        for (let i = 0; i < n; i++) {
            const c = on(i / n), d = on((i + 1) / n);
            quad([c[0] + nx, c[1] + nz], [d[0] + nx, d[1] + nz], [d[0] - nx, d[1] - nz], [c[0] - nx, c[1] - nz]);
        }
    };

    for (const { at: [x, z], along: [ax, az], w } of ZEBRAS) {
        const L = Math.hypot(ax, az), d: P2 = [ax / L, az / L], n = Math.max(1, Math.floor((w + 0.5) / 1));
        for (let i = 0; i < n; i++) {
            const s = i - (n - 1) / 2, cx = x - d[1] * s, cz = z + d[0] * s;
            line([cx - d[0] * 1.5, cz - d[1] * 1.5], [cx + d[0] * 1.5, cz + d[1] * 1.5], 0.5);
        }
    }

    // a white line round each island, but not across a crossing
    const part = (name: string) => tile.areas.filter((a) => a.id.startsWith(`fix:roundabout-${name}`));
    const islands = part('island-').filter((a) => !/middle|corner/.test(a.id)).map((a) => a.ring);
    const asphalt = part('').filter((a) => a.kind !== 'paved').map((a) => a.ring);
    for (const ring of islands) {
        const n = ring.length, area = ring.reduce((s, [x, z], i) => { const [p, q] = ring[(i + 1) % n]; return s + x * q - p * z; }, 0), turn = area > 0 ? 1 : -1;
        /** The ring's edge i, 0.28 m out: a point on it and its direction. */
        const edge = (i: number) => {
            const [ax, az] = ring[(i + n) % n], [bx, bz] = ring[(i + 1 + n) % n], L = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / L, dz = (bz - az) / L;
            return { x: ax + dz * 0.28 * turn, z: az - dx * 0.28 * turn, dx, dz, mid: [(ax + bx) / 2 + dz * turn * 2, (az + bz) / 2 - dx * turn * 2] as P2, tip: [(ax + bx) / 2 + dz * turn * 4, (az + bz) / 2 - dx * turn * 4] as P2 };
        };
        const corner = (i: number): P2 => {   // where the lines along edges i - 1 and i meet
            const e = edge(i - 1), f = edge(i), x = e.dx * f.dz - e.dz * f.dx;
            if (Math.abs(x) < 0.05) return [f.x, f.z];
            const t = Math.max(-40, Math.min(40, ((f.x - e.x) * f.dz - (f.z - e.z) * f.dx) / x));
            return [e.x + e.dx * t, e.z + e.dz * t];
        };
        for (let i = 0; i < n; i++) {
            const e = edge(i);
            if (islands.some((r) => r !== ring && (inside(r, ...e.mid) || inside(r, ...e.tip)))) continue;
            line(corner(i), corner(i + 1), 0.12);
        }
    }
    for (const [p, q, tip] of TAILS) { line(p, tip, 0.12); line(q, tip, 0.12); }

    // the broken line along the ring, across the ways in and out
    const on = (p: P2) => asphalt.some((r) => inside(r, ...p)) && !islands.some((r) => inside(r, ...p));
    for (let a = 0; a < 360; a += 5) {
        const p = round(OUTER - 0.1, deg(a)), q = round(OUTER - 0.1, deg(a + 2.4));
        if ([p, q].every(() => on(round(OUTER + 1.6, deg(a))) && on(round(OUTER + 1.6, deg(a + 2.4))))) line(p, q, 0.2);
    }
    return b;
}
