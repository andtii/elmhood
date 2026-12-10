// The town-kit's parts for hand-made buildings: each builds sound triangles where it is asked to.
import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import {
    CladWall, LocalFrame, MeshBuilder, balcony, barrel, frenchRail, glaze, mansard, archWindow, awning, barRail, boxDormer, canopy, cylinder, disc, downpipe, flatRoof, footprintUV,
    frustum, hipRoof, latticeRail, mansardFace, outbuilding, pavilionRoof, recess, ringWalls, scallopGable, shopfront,
    spiralStair, steps, wallMaker, windowWithSill, type TileWall,
    barePole, bigDoor, chimney, endFace, gambrel, glassFront, makeSite, plainWindow, stoop, windowRow, type GenBuilding,
} from '@elmhood/town-kit';

const c = new Color('#888');
const f = new LocalFrame(100, -50, 0.3, 140);
const ring: [number, number][] = [[-5, -3], [5, -3], [5, 3], [-5, 3]];
const win = { casing: c, sash: c };

/** Draws with `fn` on a wall 10 m wide and checks every corner is a number near the building. */
function sound(fn: (m: MeshBuilder, w: TileWall) => void) {
    const m = new MeshBuilder();
    const { wall } = wallMaker(m, f);
    const w = wall(-5, 3, 0, 1, 10);
    fn(m, w);
    expect(m.triangles).toBeGreaterThan(0);
    for (let i = 0; i < m.pos.length; i += 3) {
        expect(Math.hypot(m.pos[i] - 100, m.pos[i + 2] + 50)).toBeLessThan(20);
        expect(Math.abs(m.pos[i + 1] - 140)).toBeLessThan(20);
    }
}

describe('town-kit parts', () => {
    const uv: [number, number][] = footprintUV({ footprint: [[0, 0], [10, 0], [10, 6], [0, 6]], obb: { cx: 5, cz: 3, angle: 0 } });
    const parts: Record<string, (m: MeshBuilder, w: TileWall) => void> = {
        windowWithSill: (_, w) => windowWithSill(w, 3, 1, 1.2, 1.4, win, c),
        archWindow: (_, w) => archWindow(w, 3, 1, 1.2, 1.4, win, c, c, c),
        glaze: (_, w) => glaze(w, 3, 1, 1.2, 1.4, { frame: c, cols: 2, rows: 2, sill: c }),
        balcony: (_, w) => balcony(w, 4, 3, 3, { slab: c, rail: c, glass: 1.4 }),
        'balcony with bars': (_, w) => balcony(w, 4, 3, 3, { slab: c, rail: c, bars: true }),
        frenchRail: (_, w) => frenchRail(w, 4, 3, 1.4, c),
        barrel: (_, w) => barrel(w, 4, 3, 1.2, 0, 1.5, c),
        mansard: (m) => { mansard(m, f, ring, 1, 4, 6, c); },
        cladWall: (m) => { const w = new CladWall(m, f, -5, 3, 1, 0, 0, 1, 10); w.brick(0, 10, 0, 1, c); w.panels(0, 10, 1, 3, c); w.metal(0, 10, 3, 4, c); w.timber(0, 10, 4, 5, c); w.done(); },
        shopfront: (m, w) => shopfront(m, w, 0, 9, { y0: 0, glassTop: 2.6, band0: 2.8, band1: 3.4, frame: c, band: c, panel: c, doors: [1.2], pilaster: { width: 0.5, colour: c, lattice: c } }),
        steps: (_, w) => steps(w, 2, 4, -0.8, 0.3, c),
        recess: (m, w) => { recess(m, f, w, 2, 4, 0, 2.5, 1, c, c).done(); },
        awning: (m, w) => awning(m, w, 4, 3, 2.8, c),
        canopy: (m, w) => canopy(m, w, 1, 6, 3, 1.5, c, c),
        barRail: (_, w) => barRail(w, 1, 4, 3, 1, 0.8, c),
        latticeRail: (m, w) => latticeRail(m, w, 3, 3, 1.2, 1, c),
        downpipe: (_, w) => downpipe(w, 0.2, 0, 6, c),
        hipRoof: (m) => hipRoof(m, f, { u0: -5, u1: 5, W: 3, eave: 4, ridge: 6, colour: c, under: c }),
        flatRoof: (m) => flatRoof(m, f, ring, 4, 0.4, 0.3, c, c, c),
        mansardFace: (m) => mansardFace(m, f, [-5, 3], [5, 3], [-5, 2], [5, 2], 4, 7, c, c),
        boxDormer: (m, w) => { boxDormer(m, f, w, 4, 1.4, 5, 1.6, 3, 0.3, c, c).done(); },
        scallopGable: (m, w) => scallopGable(m, f, w, 5, 6, 6, c, c),
        pavilionRoof: (m) => pavilionRoof(m, f, ring, 3, [[0, 0, 2]], c, c),
        outbuilding: (m) => { for (const w of outbuilding(m, f, uv, 0, -0.5, { eave: 2.3, pitch: 0.5, wall: c, trim: c, roof: c, plinth: c, boards: true }).walls) w.done(); },
        ringWalls: (m) => { for (const w of ringWalls(m, f, ring)) { w.plain(0, w.len, 0, 3, c); w.done(); } },
        cylinder: (m) => cylinder(m, f, 0, 0, 2, 0, 5, 0, Math.PI, c),
        disc: (m) => disc(m, f, 0, 0, 2, 5, 0, Math.PI, c),
        frustum: (m) => frustum(m, f, 0, 0, 2, 1, 0, 3, c),
        spiralStair: (m) => spiralStair(m, f, 0, 0, 1.2, 0, 5, c),
        windowRow: (_, w) => windowRow(w, 4, 1, 1.1, 1.3, plainWindow(c)),
        endFace: (m) => endFace(m, f, 5, 1, [[-3, 0], [3, 0], [3, 4], [0, 6], [-3, 4]], c),
        gambrel: (m) => gambrel(m, f, { u0: -5, u1: 5, W: 3, eave: 4, knee: 5.5, kneeW: 2, ridge: 6.5, colour: c, under: c }),
        chimney: (m) => chimney(m, f, 1, 0, 5, 7.5, c),
        barePole: (m) => barePole(m, f, 0, 5, 0),
        bigDoor: (_, w) => bigDoor(w, 5, 0, 2.5, 2.2, c),
        glassFront: (_, w) => glassFront(w, 1, 9, 0.2, 2.8, c),
    };
    for (const [name, fn] of Object.entries(parts)) it(name, () => sound(fn));

    it('brick and panels keep to their own height, and stay whole round a window', () => {
        for (const kind of ['brick', 'panels'] as const) {
            const m = new MeshBuilder(), { wall } = wallMaker(m, f), w = wall(-5, 3, 0, 1, 10);
            w[kind](0, 10, 0, 3, c);
            w.holes.push([4, 5, 1, 2], [4, 5, 4, 5]);
            w.done();
            let area = 0;
            for (let i = 0; i < m.pos.length; i += 9) {
                const p = m.pos.slice(i, i + 9), u = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], v = [p[6] - p[0], p[7] - p[1], p[8] - p[2]];
                area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
            }
            expect(area).toBeCloseTo(29, 3);
        }
    });

    it('a site has a wall per footprint edge, finds the wall nearest a point, and a stoop climbs from its ground to the sill', () => {
        const g: GenBuilding = {
            id: 'w1', kind: 'house', footprint: [[0, 0], [10, 0], [10, 6], [0, 6]], base: 140, height: 6, levels: 2,
            roof: { shape: 'flat', height: 0 }, heightSource: 'osm', rect: 1, obb: { cx: 5, cz: 3, angle: 0, len: 10, wid: 6 }, area: 60,
        };
        const s = makeSite(g, () => 139.5);
        expect(s.walls).toHaveLength(4);
        expect(s.ground(0, 0)).toBeCloseTo(-0.5);
        expect(s.low).toBeCloseTo(-0.9);
        const { w, a } = s.near(4, -2);
        const [x, , z] = w.at(a, 0);
        expect(Math.hypot(x - 4, z)).toBeLessThan(1e-6);
        const before = s.m.triangles;
        stoop(s, w, a, 0.3);
        expect(s.m.triangles).toBeGreaterThan(before);
        let top = -Infinity;
        for (let i = 1; i < s.m.pos.length; i += 3) top = Math.max(top, s.m.pos[i]);
        expect(top).toBeCloseTo(140.3);
    });

    it('a plinth keeps to its own height under a row of upper windows', () => {
        const m = new MeshBuilder(), { wall } = wallMaker(m, f), w = wall(-5, 3, 0, 1, 10);
        w.plain(0, 10, -0.5, 0.5, c);
        w.holes.push([4, 5, 4, 5]);
        w.done();
        for (let i = 1; i < m.pos.length; i += 3) expect(m.pos[i]).toBeLessThanOrEqual(140.51);
    });
});
