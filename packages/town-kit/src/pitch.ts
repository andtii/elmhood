// What stands on a sports pitch, into a Yard (yard.ts): a football goal, a basketball hoop on its post, a tennis net. Real measures,
// plain shapes. `angle` as everywhere: u from east towards south.
import { Color } from 'three';
import { frameBox } from './hand.ts';
import { bar, spot, type Yard } from './yard.ts';

const WHITE = new Color('#e9e8e2'), NET = new Color('#c9cbc8'), STEEL = new Color('#8f9497'), RED = new Color('#c4472c'), DARK = new Color('#33383a');

/** A football goal, `w` wide and `h` high between its posts, along u: its mouth to -v, its net `deep` behind it. */
export function footballGoal(b: Yard, x: number, z: number, angle: number, w = 7.32, h = 2.44) {
    const f = spot(b, x, z, angle), m = b.m, u = w / 2 + 0.06, deep = h * 0.62, top = h * 0.36, cells = Math.round(w / 0.6);
    bar(m, f.P(-u - 0.06, 0, h + 0.06), f.P(u + 0.06, 0, h + 0.06), 0.06, WHITE, 6);
    for (const s of [-u, u]) {
        bar(m, f.P(s, 0, -0.3), f.P(s, 0, h + 0.06), 0.06, WHITE, 6);
        // the frame the net hangs on
        for (const [p, q] of [[f.P(s, 0, h), f.P(s, top, h)], [f.P(s, top, h), f.P(s, deep, 0.03)], [f.P(s, 0, 0.03), f.P(s, deep, 0.03)]] as const) bar(m, p, q, 0.025, WHITE, 4);
        for (const k of [0.33, 0.66]) bar(m, f.P(s, 0, h * k), f.P(s, deep - (deep - top) * k, h * k), 0.008, NET);
        frameBox(b.solid, f, s - 0.07, s + 0.07, -0.07, deep, -0.3, h, WHITE);
    }
    bar(m, f.P(-u, deep, 0.03), f.P(u, deep, 0.03), 0.025, WHITE, 4);
    for (let i = 1; i < cells; i++) {
        const s = -u + (2 * u * i) / cells;
        bar(m, f.P(s, 0, h + 0.03), f.P(s, top, h), 0.008, NET);
        bar(m, f.P(s, top, h), f.P(s, deep, 0.03), 0.008, NET);
    }
    for (const k of [0.25, 0.5, 0.75, 1]) { const v = deep - (deep - top) * k; bar(m, f.P(-u, v, h * k), f.P(u, v, h * k), 0.008, NET); }
    frameBox(b.solid, f, -u, u, deep - 0.1, deep, -0.3, h * 0.8, WHITE);
}

/** A basketball hoop, its ring 3.05 m up: the ring `reach` out from its post towards -v. */
export function hoopStand(b: Yard, x: number, z: number, angle: number, reach = 1.6) {
    const f = spot(b, x, z, angle), m = b.m, y = 3.05, v = 0.38 - reach, r = 0.225;
    bar(m, f.P(0, 0, -0.3), f.P(0, 0, 3.1), 0.075, STEEL, 6);
    bar(m, f.P(0, 0, 3.05), f.P(0, v, 3.35), 0.05, STEEL, 4);
    bar(m, f.P(0, 0, 2.6), f.P(0, v, 3.1), 0.03, STEEL, 4);
    frameBox(m, f, -0.9, 0.9, v - 0.04, v, 2.9, 3.95, WHITE);
    // the frame on the board
    for (const [u0, u1, y0, y1] of [[-0.9, 0.9, 2.9, 2.96], [-0.9, 0.9, 3.89, 3.95], [-0.9, -0.84, 2.96, 3.89], [0.84, 0.9, 2.96, 3.89], [-0.3, 0.3, 3.5, 3.55], [-0.3, 0.3, 3.1, 3.15], [-0.3, -0.25, 3.15, 3.5], [0.25, 0.3, 3.15, 3.5]] as const) frameBox(m, f, u0, u1, v - 0.065, v - 0.03, y0, y1, RED);
    const at = (i: number, k: number, h: number) => f.P(Math.cos((i / 10) * 6.2832) * r * k, -reach + Math.sin((i / 10) * 6.2832) * r * k, h);
    for (let i = 0; i < 10; i++) { bar(m, at(i, 1, y), at(i + 1, 1, y), 0.014, RED, 4); bar(m, at(i, 1, y), at(i + 0.5, 0.6, y - 0.42), 0.007, NET); }
    bar(m, f.P(0, -reach + r, y), f.P(0, v, y), 0.03, RED, 4);
    frameBox(b.solid, f, -0.09, 0.09, -0.09, 0.09, -0.3, 3.1, STEEL);
}

/** A tennis net along u between its two posts, 0.91 m high in the middle. */
export function tennisNet(b: Yard, x: number, z: number, angle: number, half = 6.4) {
    const f = spot(b, x, z, angle), m = b.m, n = 10, top = (u: number) => 0.914 + 0.156 * Math.abs(u / half);
    for (const s of [-half, half]) bar(m, f.P(s, 0, -0.3), f.P(s, 0, 1.1), 0.05, DARK, 6);
    for (let i = 0; i < 2 * n; i++) {
        const [p, q] = [-half + (half * i) / n, -half + (half * (i + 1)) / n];
        // the white band along its top
        for (const s of [-1, 1]) m.quad(f.P(p, s * 0.02, top(p) - 0.07), f.P(q, s * 0.02, top(q) - 0.07), f.P(q, s * 0.02, top(q)), f.P(p, s * 0.02, top(p)), WHITE, f.N(0, s, 0));
        bar(m, f.P(q, 0, 0.04), f.P(q, 0, top(q) - 0.05), 0.006, DARK);
        bar(m, f.P((p + q) / 2, 0, 0.04), f.P((p + q) / 2, 0, top(p) - 0.05), 0.006, DARK);
    }
    for (const k of [0.05, 0.25, 0.45, 0.65]) bar(m, f.P(-half, 0, k), f.P(half, 0, k), 0.007, DARK);
    frameBox(b.solid, f, -half - 0.05, half + 0.05, -0.05, 0.05, -0.3, 0.98, DARK);
}
