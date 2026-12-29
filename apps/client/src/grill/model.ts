// A fireplace (pure, tested): a ring of stones with ash and logs in it, a grate that swings out from an iron post, and four benches
// round it with a gap towards the path. Built beside its own middle, so what the fire lights can be worked out from there.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, beamBetween, bench, boulder, frameBox, lathe, type Yard } from '@elmhood/town-kit';
import type { FirePlace } from '@elmhood/protocol';
import type { NamedSeat } from '../seats/types.ts';

const RING = 0.62, BENCH = 2.5, SEAT_H = 0.44, PLACES = [-0.55, 0, 0.55];
/** The grate's height over the ground (m). */
export const GRATE = 0.56;
const ASH = new Color('#3a3734'), COAL = new Color('#1d1a18'), BARK = new Color('#4b3a2c'), IRON = new Color('#26272a'), WOOD = new Color('#8a6a48');

/** Where the four benches stand: a corner of the way round each, the gap in the middle of two. */
const around = (p: FirePlace) => [0, 1, 2, 3].map((i) => { const t = p.open + Math.PI / 4 + (i * Math.PI) / 2; return { t, x: Math.cos(t) * BENCH, z: Math.sin(t) * BENCH }; });

/** Its places to sit, facing the fire; `ground`: the height in the world. */
export function fireSeats(p: FirePlace, ground: (x: number, z: number) => number | null): NamedSeat[] {
    return around(p).flatMap(({ t, x, z }, i) => {
        const y = ground(p.x + x, p.z + z), f = new LocalFrame(p.x + x, p.z + z, Math.atan2(-Math.cos(t), Math.sin(t)), 0);
        return y == null ? [] : PLACES.map((u, k) => {
            const [sx, , sz] = f.P(u, -0.02, 0);
            return { key: `room/grill-${p.id}/${i * PLACES.length + k}`, x: sx, z: sz, y, h: SEAT_H, yaw: Math.atan2(Math.cos(t), Math.sin(t)) };
        });
    });
}

/** All of it beside its middle; `y`: the ground there, 0 in the middle. */
export function fireplace(p: FirePlace, y: Yard['y']) {
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y, month: 6 }, { m } = b, f = new LocalFrame(0, 0, p.open, 0);
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, from = m.triangles, r = 0.15 + 0.03 * ((i * 7) % 5) / 4, x = Math.cos(a) * RING, z = Math.sin(a) * RING;
        boulder(b, x, z, r);
        m.round(from, [x, y(x, z), z]);
    }
    lathe(m, f, 0, 0, [[RING, 0.03], [0.3, 0.09], [0.01, 0.1]], ASH, 12);
    for (let i = 0; i < 5; i++) {
        const a = i * 1.257 + 0.3, c = Math.cos(a), s = Math.sin(a);
        beamBetween(m, [c * 0.42, s * 0.42], [-c * 0.05, -s * 0.05], 0.08, 0.24, 0.1, 0.09, i % 2 ? BARK : COAL);
    }
    // the post outside the ring, away from the gap, its arm and the round grate over the fire
    frameBox(m, f, -0.9, -0.84, -0.03, 0.03, -0.3, 0.95, IRON);
    frameBox(b.solid, f, -0.92, -0.82, -0.05, 0.05, -0.3, 0.95, IRON);
    frameBox(m, f, -0.86, -0.36, -0.015, 0.015, GRATE - 0.03, GRATE, IRON);
    lathe(m, f, 0, 0, [[0.4, GRATE], [0.4, GRATE + 0.025], [0.375, GRATE + 0.025], [0.375, GRATE]], IRON, 18);
    for (let i = -5; i <= 5; i++) { const v = i * 0.068, u = Math.sqrt(0.385 ** 2 - v * v); frameBox(m, f, -u, u, v - 0.006, v + 0.006, GRATE + 0.005, GRATE + 0.017, IRON); }
    for (const { t, x, z } of around(p)) bench(b, x, z, Math.atan2(-Math.cos(t), Math.sin(t)), 1.8, WOOD);
    return { m, solid: b.solid };
}
