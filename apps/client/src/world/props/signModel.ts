// What a road sign is made of, in its own frame: its front along +z, the ground at 0. The plates cut to their shape with
// their backs and folded edges, the pole and what holds them to it; the towns' signs (signs.ts) and the give-way signs out
// in the country (yieldPost), which the light ground's worker stands up (light/roads.ts). Pure: no canvas.
import type { BufferGeometry } from 'three';
import { Geo, hex, hsl, type V3 } from '../nature/geo.ts';
import { RED, SIZE, YELLOW, YIELD, outline } from './signFaces.ts';

/** How high over the ground the lowest sign's lower edge is (m). */
export const CLEAR = 2.0;

const POLE = hsl(0.58, 0.05, 0.62);
/** What the pole, the plates' edges and backs and what holds them are made of. */
export const EDGE = hsl(0.58, 0.03, 0.68), BACK = hsl(0.58, 0.04, 0.56), CLAMP = hsl(0.58, 0.04, 0.48);
/** The pole's half width; how far out from its middle a plate's back is, how thick it is with its folded edge (m). */
export const THICK = 0.03, OUT = 0.044, DEEP = 0.02;

/** The metal of signs: the plates' backs and the poles, which throw their shadow, and what is too narrow to (edges, rails, clamps). */
export class Metal {
    wide = new Geo(); fine = new Geo();
    append(o: Metal, at: V3, yaw = 0) { this.wide.append(o.wide, at, yaw); this.fine.append(o.fine, at, yaw); }
    /** All in one, and how many of its indices throw a shadow. */
    geometry(): { geo: BufferGeometry; throwing: number } {
        const all = new Geo();
        all.append(this.wide); all.append(this.fine);
        return { geo: all.geometry(), throwing: this.wide.idx.length };
    }
}

/** A plate cut to the outline `o` (m, counter-clockwise from the front) about (0, y): its front with the picture's cell on it into `front`, its back and edge into `metal`, its front looking along +z. */
export function plate(front: Geo, metal: Metal, o: readonly (readonly [number, number])[], y: number, w: number, h: number, [u0, v0, u1, v1]: readonly [number, number, number, number], out = OUT, deep = DEEP) {
    const k = front.count, z1 = out + deep;
    for (const [a, b] of o) front.vert([a, y + b, z1], [0, 0, 1], u0 + (u1 - u0) * (a / w + 0.5), v0 + (v1 - v0) * (b / h + 0.5), BACK);
    for (let i = 1; i + 1 < o.length; i++) front.idx.push(k, k + i, k + i + 1);
    backOf(metal, o, y, out, deep);
}
/** That plate's back and its folded edge. */
function backOf(metal: Metal, o: readonly (readonly [number, number])[], y: number, out = OUT, deep = DEEP) {
    const z1 = out + deep;
    metal.wide.fan([...o].reverse().map(([a, b]): V3 => [a, y + b, out]), [0, 0, -1], BACK);
    for (const [i, [a, b]] of o.entries()) {
        const [c, d] = o[(i + 1) % o.length]!;
        metal.fine.fan([[a, y + b, z1], [a, y + b, out], [c, y + d, out], [c, y + d, z1]], [d - b, a - c, 0], EDGE);
    }
}
/** What holds a plate at the height `y`: a rail `w` long across its back and a clamp round the pole. */
export function held({ fine }: Metal, y: number, w: number) {
    fine.box([-w / 2, y - 0.015, THICK - 0.004], [w / 2, y + 0.015, OUT + 0.001], CLAMP, [0, 0], (_, __, n) => n[2] < 1 && !n[0]);
    fine.tube([0, y - 0.022, 0], [0, y + 0.022, 0], THICK + 0.006, THICK + 0.006, 6, CLAMP);
}
/** A pole up to `top` over the ground, with a sleeve at its foot and a lid. */
export function pole({ wide, fine }: Metal, top: number) {
    wide.tube([0, -0.2, 0], [0, top, 0], THICK, THICK, 8, POLE);
    fine.fan(Array.from({ length: 8 }, (_, i): V3 => [Math.sin((i * Math.PI) / 4) * THICK, top, Math.cos((i * Math.PI) / 4) * THICK]), [0, 1, 0], CLAMP);
    fine.tube([0, -0.1, 0], [0, 0.1, 0], 0.05, 0.034, 8, CLAMP);
}

let yields: Geo | undefined;
/** How high its post is (m). */
export const YIELD_TOP = CLEAR + SIZE.tri[1] / 100;
/** A give-way sign on its pole with its front in plain colours, no picture: the red cut round the yellow, so that no two faces lie on each other. */
export function yieldPost(): Geo {
    if (yields) return yields;
    const metal = new Metal(), g = new Geo(), [w, h] = SIZE.tri, y = CLEAR + h / 200, z = OUT + DEEP, o = outline('tri').map(([a, b]) => [a / 100, b / 100] as const), n = o.length / 3;
    backOf(metal, o, y);
    for (const f of [0.24, -0.2]) held(metal, y + (f * h) / 100, ((w / 100) * (0.5 + f)) * 0.8);
    pole(metal, YIELD_TOP - 0.02);
    g.append(metal.wide); g.append(metal.fine);
    const red = hex(RED), at = ([a, b]: readonly [number, number]): V3 => [a, y + b, z], inner = YIELD.map(([a, b]) => at([a / 100, -b / 100])), front: V3 = [0, 0, 1];
    g.fan(inner, front, hex(YELLOW));
    // (the outline has as many points round each of its corners, in the same order)
    for (let i = 0; i < 3; i++) g.fan([inner[i]!, ...o.slice(i * n, (i + 1) * n).map(at), at(o[((i + 1) * n) % o.length]!), inner[(i + 1) % 3]!], front, red);
    return yields = g;
}
