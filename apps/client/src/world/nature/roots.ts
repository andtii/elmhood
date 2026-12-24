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

/** From under the ground up to `b`, `r0` wide at the ground and `r1` there, of `seg` sides, from the colour `low` to `high`. */
export function roots(g: Geo, b: V3, r0: number, r1: number, seg: number, bark: Bark, low: Color, high: Color, seed: number) {
    const r = rng(seed), [u0, u1] = barkU(bark), out = Array.from({ length: seg }, (_, i) => (i % 2 ? 0.75 + r() * 0.35 : 0.1 + r() * 0.3)), base = g.count;
    const at = (y: number) => r0 + (r1 - r0) * Math.max(0, y) / b[1], rings = [...RINGS, [b[1], 0] as const];
    const far = (k: number, i: number) => at(rings[k]![0]) * (1 + (WIDE[bark] - 1) * rings[k]![1] * out[i % seg]!);
    // (across the way the trunk goes, and round it as Geo.tube goes: its corners there are the trunk's own, or one would see through a crack between them)
    const way = new Vector3(b[0], b[1] + UNDER, b[2]).normalize(), across = new Vector3().crossVectors(way, new Vector3(1, 0, 0)).normalize(), over = new Vector3().crossVectors(way, across), n = new Vector3(), p = new Vector3();
    rings.forEach(([y], k) => {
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
