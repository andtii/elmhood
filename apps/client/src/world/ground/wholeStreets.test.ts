// A road that goes down to a tunnel or up to a bridge does so outside the streets it comes from: no wall, railing or
// trench stands in another street's carriageway. Every tile of the towns, as it is drawn.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { UNDERPASS, bridgeOf, inCarriageway, nearestOnSeg, tileId, tunnelEdge } from '@elmhood/protocol';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder } from './builder.ts';
import { buildGraded, type GradedRoad } from './graded.ts';
import { DRIVE, type Road } from './roads.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const tiles = new Map<string, GenTile & { roads: (Road & { h?: number[] })[] }>();
for (const id of readdirSync(TILES)) {
    const f = resolve(TILES, id, 'tile.gen.json');
    if (existsSync(f)) tiles.set(id, JSON.parse(readFileSync(f, 'utf8')));
}
/** What stands this far over both the ground and the ramp's own surface (m) is in the way. */
const STANDS = 0.2;
/** The ramp's surface beside (x, z). */
const surface = (r: GradedRoad, x: number, z: number) => {
    let d = Infinity, y = 0;
    for (let i = 0; i + 1 < r.pts.length; i++) { const n = nearestOnSeg(x, z, r.pts[i]!, r.pts[i + 1]!); if (n.d < d) { d = n.d; y = r.h[i]! + (r.h[i + 1]! - r.h[i]!) * n.t; } }
    return y;
};

it('no wall, railing or trench lies in another street', () => {
    const wrong = new Set<string>();
    let looked = 0;
    for (const [id, t] of tiles) {
        // the ramps: the decks and the tunnels themselves lie over and under streets, as they should; the measured ones have tests of their own
        const ramps = (t.roads as Road[]).filter((r): r is GradedRoad => !!r.h && !r.bridge && !r.tunnel && !bridgeOf(r.edge) && !tunnelEdge(r.edge) && !UNDERPASS.ways.includes(r.edge.split(':')[0]!));
        if (!ramps.length) continue;
        const around = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => tiles.get(tileId(t.tx + i, t.ty + j))?.roads ?? []));
        const streets = (around as Road[]).filter((r) => DRIVE.has(r.kind) && !r.h && !r.bridge && !r.tunnel);
        for (const r of ramps) {
            looked++;
            const b = new SurfaceBuilder(), cuts = buildGraded(t, [r], b, new SurfaceBuilder()), others = streets.filter((s) => s.edge !== r.edge);
            const hit = (x: number, z: number, what: string) => { const s = others.find((o) => inCarriageway(o, x, z)); if (s) wrong.add(`${id} ${r.edge}: ${what} in ${s.name ?? s.kind} ${s.edge}`); };
            for (let k = 0; k < b.pos.length; k += 3) {
                const x = b.pos[k]!, y = b.pos[k + 1]!, z = b.pos[k + 2]!;
                if (y > Math.max(sampleGrid(t.terrain[0], x, z), surface(r, x, z)) + STANDS) hit(x, z, 'a wall or railing');
            }
            for (const c of cuts) {
                const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]) || 1, n: XZ = [-(c.b[1] - c.a[1]) / L, (c.b[0] - c.a[0]) / L];
                for (let d = 0; d <= L; d += 0.25) for (const o of [-c.hw, 0, c.hw]) hit(c.a[0] + ((c.b[0] - c.a[0]) * d) / L + n[0] * o, c.a[1] + ((c.b[1] - c.a[1]) * d) / L + n[1] * o, 'a trench');
            }
        }
    }
    expect(looked).toBeGreaterThan(50);
    expect([...wrong]).toEqual([]);
}, 60_000);
