import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { StreetSides } from '../../../../packages/protocol/src/barriersOff.ts';
import { DRIVE } from '../world/ground/carriageway.ts';
import { distToLine } from '../world/nature/clearings.ts';
import { planGardens } from '../world/gardens/plan.ts';
import { garagesOf } from '../world/gardens/garageDrives.ts';
import { siteOf } from '../world/site.ts';
import { byHand, standingIn } from '../world/standing.ts';
import { Cat, catsOf, isTame, whereabouts, type Person } from './cats.ts';
import type { Herd } from './herds.ts';

const ROOT = resolve(process.cwd(), '../..');
let spent = 0;
const tiles = readdirSync(`${ROOT}/town/tiles`).flatMap((id) => {
    const l = loadedTile(ROOT, id), hand = (b: string) => !!l?.hand.has(b);
    if (!l) return [];
    const site = siteOf(l.t, [...(l.streets ? standingIn(l.streets) : []), ...byHand(id)]), gardens = planGardens(l.t, hand, site, garagesOf(l.streets));
    const s = performance.now(), cats = catsOf(l.t, gardens, site);
    spent += performance.now() - s;
    return [{ id, t: l.t, hand, site, gardens, cats }];
});
const all = tiles.flatMap((q) => q.cats), nobody: Person = { x: 1e6, z: 1e6, speed: 0, away: false };

describe('the cats at the villas', () => {
    it('are a few, never at a house made by hand, and the same every time', () => {
        const homes = tiles.reduce((n, q) => n + q.gardens.filter((g) => g.id).length, 0);
        console.log(`cats: ${all.length} at ${homes} houses, ${tiles.filter((q) => q.cats.length).length} tiles, ${Math.round(spent)} ms in all`);
        expect(all.length / homes).toBeGreaterThan(0.03);
        expect(all.length / homes).toBeLessThan(0.11);
        for (const q of tiles) for (const c of q.cats) expect(q.hand(c.id)).toBe(false);
        for (const q of tiles.slice(0, 40)) expect(catsOf(q.t, q.gardens, q.site)).toEqual(q.cats);
    });

    it('go only through gardens: never through a house, a hedge or what stands there, nor out on a pavement', () => {
        const bad: string[] = [];
        for (const { id, t, site, gardens, cats } of tiles) {
            if (!cats.length) continue;
            const sides = new StreetSides(t, DRIVE).near([t.bounds.minX, t.bounds.minZ, t.bounds.maxX, t.bounds.maxZ]);
            for (const c of cats) for (const a of c.spots) for (const b of c.spots) for (let k = 0; k <= 1; k += 0.05) {
                const x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k, near = site.near(x, z, 4);
                if (near.inHouse(x, z)) bad.push(`${id} ${c.id}: in a house`);
                else if (sides.into(x, z, 0)) bad.push(`${id} ${c.id}: on a street`);
                else if (gardens.some((g) => g.fences.some((f) => distToLine([x, z], f.pts) < 0.25))) bad.push(`${id} ${c.id}: in a fence`);
                else if (gardens.some((g) => g.things.some((q) => Math.hypot(q.x - x, q.z - z) < 0.5))) bad.push(`${id} ${c.id}: in a thing`);
            }
        }
        expect([...new Set(bad)]).toEqual([]);
    });

    const near = (h: Herd) => { const [x, z] = h.spots[0]!; return { x, z }; };
    const run = (c: Cat, t: number, s: number, who: Person, door = false, each?: (t: number) => void) => { for (let k = 0; k < s * 60; k++) { c.go(1 / 60, t + k / 60, who, door); each?.(t + k / 60); } return t + s; };

    it('are where everybody has them while nobody is near, whenever a page came to see them', () => {
        for (const h of all.slice(0, 30)) {
            const a = new Cat(h, 1000, false), b = new Cat(h, 1320, false);
            run(a, 1000, 330, nobody); run(b, 1320, 10, nobody);
            expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.01);
        }
    });

    it('slip off from who comes close, look at them, and are back where the others have them afterwards; a tame one stays', () => {
        let shy = 0, cornered = 0;
        for (const h of all.slice(0, 120)) {
            const c = new Cat(h, 5000, false), who = { x: c.x + 1.5, z: c.z, speed: 1.4, away: false };
            let fast = 0, jump = 0, lx = c.x, lz = c.z;
            const each = () => { fast = Math.max(fast, c.v); jump = Math.max(jump, Math.hypot(c.x - lx, c.z - lz)); lx = c.x; lz = c.z; };
            let t = run(c, 5000, 5, who, false, each);
            if (isTame(h.seed)) { expect(fast).toBeLessThan(2.6); continue; }
            shy++;
            // (with every way past them it stays, and looks)
            if (Math.hypot(c.x - who.x, c.z - who.z) < 1.9) { cornered++; expect(fast, h.id).toBeLessThan(2.6); }
            expect(jump).toBeLessThan(0.12);
            t = run(c, t, 400, nobody, false, each);
            expect(jump).toBeLessThan(0.12);
            const other = new Cat(h, t - 1 / 60, false); other.go(1 / 60, t - 1 / 60, nobody, false);
            // (it may be on its way back still when the others' has just set off)
            if (other.v === 0 && c.v === 0) expect(Math.hypot(c.x - other.x, c.z - other.z), h.id).toBeLessThan(0.05);
        }
        expect(cornered / shy).toBeLessThan(0.2);
    });

    it('sit, wash with a paw, and keep by the door or in the house when it rains, snows or is cold', () => {
        const h = all.find((q) => !isTame(q.seed))!, c = new Cat(h, 0, true);
        let paw = 0, sat = 0;
        run(c, 0, 90, nobody, true, () => { if (c.paw > 0.6) paw++; if (c.sit > 0.95) sat++; });
        expect(Math.hypot(c.x - near(h).x, c.z - near(h).z)).toBeLessThan(0.05);
        expect(paw).toBeGreaterThan(200); expect(sat).toBeGreaterThan(5000);
        const air = { rain: 0, snowfall: 0, snowCover: 0, airTemperature: 12 }, share = (a: typeof air, w: string) => all.filter((q) => whereabouts(q.seed, a) === w).length / all.length;
        expect(share(air, 'out')).toBe(1);
        for (const a of [{ ...air, rain: 0.3 }, { ...air, snowCover: 1 }, { ...air, airTemperature: -4 }]) { expect(share(a, 'out')).toBe(0); expect(share(a, 'door')).toBeGreaterThan(0.25); expect(share(a, 'door')).toBeLessThan(0.55); }
        expect(share({ ...air, rain: 0.8 }, 'door')).toBeLessThan(0.2);
    });
});
