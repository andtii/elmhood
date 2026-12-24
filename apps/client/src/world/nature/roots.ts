// The foot of a trunk near the camera: it widens into a few roots before it goes down into the ground, for a tree in leaf (species.ts) and a bare one
// (bare.ts) alike. Of bark, as the trunk above it, whose sides it goes on from.
import { Vector3, type Color } from 'three';
import type { Geo, V3 } from './geo.ts';
import { BARK_M, barkU, type Bark } from './placement.ts';
import { rng } from './rand.ts';

/** How much wider than the trunk a root is where it goes into the ground, by the bark: a spruce's lie shallow and wide, a pine's go straight down. */
const WIDE: Record<Bark, number> = { scales: 2, ridges: 1.75, plates: 1.5, birch: 1.6 };
/** How far (m) it goes down into the ground; how high up each ring is, and how much of the widening is left there. */
const UNDER = 0.3, RINGS = [[-UNDER, 1.25], [0.05, 1], [0.24, 0.42], [0.62, 0]] as const;
/** From so high (m) up the trunk is round. */
export const ROOTS_M = RINGS.at(-1)![0];

/** Where every trunk begins. */
export const BASE: V3 = [0, -UNDER, 0];
/** The way a trunk goes that comes from `a` to `b` and goes on to `c`, and the two ways across it: at a bend half way between the two, so that what comes and what goes on
 *  have the same corners there. As Geo.tube has them, where it goes straight up or nearly so. */
function frame(a: V3, b: V3, c?: V3) {
    const to = (p: V3, q: V3) => new Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), way = to(a, b);
    if (c) way.add(to(b, c)).normalize();
    const across = new Vector3().crossVectors(way, new Vector3(1, 0, 0)).normalize();
    return { way, across, over: new Vector3().crossVectors(way, across) };
}

/** From under the ground up to `b`, `r0` wide at the ground and `r1` there, of `seg` sides, from the colour `low` to `high`. `next`: where the trunk goes on
 *  to from there, if it bends (`bends`). */
export function roots(g: Geo, b: V3, r0: number, r1: number, seg: number, bark: Bark, low: Color, high: Color, seed: number, next?: V3) {
    const r = rng(seed), [u0, u1] = barkU(bark), out = Array.from({ length: seg }, (_, i) => (i % 2 ? 0.75 + r() * 0.35 : 0.1 + r() * 0.3)), base = g.count;
    const at = (y: number) => r0 + (r1 - r0) * Math.max(0, y) / b[1], rings = [...RINGS, [b[1], 0] as const];
    const far = (k: number, i: number) => at(rings[k]![0]) * (1 + (WIDE[bark] - 1) * rings[k]![1] * out[i % seg]!);
    // (across the way the trunk goes, and round it as Geo.tube goes: its corners there are the trunk's own, or one would see through a crack between them)
    const straight = frame(BASE, b), last = frame(BASE, b, next), n = new Vector3(), p = new Vector3();
    rings.forEach(([y], k) => {
        const { way, across, over } = k === rings.length - 1 ? last : straight;
        const f = (y + UNDER) / (b[1] + UNDER), c = low.clone().lerp(high, f), a = Math.max(0, k - 1), z = Math.min(rings.length - 1, k + 1);
        for (let i = 0; i <= seg; i++) {
            const turn = (i / seg) * Math.PI * 2, up = (far(a, i) - far(z, i)) / (rings[z]![0] - rings[a]![0]);
            n.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(over, Math.sin(turn));
            p.set(b[0] * f, y, b[2] * f).addScaledVector(n, far(k, i));
            n.addScaledVector(way, up);
            g.vert([p.x, p.y, p.z], [n.x, n.y, n.z], u0 + (u1 - u0) * (i / seg), (y + UNDER) / BARK_M, c);
        }
    });
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < seg; i++) { const p = base + k * (seg + 1) + i, q = p + seg + 1; g.idx.push(p, p + 1, q, p + 1, q + 1, q); }
}

/** One point of a trunk that bends: where, how thick and of what colour it is there, and how many sides it has from there on. */
export type Bend = { p: V3; r: number; c: Color; seg: number };
/** A trunk on from its foot (`roots`, or another that ends in the first of `line`, coming from `before`), whole at its bends; `from`: how far up its bark's picture it begins (m).
 *  Where it has fewer sides from a point on, they go between some of the corners there. */
export function bends(g: Geo, before: V3, line: readonly Bend[], bark: Bark, from: number) {
    const [u0, u1] = barkU(bark), n = new Vector3();
    let up = from;
    const ring = (k: number, seg: number, v: number) => {
        const { p, r, c } = line[k]!, { across, over } = frame(line[k - 1]?.p ?? before, p, line[k + 1]?.p), first = g.count;
        for (let i = 0; i <= seg; i++) {
            const turn = (i / seg) * Math.PI * 2;
            n.copy(across).multiplyScalar(Math.cos(turn)).addScaledVector(over, Math.sin(turn));
            g.vert([p[0] + n.x * r, p[1] + n.y * r, p[2] + n.z * r], [n.x, n.y, n.z], u0 + (u1 - u0) * (i / seg), v / BARK_M, c);
        }
        return first;
    };
    let below = ring(0, line[0]!.seg, up);
    for (let k = 1; k < line.length; k++) {
        const { seg } = line[k - 1]!, a = line[k - 1]!.p, b = line[k]!.p;
        up += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const above = ring(k, seg, up);
        for (let i = 0; i < seg; i++) g.idx.push(below + i, below + i + 1, above + i, below + i + 1, above + i + 1, above + i);
        below = k + 1 < line.length && line[k]!.seg !== seg ? ring(k, line[k]!.seg, up) : above;
    }
}
