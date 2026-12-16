import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import {
    LocalFrame, MeshBuilder, billboard, blockWalls, blueSign, flagpole, flowerBarrel, freightContainer, meshFence, planter, postsAlong, rampWall,
    shopCanopy, shopCanopyFrame, shopGableRoof, shopPorch, solidBoxes, tallLamp, timberRack, trolleyShelter, type LampSpot, type ShopCanopy, type Yard,
} from '@elmhood/town-kit';

const GROUND = 104, X = 1400, Z = -60;

/** The lowest and the highest y, and how far from (X, Z) it reaches. */
function reach(p: ArrayLike<number>) {
    let lo = Infinity, hi = -Infinity, far = 0;
    for (let i = 0; i < p.length; i += 3) { lo = Math.min(lo, p[i + 1]); hi = Math.max(hi, p[i + 1]); far = Math.max(far, Math.hypot(p[i] - X, p[i + 2] - Z)); }
    return { lo, hi, far };
}

describe("a shopping centre's car park", () => {
    const lamps: LampSpot[] = [], red = new Color('#aa2222');
    const things: Record<string, (b: Yard, sheet: MeshBuilder) => void> = {
        tallLamp: (b) => tallLamp(b, X, Z, 0.4, lamps),
        trolleyShelter: (b, sheet) => trolleyShelter(b, sheet, X, Z, 0.4, 6, 2.6),
        billboard: (b) => { billboard(b, X, Z, 0.4); },
        flagpole: (b) => { flagpole(b, X, Z, 0.4, red); },
        flowerBarrel: (b) => flowerBarrel(b, X, Z, 2),
        planter: (b) => planter(b, X, Z, 0.4, 1),
        blueSign: (b) => { blueSign(b, X, Z, 0.4); },
        freightContainer: (b) => freightContainer(b, X, Z, 0.4, 6, red),
        timberRack: (b) => timberRack(b, X, Z, 0.4, 6),
        meshFence: (b, sheet) => meshFence(b, sheet, [[X - 4, Z], [X + 4, Z]]),
        rampWall: (b) => rampWall(b, [X - 3, Z], [X + 3, Z], 1, 0.2),
    };
    for (const [name, draw] of Object.entries(things)) it(`${name} stands on the ground and is solid`, () => {
        const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: () => GROUND, month: 7 };
        draw(b, new MeshBuilder());
        const solid = reach(b.solid.pos), drawn = reach(b.m.pos);
        for (const r of [drawn, solid]) {
            expect(r.lo).toBeLessThanOrEqual(GROUND + 0.06);
            expect(r.lo).toBeGreaterThan(GROUND - 0.6);
            expect(r.hi).toBeGreaterThan(GROUND + 0.5);
            expect(r.far).toBeLessThan(6);
        }
    });

    it('a twin lamp shines from both its heads, under them', () => {
        expect(lamps).toHaveLength(2);
        for (const l of lamps) { expect(l.y).toBeCloseTo(GROUND + 9.8); expect(Math.hypot(l.x - X, l.z - Z)).toBeCloseTo(1.5); }
    });

    it('the two faces of a billboard look away from each other', () => {
        const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: () => GROUND, month: 7 };
        const [[p, q], [r, s]] = billboard(b, X, Z, 0);
        expect((q[0] - p[0]) * (s[0] - r[0])).toBeLessThan(0);
        expect(Math.abs(p[2] - r[2])).toBeGreaterThan(0.25);
    });
});

describe('a shop in a retail park', () => {
    it("a block's walls go round it, each as long as its side", () => {
        const w = blockWalls(new MeshBuilder(), new LocalFrame(X, Z, 0.3, GROUND), -5, 5, 2, -4);
        expect([w.front.len, w.right.len, w.back.len, w.left.len]).toEqual([10, 6, 10, 6]);
        const ring = [w.front, w.right, w.back, w.left];
        ring.forEach((a, i) => {
            const end = a.at(a.len, 0), start = ring[(i + 1) % 4].at(0, 0);
            end.forEach((v, k) => expect(v).toBeCloseTo(start[k]));
        });
    });

    it('its solid boxes are as high as they are given', () => {
        const r = reach(solidBoxes(new LocalFrame(X, Z, 0, GROUND), [[-5, 5, -4, 2, -1, 6]]).vertices);
        expect(r.lo).toBeCloseTo(GROUND - 1);
        expect(r.hi).toBeCloseTo(GROUND + 6);
    });
});

describe('a gabled row of shops', () => {
    const c = new Color('#888888'), f = new LocalFrame(X, Z, 0, GROUND);

    it("a canopy's posts keep clear of the doors, and only its posts and roof are solid", () => {
        const posts = postsAlong(0, 28, 5.6, [11]);
        expect(posts).toHaveLength(6);
        for (const u of posts) expect(Math.abs(u - 11)).toBeGreaterThan(1.2);
        const row: ShopCanopy = { u0: 0, u1: 28, v0: 2, v1: 5, y: 3, posts, foot: 3.5 }, solid = new MeshBuilder(), drawn = new MeshBuilder();
        shopCanopyFrame(solid, f, row, { roof: c, post: c });
        shopCanopy(drawn, f, row, { roof: c, edge: c, under: c, post: c });
        expect(reach(solid.pos).lo).toBeCloseTo(GROUND - 0.5);
        expect(drawn.triangles).toBeGreaterThan(solid.triangles);
        expect(reach(drawn.pos).hi).toBeCloseTo(GROUND + 3.3);
    });

    it('a roof goes out past the end of the row only, and as high as its ridge', () => {
        const wide = (first: boolean, last: boolean) => {
            const m = new MeshBuilder();
            shopGableRoof(m, f, { a0: 0, a1: 20, peak: 8, eave: 5, top: 9 }, { roof: c, seam: c, trim: c }, 30, first, last);
            const us = m.pos.filter((_, i) => i % 3 === 0).map((x) => x - X);
            return [Math.min(...us), Math.max(...us), reach(m.pos).hi - GROUND];
        };
        const inner = wide(false, false), end = wide(true, false);
        expect(inner[0]).toBeCloseTo(0);
        expect(inner[1]).toBeCloseTo(20);
        expect(inner[2]).toBeCloseTo(9.22);
        expect(end[0]).toBeCloseTo(-0.64);
        expect(end[1]).toBeCloseTo(20);
    });

    it("a porch's gable stands out over the canopy, as wide as asked", () => {
        const w = shopPorch(new MeshBuilder(), f, 10, 7, 0, { front: c, roof: c, trim: c, soffit: c });
        expect(w.len).toBe(7);
        expect(w.at(3.5, 4)[0]).toBeCloseTo(X + 10);
        expect(w.at(3.5, 4)[2]).toBeCloseTo(Z + 5.7);
    });
});
