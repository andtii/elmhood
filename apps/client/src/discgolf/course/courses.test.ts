import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Mesh, Raycaster, Vector3 } from 'three';
import { boardProblem, inRing, sampleGrid, type BoardsFile, type CourseHole } from '@elmhood/protocol';
import { MeshBuilder, type GenTile } from '@elmhood/town-kit';
import { segDist } from '../../../../../packages/protocol/src/segment.ts';
import { clearTrees, distToLine, inClearing, type XZ } from '../../world/nature/clearings.ts';
import { addAround, nothingAround } from './around.ts';
import { beechWood, clearingsOf, COURSES, coursesOf, fairwayOf, fromMarker, LIT, tileAt, windowTiles, type Course } from './courses.ts';
import { addCourse, mapBoard, teeFrames, type Parts } from './ground.ts';
import { night, pathLamps } from './night.ts';

const tiles = resolve(process.cwd(), '../../town/tiles');
const read = new Map<string, GenTile | null>();
const tileOf = (id: string): GenTile | null => {
    if (!read.has(id)) { let t = null; try { t = JSON.parse(readFileSync(resolve(tiles, id, 'tile.gen.json'), 'utf8')) as GenTile; } catch { /* none */ } read.set(id, t); }
    return read.get(id)!;
};
const parts = (): Parts => ({ solid: new MeshBuilder(), walk: new MeshBuilder(), boards: [], lit: night(), baskets: [] });

// a course of eighteen holes over two tiles: each 60 m to the east, a dogleg every third
const spot = (x: number, z: number) => ({ x, z });
const eighteen: CourseHole[] = Array.from({ length: 18 }, (_, i) => ({
    n: i + 1, par: i % 5 === 4 ? 4 : 3, length: 60, tee: spot(215, -10 - i * 12), basket: spot(275, -10 - i * 12), ...(i % 3 === 2 ? { via: [spot(245, -14 - i * 12)] } : {}),
}));
const look = { board: 'b18', title: 'Skogen', sign: ['Skogen', 'DiscGolfPark'] as [string, string], at: [210, -4] as XZ, map: { x0: 190, x1: 300, z0: -240, z1: -1 } };
const flat = { id: '+0_+0', roads: [{ edge: 'w1:0', kind: 'path', width: 2, pts: [[0, -120], [249, -120]] }, { edge: 'w2:0', kind: 'residential', width: 6, pts: [[0, -5], [249, -5]] }], buildings: [{ footprint: [[1, -1], [2, -1], [2, -2]] }], areas: [{ kind: 'residential', ring: [[0, 0], [9, 0], [9, -9]] }, { kind: 'forest', ring: [] }] } as unknown as GenTile;

describe('a disc golf course', () => {
    const [c] = coursesOf([{ courses: [look, { ...look, board: 'none' }] }], [{ id: 'b18', kind: 'discgolf', name: '18', x: 210, z: -4, holes: eighteen }]);
    it('is its look and its board\'s holes; a look without a board is none', () => {
        expect(c!.holes.length).toBe(18);
        expect(fairwayOf(eighteen[2]!)).toEqual([[215, -34], [245, -38], [275, -34]]);
        expect(coursesOf([{ courses: [look] }], []).length).toBe(0);
        expect(windowTiles(look).sort()).toEqual(['+0_+0', '+1_+0']);
    });
    it('stands a tile at a time: each tee with its sign and each basket once', () => {
        const west = parts(), east = parts();
        addCourse(c!, '+0_+0', () => 100, nothingAround(), west);
        addCourse(c!, '+1_+0', () => 100, nothingAround(), east);
        expect([west.boards.length, west.baskets.length, east.boards.length, east.baskets.length]).toEqual([18, 0, 0, 18]);
        expect(east.baskets[0]).toMatchObject({ x: 275, y: 100, z: -10, yaw: Math.PI / 2 });   // its text down the fairway
        expect(west.walk.trimesh().indices.length).toBeGreaterThan(0);
    });
    it('draws a second pad and a drop sign without extra baskets or playable holes', () => {
        const course: Course = { ...c!, details: { 1: { left: true, extra: [
            { at: [230, -14], length: 45 }, { at: [265, -14], length: 11, drop: true },
        ] } } };
        const a = parts(), b = parts();
        addCourse(course, '+0_+0', () => 100, nothingAround(), a);
        addCourse(course, '+1_+0', () => 100, nothingAround(), b);
        expect([a.boards.length, b.boards.length, b.baskets.length]).toEqual([19, 1, 18]);
        expect(a.boards[0]!.from[2]).toBeLessThan(-10);
        expect(course.holes[0]!.tee).toEqual(spot(215, -10));
        expect(course.holes).toHaveLength(18);
        expect(inClearing([230, -19], clearingsOf(course))).toBe(true);
    });
    it('puts a sign where it was measured, a mat on its deck, and what stands round the holes', () => {
        const course: Course = { ...c!, floor: true, pipe: '#3aa655', details: { 1: { sign: [2, -2.5], pad: { l: 2.8, w: 2, deck: 1.8 }, extra: [{ at: [230, -14], length: 45, sign: false }] } },
            things: [
                { kind: 'rock', at: [220, -15], r: 0.6 }, { kind: 'heap', at: [222, -15], r: 1.4, h: 0.5 }, { kind: 'table', at: [225, -15], a: 0 }, { kind: 'log', at: [228, -15], a: 1, l: 4, r: 0.2 }, { kind: 'stump', at: [232, -15], r: 0.3, h: 0.8 },
                { kind: 'plate', at: [235, -15], a: 0, y: 1, w: 0.4, h: 0.3, text: 'NEXT\nTEE', ink: '#fff', paper: '#222', posts: 1 }, { kind: 'rock', at: [260, -15], r: 0.6 },
            ] };
        const [x, , z] = teeFrames(course, course.holes[0]!).sign.P(0, 0, 0);
        expect([x, z]).toEqual([expect.closeTo(217), expect.closeTo(-12.5)]);
        const bare = parts(), full = parts(), east = parts();
        addCourse({ ...course, things: undefined }, '+0_+0', () => 100, nothingAround(), bare);
        addCourse(course, '+0_+0', () => 100, nothingAround(), full);
        addCourse({ ...course, holes: [], things: course.things }, '+1_+0', () => 100, nothingAround(), east);
        expect([bare.boards.length, full.boards.length, east.boards.length]).toEqual([18, 19, 0]);   // the second mat has no sign, the plate is a board
        expect(full.solid.geometry().getAttribute('position').count).toBeGreaterThan(bare.solid.geometry().getAttribute('position').count);
        expect(full.walk.trimesh().indices.length).toBeGreaterThan(bare.walk.trimesh().indices.length);
        expect(east.walk.trimesh().indices.length).toBeGreaterThan(0);
    });
    it('grows what is scattered in its beech wood as beech on a floor of leaves, and leaves every other tile as it is', () => {
        const ring: XZ[] = [[0, 0], [10, 0], [10, -10], [0, -10]], trees = [...Array.from({ length: 400 }, (_, i) => [0.25 + (i % 20) * 0.5, -0.25 - Math.floor(i / 20) * 0.5, 1, 'f']), [5, -6, 1, 'g'], [20, -5, 1, 'f']] as GenTile['trees'];
        const areas = ['residential', 'forest', 'pitch'].map((kind) => ({ id: kind, kind, ring })), tile = { trees, areas, bounds: { minX: 0, maxX: 250, minZ: -250, maxZ: 0 } };
        const t = beechWood(tile, [ring]);
        // (a beech wood is open: about half of them, always the same; what stands outside, and a garden's tree, stay)
        const grown = t.trees.filter((q) => q[3] === 'fk');
        expect(grown.length / 400).toBeGreaterThan(0.4);
        expect(grown.length / 400).toBeLessThan(0.54);
        expect(beechWood(tile, [ring]).trees).toEqual(t.trees);
        expect(t.trees.slice(grown.length).map((q) => q[3])).toEqual(['g', 'f']);
        expect(t.areas.map((a) => a.kind)).toEqual(['residential', 'forest', 'beech', 'pitch']);
        expect(beechWood(tile, [ring.map(([x, z]): XZ => [x + 300, z])])).toBe(tile);
        expect(beechWood(tile, [])).toBe(tile);
    });
    it('lays a sign flat on its deck where that is how it is', () => {
        const flat: Course = { ...c!, details: { 1: { sign: [-2, -0.8], pad: { l: 2.8, w: 2, deck: 1.8, flat: true } } } }, p = parts();
        addCourse(flat, '+0_+0', () => 100, nothingAround(), p);
        const b = p.boards[0]!;
        expect(b.rise![1]).toBeCloseTo(0);
        expect(Math.hypot(b.rise![0], b.rise![2])).toBeCloseTo(0.64);
        expect(b.from[1]).toBeCloseTo(100.065);
    });
    it('keeps the scattered trees off its fairways, tees, baskets and map board', () => {
        const cs = clearingsOf(c!);
        for (const p of [[245, -10], [215, -16], [275, -4.5], [210, -2]] as XZ[]) expect(inClearing(p, cs)).toBe(true);
        expect(inClearing([150, -100], cs)).toBe(false);
    });
    it('lights its tile\'s paths, not the fairways, and draws a tile once on its boards', () => {
        const lit = parts();
        pathLamps(flat, new Set(['w1']), [c!], () => 100, lit.solid, lit.walk, lit.lit);
        expect(lit.lit.lamps.length).toBeGreaterThan(5);
        for (const l of lit.lit.lamps) expect(Math.min(...eighteen.map((h) => distToLine([l.x, l.z], fairwayOf(h))))).toBeGreaterThan(3);
        const none = parts();
        pathLamps(flat, new Set(), [c!], () => 100, none.solid, none.walk, none.lit);
        expect(none.lit.lamps.length).toBe(0);
        const a = nothingAround();
        expect([addAround(a, flat), addAround(a, flat), a.paths.length, a.streets.length, a.houses.length, a.homes.length]).toEqual([true, false, 1, 1, 1, 1]);
    });
});

/** How much the ground differs under a tee pad (m). */
function slope(line: XZ[], h: (x: number, z: number) => number) {
    const [t, n] = line as [XZ, XZ], a = Math.atan2(n[1] - t[1], n[0] - t[0]), hs: number[] = [];
    for (const u of [-1.5, 0, 1.5]) for (const v of [-0.8, 0.8]) hs.push(h(t[0] + Math.cos(a) * u - Math.sin(a) * v, t[1] + Math.sin(a) * u + Math.cos(a) * v));
    return Math.max(...hs) - Math.min(...hs);
}

describe('the town\'s courses, on their real ground', () => {
    it('every disc golf board is one the server takes, and has its look where the tile says one', () => {
        let boards = 0;
        for (const id of readdirSync(tiles)) {
            let f: BoardsFile;
            try { f = JSON.parse(readFileSync(resolve(tiles, id, 'games.json'), 'utf8')) as BoardsFile; } catch { continue; }
            for (const b of f.boards) if (b.kind === 'discgolf') { expect(boardProblem(b), b.id).toBe(''); boards++; }
        }
        expect(boards).toBeGreaterThan(0);
        expect(new Set(COURSES.map((c) => c.board)).size).toBe(COURSES.length);
    });
    it('shows both maps to readers on the path between the two courses', () => {
        for (const id of ['discgolf9', 'discgolf18']) {
            const c = COURSES.find(o => o.board === id)!;
            const around = nothingAround();
            addAround(around, tileOf(tileAt(c.at))!);
            const { from, to } = mapBoard(c, () => 0, around);
            const east = id === 'discgolf9';
            expect(from[0] > c.at[0]).toBe(east);
            expect(from[2] > to[2]).toBe(east);
        }
    });
    for (const c of COURSES) describe(`${c.board}`, () => check(c));
});

function check(c: Course) {
    const starts = c.holes.flatMap((h) => [
        { h, marker: undefined },
        ...(c.details?.[h.n]?.extra ?? []).map((marker) => ({ marker, h: fromMarker(h, marker) })),
    ]);
    const mats = starts.filter(({ marker }) => !marker?.drop).map(({ h }) => h);
    const spots = [
        ...starts.map(({ h }) => ({ what: `tee ${h.n}`, p: fairwayOf(h)[0]! })),
        ...c.holes.map((h) => ({ what: `basket ${h.n}`, p: fairwayOf(h).at(-1)! })),
    ];
    const signs = starts.filter(({ marker }) => marker?.sign !== false).map(({ h, marker }) => {
        const [x, , z] = teeFrames(c, h, marker).sign.P(0, 0, 0);
        return { what: `sign ${h.n}`, p: [x, z] as XZ };
    });
    it('its holes are as long as their signs say', () => {
        for (const { h } of starts) {
            const l = fairwayOf(h);
            let d = 0;
            for (let i = 1; i < l.length; i++) d += Math.hypot(l[i]![0] - l[i - 1]![0], l[i]![1] - l[i - 1]![1]);
            expect(Math.abs(d - h.length), `hole ${h.n}: ${d.toFixed(1)} m`).toBeLessThan(3);
        }
    });
    it('no tee, sign, basket or board stands in a house, in water, on a path or by a trunk', () => {
        const cs = clearingsOf(c);
        for (const { what, p } of [...spots, ...signs, { what: 'board', p: c.at }]) {
            const t = tileOf(tileAt(p));
            expect(t, `${what}: no tile`).toBeTruthy();
            for (const b of t!.buildings) expect(inRing(b.footprint, p[0], p[1]), `${what} in ${b.id}`).toBe(false);
            for (const a of t!.areas) if (a.kind === 'water') expect(inRing(a.ring, p[0], p[1]), `${what} in water`).toBe(false);
            for (const r of t!.roads) for (let i = 1; i < r.pts.length; i++)
                expect(segDist(p[0], p[1], r.pts[i - 1]!, r.pts[i]!), `${what} on ${r.edge}`).toBeGreaterThan(r.width / 2 + 0.5);
            for (const [x, z] of [...clearTrees(t!, cs).trees, ...COURSES.flatMap((course) => course.trees ?? [])]) expect(Math.hypot(x - p[0], z - p[1]), `${what}: a trunk`).toBeGreaterThan(1.5);
        }
    });
    it('nothing round it stands on a tee, at a basket or on a path, but the plates and what fell across a lane', () => {
        for (const t of c.things ?? []) {
            if (t.kind === 'plate' || t.kind === 'log') continue;
            const r = t.kind === 'table' ? 1.2 : t.r;
            for (const { what, p } of spots) expect(Math.hypot(t.at[0] - p[0], t.at[1] - p[1]), `${t.kind} at ${t.at} and ${what}`).toBeGreaterThan(r + 0.9);
            for (const road of tileOf(tileAt(t.at))!.roads) for (let i = 1; i < road.pts.length; i++)
                expect(segDist(t.at[0], t.at[1], road.pts[i - 1]!, road.pts[i]!), `${t.kind} at ${t.at} on ${road.edge}`).toBeGreaterThan(road.width / 2 + r * 0.6);
        }
    });
    it('its tees lie flat enough to stand on', () => {
        for (const h of mats) {
            const l = fairwayOf(h), g = tileOf(tileAt(l[0]!))!.terrain[0]!;
            expect(slope(l, (x, z) => sampleGrid(g, x, z)), `tee ${h.n}`).toBeLessThan(0.6);
        }
    });
    it('its tees\' mats lie whole on their gravel: turf is what one sees from above', () => {
        const ray = new Raycaster(), down = new Vector3(0, -1, 0);
        for (const id of new Set(mats.map((h) => tileAt(fairwayOf(h)[0]!)))) {
            const g = tileOf(id)!.terrain[0]!, p = parts();
            addCourse(c, id, (x, z) => sampleGrid(g, x, z), nothingAround(), p);
            const geo = p.solid.geometry(), col = geo.getAttribute('color'), mesh = new Mesh(geo);
            for (const h of mats) {
                const [t, n] = fairwayOf(h) as [XZ, XZ];
                if (tileAt(t) !== id) continue;
                const a = Math.atan2(n[1] - t[1], n[0] - t[0]);
                for (let u = -1.35; u < 1.4; u += 0.27) for (let v = -0.6; v < 0.7; v += 0.24) {
                    const x = t[0] + Math.cos(a) * u - Math.sin(a) * v, z = t[1] + Math.sin(a) * u + Math.cos(a) * v;
                    ray.set(new Vector3(x, sampleGrid(g, x, z) + 0.9, z), down);
                    const i = ray.intersectObject(mesh)[0]!.face!.a;
                    expect(col.getY(i), `tee ${h.n} at ${u.toFixed(2)}, ${v.toFixed(2)}`).toBeGreaterThan(col.getX(i) * 1.5);
                }
            }
            geo.dispose();
        }
    });
    it('no hole\'s basket or tee is in the way of another\'s, on either course', () => {
        const all = COURSES.flatMap((o) => o.holes.flatMap((h) => [{ w: `${o.board} tee ${h.n}`, p: fairwayOf(h)[0]! }, { w: `${o.board} basket ${h.n}`, p: fairwayOf(h).at(-1)! }]));
        for (const { what, p } of spots) for (const o of all) if (o.w !== `${c.board} ${what}`) expect(Math.hypot(o.p[0] - p[0], o.p[1] - p[1]), `${what} and ${o.w}`).toBeGreaterThan(8);
    });
    it('its lit paths are in its tiles', () => {
        const there = new Set(windowTiles(c).flatMap((id) => tileOf(id)?.roads.map((r) => r.edge.split(':')[0]!) ?? []));
        expect([...LIT].some((w) => there.has(w))).toBe(true);
    });
}
