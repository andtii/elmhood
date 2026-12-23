// The jump plane as drawn (its frame: plan.ts): a high wing on struts, one propeller, fixed wheels, a cabin one looks into and out of, a
// sliding door. Made up: white and yellow, no make, name or registration.
import { BufferGeometry, CircleGeometry, Color } from 'three';
import { bar, frameBox, MeshBuilder } from '@elmhood/town-kit';
import { BELLY, DOOR, OUT, ROOF, ROOM, SEATS } from './plan.ts';

type V3 = [number, number, number];
const F = { P: (u: number, v: number, y: number): V3 => [u, y, v], N: (u: number, v: number, y: number): V3 => [u, y, v] };
const WHITE = new Color('#eff0ea'), YELLOW = new Color('#eab52e'), BLUE = new Color('#2f4f74'), GREY = new Color('#8f969b'), DARK = new Color('#2b2e31'), LINING = new Color('#c9cbc6'), FLOORING = new Color('#5c6166'), SEAT = new Color('#3c5a80'), PANE = new Color('#33424e');
const { floor, ceil, wall, front, rear } = ROOM, D0 = DOOR.z - DOOR.w / 2, D1 = DOOR.z + DOOR.w / 2;
/** The windows' band, and the panes along the sides (z from, to). */
const W0 = 1.78, W1 = 2.42, PANES: readonly (readonly [number, number])[] = [[-1.7, -0.95], [-0.8, -0.05], [0.1, 0.62]];
const RIGHT: readonly (readonly [number, number])[] = [...PANES, [0.85, 1.5], [1.65, 2.3]];
/** The propeller's middle, and how long a blade is. */
export const PROP = { y: 1.78, z: -4.55, r: 1.35 };
export const LAMPS: readonly (readonly [number, number, number, string])[] = [[-7.05, 3.25, -0.5, '#ff3b30'], [7.05, 3.25, -0.5, '#37d067'], [0, 4.62, 7.0, '#ffffff']];

const box = (m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) => frameBox(m, F, x0, x1, z0, z1, y0, y1, c);
/** A hull between cross sections with cut corners: [z, half width, bottom, top]; the upper part in one colour, a band, the belly in another. */
function hull(m: MeshBuilder, at: readonly (readonly [number, number, number, number])[]) {
    const ring = ([z, w, b, t]: readonly [number, number, number, number]): V3[] => { const k = Math.min(0.22, w * 0.4, (t - b) * 0.25); return [[-w, b + k, z], [-w, t - k, z], [-w + k, t, z], [w - k, t, z], [w, t - k, z], [w, b + k, z], [w - k, b, z], [-w + k, b, z]]; };
    const out: V3[] = [[-1, 0, 0], [-0.7, 0.7, 0], [0, 1, 0], [0.7, 0.7, 0], [1, 0, 0], [0.7, -0.7, 0], [0, -1, 0], [-0.7, -0.7, 0]];
    for (let i = 1; i < at.length; i++) {
        const a = ring(at[i - 1]!), b = ring(at[i]!);
        for (let k = 0; k < 8; k++) m.quad(a[k]!, b[k]!, b[(k + 1) % 8]!, a[(k + 1) % 8]!, k === 6 || k === 5 || k === 7 ? YELLOW : WHITE, out[k]!);
    }
    for (const [e, n] of [[at[0]!, -1], [at[at.length - 1]!, 1]] as const) { const r = ring(e); for (let k = 1; k < 7; k++) m.tri(r[0]!, r[k]!, r[k + 1]!, WHITE, [0, 0, n]); }
}
/** A wheel in its fairing, on its leg. */
function wheel(m: MeshBuilder, x: number, z: number, r: number, from: V3) {
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2, p = (t: number, dx: number): V3 => [x + dx, r + Math.cos(t) * r, z + Math.sin(t) * r], n: V3 = [0, Math.cos((a + b) / 2), Math.sin((a + b) / 2)];
        m.quad(p(a, -0.1), p(b, -0.1), p(b, 0.1), p(a, 0.1), DARK, n);
        for (const s of [-1, 1]) m.tri([x + s * 0.1, r, z], p(a, s * 0.1), p(b, s * 0.1), i % 5 ? DARK : GREY, [s, 0, 0]);
    }
    bar(m, from, [x, r, z], 0.05, GREY, 5);
}
/** One side of the cabin: below its windows, over them, the posts between; the lining on its inside. `hole`: the doorway. */
function side(m: MeshBuilder, s: 1 | -1, panes: readonly (readonly [number, number])[], hole: boolean) {
    const Z0 = -2.5, Z1 = 2.6;
    const sheet = (z0: number, z1: number, y0: number, y1: number, c: Color) => {
        m.quad([s * OUT, y0, z0], [s * OUT, y0, z1], [s * OUT, y1, z1], [s * OUT, y1, z0], c, [s, 0, 0]);
        const a = Math.max(z0, front), b = Math.min(z1, rear), lo = Math.max(y0, floor), hi = Math.min(y1, ceil);
        if (b > a && hi > lo) m.quad([s * wall, lo, a], [s * wall, lo, b], [s * wall, hi, b], [s * wall, hi, a], LINING, [-s, 0, 0]);
    };
    const parts: [number, number][] = hole ? [[Z0, D0], [D1, Z1]] : [[Z0, Z1]];
    for (const [a, b] of parts) { sheet(a, b, 1.0, 1.42, WHITE); sheet(a, b, 1.42, 1.56, YELLOW); sheet(a, b, 1.56, W0, WHITE); sheet(a, b, W1, ROOF - 0.1, WHITE); }
    if (hole) sheet(D0, D1, DOOR.top, ROOF - 0.1, WHITE);
    let z = Z0;
    for (const [a, b] of [...panes, ...(hole ? [[D0, D1] as const] : []), [Z1, Z1] as const]) { if (a > z) sheet(z, a, W0, W1, WHITE); z = b; }
    // the openings' edges, through the wall
    for (const [a, b, y0, y1] of [...panes.map(([a, b]) => [a, b, W0, W1] as const), ...(hole ? [[D0, D1, floor, DOOR.top] as const] : [])]) {
        m.quad([s * wall, y0, a], [s * OUT, y0, a], [s * OUT, y1, a], [s * wall, y1, a], GREY, [0, 0, 1]); m.quad([s * wall, y0, b], [s * OUT, y0, b], [s * OUT, y1, b], [s * wall, y1, b], GREY, [0, 0, -1]);
        m.quad([s * wall, y0, a], [s * OUT, y0, a], [s * OUT, y0, b], [s * wall, y0, b], GREY, [0, 1, 0]); m.quad([s * wall, y1, a], [s * OUT, y1, a], [s * OUT, y1, b], [s * wall, y1, b], GREY, [0, -1, 0]);
    }
}

export function airplane() {
    const m = new MeshBuilder(), glass = new MeshBuilder(), door = new MeshBuilder(), prop = new MeshBuilder(), lamps = new MeshBuilder();
    // the nose with its engine, the cockpit's panes, the tail
    hull(m, [[-4.4, 0.42, 1.28, 2.24], [-4.0, 0.62, 1.02, 2.36], [-3.1, 0.9, BELLY, 2.42], [-2.5, OUT, BELLY, 2.42]]);
    hull(m, [[2.6, OUT, BELLY, ROOF], [4.2, 0.62, 1.35, 2.95], [6.2, 0.24, 1.98, 2.78], [7.2, 0.12, 2.2, 2.72]]);
    const slant = (x0: number, x1: number, c: Color) => m.quad([x0, 2.42, -3.05], [x1, 2.42, -3.05], [x1, ROOF - 0.04, -2.5], [x0, ROOF - 0.04, -2.5], c, [0, 0.62, -0.78]);
    slant(-0.86, -0.04, PANE); slant(0.04, 0.86, PANE); slant(-0.04, 0.04, WHITE);
    for (const s of [-1, 1]) m.tri([s * 0.88, 2.42, -3.05], [s * OUT, 2.42, -2.5], [s * OUT, ROOF - 0.04, -2.5], PANE, [s, 0.1, -0.3]);
    // the cabin
    side(m, -1, PANES, true); side(m, 1, RIGHT, false);
    m.quad([-OUT, ROOF - 0.1, -2.5], [OUT, ROOF - 0.1, -2.5], [OUT, ROOF - 0.1, 2.6], [-OUT, ROOF - 0.1, 2.6], WHITE, [0, 1, 0]);
    box(m, -OUT, OUT, BELLY, 1.0, -2.5, 2.6, YELLOW);
    m.quad([-wall, floor + 0.005, front], [wall, floor + 0.005, front], [wall, floor + 0.005, rear], [-wall, floor + 0.005, rear], FLOORING, [0, 1, 0]);
    m.quad([-wall, ceil, front], [wall, ceil, front], [wall, ceil, rear], [-wall, ceil, rear], LINING, [0, -1, 0]);
    m.quad([-wall, floor, front], [wall, floor, front], [wall, ceil, front], [-wall, ceil, front], LINING, [0, 0, 1]);
    m.quad([-wall, floor, rear], [wall, floor, rear], [wall, ceil, rear], [-wall, ceil, rear], LINING, [0, 0, -1]);
    // a door to the cockpit, a rail along the ceiling
    box(m, -0.36, 0.36, floor, 2.75, front, front + 0.02, GREY); box(m, -0.32, 0.32, floor + 0.05, 2.7, front + 0.02, front + 0.03, WHITE);
    bar(m, [-0.12, ceil - 0.12, front], [-0.12, ceil - 0.12, rear], 0.018, YELLOW, 5);
    for (const { x, z } of SEATS) {
        box(m, x - 0.24, x + 0.24, floor + 0.32, floor + 0.42, z, z + 0.46, SEAT); box(m, x - 0.24, x + 0.24, floor + 0.42, floor + 0.98, z + 0.42, z + 0.52, SEAT);
        box(m, x - 0.2, x + 0.2, floor, floor + 0.32, z + 0.12, z + 0.4, GREY);
    }
    for (const [s, panes] of [[-1, PANES], [1, RIGHT]] as const) for (const [a, b] of panes) glass.quad([s * 1.0, W0, a], [s * 1.0, W0, b], [s * 1.0, W1, b], [s * 1.0, W1, a], PANE, [s, 0, 0]);
    // the wing on its struts
    const rib = (y: number, x: number, lift: number): V3[] => [[x, y + 0.02 + lift, -1.4], [x, y + 0.24 + lift, -0.95], [x, y + 0.1 + lift, 0.45], [x, y + lift, 0.45], [x, y + lift, -1.3]];
    for (const s of [-1, 1]) {
        const a = rib(ROOF - 0.1, 0, 0), b = rib(ROOF - 0.1, s * 7, 0.16), c = [YELLOW, WHITE, WHITE, WHITE, YELLOW], n: V3[] = [[0, 0.7, -0.7], [0, 1, 0.1], [0, 0, 1], [0, -1, 0], [0, -0.5, -0.8]];
        for (let k = 0; k < 5; k++) m.quad(a[k]!, b[k]!, b[(k + 1) % 5]!, a[(k + 1) % 5]!, c[k]!, n[k]!);
        for (let k = 1; k < 4; k++) m.tri(b[0]!, b[k]!, b[k + 1]!, YELLOW, [s, 0, 0]);
        bar(m, [s * OUT, 1.05, -0.6], [s * 3.9, 3.08, -0.6], 0.055, WHITE, 5);
        wheel(m, s * 1.55, 0.35, 0.36, [s * OUT, 1.0, 0.1]);
        // the tailplane
        box(m, Math.min(0, s * 2.4), Math.max(0, s * 2.4), 2.62, 2.7, 6.2, 7.2, WHITE);
    }
    wheel(m, 0, -3.3, 0.3, [0, 1.0, -3.2]);
    // the fin
    const fin: V3[] = [[0, 2.7, 5.6], [0, 4.5, 6.75], [0, 4.55, 7.35], [0, 2.4, 7.35]];
    for (const s of [-1, 1]) { const q = fin.map(([, y, z]): V3 => [s * 0.05, y, z]); m.quad(q[0]!, q[1]!, q[2]!, q[3]!, BLUE, [s, 0, 0]); }
    for (let k = 0; k < 3; k++) { const a = fin[k]!, b = fin[k + 1]!; m.quad([-0.05, a[1], a[2]], [0.05, a[1], a[2]], [0.05, b[1], b[2]], [-0.05, b[1], b[2]], BLUE, [0, 1, k === 0 ? -1 : 1]); }
    // a step below the door
    box(m, -OUT - 0.32, -OUT + 0.02, 0.5, 0.54, DOOR.z - 0.4, DOOR.z + 0.4, GREY); for (const z of [-0.36, 0.36]) bar(m, [-OUT - 0.16, 0.5, DOOR.z + z], [-OUT + 0.02, BELLY + 0.05, DOOR.z + z], 0.02, GREY, 4);
    // the door, with a pane; it slides back along the side
    const X = -OUT - 0.03;
    for (const [z0, z1, y0, y1, c] of [[D0, D1, floor - 0.06, 1.42, WHITE], [D0, D1, 1.42, 1.56, YELLOW], [D0, D1, 1.56, W0, WHITE], [D0, D1, W1, DOOR.top + 0.05, WHITE], [D0, D0 + 0.25, W0, W1, WHITE], [D1 - 0.25, D1, W0, W1, WHITE]] as const) box(door, X - 0.03, X, y0, y1, z0, z1, c);
    box(door, X - 0.02, X - 0.01, W0, W1, D0 + 0.25, D1 - 0.25, PANE);
    // the propeller (its own middle at the origin, turned about z)
    for (const s of [-1, 1]) { prop.quad([-0.1 * s, 0, 0.04], [0.1 * s, 0, -0.04], [0.07 * s, PROP.r * s, -0.02], [-0.05 * s, PROP.r * s, 0.03], DARK, [0, 0, -1]); prop.quad([0.1 * s, 0, -0.04], [-0.1 * s, 0, 0.04], [-0.05 * s, PROP.r * s, 0.03], [0.07 * s, PROP.r * s, -0.02], DARK, [0, 0, 1]); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, p = (t: number): V3 => [Math.cos(t) * 0.22, Math.sin(t) * 0.22, 0.12]; prop.tri(p(a), p(b), [0, 0, -0.3], YELLOW, [Math.cos((a + b) / 2), Math.sin((a + b) / 2), -0.5]); }
    for (const [x, y, z, c] of LAMPS) box(lamps, x - 0.06, x + 0.06, y - 0.06, y + 0.06, z - 0.08, z + 0.08, new Color(c));
    return { body: m.geometry(), glass: glass.geometry(), door: door.geometry(), prop: prop.geometry(), lamps: lamps.geometry(), disc: new CircleGeometry(PROP.r, 28) as BufferGeometry };
}
