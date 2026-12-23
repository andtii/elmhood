// The loose bins and crates of the whole town, out of the way of its doors (outOfTheWay.ts).
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { inRing, segDist } from '@elmhood/protocol';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { townTileIds } from '../../../../../tools/scripts/tileIds.ts';
import { garagesOf } from '../../world/gardens/garageDrives.ts';
import { planGardens } from '../../world/gardens/plan.ts';
import { siteOf } from '../../world/site.ts';
import { standingIn } from '../../world/standing.ts';
import { inTheWay, looseProps } from './outOfTheWay.ts';
import { CLEAR, keepsOf, nearestEdge, spawnsFor } from './spawn.ts';

const ROOT = resolve(process.cwd(), '../..');
const made = townTileIds(ROOT).map((id) => {
    const l = loadedTile(ROOT, id)!, hand = (b: string) => l.hand.has(b), site = siteOf(l.t, l.streets ? standingIn(l.streets) : []), gardens = planGardens(l.t, hand, site, garagesOf(l.streets)), way = inTheWay(l.t, gardens, site, hand);
    return { id, t: l.t, hand, gardens, way, streets: l.streets, was: spawnsFor(l.t, keepsOf(l.t, l.streets?.things)), now: looseProps(l.t, way, hand, l.streets) };
});
const movable = (s: { kind: string }) => s.kind === 'bin' || s.kind === 'crate';

describe('the loose bins and crates', () => {
    it('stand before no door and no steps, on no path or drive and in no gate, in the whole town', () => {
        const bad: string[] = [];
        let before = 0, was = 0, now = 0;
        for (const m of made) {
            was += m.was.filter(movable).length; now += m.now.filter(movable).length;
            before += m.was.filter((s) => movable(s) && m.way(s.x, s.z, CLEAR[s.kind])).length;
            for (const s of m.now) if (movable(s)) {
                for (const g of m.gardens) {
                    if (g.strips.some((q) => segDist(s.x, s.z, q.a, q.b) < q.w / 2 + 0.3)) bad.push(`${m.id} ${s.kind} on a path at ${s.x.toFixed(1)},${s.z.toFixed(1)}`);
                    // (the steps go straight out from the door, or along the wall to where its path begins)
                    for (const d of g.doors ?? []) { const dx = s.x - d.x, dz = s.z - d.z, o = d.nx === undefined ? 0 : dx * d.nx + dz * d.nz!; if (Math.hypot(dx, dz) < d.r + 0.3 || d.nx !== undefined && o > -0.5 && o < 3.4 && Math.abs(dx * d.nz! - dz * d.nx) < 1.7) bad.push(`${m.id} ${s.kind} before the door of ${g.id}`); }
                    for (const q of g.things) if (q.kind === 'mailbox' && Math.hypot(q.x + Math.sin(q.yaw) * 0.62 - s.x, q.z + Math.cos(q.yaw) * 0.62 - s.z) < 0.5 + CLEAR[s.kind]) bad.push(`${m.id} ${s.kind} before the mailbox of ${g.id}`);
                }
            }
        }
        expect(bad).toEqual([]);
        // (so many did, and nearly all of them found another place)
        expect(before).toBeGreaterThan(50);
        expect(now / was).toBeGreaterThan(0.85);
    }, 120_000);
    it('are clear of the walls and the water still, one of each number, and the balls and cones are where they were', () => {
        const clash: string[] = [], solid = (t: GenTile, x: number, z: number, r: number) => t.buildings.some((b) => Math.hypot(b.obb.cx - x, b.obb.cz - z) < b.obb.len + 3 && (inRing(b.footprint, x, z) || nearestEdge(b.footprint, x, z).d < r - 0.01));
        for (const { id, t, was, now, hand } of made) {
            expect(new Set(now.map((s) => s.id)).size).toBe(now.length);
            expect(now.filter((s) => !movable(s))).toEqual(was.filter((s) => !movable(s)));
            for (const s of now) if (movable(s) && (solid(t, s.x, s.z, CLEAR[s.kind]) || s.x < t.bounds.minX || s.x >= t.bounds.maxX || s.z <= t.bounds.minZ || s.z > t.bounds.maxZ)) clash.push(`${id} ${s.kind} at ${s.x.toFixed(1)},${s.z.toFixed(1)}`);
            expect(looseProps(t, () => false, hand).filter((s) => s.kind !== 'bin')).toEqual(spawnsFor(t, keepsOf(t)).filter((s) => s.kind !== 'bin'));
        }
        expect(clash).toEqual([]);
    }, 120_000);
});
