// The town-kit's parts for hand-made buildings: each builds sound triangles where it is asked to.
import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import {
    CladWall, LocalFrame, MeshBuilder, balcony, barrel, frenchRail, glaze, mansard, archWindow, awning, barRail, boxDormer, canopy, cylinder, disc, downpipe, flatRoof, footprintUV,
    frustum, hipRoof, latticeRail, mansardFace, outbuilding, pavilionRoof, recess, ringWalls, scallopGable, shopfront,
    spiralStair, steps, wallMaker, windowWithSill, type TileWall,
    barePole, bigDoor, chimney, endFace, gambrel, roofCover, glassFront, makeSite, plainWindow, stoop, windowRow, type GenBuilding,
    armchairs, bed, beds, bench, bikeHoops, bollard, bowl, cafeTable, carpetRack, compost, dryer, greenhouse, grill, hedge, lampPost, lathe, litterBin,
    balustrade, ballAndCross, chancelEnd, churchDoor, clockDormer, gabledPorch, churchLook, churchRoof, churchWalls, churchWindows, churchyardGate, clockFace, cornice, headstones, hoodCurve, manySided, pathLamp, roundWindow, sideWalls, stoneWall, stepFlight,
    patio, picnicTable, pickets, placeChance, blooming, playhouse, refuseHouse, sandbox, shrubs, sortingBin, summer, swings, trampoline, treePit, woodpile, type Yard,
} from '@elmhood/town-kit';

const c = new Color('#888');
const f = new LocalFrame(100, -50, 0.3, 140);
const ring: [number, number][] = [[-5, -3], [5, -3], [5, 3], [-5, 3]];
const look = churchLook(), nave = { u0: -5, u1: 5, v0: -3, v1: 3 };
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
        'hipRoof with a gable': (m) => hipRoof(m, f, { u0: -5, u1: 5, W: 3, eave: 4, ridge: 6, colour: c, under: c, hips: [0, 2] }),
        churchWalls: (m) => churchWalls(m, f, nave, -1, 0.5, 6, look, { s: (w) => churchWindows(w, 3, 1.5, 1, 2.4, look), e: (w) => roundWindow(w, 3, 4, 0.8, look), n: (w) => { churchWindows(w, 2, 1.5, 1, 2.4, look, { rise: 0.3 }); }, w: (w) => churchDoor(w, 3, -0.4, 0.2, 1.6, 2.4, look, { main: false }) }),
        gabledPorch: (m, w) => gabledPorch(m, new CladWall(m, w.f, w.ou, w.ov, w.tu, w.tv, w.nu, w.nv, w.len), 5, 4, -1, 0.5, 5, 6.5, 0.4, 3, look, (q) => churchDoor(q, 2, 0, 0.2, 1.5, 2.2, look)),
        churchRoof: (m) => churchRoof(m, f, nave, 6, 9, [0, 2.5], look),
        chancelEnd: (m) => chancelEnd(m, f, 5, 0, 3, 1, 5, -1, 0.5, 4, 6, look),
        'a tower top': (m) => { manySided(m, f, 0, 0, 6, [...hoodCurve([3, 6], [1, 9]), [1, 11], [0, 12]], c); for (const w of sideWalls(m, f, 0, 0, 6, 1)) { clockFace(w, w.len / 2, 10, 0.4, look); clockDormer(w, w.len / 2, 8, 0.5, 1, c, look, { arched: w.nu > 0 }); w.done(); } ballAndCross(m, f, 0, 0, 12, 14, look); },
        balustrade: (m) => { cornice(m, f, nave, 5.7, 6, 0.3, look); balustrade(m, f, nave, 6, 0.9, look); },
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

    it('a gambrel without options comes out as Skolgatan 5 has it, corner by corner', () => {
        const m = new MeshBuilder(), under = new Color('#d9d4c6'), o = { u0: -8.8, u1: 8.8, W: 5.15, eave: 3.5, knee: 6.2, kneeW: 3.1, ridge: 7.7, colour: c, under };
        gambrel(m, new LocalFrame(0, 0, 0, 0), o);
        expect(m.triangles).toBe(64);
        // its upper sides alone lie in what their colour and slope say: two slopes of three stretches
        const covered = roofCover(c, (o.ridge - o.eave) / o.W);
        expect(m.fb.filter((v, i) => i % 4 === 0 && v === covered && covered > 0)).toHaveLength(36);
        expect(m.fb.filter((v, i) => i % 4 === 0 && v !== 0)).toHaveLength(36);
        // every corner to the millimetre, in order, as one number
        expect(m.pos.reduce((h, v) => (Math.imul(h, 31) + Math.round(v * 1000)) | 0, 7)).toBe(-693270009);
        // and what the options say by themselves is what they are without
        const same = new MeshBuilder();
        gambrel(same, new LocalFrame(0, 0, 0, 0), { ...o, over: 0.35, ends: [0.25, 0.25], thick: 0.14, flare: 0.5, edge: under, gutter: null });
        expect(same).toEqual(m);
    });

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

describe('a church', () => {
    const O = new LocalFrame(0, 0, 0, 0);
    it('the sides of a tower top stand where its body is, the first facing along u, from left to right', () => {
        for (const n of [4, 6, 8]) sideWalls(new MeshBuilder(), O, 1, 2, n, 3).forEach((w, i) => {
            const t = (i / n) * Math.PI * 2, [x, , z] = w.at(w.len / 2, 0);
            expect(x).toBeCloseTo(1 + 3 * Math.cos(t)); expect(z).toBeCloseTo(2 + 3 * Math.sin(t));
            expect(w.n[0]).toBeCloseTo(Math.cos(t)); expect(w.n[2]).toBeCloseTo(Math.sin(t));
            // seen from outside, to the right is up x out
            const [x1, , z1] = w.at(w.len, 0), [x0, , z0] = w.at(0, 0);
            expect((x1 - x0) * w.n[2] - (z1 - z0) * w.n[0]).toBeGreaterThan(0);
        });
        const m = new MeshBuilder();
        manySided(m, O, 1, 2, 6, [[3, 0], [3, 1]], c);
        let far = 0;
        for (let i = 0; i < m.pos.length; i += 3) far = Math.max(far, m.pos[i]!);
        expect(far).toBeCloseTo(4);
    });
    it('a hood hangs in between its foot and its top', () => {
        const h = hoodCurve([4, 0], [1, 6]);
        expect(h[0]).toEqual([4, 0]); expect(h.at(-1)![0]).toBeCloseTo(1); expect(h.at(-1)![1]).toBe(6);
        for (let i = 1; i < h.length; i++) expect(h[i]![0]).toBeLessThan(h[i - 1]![0]);
        expect(h[2]![0]).toBeLessThan(4 - 3 * h[2]![1] / 6);
    });
    it('a chancel end meets the box it is built on', () => {
        const m = new MeshBuilder();
        chancelEnd(m, O, 5, 0, 3, 1, 3, 0, 0.5, 4, 6, look, undefined, 0);
        let least = Infinity, wide = 0;
        for (let i = 0; i < m.pos.length; i += 3) { least = Math.min(least, m.pos[i]!); wide = Math.max(wide, Math.abs(m.pos[i + 2]!)); }
        expect(least).toBeCloseTo(5); expect(wide).toBeCloseTo(3);
    });
});

describe('town-kit yard pieces', () => {
    const at = (fn: (b: Yard) => void, month = 6) => {
        const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: () => 140, month };
        fn(b);
        expect(b.m.triangles).toBeGreaterThan(0);
        for (let i = 0; i < b.m.pos.length; i += 3) {
            expect(Number.isFinite(b.m.pos[i] + b.m.pos[i + 1] + b.m.pos[i + 2])).toBe(true);
            expect(Math.hypot(b.m.pos[i] - 100, b.m.pos[i + 2] + 50)).toBeLessThan(15);
            expect(b.m.pos[i + 1]).toBeGreaterThanOrEqual(139.4);
            expect(b.m.pos[i + 1]).toBeLessThan(146);
        }
        return b;
    };
    const pieces: [string, (b: Yard) => void][] = [
        ['bench', (b) => bench(b, 100, -50, 0.4, 1.8, undefined, true)],
        ['armchairs', (b) => armchairs(b, 100, -50, 0.4)],
        ['litterBin', (b) => litterBin(b, 100, -50, 0)],
        ['sortingBin', (b) => sortingBin(b, 100, -50, 0)],
        ['bollard', (b) => bollard(b, 100, -50)],
        ['treePit', (b) => treePit(b, 100, -50, 0)],
        ['bed', (b) => bed(b, 100, -50, 0, 3, 1)],
        ['lampPost', (b) => lampPost(b, 100, -50, 0)],
        ['bikeHoops', (b) => bikeHoops(b, 100, -50, 0, 4, 1)],
        ['cafeTable', (b) => cafeTable(b, 100, -50, 0)],
        ['stoneWall', (b) => stoneWall(b, [[95, -50], [104, -50], [104, -45]])],
        ['stoneWall, level at its top', (b) => { stoneWall(b, [[90, -50], [110, -50]], 0, 0.8, 143.5); const v = b.solid.trimesh().vertices; expect(Math.max(...v.filter((_, i) => i % 3 === 1))).toBeCloseTo(143.5, 2); stoneWall(b, [[90, -50], [110, -50]], 0, 0.8, 143.5); }],
        ['stepFlight', (b) => { stepFlight(b, [100, -50], [100, -56, 142.4], 2.4, new Color('#26282a')); const v = b.solid.trimesh().vertices.filter((_, i) => i % 3 === 1); expect(Math.max(...v)).toBeCloseTo(143.36, 1); }],
        ['churchyardGate', (b) => churchyardGate(b, 100, -50, 0.4, 2.4, { iron: true })],
        ['headstones', (b) => { expect(headstones(b, 100, -50, 0.2, 12, 9)).toBeGreaterThan(8); expect(headstones(b, 100, -50, 0.2, 12, 9, { skip: () => true })).toBe(0); }],
        ['pathLamp', (b) => { expect(pathLamp(b, 100, -50)).toBeGreaterThan(142); pathLamp(b, 101, -50, { ball: true }); }],
        ['picnicTable', (b) => picnicTable(b, 100, -50, 0)],
        ['hedge', (b) => hedge(b, [[96, -50], [104, -50], [104, -46]])],
        ['pickets', (b) => pickets(b, [[96, -50], [104, -50]])],
        ['patio', (b) => patio(b, 100, -50, 0, new Color('#c33'))],
        ['trampoline', (b) => trampoline(b, 100, -50, new Color('#2a5'))],
        ['swings', (b) => swings(b, 100, -50, 0)],
        ['sandbox', (b) => sandbox(b, 100, -50, 0)],
        ['dryer', (b) => dryer(b, 100, -50)],
        ['carpetRack', (b) => carpetRack(b, 100, -50, 0)],
        ['playhouse', (b) => playhouse(b, 100, -50, 0, new Color('#b33'))],
        ['greenhouse', (b) => greenhouse(b, 100, -50, 0)],
        ['beds', (b) => beds(b, 100, -50, 0)],
        ['woodpile', (b) => woodpile(b, 100, -50, 0)],
        ['compost', (b) => compost(b, 100, -50, 0)],
        ['grill', (b) => grill(b, 100, -50)],
        ['shrubs', (b) => shrubs(b, [96, -50], [104, -50], 5, 0.55, new Color('#c9537d'))],
        ['refuseHouse', (b) => refuseHouse(b, 100, -50, 0, new Color('#7a1f1c'))],
        ['bowl', (b) => bowl(b, 100, -50, 1)],
    ];
    for (const [name, fn] of pieces) it(`${name} draws on the ground where it is put`, () => { at(fn); });

    it('a stoneWall given its stones has none of the churchyards\' greys: its sides, top and ends', () => {
        const m = new MeshBuilder();
        stoneWall({ m, solid: new MeshBuilder(), y: () => 140, month: 1 }, [[95, -50], [104, -50]], 0.9, 0.7, undefined, [new Color('#ff0000')]);
        const col = m.geometry().getAttribute('color'), seen = new Set<string>();
        for (let i = 0; i < col.count; i++) seen.add([col.getX(i), col.getY(i), col.getZ(i)].map((v) => Math.round(v * 255)).join());
        expect(seen).toContain('255,0,0');
        expect(seen.size).toBe(2);   // the stones, and the dark joints between them
    });

    it('a turned shape closes in a point', () => {
        const m = new MeshBuilder();
        lathe(m, f, 0, 0, [[0.3, 0], [0.3, 0.5], [0, 0.8]], c, 8);
        expect(m.triangles).toBe(8 * 2 + 8);
    });

    it('placeChance is the same for the same place and between 0 and 1', () => {
        const a = placeChance(12.5, -40, 3);
        expect(placeChance(12.5, -40, 3)).toBe(a);
        expect(a).toBeGreaterThanOrEqual(0);
        expect(a).toBeLessThan(1);
    });

    it('summer and blooming follow the month', () => {
        const b = (month: number): Yard => ({ m: new MeshBuilder(), solid: new MeshBuilder(), y: () => 0, month });
        expect(summer(b(7))).toBe(true);
        expect(summer(b(12))).toBe(false);
        expect(blooming(b(4))).toBe(true);
        expect(blooming(b(1))).toBe(false);
    });
});
