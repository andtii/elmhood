// The star spores Kantarellen has lost over the kommun: violet lights in strings through the air, out from the
// portal towards every village, and a ring of them over each, all as high as one flies (the ship leaves the pad some 265 m up). The same for everyone. Pure.
import type { Obstacles } from './flight.ts';

export type Spore = { x: number; y: number; z: number };
/** How near one must come (m), by how one flies. */
export const CATCH = { ship: 34, jet: 15, chute: 11, down: 4 } as const;
/** So many spores give a second more with the jets, at most so many seconds. */
export const PER_SECOND = 5, MOST_EXTRA = 15;
/** The stairs for the parachute at each village, and the spores in each. */
export const STAIRS = 3, STEPS = 8;
const steady = (n: number) => { const s = Math.sin(n * 91.345) * 47453.5453; return s - Math.floor(s); };

export function makeSpores(w: Obstacles, from: { x: number; z: number }): Spore[] {
    const out: Spore[] = [], put = (x: number, z: number, up: number) => out.push({ x, z, y: w.top(x, z, 10) + up });
    // the first ones, straight ahead of the ship as it leaves the pad
    const y0 = w.g.height(from.x, from.z) + 262; for (let i = 0; i < 12; i++) { const x = from.x - 26 * (1 - Math.cos(i / 4)), z = from.z - 330 - i * 75; out.push({ x, z, y: Math.max(y0 + i * 4, w.top(x, z, 10) + 200) }); }
    w.g.land.things.places.forEach((p, n) => {
        const dx = p.x - from.x, dz = p.z - from.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
        // strings of nine, bending over the woods, with room to look about between them
        for (let s = 900, k = 0; s < l - 900; s += 1700, k++) { const side = (steady(n * 31 + k) - 0.5) * 420, up = 220 + 200 * steady(n * 17 + k + 5); for (let i = 0; i < 9; i++) { const a = s + i * 46, b = side + Math.sin(i / 8 * Math.PI) * 60 * (k % 2 ? 1 : -1); put(from.x + ux * a - uz * b, from.z + uz * a + ux * b, up); } }
        for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, r = i % 2 ? 190 : 260; put(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, i % 2 ? 190 : 250); }
        // and for the parachute three stairs down towards the middle, as steep as it sinks by itself
        for (let k = 0; k < STAIRS; k++) { const a = (k / STAIRS) * Math.PI * 2 + n, g = w.g.height(p.x, p.z); for (let i = 0; i < STEPS; i++) { const l = 330 - i * 32, x = p.x + Math.cos(a) * l, z = p.z + Math.sin(a) * l; out.push({ x, z, y: Math.max(g + 112 - i * 11, w.top(x, z, 6) + 8) }); } }
    });
    return out;
}
/** Which are caught flying from (x0, y0, z0) to (x1, y1, z1); `gone` is kept by the caller. */
export function caught(all: readonly Spore[], gone: Set<number>, a: Spore, b: Spore, r: number): number[] {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = dx * dx + dy * dy + dz * dz, out: number[] = [];
    all.forEach((s, i) => { if (gone.has(i) || Math.abs(s.x - b.x) > r + 30 || Math.abs(s.z - b.z) > r + 30) return; const t = l ? Math.max(0, Math.min(1, ((s.x - a.x) * dx + (s.y - a.y) * dy + (s.z - a.z) * dz) / l)) : 0; if (Math.hypot(a.x + dx * t - s.x, a.y + dy * t - s.y, a.z + dz * t - s.z) < r) { gone.add(i); out.push(i); } }); return out;
}
