// The light Lokstallarna's neon throws on what is round it, worked out once per vertex from the tubes (building.tsx) and the bar
// (interior.ts): no light source. The floor and the roof boards get a skin of their own in that light, close over the building's, solid and drawn
// first: what lies under it isn't shaded then, so it costs less than nothing. The walls and the columns keep their bricks and get a thin layer
// of light added to them, only where there is enough of it to see. Made and drawn with the furniture, for those who can look in.
import { Color, type BufferGeometry } from 'three';
import { bakeLamps, lightOn, MeshBuilder, type RoomLamp, type V3 } from '@elmhood/town-kit';
import { DOOR_H, DOOR_W, H_IN, H_OUT, OPEN, STALLS, stallFrame, WALL_T, type Ring, type XZ } from './ring.ts';
import { BAR, CARPET_END, CARPET_SIDE, CARPETS, ZONES } from './layout.ts';

/** What the light falls on, paler than it is drawn: worn concrete, bricks, boards and painted steel all shine a little. */
const FLOOR = new Color('#a3a2ad'), BRICK = new Color('#a06b58'), BOARDS = new Color('#86705c'), STEEL = new Color('#8d90a0'), PIT = new Color('#2a2438');
/** The light on the floor and the roof that isn't the neon's;
 *  and what is taken off the light on a wall, so that it ends softly where there is too little of it to see. */
const ELSE = [0.075, 0.07, 0.085] as const, OFF = [-0.045, -0.045, -0.045] as const;
const PINK = [1, 0.17, 0.52], CYAN = [0.12, 0.8, 0.86], VIOLET = [0.45, 0.33, 1], AMBER = [1, 0.62, 0.17];
const times = (c: readonly number[], k: number) => [c[0]! * k, c[1]! * k, c[2]! * k] as const;
const mix = (p: XZ, q: XZ, t: number): XZ => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];

/** The tubes as lamps: all along each (`fine`), or a few for each stall, as strong together, for what is small. */
export function neonLamps(r: Ring, fine: boolean): RoomLamp[] {
    const l: RoomLamp[] = [], put = (p: XZ, y: number, reach: number, c: readonly number[], k: number) => l.push({ at: [p[0], r.y0 + y, p[1]], reach, light: times(c, k) });
    // under the trusses, pink and cyan in turn
    const n = fine ? 7 : 3;
    for (let k = 1; k < STALLS; k++) for (let i = 0; i < n; i++) {
        const t = 0.05 + (0.9 * (i + 0.5)) / n;
        put(mix(r.inner[k]!, r.outer[k]!, t), H_IN + (H_OUT - H_IN) * t - 0.7, 8.5, k % 2 ? PINK : CYAN, 2.6 / n);
    }
    for (let k = 0; k < STALLS; k++) {
        // violet along the back wall, amber over the doors
        if (fine) for (const s of [0.25, 0.75]) {
            const f = stallFrame(r, k), w = f.width(f.depth) * (s - 0.5);
            put(f.at(f.depth - WALL_T - 0.4, w), H_OUT - 0.75, 4.5, VIOLET, 0.75);
            put(f.at(WALL_T + 0.4, f.width(0) * (s - 0.5)), DOOR_H + 0.8, 4.5, AMBER, 0.5);
        }
        // the stall's own name in its own colour
        const c = new Color(ZONES[k]!.colour);
        put(stallFrame(r, k).at(8, 0), 4.6, 8, [c.r, c.g, c.b], 0.55);
    }
    // the bar: its ring of pink light, the amber line under its counter
    const f = stallFrame(r, BAR.k), m = fine ? 8 : 4;
    for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2, at = (q: number) => f.at(BAR.d + Math.cos(a) * q, BAR.w + Math.sin(a) * q); put(at(BAR.r), 3.3, 5, PINK, 3.2 / m); put(at(BAR.r + 0.25), 0.9, 2.2, AMBER, fine ? 0.5 : 0.8); }
    return l;
}

/** The skin of the floor and the roof, and the light on the walls and the columns, a stall at a time. */
export function* neonWash(r: Ring): Generator<void, { skin: BufferGeometry; light: BufferGeometry }, void> {
    const m = new MeshBuilder(), skin = new MeshBuilder(), lamps = neonLamps(r, true), { y0 } = r, UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0];
    /** A piece of the layer of light, if there is any there to see. */
    const lay = (a: V3, b: V3, c: V3, d: V3, col: Color, n: V3) => { if ([a, b, c, d].some((p) => Math.max(...lightOn(p, n, lamps, OFF)) > 0)) m.quad(a, b, c, d, col, n); };
    /** A wall between p and q facing n, from the floor to the roof (h0 over p, h1 over q), in cells; `door`: a doorway in the middle. */
    const wall = (p: XZ, q: XZ, n: XZ, h0: number, h1: number, door = true) => {
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), as = [0, 0.5 - DOOR_W / 2 / L, 0.5, 0.5 + DOOR_W / 2 / L, 1], cuts = door ? as.flatMap((a, i) => (i ? [(a + as[i - 1]!) / 2, a] : [a])) : Array.from({ length: Math.ceil(L / 1.3) + 1 }, (_, i, o = Math.ceil(L / 1.3)) => i / o);
        const P = (t: number, y: number): V3 => { const c = mix(p, q, t); return [c[0] + n[0] * 0.03, y0 + y, c[1] + n[1] * 0.03]; };
        const top = (t: number, j: number) => (j < 4 ? (DOOR_H * j) / 3 : h0 + (h1 - h0) * t);
        for (let i = 0; i + 1 < cuts.length; i++) for (let j = 0; j < 4; j++) {
            const a = cuts[i]!, b = cuts[i + 1]!, t = (a + b) / 2;
            if (door && j < 3 && Math.abs(t - 0.5) * L < DOOR_W / 2) continue;
            lay(P(a, top(a, j)), P(b, top(b, j)), P(b, top(b, j + 1)), P(a, top(a, j + 1)), BRICK, [n[0], 0, n[1]]);
        }
    };
    for (let k = 0; k < STALLS; k++) {
        const f = stallFrame(r, k), I0 = r.inner[k]!, I1 = r.inner[k + 1]!, O0 = r.outer[k]!, O1 = r.outer[k + 1]!;
        const at = (s: number, t: number, y: number): V3 => { const p = mix(mix(I0, I1, s), mix(O0, O1, s), t); return [p[0], y0 + y, p[1]]; };
        const a = WALL_T / f.depth, b = 1 - a, W = Math.ceil(f.width(f.depth / 2) / 1.4), carpet = CARPETS.includes(k), e = CARPET_END / f.depth;
        // (not under a carpet, which takes the light itself: decor.ts. So close over one another the two would flicker)
        const deep = carpet ? [a, a + e, ...Array.from({ length: 12 }, (_, i) => a + e + ((b - a - 2 * e) * (i + 1)) / 12), b] : Array.from({ length: 14 }, (_, i) => a + ((b - a) * i) / 13);
        const across = (i: number, t: number) => { const c = CARPET_SIDE / f.width(f.depth * t); return carpet ? (i === 0 ? 0 : i === W ? 1 : c + ((1 - 2 * c) * (i - 1)) / (W - 2)) : i / W; };
        for (let i = 0; i < W; i++) for (let j = 0; j + 1 < deep.length; j++) {
            if (carpet && i > 0 && i < W - 1 && j > 0 && j < deep.length - 2) continue;
            const t = deep[j]!, u = deep[j + 1]!;
            skin.quad(at(across(i, t), t, 0.008), at(across(i + 1, t), t, 0.008), at(across(i + 1, u), u, 0.008), at(across(i, u), u, 0.008), FLOOR, UP);
        }
        // the glazed pits (building.tsx), which lie lower than the skin
        if (k === 4 || k === 5) for (let d = 3.5; d < 17.4; d += 1.4) {
            const P = (d: number, w: number): V3 => { const p = f.at(d, w); return [p[0], y0 + 0.014, p[1]]; };
            skin.quad(P(d, -0.62), P(d, 0.62), P(d + 1.4, 0.62), P(d + 1.4, -0.62), PIT, UP);
        }
        // the roof's boards, but for the skylight
        const ss = [0, 0.18, 0.5, 0.82, 1], ts = [a, 0.13, 0.26, 0.38, 0.56, 0.7, 0.85, b], h = (t: number) => H_IN + (H_OUT - H_IN) * t - 0.02;
        for (let i = 0; i + 1 < ss.length; i++) for (let j = 0; j + 1 < ts.length; j++) {
            const s = ss[i]!, q = ss[i + 1]!, t = ts[j]!, u = ts[j + 1]!;
            if (j !== 3 || i === 0 || i === 3) skin.quad(at(s, t, h(t)), at(q, t, h(t)), at(q, u, h(u)), at(s, u, h(u)), BOARDS, DOWN);
        }
        const inn = (p: XZ, d: number): XZ => [p[0] + f.out[0] * d, p[1] + f.out[1] * d];
        wall(inn(I0, WALL_T), inn(I1, WALL_T), f.out, h(a), h(a));
        // a shut door's leaves stand a little way into the wall
        if (!OPEN.includes(k)) for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
            const P = (u: number, v: number): V3 => { const p = f.at(0.4, (u - 1) * (DOOR_W / 2)); return [p[0], y0 + (v * DOOR_H) / 3, p[1]]; };
            lay(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), BOARDS, [f.out[0], 0, f.out[1]]);
        }
        wall(inn(O0, -WALL_T), inn(O1, -WALL_T), [-f.out[0], -f.out[1]], h(b), h(b), false);
        // the columns on the line to the next stall
        if (k + 1 < STALLS) for (const t of [0.36, 0.68]) {
            const c = mix(I1, O1, t), d = f.out, e: XZ = [-d[1], d[0]], w = 0.15;
            for (const [n, o] of [[d, e], [[-d[0], -d[1]] as XZ, e], [e, d], [[-e[0], -e[1]] as XZ, d]] as const) for (let y = 0; y < 5; y++) {
                const P = (s: number, v: number): V3 => [c[0] + n[0] * w + o[0] * w * s, y0 + v, c[1] + n[1] * w + o[1] * w * s];
                lay(P(-1, y), P(1, y), P(1, y + 1), P(-1, y + 1), STEEL, [n[0], 0, n[1]]);
            }
        }
        if (k % 4 === 3) yield;
    }
    // the walls at the ends
    for (const [k, s] of [[0, 1], [STALLS, -1]] as const) {
        const f = stallFrame(r, k ? STALLS - 1 : 0), n: XZ = [f.across[0] * s, f.across[1] * s], off = (p: XZ): XZ => [p[0] + n[0] * WALL_T, p[1] + n[1] * WALL_T];
        wall(off(r.inner[k]!), off(r.outer[k]!), n, H_IN - 0.02, H_OUT - 0.02, false);
    }
    yield;
    const solid = skin.geometry(), light = m.geometry();
    yield;
    bakeLamps(solid, lamps, ELSE);
    yield;
    return { skin: solid, light: bakeLamps(light, lamps, OFF) };
}
