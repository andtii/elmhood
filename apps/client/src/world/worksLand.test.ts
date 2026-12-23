// The yards round the works nobody has made by hand (worksLand.ts), as laid out for the whole town (tools/scripts/worksLands.ts).
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { segDist } from '../../../../packages/protocol/src/segment.ts';
import { tileId } from '../../../../packages/protocol/src/grid.ts';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { ringsOf } from '../../../../tools/scripts/cutTiles.ts';
import { worksLands } from '../../../../tools/scripts/worksLands.ts';
import { GAME_SPOTS } from '../games/spots.ts';
import { waysOut } from './waysOut.ts';
import { isWorks } from './worksLand.ts';
import { siteOf } from './site.ts';

const ROOT = resolve(process.cwd(), '../..'), lands = worksLands(ROOT), ids = Object.keys(lands);
const loaded = new Map(ids.map((id) => [id, loadedTile(ROOT, id)!]));
const inside = ({ bounds: b }: GenTile, [x, z]: XZ, by = 0.02) => x > b.minX - by && x < b.maxX + by && z > b.minZ - by && z < b.maxZ + by;
/** Points in a ring, two metres apart. */
function* within(ring: readonly XZ[]): Generator<XZ> {
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
    for (let x = Math.min(...xs) + 0.3; x < Math.max(...xs); x += 2) for (let z = Math.min(...zs) + 0.3; z < Math.max(...zs); z += 2) if (inRing(ring as XZ[], x, z)) yield [x, z];
}

/** Is a point in works `b`'s own box, its outline's cut-out corners too (of a tile round `t` as well)? */
function inBox(t: GenTile, b: string, x: number, z: number) {
    const it = [0, -1, 1].flatMap((i) => [0, -1, 1].flatMap((j) => loaded.get(tileId(t.tx + i, t.ty + j))?.t.buildings ?? [])).find((q) => q.id === b);
    if (!it) return false;
    const { cx, cz, angle, len, wid } = it.obb, c = Math.cos(angle), s = Math.sin(angle);
    return Math.abs((x - cx) * c + (z - cz) * s) < len / 2 + 0.5 && Math.abs(-(x - cx) * s + (z - cz) * c) < wid / 2 + 0.5;
}

describe('the yards round the works', () => {
    it('are there, each tile with what lies in it and none where a tile has things by hand', () => {
        const all = Object.values(lands), yards = new Set(all.flatMap((l) => l.areas.filter((a) => a.id.startsWith('yard:')).map((a) => a.id)));
        expect(yards.size).toBeGreaterThan(20);
        expect(all.reduce((n, l) => n + l.bays.reduce((m, r) => m + r.at.length, 0), 0)).toBeGreaterThan(300);
        // (kilobytes that come with the first tile)
        expect(JSON.stringify(lands).length).toBeLessThan(130_000);
        for (const id of ids) {
            const { t } = loaded.get(id)!, l = lands[id]!;
            expect(existsSync(`${ROOT}/town/tiles/${id}/tile.tsx`), id).toBe(false);
            // (nothing by the last tiles' outer edge, whose colour the open ground past it takes)
            for (const [x, z] of l.areas.flatMap((a) => a.ring)) for (const [u, v] of [[-3, 0], [3, 0], [0, -3], [0, 3]] as const) expect(existsSync(`${ROOT}/town/tiles/${tileId(Math.floor((x + u) / 250), Math.floor(-(z + v) / 250))}`), `${id} ${x},${z}`).toBe(true);
            for (const p of [...l.areas.flatMap((a) => a.ring), ...l.barriers.flatMap((b) => b.pts), ...l.props.map((q) => q.p)]) expect(inside(t, p), `${id} ${p}`).toBe(true);
        }
    });
    it('lie off the streets, the railway, the other houses, the trees and whatever else the map has', () => {
        const bad: string[] = [];
        for (const id of ids) {
            const { t } = loaded.get(id)!, own = new Set(lands[id]!.areas.map((a) => a.id)), site = siteOf({ ...t, areas: t.areas.filter((a) => !own.has(a.id)) });
            for (const a of lands[id]!.areas) if (a.id.startsWith('yard:')) for (const [x, z] of within(a.ring)) if (!inBox(t, a.id.slice(5), x, z) && (site.onRoad(x, z, 0) || site.onTrack(x, z, 5) || site.inHouse(x, z, a.id.slice(5)) || site.onArea(x, z, /^(forest|wood|water|parking|pitch|cemetery|grass)$/) || t.trees.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.5))) { bad.push(`${id} ${a.id} at ${x.toFixed(0)},${z.toFixed(0)}`); break; }
        }
        expect(bad).toEqual([]);
    });
    it('have no game, no bench and no way to a game in them', () => {
        const rings = Object.values(lands).flatMap((l) => l.areas.map((a) => a.ring));
        expect(GAME_SPOTS.filter((g) => rings.some((r) => inRing(r, g.x, g.z)))).toEqual([]);
    });
    it('have bays and lorry places clear of the walls, and nobody parks before a gate or a door', () => {
        const bad: string[] = [];
        for (const id of ids) {
            const { t, hand } = loaded.get(id)!, site = siteOf(t), ways = t.buildings.filter((b) => isWorks(b) && !hand.has(b.id)).flatMap((b) => waysOut(b, site));
            for (const r of lands[id]!.bays) for (const [x, z, a] of r.at) for (const u of [-0.45, 0, 0.45]) for (const v of [-0.45, 0, 0.45]) {
                const px = x + Math.sin(a) * r.l * u + Math.cos(a) * r.w * v, pz = z + Math.cos(a) * r.l * u - Math.sin(a) * r.w * v;
                if (site.inHouse(px, pz) || site.onRoad(px, pz, 0)) bad.push(`${id} ${r.id} in a house or a street at ${px.toFixed(1)},${pz.toFixed(1)}`);
                if (r.id.startsWith('works:') && ways.some((g) => { const dx = px - g.x, dz = pz - g.z, o = dx * g.nx + dz * g.nz; return o > 0 && o < g.deep - 0.5 && Math.abs(dx * g.nz - dz * g.nx) < g.wide - 0.1; })) bad.push(`${id} ${r.id} before a gate`);
            }
            // (a lorry's place is painted, and no car stands in it)
            for (const r of lands[id]!.bays) if (r.id.startsWith('dock:')) expect(r.no).toEqual(r.at.map((_, i) => i));
        }
        expect([...new Set(bad)]).toEqual([]);
    });
    it('have fences and hedges that shut nobody out or in: open where one drives, off every street', () => {
        const bad: string[] = [];
        let fences = 0;
        for (const id of ids) {
            const { t } = loaded.get(id)!, ways = Object.values(lands).flatMap((l) => l.areas.filter((a) => a.id.startsWith('way:')));
            for (const b of lands[id]!.barriers) {
                if (b.kind === 'fence') fences++;
                const [p, q] = b.pts as [XZ, XZ], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * 2);
                for (let i = 0; i <= n; i++) {
                    const x = p[0] + ((q[0] - p[0]) * i) / n, z = p[1] + ((q[1] - p[1]) * i) / n;
                    if (ways.some((a) => inRing(a.ring, x, z)) || t.roads.some((r) => !r.tunnel && r.pts.some((c, k) => k > 0 && segDist(x, z, r.pts[k - 1]!, c) < r.width / 2))) { bad.push(`${id} ${b.id}`); break; }
                }
            }
        }
        expect(bad).toEqual([]);
        expect(fences).toBeGreaterThan(20);
    });
    it('are cut at the tiles\' edges without a gap', () => {
        const ring: XZ[] = [[200, -300], [300, -300], [300, -200], [200, -200]], parts = ringsOf(ring);
        expect(parts.map((p) => p.tile).sort()).toEqual([tileId(0, 0), tileId(0, 1), tileId(1, 0), tileId(1, 1)].sort());
        for (const p of parts) expect(p.ring.every(([x, z]) => [200, 250, 300].includes(x) && [-200, -250, -300].includes(z))).toBe(true);
    });
});
