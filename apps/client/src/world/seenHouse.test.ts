// A house and its garden as they were seen (looks.ts): the openings of its walls, battens, a flat-roofed end, a floor by the ground in
// front (town-kit's seen-walls.ts, tile-looks.ts), and what stands between it and the street (gardens/seen.ts).
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { cellarGate, roomsFit, sidesSaid, FacadeStyle, MeshBuilder, OVER_HOME, OVER_SMALL, addBuilding, applyLooks, bayHead, buildingFacade, frontDoor, garageOpenings, gardenBuildings, isBay, isBeside, lowOver, lowParts, mainDoor, namedWalls, openingsFit, placeOpenings, readCode, refineBuildings, roofParts, splitRows, wallTopAt, wallsOf, type GenBuilding, type GenTile, type HouseLooks, type TileLook, type XZ, houseLook } from '@elmhood/town-kit';
import { planGardens } from './gardens/plan.ts';
import { layStretches } from './gardens/seen.ts';
import { gardenGeo } from './gardens/gardenGeo.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { segDist, segsCross } from '../../../../packages/protocol/src/segment.ts';
import { STREET } from '../../../../packages/protocol/src/street.ts';
import { shapeGround } from './ground/shape.ts';
import { sampleGrid } from './terrain.ts';
import { lookLoaders } from './tileIndex.ts';
import { siteOf } from './site.ts';

// an L with its front to the south (z grows): the wing at the right end stands 5 m out before the main body, a street 8 m farther
const ring: XZ[] = [[0, 0], [16, 0], [16, 15], [6, 15], [6, 10], [0, 10]];
const house = (o: Partial<GenBuilding> = {}): GenBuilding => ({
    id: 'w1', kind: 'yes', footprint: ring, base: 10, ground: 9.4, height: 3, levels: 1, roof: { shape: 'gabled', height: 3 }, heightSource: 'laser', rect: 0.88,
    obb: { cx: 8, cz: 7.5, angle: Math.PI / 2, len: 15, wid: 16 }, area: 210, ...o,
});
/** The ground falls to the street: 10 m up behind the house, 9.4 before it. */
const terrain = { step: 5, n: 51, origin: [-100, -100] as XZ, heights: Array.from({ length: 51 * 51 }, (_, i) => (-100 + 5 * Math.floor(i / 51) < 10 ? 10 : 9.4)) };
const tile = (b: GenBuilding): GenTile => ({
    id: '+0_+0', tx: 0, ty: 0, bounds: { minX: -100, maxX: 150, minZ: -100, maxZ: 150 }, terrain: [terrain], areas: [], rails: [], trees: [], props: [], buildings: [b],
    roads: [{ edge: 'r', kind: 'residential', width: 6, pts: [[-90, 26], [140, 26]], surface: 'asphalt' }],
});
const LOOK = {
    wall: '#a03232', trim: '#1e1f21', type: 'attic', walls: 'wood', boards: 'lying', roofShape: 'gabled', ridge: 180, front: 180, porch: 'steps', dormers: 0, chimneys: 0, bay: false, gable: false,
    openings: { front: [{ at: 0.8, w: 0.9, h: 2, kind: 'door' }, { at: -1.6, w: 2.4, h: 2.1, kind: 'garage' }], front2: [{ at: 1.5, w: 1.6, h: 1.1, panes: 2 }, { at: -0.8, w: 0.9, h: 2, kind: 'door' }] },
} as const satisfies TileLook;
const seen = (l: Partial<TileLook> = {}, b = house()) => refineBuildings(applyLooks([b], { w1: { ...LOOK, ...l } }, terrain))[0]!;
const draw = (b: GenBuilding) => {
    const m = new MeshBuilder(), solid = new MeshBuilder(), site = { groundAt: () => 9.4 };
    addBuilding(m, b, { street: [8, 26], ...site, details: { solid, site } });
    const g = m.geometry(), p = g.getAttribute('position')!, f = g.getAttribute('facadeB')!, a = g.getAttribute('facadeA')!;
    return Array.from({ length: p.count }, (_, i) => ({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), style: f.getX(i), door: a.getW(i) }));
};

/** How high its gutter hangs: the roof goes out over the walls, and down as it goes. */
const gutterOf = (b: GenBuilding, over = OVER_HOME) => b.base + b.height - (over * b.roof.height) / (roofParts(b)?.[0]?.W ?? b.obb.wid / 2);

/** The garages the map lacks (garden.buildings) that stand more than half a metre into another building, or in a street. */
function inTheWay(t: GenTile, looks: HouseLooks): string[] {
    const { list } = gardenBuildings(t.buildings, looks, t.terrain[0]!), IN = 0.5;
    return list.filter((b) => isBeside(b.id)).flatMap((b) => {
        const { cx, cz, angle, len, wid } = b.obb, [c, s] = [Math.cos(angle), Math.sin(angle)], pts: XZ[] = [];
        for (let u = IN - len / 2; u <= len / 2 - IN; u += 0.25) for (let v = IN - wid / 2; v <= wid / 2 - IN; v += 0.25) pts.push([cx + u * c - v * s, cz + u * s + v * c]);
        return [
            ...list.filter((q) => q !== b && pts.some(([x, z]) => inRing(q.footprint, x, z))).map((q) => `${b.id} stands in ${q.id}: is it on the map already?`),
            ...t.roads.filter((r) => pts.some(([x, z]) => r.pts.some((p, i) => i > 0 && segDist(x, z, r.pts[i - 1]!, p) < r.width / 2))).map((r) => `${b.id} stands in the street ${r.edge}`),
        ];
    });
}

describe('a house as it was seen', () => {
    it('a further door at the ground has a step before it, one up at a balcony none under it', () => {
        const back = (y?: number) => draw(seen({ openings: { front: [{ at: 0.8, w: 0.9, h: 2, kind: 'door', main: true }], back: [{ at: 5, w: 0.9, h: 2, kind: 'door', ...(y && { y }) }] } }, house({ height: 6 })));
        // (the back wall is z = 0; what stands half a metre out from it)
        const out = (y?: number) => back(y).filter((v) => Math.abs(v.z + 0.5) < 0.02 && Math.abs(v.x - 11) < 1).length;
        expect([out() > 0, out(3.8)]).toEqual([true, 0]);
    });

    it('a door seen in the short side of a veranda is its front door, garden and all; a made-up one never goes there', () => {
        const narrow = { footprint: [[0, 0], [16, 0], [16, 11.7], [6, 11.7], [6, 10], [0, 10]] as XZ[] };
        const door = { at: 0.85, w: 0.95, h: 2.05, kind: 'door', main: true } as const;
        const b = seen({ openings: { front: [], left2: [door] } }, house(narrow)), d = frontDoor(b, buildingFacade(b, { street: [8, 26] })!)!;
        expect([Math.round(d.x), Math.round(d.nx)]).toEqual([6, -1]);
        expect(planGardens(tile(b)).length).toBe(1);
        const made = house(narrow);
        expect(frontDoor(made, { ...buildingFacade(made, { street: [8, 26] })!, doorEdge: 3 })).toBeNull();
    });
    describe('a room of glass built onto a wall', () => {
        // on the right wall (x 16, z 0 to 15; seen from the street its left corner is the one by the street), out over the lawn to the east
        const room = { wall: 'right', at: 7.5, w: 4, deep: 3, h: 2.4 } as const, fit = (o: Partial<TileLook> = {}, others: GenBuilding[] = [], roads?: GenTile['roads']) => roomsFit([seen({ glassRooms: [room], ...o }), ...others], terrain, roads)[0]!;
        const ringOf = (b: GenBuilding) => b.glassRooms!.map((o) => o.stands!.ring.map((p) => p.map((v) => Math.round(v * 100) / 100)));
        it('stands where it was seen, lit as the other windows and solid', () => {
            const b = fit(), [r] = ringOf(b);
            expect([Math.min(...r!.map((p) => p[0]!)), Math.max(...r!.map((p) => p[0]!)), Math.min(...r!.map((p) => p[1]!)), Math.max(...r!.map((p) => p[1]!))]).toEqual([16, 19, 5.5, 9.5]);
            const out = draw(b).filter((v) => v.x > 16.5 && v.z > 5 && v.z < 10);
            expect(out.filter((v) => v.style === FacadeStyle.Glass).length).toBeGreaterThan(20);
            const m = new MeshBuilder(), solid = new MeshBuilder(), site = { groundAt: () => 9.4 };
            addBuilding(m, b, { street: [8, 26], ...site, details: { solid, site } });
            const p = solid.geometry().getAttribute('position')!, far = Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i)] as const).filter(([x]) => x > 18.9);
            // (from under the ground there to its roof)
            expect(Math.min(...far.map((v) => v[1]))).toBeLessThan(9.4);
            expect(Math.max(...far.map((v) => v[1]))).toBeGreaterThan(11.5);
        });
        it('keeps to its own half of what lies between two homes, out of the street, and from the front door', () => {
            const next = (x: number) => ({ ...house(), id: 'w2', area: 210, footprint: ring.map(([a, z]): XZ => [a + x, z]), obb: { ...house().obb, cx: 8 + x } });
            expect(Math.max(...ringOf(fit({}, [next(40)]))[0]!.map((p) => p[0]!))).toBe(19);
            // (4 m between them: 2 m each)
            expect(Math.max(...ringOf(fit({}, [next(20)]))[0]!.map((p) => p[0]!))).toBe(18);
            expect(fit({}, [next(17.5)]).glassRooms).toEqual([]);
            expect(fit({}, [], [{ edge: 'r', kind: 'residential', width: 6, pts: [[19, -50], [19, 50]], surface: 'asphalt' }]).glassRooms).toEqual([]);
            expect(fit({ glassRooms: [{ wall: 'front2', at: 5 }] }).glassRooms).toEqual([]);
        });
        it('has nothing of the garden in it, and no path through it', () => {
            const all = (rooms: boolean) => { let n = 0; for (let k = 0; k < 60; k++) {
                const b = { ...fit({ glassRooms: [{ ...room, w: 12, deep: 4 }], garden: { plants: [[17, -4, 'bush', 1]] } }), id: `h${k}` }, g = planGardens(tile(rooms ? b : { ...b, glassRooms: undefined }))[0]!;
                const inside = (x: number, z: number) => x > 16.05 && x < 19.95 && z > 1.6 && z < 13.4;
                n += g.things.filter((t) => inside(t.x, t.z)).length + g.strips.flatMap((s) => [0, 0.25, 0.5, 0.75, 1].map((q): XZ => [s.a[0] + (s.b[0] - s.a[0]) * q, s.a[1] + (s.b[1] - s.a[1]) * q])).filter((q) => inside(...q)).length;
            } return n; };
            expect(all(false)).toBeGreaterThan(0);
            expect(all(true)).toBe(0);
        });
    });
    it('has a round window, or the upper half of one, where somebody saw it', () => {
        // (the house's own front, at z 15 from x 6 to 16; the floor a plinth's height over the ground before it)
        const glass = (round: true | 'half') => {
            const b = seen({ openings: { front: [{ at: 5, w: 1, h: 1, y: 1, round }] } });
            const p = draw(b).filter((v) => v.style === FacadeStyle.Glass && v.z > 15), y = p.map((v) => v.y), low = b.base + (b.foot ?? 0) + 1, c = low + (round === 'half' ? 0 : 0.5);
            for (const v of p) expect(Math.hypot(v.x - 11, v.y - c)).toBeLessThan(0.501);
            return { n: p.length, x: [Math.min(...p.map((v) => v.x)), Math.max(...p.map((v) => v.x))].map((v) => +v.toFixed(2)), y: [Math.min(...y) - low, Math.max(...y) - low].map((v) => Math.round(v * 100) / 100 + 0) };
        };
        expect(glass(true)).toEqual({ n: 18, x: [10.5, 11.5], y: [0, 1] });
        expect(glass('half')).toEqual({ n: 10, x: [10.5, 11.5], y: [0, 0.5] });
    });
    it('knows the third wall back too, and puts openings and another colour on it', () => {
        // three steps back from the street, from the right: 6, 5 and 5 m wide, 5 m deep each
        const steps = house({ footprint: [[0, 0], [16, 0], [16, 15], [10, 15], [10, 10], [5, 10], [5, 5], [0, 5]] });
        const b = seen({ openings: { front: [], front3: [{ at: 2, w: 1, h: 2, kind: 'door', main: true }] }, sides: { front3: { wall: '#00ff00' } } }, steps), walls = wallsOf(new MeshBuilder(), b), n = namedWalls(b, walls);
        expect([n.front?.L, n.front2?.L, n.front3?.L, n.left?.L, n.left2?.L, n.left3?.L, n.right3]).toEqual([6, 5, 5, 5, 5, 5, undefined]);
        const [door] = placeOpenings(new MeshBuilder(), b), [x, , z] = door!.wall.w.at(door!.a, 0);
        expect([x, z].map((v) => Math.round(v * 10) / 10)).toEqual([2, 5]);
        expect(mainDoor(b, [door!])).toBe(door);
        expect([...sidesSaid(b).keys()]).toEqual([n.front3!.i]);
    });
    it('knows its walls by their names, and left from right as seen from the street', () => {
        const b = seen(), n = namedWalls(b, wallsOf(new MeshBuilder(), b));
        expect([n.front?.L, n.front2?.L, n.left?.L, n.left2?.L, n.right?.L, n.back?.L]).toEqual([10, 6, 10, 5, 15, 16]);
        // the front looks south: seen from there, left is west
        const at = placeOpenings(new MeshBuilder(), b).map((p) => { const [x, , z] = p.wall.w.at(p.a, 0); return [Math.round(x * 10) / 10, Math.round(z * 10) / 10]; });
        expect(at).toEqual([[6.8, 15], [14.4, 15], [1.5, 10], [5.2, 10]]);
    });
    it('takes the long piece of a wall for the wall, not a short one a hand\'s breadth farther out', () => {
        const b = seen({ openings: { right: [{ at: 1.2, w: 0.8, h: 1.1 }] } }, house({ footprint: [[0, 0], [16.2, 0], [16.2, 4], [16, 4], [16, 15], [6, 15], [6, 10], [0, 10]] }));
        const [w] = placeOpenings(new MeshBuilder(), b), [x, , z] = w!.wall.w.at(w!.a, 0);
        expect([w!.wall.L, x, z].map((v) => Math.round(v * 10) / 10)).toEqual([11, 16, 13.8]);
    });
    it('goes on past the end of a wall the outline cuts in two, whichever way the outline goes round', () => {
        // the front, 10 m, is cut 6 m from its left corner: the left piece is the wall by its name
        const cut: XZ[] = [[0, 0], [16, 0], [16, 15], [12, 15], [6, 15], [6, 10], [0, 10]];
        for (const footprint of [cut, [...cut].reverse()]) {
            const b = seen({ openings: { front: [{ at: 1, w: 0.9, h: 2, kind: 'door' }, { at: 7.5, w: 1.2, h: 1.1 }] } }, house({ footprint }));
            expect(placeOpenings(new MeshBuilder(), b).map((p) => { const [x, , z] = p.wall.w.at(p.a, 0); return [p.wall.L, Math.round(x * 10) / 10, Math.round(z * 10) / 10]; })).toEqual([[6, 7, 15], [4, 13.5, 15]]);
            // neither piece has made-up windows (where they meet, at x 12)
            expect(draw(b).filter((q) => Math.round(q.style) === FacadeStyle.House && q.x === 12 && q.y < 9.5).map((q) => q.door)).toEqual([-2, -2]);
        }
        // round a corner is another wall: the opening stays where it was said, out of its own
        expect(placeOpenings(new MeshBuilder(), seen({ openings: { front: [{ at: 12, w: 1, h: 1 }] } }))[0]!.wall.L).toBe(10);
    });
    it('has its front door where it was seen: in the wall set back, unless another is said to be it', () => {
        const at = (b: GenBuilding) => { const d = frontDoor(b, buildingFacade(b)!)!; return [Math.round(d.x * 10) / 10, d.z, Math.round(d.nz)]; };
        expect(at(seen())).toEqual([5.2, 10, 1]);
        const front = [{ ...LOOK.openings.front[0], main: true }];
        expect(at(seen({ openings: { ...LOOK.openings, front } }))).toEqual([6.8, 15, 1]);
        expect(mainDoor(seen(), placeOpenings(new MeshBuilder(), seen()))?.o.at).toBe(-0.8);
    });
    it('gets no made-up windows in those walls, and keeps them in the others', () => {
        const l = draw(seen()), walls = l.filter((q) => Math.round(q.style) === FacadeStyle.House && q.y < 9.5);
        const blind = walls.filter((q) => q.door === -2);
        expect(blind.length).toBeGreaterThan(0);
        expect(blind.every((q) => q.z >= 10)).toBe(true);
        expect(walls.some((q) => q.door > -1.5 && q.z < 0.01)).toBe(true);
        // two panes are one sheet of glass, as big as was said
        const glass = l.filter((q) => q.style === FacadeStyle.Glass);
        expect(glass).toHaveLength(4);
        expect(Math.max(...glass.map((q) => q.x)) - Math.min(...glass.map((q) => q.x))).toBeCloseTo(1.6, 3);
    });
    it('draws the door of a garage by itself in its colour, as many as were seen, instead of the made-up white one', () => {
        const alone = (l: Partial<TileLook>, w = 7) => refineBuildings(applyLooks([{ ...house(), kind: 'garage', footprint: [[0, 0], [w, 0], [w, 6], [0, 6]], rect: 1, obb: { cx: w / 2, cz: 3, angle: 0, len: w, wid: 6 }, area: 6 * w, height: 2.5 }], { w1: { wall: '#a03232', plain: true, front: 180, ...l } }, terrain))[0]!;
        const doors = (b: GenBuilding) => garageOpenings(new MeshBuilder(), b, buildingFacade(b)!.doorEdge!).map((d) => { const [x, , z] = d.wall.w.at(d.a, 0); return [Math.round(x * 10) / 10, z, d.o.w, d.o.colour]; }).sort();
        expect(doors(alone({}))).toEqual([]);
        expect(doors(alone({ garage: '#223344' }))).toEqual([[3.5, 6, 2.5, '#223344']]);
        expect(doors(alone({ garage: '#223344', garageDoors: 2 }))).toEqual([[2.1, 6, 2.4, '#223344'], [4.9, 6, 2.4, '#223344']]);
        // no room for two
        expect(doors(alone({ garage: '#223344', garageDoors: 2 }, 5))).toEqual([[2.5, 6, 2.5, '#223344']]);
        const said = alone({ openings: { front: [{ at: 1.6, w: 2.4, h: 2, kind: 'gate', colour: '#111111' }, { at: 5, w: 0.9, h: 2, kind: 'door', colour: '#eeeeee' }] } });
        expect(doors(said)).toEqual([[1.6, 6, 2.4, '#111111'], [5, 6, 0.9, '#eeeeee']]);
        // the shader draws none in that wall, and its windows only in the others
        for (const b of [said, alone({ garage: '#223344' })]) {
            const walls = draw(b).filter((q) => Math.round(q.style) === FacadeStyle.Garage && q.y < 9.5);
            expect(walls.filter((q) => q.door === -2).every((q) => q.z > 5.9)).toBe(true);
            expect(walls.some((q) => q.door === -2)).toBe(true);
            expect(walls.some((q) => q.door >= 0)).toBe(false);
        }
        // and none at all where every wall was said to be bare
        const bare = draw(alone({ openings: { front: [], left: [], right: [], back: [] } })).filter((q) => Math.round(q.style) === FacadeStyle.Garage && q.y < 9.5);
        expect(bare.length).toBeGreaterThan(0);
        expect(bare.every((q) => q.door === -2)).toBe(true);
    });
    it('stands by the ground in front of it, its plinth and its eaves as high as they were seen', () => {
        const b = seen({ plinth: 0.2, eaves: 2.8 });
        expect(b.base + 0.38).toBeCloseTo(9.6, 2);
        // what one sees as the eaves is the gutter, at the roof's edge: the walls go on up behind it, and the ridge is where it was measured
        expect(gutterOf(b)).toBeCloseTo(12.2, 2);
        expect(b.base + b.height).toBeGreaterThan(12.25);
        expect(b.base + b.height + b.roof.height).toBeCloseTo(16, 2);
        // without the eaves they stay where they were measured
        const high = seen();
        expect(high.base + high.height).toBeCloseTo(13, 2);
        // never deep into the ground behind it
        expect(seen({}, house({ base: 14 })).base).toBe(13.2);
        // and one nobody said it of stands as it did
        expect(seen({ openings: undefined }).base).toBe(10);
        // a height given by eye holds where the laser had none
        const eye = seen({ eaves: 2.8, roofHeight: 2.9 }, house({ heightSource: 'default', height: 3.6 }));
        expect(gutterOf(eye)).toBeCloseTo(12.2, 2);
        expect(eye.base + eye.height + eye.roof.height).toBeCloseTo(15.1, 2);
        // a flat roof has no slope to come down by
        const flat = seen({ eaves: 2.8, roofShape: 'flat' });
        expect(flat.base + flat.height).toBeCloseTo(12.2, 2);
    });
    it('has its made-up windows by the ground at each wall, not at one\'s knees where the land climbs behind it', () => {
        const b = seen({ eaves: 2.8, openings: undefined }), fac = (g: (x: number, z: number) => number) => buildingFacade(b, { street: [8, 26], groundAt: g })!;
        expect(fac(() => 9.4).lift).toBeUndefined();
        // the back wall (0) and both sides reach up into the higher ground; the front, 0.6 m lower, stays
        const { lift, wallTop } = fac((_, z) => (z < 10 ? 10 : 9.4));
        expect([...lift!.keys()]).toEqual([0, 1, 5]);
        for (const up of lift!.values()) expect(up).toBeCloseTo(0.6, 1);
        // never so far that no window has room under the roof
        for (const up of fac((_, z) => (z < 10 ? 13 : 9.4)).lift!.values()) expect(wallTop - up).toBeGreaterThanOrEqual(2.29);
    });
    it('has no door, garage door or window in the ground where the street climbs along its front', () => {
        // up 1 m over the 10 m of the front wall, from 9 at its left end (the west)
        const climbing = { ...terrain, heights: Array.from({ length: 51 * 51 }, (_, i) => 9 + Math.max(0, Math.min(16, -100 + 5 * (i % 51)) - 6) * 0.1) };
        const all = (l: Partial<TileLook> = {}, o: Partial<GenBuilding> = {}) => { const b = applyLooks([house(o)], { w1: { ...LOOK, ...l } }, climbing)[0]!; return [b, openingsFit([b], climbing)[0]!] as const; };
        const front = (b: GenBuilding) => placeOpenings(new MeshBuilder(), b).filter((p) => p.wall.L > 9).map((p) => { const [x, , z] = p.wall.w.at(p.a, 0, 0.15); return { up: b.base + p.y - (9 + Math.max(0, Math.min(16, x) - 6) * 0.1), h: p.o.h, z }; });
        const [was, is] = all(), [, gate] = front(was), [door, lifted] = front(is);
        expect(gate!.up).toBeLessThan(-0.2);
        // the garage door at the upper end meets the ground, as high as it was; the door at the lower end stays where it was
        expect(lifted!.up).toBeCloseTo(0.02, 1);
        expect(lifted!.h).toBe(2.1);
        expect(door).toEqual(front(was)[0]);
        // under a low roof it is made lower instead, its frame under the gable's slope
        const [, under] = all({ eaves: 2.2 }), low = front(under)[1]!, gated = placeOpenings(new MeshBuilder(), under).find((p) => p.o.kind === 'garage')!;
        expect(low.up).toBeCloseTo(0.02, 1);
        expect(low.h).toBeLessThan(2.1);
        expect(gated.y + low.h + 0.1).toBeLessThan(Math.min(...[-1, 1].map((k) => wallTopAt(gated.wall, gated.a + k * 1.3, under, roofParts(under) ?? []))));
        // a window's sill comes a little over the ground, and one in the storey above stays
        const w = all({ openings: { front: [{ at: -1, w: 1, h: 0.6, y: 0.1 }, { at: -1, w: 1, h: 1, y: 1.6 }] } });
        expect(front(w[1]).map((q) => Math.round(q.up * 10) / 10)[0]).toBeGreaterThanOrEqual(0.1);
        expect(front(w[1])[1]).toEqual(front(w[0])[1]);
        // level ground changes nothing: the very same house
        const flat = seen();
        expect(openingsFit([flat], terrain)[0]).toBe(flat);
    });
    it('has no frame up through its roof: a window under the eaves or a gable\'s slope is moved down', () => {
        const at = (o: { at: number; w: number; h: number; y?: number; awning?: string }, wall: 'back' | 'front' = 'front') => { const b = openingsFit([seen({ openings: { [wall]: [o] } })], terrain)[0]!; const p = placeOpenings(new MeshBuilder(), b)[0]!; return { b, top: p.y + p.o.h, h: p.o.h }; };
        // the west wing's back wall ends at the eaves
        const back = at({ at: 1, w: 1, h: 1.4, y: 1.5 }, 'back');
        expect(back.top + 0.1).toBeLessThan(wallTopAt(wallsOf(new MeshBuilder(), back.b)[0]!, 15, back.b, roofParts(back.b) ?? []));
        expect(back.h).toBe(1.4);
        // one well below stays
        const low = seen({ openings: { front: [{ at: 1, w: 1, h: 1, y: 1 }] } });
        expect(openingsFit([low], terrain)[0]).toBe(low);
    });
    it('has boards over its brick from as high as they were seen', () => {
        const boards = draw(seen({ walls: 'brick', upper: '#1c2624', upperFrom: 1 })).filter((q) => Math.round(q.style) !== FacadeStyle.Glass && Math.abs(q.y - 10.4) < 1e-3);
        expect(boards.length).toBeGreaterThan(8);
    });
    it('has its dormer where it was seen, as wide and in its own colour', () => {
        const b = house({ footprint: [[0, 0], [16, 0], [16, 10], [0, 10]], obb: { cx: 8, cz: 5, angle: 0, len: 16, wid: 10 }, area: 160, rect: 1, roof: { shape: 'gabled', height: 4 } });
        for (const front of [180, 0]) {
            const m = new MeshBuilder();
            addBuilding(m, seen({ ridge: 90, front, dormers: 1, dormer: 'shed', dormerAt: { at: 5, w: 3, colour: '#00ff00' }, openings: { front: [{ at: 3, w: 0.9, h: 2, kind: 'door' }] } }, b), { street: [8, front ? 26 : -16], details: { solid: new MeshBuilder(), site: { groundAt: () => 9.4 } } });
            const g = m.geometry(), p = g.getAttribute('position')!, c = g.getAttribute('color')!;
            const xs = Array.from({ length: p.count }, (_, i) => i).filter((i) => c.getY(i) > 0.5 && c.getX(i) < 0.2 && c.getZ(i) < 0.2).map((i) => p.getX(i));
            const mid = front ? 5 : 11;
            expect([Math.min(...xs), Math.max(...xs)].map((x) => Math.round(x * 10) / 10)).toEqual([mid - 1.5, mid + 1.5]);
        }
    });
    it('has a flat roof over the end that has one', () => {
        const parts = roofParts(seen({ flat: { side: 'right', w: 4 } }))!, reach = (p: (typeof parts)[0]) => Math.max(...[-p.W, p.W].map((v) => p.cx - v * Math.sin(p.angle)));
        expect(Math.max(...parts.map(reach))).toBeCloseTo(12, 5);
        expect(Math.max(...roofParts(seen())!.map(reach))).toBeCloseTo(16, 5);
        const left = roofParts(seen({ flat: { side: 'left', w: 6 } }))!;
        expect(Math.min(...left.map((p) => Math.min(...[-p.W, p.W].map((v) => p.cx - v * Math.sin(p.angle)))))).toBeCloseTo(6, 5);
        const both = roofParts(seen({ flat: [{ side: 'left', w: 3 }, { side: 'right', w: 4 }] }))!;
        expect(Math.min(...both.map((p) => Math.min(...[-p.W, p.W].map((v) => p.cx - v * Math.sin(p.angle)))))).toBeCloseTo(3, 5);
        expect(Math.max(...both.map(reach))).toBeCloseTo(12, 5);
    });
    it('has a bay where a window stands out from its wall: walls, roof and panes, solid, down to the ground if it is', () => {
        const bay = { at: 4, w: 2.4, h: 1.3, y: 1.4, panes: 3, out: 0.7, colour: '#6a4a30', roof: '#8a2a20' } as const, on = (o: object = {}) => {
            const b = seen({ openings: { ...LOOK.openings, back: [{ ...bay, ...o }] } }), m = new MeshBuilder(), solid = new MeshBuilder();
            addBuilding(m, b, { street: [8, 26], details: { solid, site: { groundAt: () => 9.4 } } });
            const p = m.geometry().getAttribute('position')!, q = solid.geometry().getAttribute('position'), of = (g: typeof p | undefined) => Array.from({ length: g?.count ?? 0 }, (_, i) => [g!.getX(i), g!.getY(i), g!.getZ(i)] as const).filter(([x, y, z]) => z < -0.2 && z > -0.95 && y < 12.6 && x > 9 && x < 15);
            return { b, drawn: of(p), solid: of(q) };
        };
        const { b, drawn, solid } = on(), far = (l: typeof drawn) => Math.min(...l.map((v) => v[2])), y = b.base + (b.foot ?? 0) + 1.4;
        // (the back wall is z 0, its left corner as one looks at it x 16)
        expect([Math.min(...solid.map((v) => v[0])), Math.max(...solid.map((v) => v[0])), far(solid)].map((v) => Math.round(v * 100) / 100)).toEqual([10.6, 13.4, -0.7]);
        expect(far(drawn)).toBeLessThan(-0.75);
        expect(Math.min(...solid.map((v) => v[1]))).toBeCloseTo(y - 0.45, 4);
        expect(Math.min(...on({ from: 0 }).solid.map((v) => v[1]))).toBeLessThan(9.4);
        expect(on({ out: undefined }).solid).toHaveLength(0);
        expect([isBay({ ...bay, kind: 'door' }), isBay(bay)]).toEqual([false, true]);
    });
    it('has a bay\'s roof under its own eaves: lower and flatter where they are near', () => {
        const head = (h: number, wall: 'left' | 'back' = 'left') => { const b = seen({ openings: { ...LOOK.openings, [wall]: [{ at: 3, w: 2, h, y: 1, out: 0.6 }] } }), p = placeOpenings(new MeshBuilder(), b).find((q) => isBay(q.o))!; return { ...bayHead(p, b, roofParts(b)!), p, b }; };
        const low = head(0.9), high = head(2.35);
        expect([low.y1 - low.p.y - 0.9, low.fall].map((v) => Math.round(v * 100) / 100)).toEqual([0.2, 0.22]);
        expect(low.through).toBeLessThan(0);
        expect(high.y1 - high.p.y - 2.35).toBeLessThan(0.2);
        expect(high.y1).toBeLessThan(high.b.height);
        expect(high.fall).toBeLessThan(0.22);
        // (its head up in them all the same, which the test on every line tells; a gable has none in the way)
        expect(head(2.45).through).toBeGreaterThan(0.02);
        expect(head(2.35, 'back')).toMatchObject({ fall: 0.22 });
        expect(head(2.35, 'back').through).toBeLessThan(0);
    });
    it('has a part of a wall of another material where it was seen, under its windows and up to the eaves', () => {
        const field = { at: 3, w: 4, h: 2.4, y: 1, kind: 'hatch', walls: 'wood', boards: 'lying', colour: '#2f4a36' } as const, m = new MeshBuilder(), b = seen({ walls: 'brick', openings: { ...LOOK.openings, back: [field, { at: 3, w: 1, h: 1, y: 1.4 }] } });
        addBuilding(m, b, { street: [8, 26], details: { solid: new MeshBuilder(), site: { groundAt: () => 9.4 } } });
        const g = m.geometry(), p = g.getAttribute('position')!, f = g.getAttribute('facadeB')!, at = Array.from({ length: p.count }, (_, i) => i).filter((i) => Math.abs(p.getZ(i) + 0.02) < 1e-4 && f.getX(i) > 0);
        expect(at.length).toBeGreaterThanOrEqual(4);
        for (const i of at) expect(readCode(f.getX(i))).toMatchObject({ brick: false, lying: true });
        expect(Math.max(...at.map((i) => p.getY(i)))).toBeCloseTo(b.base + b.height, 4);
        expect(Math.min(...at.map((i) => p.getY(i)))).toBeCloseTo(b.base + (b.foot ?? 0) + 1, 4);
    });
    it('has a board round it as high as it was seen: along the eaves, between the storeys, over the eaves in the gables alone', () => {
        const run = (band: TileLook['band']) => { const m = new MeshBuilder(), b = seen({ openings: { front: LOOK.openings.front, front2: LOOK.openings.front2, left: [], right: [], back: [] }, ...(band && { band }) }); addBuilding(m, b, { street: [8, 26], details: { solid: new MeshBuilder(), site: { groundAt: () => 9.4 } } }); const p = m.geometry().getAttribute('position')!; return { b, n: p.count, ys: Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)] as const) }; };
        const none = run(undefined), eaves = run('#222222'), low = run({ colour: '#222222', y: 2, h: 0.2 }), two = run([{ colour: '#222222', y: 2, h: 0.2 }, { colour: '#222222', y: 1 }]);
        expect(eaves.n).toBeGreaterThan(none.n);
        expect(two.n).toBeGreaterThan(low.n);
        const y = low.b.base + (low.b.foot ?? 0) + 2.2, back = (r: typeof low, h: number) => r.ys.filter(([, v, z]) => Math.abs(z + 0.034) < 1e-4 && Math.abs(v - h) < 1e-3);
        expect(back(low, y)).toHaveLength(2);
        // over the eaves: not on the side with the eaves, in the gable only between its slopes
        const over = low.b.height - (low.b.foot ?? 0) + 0.3, high = run({ colour: '#222222', y: over, h: 0.2 }), h = high.b.base + (high.b.foot ?? 0) + over + 0.2, on = high.ys.filter(([, v]) => Math.abs(v - h) < 1e-3);
        expect(on.length).toBeGreaterThan(0);
        expect(on.every(([x, , z]) => x > 0.2 && x < 15.8 || z > 0.2 && z < 14.8)).toBe(true);
    });
    it('has casings of another colour than its corner boards where they were seen so', () => {
        const has = (l: Partial<TileLook>, hex: string) => { const m = new MeshBuilder(), c = new Color(hex); addBuilding(m, seen(l), { street: [8, 26], details: { solid: new MeshBuilder(), site: { groundAt: () => 9.4 } } }); const g = m.geometry().getAttribute('color')!; return Array.from({ length: g.count }, (_, i) => i).filter((i) => Math.abs(g.getX(i) - c.r) + Math.abs(g.getY(i) - c.g) + Math.abs(g.getZ(i) - c.b) < 0.01).length; };
        expect(has({}, '#d060d0')).toBe(0);
        expect(has({ casings: '#d060d0' }, '#d060d0')).toBeGreaterThan(20);
        expect(has({ casings: '#d060d0' }, LOOK.trim)).toBeGreaterThan(0);
    });
    it('takes an empty list of flat ends for none', () => {
        expect(roofParts(seen({ flat: [] }))).toEqual(roofParts(seen()));
    });
    it('is lower at the end that was seen lower: walls, roof and what is in them, and the house\'s own wall over it', () => {
        const low = seen({ flat: { side: 'right', w: 4, h: 2.4 } }), top = low.base + lowParts(low)[0]!.top, foot = low.foot ?? 0, full = low.base + low.height;
        expect(lowParts(low)[0]!.top).toBeCloseTo(foot + 2.4, 5);
        const high = (b: GenBuilding, x: number, details = true) => { const m = new MeshBuilder(); addBuilding(m, b, details ? { street: [8, 26], details: { solid: new MeshBuilder(), site: { groundAt: () => 9.4 } } } : {}); const p = m.geometry().getAttribute('position')!; return Math.max(...Array.from({ length: p.count }, (_, i) => (p.getX(i) > x ? p.getY(i) : -Infinity))); };
        // as it is drawn (its edge of sheet metal a hand over it), and as what is solid of it
        expect(high(low, 12.6)).toBeCloseTo(top + 0.06, 5);
        expect(high(low, 12.6, false)).toBeCloseTo(top, 5);
        expect(high(seen({ flat: { side: 'right', w: 4 } }), 12.6)).toBeCloseTo(full, 5);
        // so with a flat roof on the house itself: its edge ends where the low end begins
        expect(high(seen({ roofShape: 'flat', flat: { side: 'right', w: 4, h: 2.4 } }), 12.6)).toBeCloseTo(top + 0.06, 5);
        // the house's wall stands over it, from its roof up
        const m = new MeshBuilder(); addBuilding(m, low);
        const p = m.geometry().getAttribute('position')!, on = Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i)] as const).filter(([x, y]) => Math.abs(x - 12) < 1e-4 && y > top - 0.01).map(([, y]) => y);
        expect(Math.min(...on)).toBeCloseTo(top, 5);
        expect(Math.max(...on)).toBeGreaterThan(full - 0.01);
        // a garage door in it is under its roof, one in the house as high as it was
        const fit = openingsFit([{ ...low, openings: { front: [{ at: -1.6, w: 2.4, h: 2.6, kind: 'garage' }, { at: 2.5, w: 1.2, h: 2.6 }] } }], terrain)[0]!.openings!.front!;
        expect(fit[0]!.h).toBeLessThan(2.4);
        expect(fit[1]!.h).toBeGreaterThan(fit[0]!.h);
    });
    it('keeps its made-up windows in a wall that is low from end to end, laid out for that height', () => {
        const wall = (h: number, o: Partial<TileLook> = {}) => { const m = new MeshBuilder(); addBuilding(m, seen({ openings: { front: LOOK.openings.front }, flat: { side: 'back', w: 3, h }, ...o }), { street: [8, 26] }); const g = m.geometry(), p = g.getAttribute('position')!, n = g.getAttribute('normal')!, a = g.getAttribute('facadeA')!, f = g.getAttribute('facadeB')!;
            return Array.from({ length: p.count }, (_, i) => i).filter((i) => Math.abs(p.getZ(i)) < 1e-4 && n.getZ(i) < -0.9 && f.getX(i) > 0).map((i) => ({ door: a.getW(i), level: f.getY(i), top: f.getZ(i) })); };
        const kept = wall(2.6), low = lowParts(seen({ flat: { side: 'back', w: 3, h: 2.6 } }))[0]!;
        expect(kept.length).toBeGreaterThan(0);
        for (const q of kept) { expect(q.door).toBe(-1); expect(q.top).toBeCloseTo(low.top, 4); expect(q.level).toBeLessThanOrEqual(q.top + 1e-4); }
        // none where nothing was seen in it, nor where the wall is too low for a window
        expect(wall(2.6, { openings: { ...LOOK.openings, back: [] } }).every((q) => q.door === -2)).toBe(true);
        expect(wall(1.9).every((q) => q.door === -2)).toBe(true);
    });
    it('is cut there along its own walls, though the front was read a few degrees off', () => {
        for (const front of [176, 180, 184]) expect(lowParts(seen({ front, flat: { side: 'right', w: 4, h: 2.4 } }))[0]!.n.map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([1, 0]);
    });
    it('has a roof that slopes away from the house over such an end, and walls up to it', () => {
        const low = seen({ flat: { side: 'right', w: 4, h: 2, rise: 0.6 } }), p = lowParts(low)[0]!, up = low.base + p.top, m = new MeshBuilder();
        addBuilding(m, low, { street: [8, 26] });
        const g = m.geometry().getAttribute('position')!, at = Array.from({ length: g.count }, (_, i) => [g.getX(i), g.getY(i)] as const);
        const highest = (x: number) => Math.max(...at.filter((q) => Math.abs(q[0] - x) < 0.01 && q[1] < low.base + low.height - 0.05).map((q) => q[1]));
        expect(highest(16)).toBeCloseTo(up, 5);
        expect(highest(12)).toBeCloseTo(up + 0.6, 5);
        // nothing over the slope's line, out past the house's eaves
        expect(Math.max(...at.filter(([x]) => x > 12.6).map(([x, y]) => y - up - ((16 - x) * 0.6) / 4))).toBeCloseTo(0, 5);
        // what is in the wall fits under it, the outer side the lowest
        const fit = openingsFit([{ ...low, openings: { front: [{ at: -2, w: 2.4, h: 2.6, kind: 'garage' }] } }], terrain)[0]!.openings!.front![0]!, y = placeOpenings(new MeshBuilder(), { ...low, openings: { front: [fit] } })[0]!.y;
        expect(y + fit.h).toBeLessThan(p.top + (0.8 * 0.6) / 4);
        // it goes up to the eaves at most
        expect(lowParts(seen({ flat: { side: 'right', w: 4, h: 2.4, rise: 9 } }))[0]!).toSatisfy((q: typeof p) => Math.abs(q.top + 4 * q.slope - low.height) < 1e-6);
    });
    it('is no lower at an end said to be as high as the house, and may be so at its back', () => {
        expect(lowParts(seen({ flat: { side: 'left', w: 4, h: 9 } }))).toEqual([]);
        expect(lowParts(seen({ flat: { side: 'left', w: 4 } }))).toEqual([]);
        const back = seen({ flat: { side: 'back', w: 3, h: 2.4 } });
        expect(lowParts(back)[0]!.n.map((v) => Math.round(v) + 0)).toEqual([0, -1]);
        expect(lowParts(back)[0]!.cut).toBeCloseTo(-3, 5);
    });
    it('comes down low to the street along its front, and has a flat part behind', () => {
        const box: Partial<GenBuilding> = { footprint: [[0, 0], [10, 0], [10, 14], [0, 14]], obb: { cx: 5, cz: 7, angle: 0, len: 10, wid: 14 }, height: 5.6, area: 140, rect: 1 };
        const b = seen({ ridge: 90, openings: { front: [{ at: 3, w: 0.9, h: 2, kind: 'door' }] }, flat: [{ side: 'front', w: 6, h: 2.8, rise: 2.6 }, { side: 'back', w: 3, h: 2.8 }] }, house(box)), low = lowParts(b), m = new MeshBuilder();
        expect(low.map((p) => p.n.map((v) => Math.round(v) + 0))).toEqual([[0, 1], [0, -1]]);
        addBuilding(m, b, { street: [5, 26] });
        const g = m.geometry().getAttribute('position')!, top = (z: number) => Math.max(...Array.from({ length: g.count }, (_, i) => i).filter((i) => Math.abs(g.getZ(i) - z) < 0.01 && Math.abs(g.getX(i) - 5) > 4.9 && g.getY(i) < b.base + low[0]!.top + 2.61).map((i) => g.getY(i)));
        // low at the street, up to the house six metres in, whose own roof has its ridge over what is left between the two
        expect(top(14)).toBeCloseTo(b.base + low[0]!.top, 2);
        expect(top(8)).toBeCloseTo(b.base + low[0]!.top + 2.6, 2);
        const [main] = roofParts(b)!;
        expect([main!.cz, main!.W * 2]).toEqual([5.5, 5]);
    });
    it('is open where it was seen open: a carport in the outline, for the eye and the feet, and the drive goes to it', () => {
        const front = [{ at: -2.9, w: 5, h: 2.3, kind: 'open' }] as const, b = seen({ openings: { ...LOOK.openings, front } }), f = buildingFacade(b, { groundAt: () => 9.4 })!;
        const [hole] = f.open!;
        expect(f.open).toHaveLength(1);
        expect([hole!.a1 - hole!.a0, hole!.deep, b.base + hole!.y0, b.base + hole!.y1].map((v) => Math.round(v! * 100) / 100)).toEqual([5, 5.5, 9.42, 11.72]);
        const solid = new MeshBuilder();
        addBuilding(solid, b, { groundAt: () => 9.4 });
        // no wall in it, before its back wall 5.5 m in, and a floor to stand on
        const t = solid.trimesh(), pt = (i: number) => [0, 1, 2].map((k) => t.vertices[3 * t.indices[i]! + k]!), quads = Array.from({ length: t.indices.length / 3 }, (_, i) => [pt(3 * i), pt(3 * i + 1), pt(3 * i + 2)]);
        const inside = (x: number, y: number) => quads.filter((q) => q.every((p) => Math.abs(p[2]! - 15) < 0.01) && [0, 1].every((k) => Math.min(...q.map((p) => p[k]!)) < [x, y][k]! && Math.max(...q.map((p) => p[k]!)) > [x, y][k]!));
        expect(inside(13, 10.5)).toHaveLength(0);
        expect(inside(8, 10.5).length).toBeGreaterThan(0);
        expect(quads.some((q) => q.every((p) => Math.abs(p[2]! - 9.5) < 0.01 && p[0]! > 10))).toBe(true);
        expect(quads.some((q) => q.every((p) => Math.abs(p[1]! - 9.42) < 0.05 && p[0]! > 10))).toBe(true);
        expect(planGardens(tile(b))[0]!.strips.some((s) => s.kind === 'drive' && [s.a, s.b].some(([x, z]) => Math.abs(x - 13.1) < 1 && z < 16.5))).toBe(true);
    });
    it('has its door in a recess, with a railing before it and steps up to its floor', () => {
        const front2 = [{ at: 3, w: 4, h: 2.3, kind: 'open', deep: 1.2, rail: '#101010', back: [{ at: 0.8, w: 0.9, h: 2, kind: 'door' }, { at: -1.1, w: 1.2, h: 1.2 }] }] as const;
        const b = seen({ plinth: 0.6, openings: { front: [], front2 } }), f = buildingFacade(b, { groundAt: () => 9.4 })!, d = frontDoor(b, f)!, placed = placeOpenings(new MeshBuilder(), b);
        expect([f.recessed, Math.round(d.x * 10) / 10, d.z, f.open![0]!.deep]).toEqual([true, 1.8, 10, 1.2]);
        expect(placed.map((p) => p.deep)).toEqual([undefined, 1.2, 1.2]);
        // the floor as high as the plinth, the leaf in the wall behind
        expect(b.base + f.open![0]!.y0).toBeCloseTo(10, 1);
        const pts = draw(b), glass = pts.filter((q) => q.style === FacadeStyle.Glass);
        expect(glass.length).toBeGreaterThan(0);
        for (const q of glass) expect(q.z).toBeCloseTo(8.866, 2);
        // nothing of the railing before the door
        const rail = pts.filter((q) => q.z > 9.8 && q.z < 9.99 && q.y > 10.8 && q.y < 11);
        expect(rail.length).toBeGreaterThan(0);
        expect(rail.filter((q) => Math.abs(q.x - 1.8) < 0.55)).toHaveLength(0);
    });
    it('is open no deeper than the house, no higher than its eaves, and through the boards over its brick too', () => {
        const wide = seen({ openings: { front: [{ at: -5, w: 4, h: 9, kind: 'open', deep: 40 }], front2: [] } }), f = buildingFacade(wide)!, [o] = f.open!;
        expect(o!.deep!).toBeLessThan(8);
        expect(o!.y1).toBeLessThan(wide.height);
        const b = seen({ walls: 'brick', upper: '#224422', upperFrom: 1, openings: { front: [{ at: -5, w: 4, h: 2.3, kind: 'open' }], front2: [] } }), pts = draw(b);
        expect(pts.filter((q) => q.z === 15 && q.x > 9.1 && q.x < 12.9 && q.y < 11.6 && q.y > 9.6)).toHaveLength(0);
    });
    it('has battens that keep clear of what is in the wall', () => {
        const plain = draw(seen()).length, l = draw(seen({ battens: '#1e1f21', band: '#1e1f21' }));
        // the band at the eaves ends under the roof
        const eaves = seen({ band: '#1e1f21' }), out = draw(eaves).filter((q) => Math.abs(q.z - 15.034) < 1e-3);
        expect(out.length).toBeGreaterThan(0);
        expect(Math.max(...out.map((q) => q.y))).toBeLessThan(eaves.base + eaves.height - 0.03);
        expect(l.length - plain).toBeGreaterThan(100);
        const inWay = l.filter((q) => Math.abs(q.z - 15.022) < 0.002 && q.x > 13.25 && q.x < 15.55 && q.y < 11.4);
        expect(inWay).toEqual([]);
    });
});

describe('the garden before it', () => {
    const plan = (garden: TileLook['garden'], l: Partial<TileLook> = {}) => { const t = tile(seen({ ...l, garden })); return { t, g: planGardens(t)[0]! }; };
    it('has a step before its door where the way to the drive that nobody saw has no room for the bushes somebody did see', () => {
        const near = plan({ street: [{ fence: 0.9, m: 22 }, { drive: 'asphalt', m: 4 }] }).g, bush = plan({ street: [{ fence: 0.9, m: 22 }, { drive: 'asphalt', m: 4 }], plants: Array.from({ length: 14 }, (_, i) => [i, 0.9, 'bush'] as const) }).g;
        const paths = (g: typeof near) => g.strips.filter((s) => s.kind === 'path');
        expect(paths(near).length).toBeGreaterThan(1);
        expect(paths(bush).length).toBe(1);
    });
    it('is laid along the street from the left, the drive before the garage door', () => {
        const laid = layStretches([{ hedge: 1, m: 6 }, { drive: 'asphalt', m: 4 }, { hedge: 1, m: 6 }], 0, 32, 26);
        expect(laid.map((l) => [l.a0, l.a1])).toEqual([[0, expect.closeTo(23.4, 5)], [expect.closeTo(23.4, 5), expect.closeTo(27.4, 5)], [expect.closeTo(27.4, 5), 32]]);
        expect(layStretches([{ hedge: 1, m: 1 }, { open: true, m: 3 }], 0, 8).map((l) => l.a1)).toEqual([2, 8]);
        const { g } = plan({ street: [{ hedge: 1, m: 14 }, { drive: 'asphalt', m: 4 }, { wall: 0.5, m: 8 }] });
        const drives = g.strips.filter((s) => s.kind === 'drive');
        expect(drives.length).toBe(2);
        // from the garage's wall to under the street's edge
        expect(drives.every((s) => Math.abs(s.a[1] - 15) < 0.3 && s.b[1] > 23 && s.b[1] < 24 && s.paving === 'asphalt')).toBe(true);
        expect(drives.some((s) => Math.abs(s.a[0] - 14.4) < 1.3)).toBe(true);
        const street = g.fences.filter((f) => f.pts.every((p) => p[1] > 21));
        expect(new Set(street.map((f) => `${f.kind} ${f.h}`))).toEqual(new Set(['hedge 1', 'wall 0.5']));
        const x = (k: string) => street.filter((f) => f.kind === k).flatMap((f) => f.pts.map((p) => p[0]));
        expect(Math.max(...x('hedge'))).toBeLessThan(Math.min(...x('wall')) - 3.5);
    });
    it('has its gates in the openings, open and swung in, a leaf or two, and nobody bumps into them', () => {
        const street = [{ fence: 1, iron: true, m: 5 }, { path: 'slabs', m: 1.5, gate: { h: 1, iron: true, colour: '#1f2022' } }, { fence: 1, iron: true, m: 3 }, { drive: 'gravel', m: 4, gate: { h: 1.1 } }] as const, { t, g } = plan({ street }), bare = plan({ street: street.map(({ ...s }) => { delete (s as { gate?: unknown }).gate; return s; }) });
        expect(g.gates!.map((q) => [q.h, !!q.iron])).toEqual([[1, true], [1.1, false], [1.1, false]]);
        const z = Math.max(...g.fences.map((f) => f.pts[0]![1]));
        const open = g.gates!.map(({ pts: [p, q] }) => { expect(Math.abs(p[1] - z)).toBeLessThan(0.3); return Math.atan2(p[1] - q[1], Math.abs(p[0] - q[0])) * 57.3; });
        expect(open.map(Math.round)).toEqual([60, 78, 78]);
        // into its own opening, with room beside it, and the fences as they were
        const [path] = g.gates!, s = g.strips.find((x) => x.kind === 'path' && x.b[1] > z)!;
        expect(Math.abs(path!.pts[1][0] - s.b[0])).toBeLessThan(Math.abs(path!.pts[0][0] - s.b[0]));
        expect(g.fences).toEqual(bare.g.fences);
        const [a, b] = [g, bare.g].map((o) => gardenGeo(t, [o])!);
        expect(a!.collider).toEqual(b!.collider);
        expect(a!.things!.attributes.position!.array.length).toBeGreaterThan(b!.things!.attributes.position!.array.length);
    });
    it('has the screens somebody saw where they stand, and a wall round a corner', () => {
        const { g } = plan({ screens: [{ fence: 1.8, colour: '#3a3532', from: [1, 2], to: [5, 2] }, { wall: 1, from: [14, 1], to: [14, 4] }] }), bare = plan({}).g;
        const own = g.fences.filter((f) => !bare.fences.some((o) => o.kind === f.kind && JSON.stringify(o.pts) === JSON.stringify(f.pts))).map((f) => [f.kind, f.h, f.pts.map((p) => p.map((v) => Math.round(v * 10) / 10))]);
        // (from the house's left corner, and out from its foremost wall at z 15)
        expect(own).toEqual([['fence', 1.8, [[1, 17], [5, 17]]], ['wall', 1, [[14, 16], [14, 19]]]]);
    });
    it('has a wooden deck that is level and solid, with steps where it is high, and what stands on it on it', () => {
        // (the front wall at z 15 from x 0; the ground before it 9.4)
        const of = (d: object, more: object = {}) => plan({ decks: [{ along: [1, 8], out: [0, 3], ...d }], ...more }), low = of({}).g.decks![0]!;
        expect([low.y, low.w, low.a, low.b].map((v) => (typeof v === 'number' ? +v.toFixed(2) : v.map((q) => +q.toFixed(2))))).toEqual([9.55, 3, [1, 16.5], [8, 16.5]]);
        expect(low.steps).toBeUndefined();
        const high = of({ h: 0.6 }).g.decks![0]!;
        expect([high.steps!.from, high.steps!.to].map((q) => q.map((v) => +v.toFixed(2)))).toEqual([[4.5, 18], [4.5, 18.9]]);
        expect(of({ h: 0.6, steps: [8.2, 1] }).g.decks![0]!.steps!.from.map((v) => +v.toFixed(2))).toEqual([8, 16]);
        // a screen on it stands on it, one beside it on the ground; its steps keep clear of the screen
        const { t, g } = of({ h: 0.6 }, { screens: [{ fence: 1.1, from: [3, 2.95], to: [6, 2.95] }, { fence: 1.1, from: [10, 1], to: [12, 1] }] });
        expect(g.fences.filter((f) => f.laid && f.h === 1.1).map((f) => f.y && +f.y.toFixed(2))).toEqual([10, undefined]);
        expect(Math.abs(g.decks![0]!.steps!.from[0] - 4.5)).toBeGreaterThan(1.5);
        const c = gardenGeo(t, [g])!.collider!, on = [];
        for (let i = 0; i < c.vertices.length; i += 3) if (Math.abs(c.vertices[i + 1]! - 10) < 0.01) on.push(c.vertices[i]!);
        expect([Math.min(...on), Math.max(...on)].map((v) => +v.toFixed(2))).toEqual([1, 8]);
    });
    it('puts nothing made up on a deck behind the house', () => {
        const back = (decks: boolean) => Array.from({ length: 40 }, (_, k) => planGardens(tile({ ...seen({ garden: decks ? { decks: [{ along: [0, 16], out: [-21, -15] }] } : {} }), id: `d${k}` }))[0]!.things.filter((x) => x.x > 0 && x.x < 16 && x.z > -6 && x.z < 0).length).reduce((p, q) => p + q);
        expect(back(false)).toBeGreaterThan(0);
        expect(back(true)).toBe(0);
    });
    it('puts nothing made up in a screen behind the house', () => {
        const bare = plan({}).g.things.filter((t) => t.z < 5);
        expect(bare.length).toBeGreaterThan(0);
        for (const t of bare) {
            const from = [t.x - 1, t.z - 15] as const, { g } = plan({ screens: [{ fence: 1.8, from, to: [t.x + 1, t.z - 15] }] });
            expect(g.things.some((o) => o.kind === t.kind && Math.hypot(o.x - t.x, o.z - t.z) < 0.2), t.kind).toBe(false);
        }
    });
    it('has a hedge right behind a fence or a row of stones, where one was seen', () => {
        const { g } = plan({ street: [{ fence: 0.8, rails: true, behind: 1.1, m: 1 }] }), z = (k: string) => Math.max(...g.fences.filter((f) => f.kind === k && f.pts[0]![1] > 15).map((f) => f.pts[0]![1]));
        expect(z('fence') - z('hedge')).toBeGreaterThan(0.3);
        expect(z('fence') - z('hedge')).toBeLessThan(1.2);
        expect(g.fences.find((f) => f.kind === 'fence' && f.laid)!.type).toBe('rails');
        // (behind a pavement too: the hedge's front stays behind the rails)
        const t = tile(seen({ garden: { street: [{ fence: 0.8, rails: true, behind: 1.1, m: 1 }] } })), paved = planGardens({ ...t, roads: t.roads.map((r) => ({ ...r, sidewalk: 'both' as const })) })[0]!;
        const out = (k: string) => Math.max(...paved.fences.filter((f) => f.kind === k && f.pts[0]![1] > 15).map((f) => f.pts[0]![1]));
        expect(out('fence') - out('hedge')).toBeGreaterThan(0.55);
    });
    it('lies along the street, wherever the front door is', () => {
        const garden = { street: [{ fence: 0.9, m: 8 }, { path: 'slabs', m: 1.5 }, { drive: 'asphalt', m: 4 }] } as const, openings = { right: [{ at: 7, w: 0.9, h: 2, kind: 'door' }] } as const;
        const { g, t } = plan(garden, { openings }), door = frontDoor(t.buildings[0]!, buildingFacade(t.buildings[0]!)!)!;
        expect([door.x, Math.round(door.nx)]).toEqual([16, 1]);
        const fence = g.fences.filter((f) => f.laid), drive = g.strips.filter((s) => s.kind === 'drive'), path = g.strips.filter((s) => s.laid && s.kind === 'path');
        expect(fence.length).toBeGreaterThan(0);
        expect(fence.every((f) => f.kind === 'fence' && f.pts.every((p) => p[1] > 21 && p[1] < 23))).toBe(true);
        // the drive goes in beside the house as far as the door, the path from the door to the street, neither through the house
        expect(Math.min(...drive.map((s) => s.a[1]))).toBeLessThan(door.z);
        expect(drive.every((s) => s.b[1] > 23)).toBe(true);
        expect(path[0]!.a).toEqual([door.x, door.z]);
        expect(Math.max(...path.map((s) => s.b[1]))).toBeGreaterThan(23);
        const near = siteOf(t).near(8, 8, 45);
        for (const s of path) for (let k = 0.1; k <= 1; k += 0.1) expect(near.inHouse(s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k)).toBe(false);
    });
    it('has its stones and shrubs behind the pavement', () => {
        const t = tile(seen({ garden: { street: [{ stones: 0.6, m: 1 }, { shrubs: 1, m: 1 }] } })), paved = { ...t, roads: t.roads.map((r) => ({ ...r, sidewalk: 'both' as const })) };
        const out = (g: GenTile) => Math.max(...planGardens(g)[0]!.things.filter((q) => q.kind === 'stone' || (q.kind === 'bush' && q.z > 15)).map((q) => q.z));
        expect(out(t)).toBeGreaterThan(21);
        expect(out(paved)).toBeLessThan(23 - STREET.pavement);
    });
    it('has its trees off the pavements, the side street\'s too', () => {
        const t = tile(seen({ garden: { plants: [[4, 7.2, 'leafy', 6], [20, 3, 'birch', 8]] } })), side = { edge: 's', kind: 'residential', width: 6, pts: [[25, -90], [25, 26]] as XZ[], surface: 'asphalt', sidewalk: 'both' as const };
        const trees = (g: GenTile) => planGardens(g)[0]!.things.filter((q) => q.kind === 'tree' && q.z > 15).map((q) => [q.x, q.z] as const);
        expect(trees(t)).toEqual([[4, 22.2], [20, 18]]);
        const [a, b] = trees({ ...t, roads: [...t.roads.map((r) => ({ ...r, sidewalk: 'both' as const })), side] });
        expect(a![1]).toBeLessThan(23 - STREET.pavement);
        expect(a![1]).toBeGreaterThan(19);
        expect(b![0]).toBeLessThan(22 - STREET.pavement);
        expect(b![0]).toBeGreaterThan(18);
    });
    it('has its drive in under the carport beside it, and no lawn there', () => {
        // the house's front looks south at z 15, its left end at x 0: a carport on posts 2 m from it, as wide as a car
        const port = house({ id: 'w2', kind: 'carport', footprint: [[-5.4, 1], [-2, 1], [-2, 11], [-5.4, 11]], obb: { cx: -3.7, cz: 6, angle: Math.PI / 2, len: 10, wid: 3.4 }, area: 34, roof: { shape: 'flat', height: 0 } });
        const openings = { front: [{ at: 2, w: 1.6, h: 1.1 }], right: [{ at: 7, w: 0.9, h: 2, kind: 'door' }] } as const;
        const t = tile(seen({ openings, garage: false, garden: { street: [{ hedge: 1, m: 9 }, { drive: 'slabs', m: 3.5 }, { hedge: 1, m: 24 }] } }));
        const drives = (g: GenTile) => planGardens(g)[0]!.strips.filter((q) => q.kind === 'drive'), on = (l: ReturnType<typeof drives>, x: number, z: number) => l.some((s) => segDist(x, z, s.a, s.b) <= s.w / 2);
        const laid = drives({ ...t, buildings: [...t.buildings, port] });
        for (const x of [-5.3, -3.7, -2.1]) for (const z of [1.2, 6, 10.9]) expect(on(laid, x, z), `${x}, ${z}`).toBe(true);
        for (let z = 11; z < 23; z += 0.5) expect(on(laid, -3.7, z), `the drive at ${z}`).toBe(true);
        expect(laid.every((s) => s.paving === 'slabs')).toBe(true);
        // (nor farther than its back)
        expect(on(laid, -3.7, -1)).toBe(false);
        // one that stands out before the house's front doesn't hide the street from it, where the line's metres go past it
        const past = tile(seen({ openings, garage: false, garden: { street: [{ hedge: 1, m: 10 }, { drive: 'slabs', m: 3.5 }, { hedge: 1, m: 34 }] } }));
        const out = { ...port, footprint: port.footprint.map(([x, z]) => [x, z + 9]) as GenBuilding['footprint'], obb: { ...port.obb, cz: 15 } }, there = drives({ ...past, buildings: [...past.buildings, out] });
        for (let z = 10.5; z < 23; z += 0.5) expect(on(there, -3.7, z), `out before it, at ${z}`).toBe(true);
        // nor does a garage that a line says was seen: the drive goes up to its door
        const garage = drives({ ...past, buildings: [...past.buildings, { ...out, kind: 'garage', front: 180 }] });
        for (let z = 20.5; z < 23; z += 0.5) expect(on(garage, -3.7, z), `before the garage, at ${z}`).toBe(true);
        expect(on(garage, -3.7, 18)).toBe(false);
    });
    it('goes on past a carport that stands out before the front, as at a terrace, and has the drive in under it', () => {
        // the house is 14 m wide, the carport stands before its middle, nearly at the street; the line's metres are nearer to what lies left of it
        const port = house({ id: 'w2', kind: 'carport', footprint: [[8, 15.1], [11.4, 15.1], [11.4, 21.5], [8, 21.5]], obb: { cx: 9.7, cz: 18.3, angle: Math.PI / 2, len: 6.4, wid: 3.4 }, area: 22, roof: { shape: 'flat', height: 0 } });
        const t = tile(seen({ garage: false, openings: { front: [{ at: 2, w: 1.6, h: 1.1 }, { at: 5, w: 0.9, h: 2, kind: 'door' }] }, garden: { street: [{ hedge: 1, m: 10 }, { drive: 'slabs', m: 3 }, { hedge: 1, m: 3 }] } }));
        const g = planGardens({ ...t, buildings: [...t.buildings, port] })[0]!, drives = g.strips.filter((q) => q.kind === 'drive'), on = (x: number, z: number) => drives.some((s) => segDist(x, z, s.a, s.b) <= s.w / 2);
        for (let z = 15.5; z < 23; z += 0.5) expect(on(9.7, z), `under it, at ${z}`).toBe(true);
        const hedges = g.fences.filter((f) => f.kind === 'hedge');
        expect(Math.max(...hedges.flatMap((f) => f.pts.map((p) => p[0])))).toBeGreaterThan(13);
        // (the drive was seen narrower than the carport: no hedge stands before what is left of it)
        for (const x of [8.2, 9.7, 11.2]) expect(Math.min(...hedges.map((f) => segDist(x, 21.8, f.pts[0]!, f.pts[1]!))), `before it, at ${x}`).toBeGreaterThan(0.15);
        for (const x of [8.2, 9.7, 11.2]) expect(on(x, 22), `the drive at ${x}`).toBe(true);
    });
    it('has a bush behind the fence, not in it, and leaves it where it was seen when it is clear of it', () => {
        const bush = (o: number, high: number) => { const { g } = plan({ street: [{ fence: 0.9, m: 26 }, { drive: 'asphalt', m: 4 }], plants: [[5, o, 'bush', high]] }), b = g.things.find((q) => q.kind === 'bush')!; return { b, off: Math.min(...g.fences.filter((q) => q.kind === 'fence' && q.laid).map((q) => segDist(b.x, b.z, q.pts[0]!, q.pts[1]!))) }; };
        // (the house's front is at z 15)
        const far = bush(1.5, 1), edge = 1.5 + far.off, large = bush(edge, 1.9);
        expect(far.b.z).toBeCloseTo(16.5, 3);
        expect(large.off).toBeGreaterThan(1.3);
        expect(large.b.z).toBeLessThan(15 + edge);
    });
    it('keeps a bush by a house near the street inside the wall there, smaller where it must be, and never puts it on the pavement', () => {
        const t = tile(seen({ garden: { street: [{ wall: 0.5, m: 26 }, { drive: 'asphalt', m: 4 }], plants: [[9, 1.2, 'bush', 1.8], [12, 1.2, 'bush', 1], [10, 4, 'fruit', 4]] } }));
        for (const z of [26, 24, 22, 21, 20.5]) {
            const g = planGardens({ ...t, roads: [{ ...t.roads[0]!, pts: [[-90, z], [140, z]] }] })[0]!, walls = g.fences.filter((f) => f.laid && f.kind === 'wall');
            expect(walls.length, `a wall, the street at ${z}`).toBeGreaterThan(0);
            for (const q of g.things.filter((x) => x.kind !== 'mailbox')) for (const f of walls) expect(segsCross([8, 7.5], [q.x, q.z], f.pts[0], f.pts[1]), `the ${q.kind} at ${q.x}, ${q.z}, the street at ${z}`).toBe(false);
        }
    });
    it('is laid out as it was seen however little of its plot the streets round it leave', () => {
        const t = tile(seen({ garden: { street: [{ hedge: 1, m: 26 }, { drive: 'asphalt', m: 4 }] } })), way = (edge: string, pts: XZ[]) => ({ ...t.roads[0]!, edge, width: 3, pts });
        const roads = [way('s', [[-90, 19], [140, 19]]), way('n', [[-90, -2], [140, -2]]), way('w', [[-2, -90], [-2, 140]]), way('e', [[18, -90], [18, 140]])];
        const g = planGardens({ ...t, roads })[0]!;
        expect(g.fences.some((f) => f.kind === 'hedge')).toBe(true);
        expect(g.strips.some((q) => q.kind === 'drive')).toBe(true);
        // (nobody has seen this one: no garden is made up where there is no room for any)
        expect(planGardens({ ...t, roads, buildings: [{ ...t.buildings[0]!, garden: undefined }] })[0]?.fences ?? []).toEqual([]);
    });
    it('has no fence through a street that bends round it, nor through a house that stands out to the street', () => {
        const t = tile(seen({ garden: { street: [{ fence: 0.9, m: 26 }, { drive: 'asphalt', m: 4 }] } })), by = house({ id: 'w2', kind: 'shed', footprint: [[8, 20], [12, 20], [12, 23.5], [8, 23.5]], obb: { cx: 10, cz: 21.75, angle: 0, len: 4, wid: 3.5 }, area: 14, roof: { shape: 'flat', height: 0 } });
        const bend: GenTile['roads'] = [{ ...t.roads[0]!, pts: [[-90, 26], [6, 26], [30, 10], [60, -40]] }];
        for (const g of [{ ...t, roads: bend }, { ...t, buildings: [...t.buildings, by] }]) {
            const fences = planGardens(g)[0]!.fences.filter((f) => f.laid && f.kind === 'fence');
            expect(fences.length).toBeGreaterThan(0);
            for (const { pts: [p, q] } of fences) for (let i = 1; i < 20; i++) {
                const x = p[0] + ((q[0] - p[0]) * i) / 20, z = p[1] + ((q[1] - p[1]) * i) / 20;
                expect(g.buildings.some((b) => inRing(b.footprint, x, z)), `in a house at ${x}, ${z}`).toBe(false);
                for (const r of g.roads) for (let k = 1; k < r.pts.length; k++) expect(segDist(x, z, r.pts[k - 1]!, r.pts[k]!), `in the street at ${x}, ${z}`).toBeGreaterThan(r.width / 2 - 0.2);
            }
        }
    });
    it('takes in the large garage beside the house, when a line says that garage was seen', () => {
        const t = tile(seen({ garden: { street: [{ hedge: 1, m: 16 }, { drive: 'blocks', m: 6 }] } }));
        const by = house({ id: 'w2', kind: 'garage', footprint: [[16.2, 1], [22.2, 1], [22.2, 14], [16.2, 14]], obb: { cx: 19.2, cz: 7.5, angle: Math.PI / 2, len: 13, wid: 6 }, area: 78, roof: { shape: 'flat', height: 0 } });
        const drive = (o: GenBuilding) => Math.max(...planGardens({ ...t, buildings: [...t.buildings, o] })[0]!.strips.filter((q) => q.kind === 'drive').map((q) => q.a[0]));
        expect(drive(by)).toBeLessThan(17);
        expect(drive({ ...by, front: 180 })).toBeGreaterThan(17);
    });
    it('goes as far as its own garage that stands before a wing set back, its left wall in line with the house', () => {
        const t = tile(seen({ garage: false, openings: { front: [{ at: 2, w: 1.6, h: 1.1 }], front2: [{ at: 1.5, w: 0.9, h: 2, kind: 'door' }] }, garden: { street: [{ hedge: 1, m: 14.5 }, { drive: 'slabs', m: 3.5 }, { hedge: 1, m: 29 }] } }));
        const own = house({ id: 'w2', kind: 'garage', front: 180, footprint: [[-1.2, 11], [2.4, 11], [2.4, 18], [-1.2, 18]], obb: { cx: 0.6, cz: 14.5, angle: Math.PI / 2, len: 7, wid: 3.6 }, area: 25, roof: { shape: 'flat', height: 0 } });
        const drives = planGardens({ ...t, buildings: [...t.buildings, own] })[0]!.strips.filter((q) => q.kind === 'drive');
        for (let z = 18.5; z < 23; z += 0.5) expect(drives.some((s) => segDist(0.6, z, s.a, s.b) <= s.w / 2), `before its door at ${z}`).toBe(true);
    });
    it('is there where the middle of the house lies just outside the tile', () => {
        const t = tile(seen({ garden: { street: [{ hedge: 1, m: 30 }] } })), hedge = (g: GenTile) => planGardens(g)[0]!.fences.filter((f) => f.kind === 'hedge').length;
        expect(hedge(t)).toBeGreaterThan(0);
        expect(hedge({ ...t, bounds: { ...t.bounds, maxX: 7.9 } })).toBeGreaterThan(0);
    });
    it('has the whole house in its plot where the street bends before the middle of its wall', () => {
        const box: XZ[] = [[0, 0], [16, 0], [16, 10], [0, 10]], plain = tile(refineBuildings([house({ footprint: box, area: 160, obb: { cx: 8, cz: 5, angle: 0, len: 16, wid: 10 } })])[0]!);
        const plot = planGardens({ ...plain, roads: [{ ...plain.roads[0]!, width: 3, pts: [[-30, 40], [8, 15], [46, 40]] }] })[0]!.plot;
        for (const [x, z] of [[0.5, 0.5], [15.5, 0.5], [15.5, 9.5], [0.5, 9.5]] as const) expect(inRing(plot, x, z), `${x}, ${z}`).toBe(true);
        expect(plot).not.toEqual(box);
    });
    it('ends at the side street of a corner', () => {
        const t = tile(seen({ garden: { street: [{ fence: 0.9, m: 1 }] } })), side = { edge: 's', kind: 'residential', width: 6, pts: [[25, -90], [25, 26]] as XZ[], surface: 'asphalt' };
        const far = (g: GenTile) => Math.max(...planGardens(g)[0]!.fences.filter((f) => f.laid).flatMap((f) => f.pts.map((p) => p[0])));
        expect(far(t)).toBeGreaterThan(28);
        const at = far({ ...t, roads: [...t.roads, side] });
        expect(at).toBeGreaterThan(16);
        expect(at).toBeLessThanOrEqual(22);
    });
    it('has along the side street of a corner what was seen on that side, as it has beside a neighbour', () => {
        const side = { edge: 's', kind: 'residential', width: 6, pts: [[25, -90], [25, 26]] as XZ[], surface: 'asphalt' };
        const hedges = (garden: TileLook['garden']) => { const t = tile(seen({ garden })); return planGardens({ ...t, roads: [...t.roads, side] })[0]!.fences.filter((f) => f.kind === 'hedge').flatMap((f) => f.pts); };
        const [out, far] = [hedges({ street: [{ open: true, m: 1 }], right: { hedge: 1.5 } }), hedges({ street: [{ open: true, m: 1 }] })];
        // along the house's east side, behind that street's verge, on to the street before the house, and not along this one
        expect(out.length).toBeGreaterThan(1);
        expect(out.every(([x]) => x! > 18 && x! < 22)).toBe(true);
        expect(Math.max(...out.map(([, z]) => z!)) - Math.min(...out.map(([, z]) => z!))).toBeGreaterThan(12);
        expect(far).toEqual([]);
        // and behind that street's pavement, where it has one
        const t = tile(seen({ garden: { street: [{ open: true, m: 1 }], right: { hedge: 1.5 } } })), walked = { ...side, sidewalk: 'both' as const }, paved = planGardens({ ...t, roads: [...t.roads, walked] })[0]!.fences.flatMap((f) => f.pts);
        expect(paved.length).toBeGreaterThan(1);
        expect(Math.max(...paved.map(([x]) => x!))).toBeLessThan(20);
    });
    it('begins at a turning circle where the street ends in one', () => {
        const t = tile(seen({ garden: { street: [{ wall: 0.4, colour: '#8d8a80', m: 1 }] } })), round = Array.from({ length: 24 }, (_, i): XZ => [8 + 6 * Math.cos((i * Math.PI) / 12), 26 + 6 * Math.sin((i * Math.PI) / 12)]);
        const at = (g: GenTile) => planGardens(g)[0]!.fences.filter((f) => f.laid && f.pts.every((p) => Math.abs(p[0] - 8) < 3.5)).flatMap((f) => f.pts.map((p) => p[1]));
        expect(Math.max(...at(t))).toBeGreaterThan(22);
        expect(Math.max(...at({ ...t, areas: [{ id: 'fix:turning', kind: 'parking', ring: round }] }))).toBeLessThan(21);
        expect(planGardens(t)[0]!.fences.find((f) => f.laid)!.colour).toBe('#8d8a80');
    });
    it('is laid at a turning circle that lies before one end of the house only', () => {
        const t = tile(seen({ garden: { street: [{ wall: 0.4, colour: '#8d8a80', m: 1 }] } })), round = Array.from({ length: 24 }, (_, i): XZ => [17 + 6 * Math.cos((i * Math.PI) / 12), 26 + 6 * Math.sin((i * Math.PI) / 12)]);
        const laid = planGardens({ ...t, roads: [], areas: [{ id: 'fix:turning', kind: 'parking', ring: round }] })[0]!.fences.filter((f) => f.laid).flatMap((f) => f.pts);
        expect(laid.length).toBeGreaterThan(0);
        expect(Math.min(...laid.map((p) => p[0]))).toBeGreaterThan(10);
    });
    it('follows the edge of a turning circle where it runs steeply out', () => {
        const t = tile(seen({ garden: { street: [{ wall: 0.4, colour: '#8d8a80', m: 1 }] } })), round = Array.from({ length: 48 }, (_, i): XZ => [14 + 8 * Math.cos((i * Math.PI) / 24), 27 + 8 * Math.sin((i * Math.PI) / 24)]);
        const laid = planGardens({ ...t, roads: [], areas: [{ id: 'fix:turning', kind: 'parking', ring: round }] })[0]!.fences.filter((f) => f.laid);
        expect(laid.length).toBeGreaterThan(3);
        // (no piece of it comes out on the asphalt)
        const deepest = Math.max(...laid.flatMap(({ pts: [p, q] }) => [0.25, 0.5, 0.75].map((k) => 8 - Math.hypot(p![0] + (q![0] - p![0]) * k - 14, p![1] + (q![1] - p![1]) * k - 27))));
        expect(deepest).toBeLessThan(0);
    });
    it('has nothing in it that was not seen, and what was seen where it was', () => {
        const { g, t } = plan({ plants: [[-3, 2, 'thuja', 5.5], [2, 1, 'fruit', 4], [5, 3, 'stone', 0.7]] });
        expect(g.fences.filter((f) => f.pts.some((p) => p[1] > 15))).toEqual([]);
        const front = g.things.filter((q) => q.z > 8);
        expect(front.map((q) => [q.kind, Math.round(q.x * 10) / 10, Math.round(q.z * 10) / 10])).toEqual([['thuja', -3, 17], ['tree', 2, 16], ['stone', 5, 18]]);
        expect(front[1]!.hint).toBe('o');
        // (the same house with nothing said has a garden of its own making)
        expect(planGardens({ ...t, buildings: [seen()] })[0]!.strips.some((s) => !s.laid)).toBe(true);
    });
    it('has its drive by the side wall of a garage whose gate is there, in as far as the gate', () => {
        // 5 m wide and 5 deep, a metre before the house's front (z 15), the street's edge at z 23; the gate's middle 2 m from its wall's left corner
        const own = (front: number, gate = true) => house({ id: 'w1+1', kind: 'garage', front, footprint: [[0, 16], [5, 16], [5, 21], [0, 21]], obb: { cx: 2.5, cz: 18.5, angle: 0, len: 5, wid: 5 }, area: 25, roof: { shape: 'flat', height: 0 }, openings: { front: [{ at: 2, w: 2.6, h: 2.1, kind: gate ? 'gate' : 'door' }] } });
        const t = tile(seen({ garage: false, openings: { front: [{ at: 7, w: 0.9, h: 2, kind: 'door' }] }, garden: { street: [{ hedge: 1, m: 11 }, { drive: 'asphalt', m: 3 }, { hedge: 1, m: 10 }] } }));
        const drives = (g: GenBuilding) => planGardens({ ...t, buildings: [...t.buildings, g] })[0]!.strips.filter((q) => q.kind === 'drive'), on = (l: ReturnType<typeof drives>, x: number, z: number) => l.some((s) => segDist(x, z, s.a, s.b) <= s.w / 2);
        // (seen from the street its right side looks east, the wall's left corner by the street: the gate from z 17.7 to 20.3; its left side the other way round: 16.7 to 19.3)
        for (const [front, x, inner] of [[90, 6.6, 17.7], [270, -1.6, 16.7]] as const) {
            const laid = drives(own(front));
            for (let z = inner + 0.3; z < 23; z += 0.5) expect(on(laid, x, z), `${front}: the drive at ${z}`).toBe(true);
            expect(Math.min(...laid.map((s) => s.a[1])), `${front}: no farther in than the gate`).toBeGreaterThan(inner - 0.4);
            expect(on(laid, 2.5, 22), `${front}: none before its blank wall`).toBe(false);
        }
        expect(on(drives(own(180)), 2, 22)).toBe(true);
    });
    it('leads the door to the drive or to where it is open, never through what was seen at the street', () => {
        const at = (street: NonNullable<TileLook['garden']>['street']) => plan({ street }).g.strips.filter((s) => s.kind === 'path'), out = (l: { b: XZ }[]) => Math.max(...l.map((s) => s.b[1]));
        // (the door at 5.2, 10; the drive before the garage at 14.4)
        const drive = at([{ hedge: 1, m: 14 }, { drive: 'asphalt', m: 4 }, { hedge: 1, m: 8 }]);
        expect(Math.max(...drive.map((s) => s.b[0]))).toBeGreaterThan(12);
        expect(out(drive)).toBeLessThan(18);
        // no drive and no opening: a step before the door
        expect(at([{ hedge: 1, m: 1 }]).map((s) => Math.round(s.b[1]))).toEqual([11]);
        const open = at([{ fence: 1, m: 10 }, { open: true, m: 4 }, { fence: 1, m: 10 }]);
        expect(out(open)).toBeGreaterThan(23);
        expect(out(at([{ open: true, m: 1 }]))).toBeGreaterThan(23);
    });
    it('has its shrubs and trees beside the drive and the path, not in them', () => {
        const { g } = plan({ street: [{ path: 'slabs', m: 1.4 }, { hedge: 1, m: 14 }, { drive: 'asphalt', m: 4 }], plants: [[14, 3, 'bush', 1], [5, -1, 'leafy', 6]] }), own = g.things.filter((q) => (q.kind === 'bush' || q.kind === 'tree') && q.z > 13);
        expect(own.length).toBe(2);
        for (const q of own) for (const s of g.strips) expect(segDist(q.x, q.z, s.a, s.b)).toBeGreaterThan(s.w / 2 + 0.3);
    });
    it('has its path and its paving to the door, all of it drawn', () => {
        const { g, t } = plan({ street: [{ path: 'slabs', m: 1.4 }, { hedge: 1, m: 10 }, { drive: 'blocks', m: 5 }], walk: 'blocks' });
        const site = siteOf(t), path = g.strips.filter((s) => s.kind === 'path');
        expect(path.some((s) => Math.hypot(s.a[0] - 5.2, s.a[1] - 10) < 0.1)).toBe(true);
        for (const s of path) for (const k of [0.3, 0.6, 0.9]) expect(site.inHouse(s.a[0] + (s.b[0] - s.a[0]) * k, s.a[1] + (s.b[1] - s.a[1]) * k)).toBe(false);
        expect(shapeGround(t, undefined, g.strips).surface!.getAttribute('position')!.count).toBeGreaterThan(shapeGround(t).surface!.getAttribute('position')!.count);
    });
    it('has a walk right by the wall its door is in, not out before the garage', () => {
        // the front in three steps, the garage's foremost: the door is in the wall at the back
        const b = house({ footprint: [[0, 0], [16, 0], [16, 15], [10, 15], [10, 10], [5, 10], [5, 5], [0, 5]] }), out = (deep: number) => {
            const g = planGardens(tile(seen({ openings: { front3: [{ at: 2.5, w: 1, h: 2, kind: 'door', main: true }] }, garden: { street: [{ open: true, m: 6 }, { drive: 'asphalt', m: 10, deep }], walk: 'slabs' } }, b)), () => false).find((q) => q.id === 'w1')!;
            return Math.max(...g.strips.filter((s) => s.kind === 'path').flatMap((s) => [s.a[1], s.b[1]]));
        };
        expect(out(99)).toBeCloseTo(5.9);
    });
});

describe('every committed line', () => {
    it('has its roof where the laser measured it, and nobody stands taller than its eaves, on any side', async () => {
        const bad: string[] = [], root = resolve(process.cwd(), '../../town/tiles');
        for (const id of readdirSync(root)) {
            const looks = (await lookLoaders.get(id)?.()) as HouseLooks | undefined;
            if (!looks || !Object.values(looks).some((l) => l.eaves !== undefined)) continue;
            const t = (await import(/* @vite-ignore */ `${root}/${id}/tile.gen.json`)) as GenTile, was = new Map(t.buildings.map((b) => [b.id, b]));
            // (a row, a list item or a paragraph of refs.md that names the house and the laser)
            const refs = existsSync(`${root}/${id}/refs.md`) ? readFileSync(`${root}/${id}/refs.md`, 'utf8').split(/\n(?=[-|#]|\n)/).filter((p) => /laser/i.test(p)) : [];
            for (const b of applyLooks(t.buildings, looks, t.terrain[0])) {
                const l = looks[b.id], o = was.get(b.id)!;
                if (l?.eaves === undefined) continue;
                const high = Math.max(...b.footprint.flatMap((p, i) => { const q = b.footprint[(i + 1) % b.footprint.length]!; return [0, 0.25, 0.5, 0.75].map((k) => sampleGrid(t.terrain[0], p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)); }));
                const gutter = gutterOf(b, l.plain ? OVER_SMALL : OVER_HOME) - high, walls = b.base + b.height - high;
                if (gutter < 1.7 || walls < 2) bad.push(`${id} ${b.id}: its gutter hangs ${gutter.toFixed(2)} m over the ground on its highest side, its walls are ${walls.toFixed(2)} m`);
                if (o.heightSource !== 'laser') continue;
                const off = b.base + b.height + b.roof.height - o.base - o.height - o.roof.height;
                if (Math.abs(off) > 0.3 && !refs.some((p) => p.includes(b.id))) bad.push(`${id} ${b.id}: its ridge is ${off.toFixed(2)} m off the laser's: take roofHeight away, or say in refs.md why the laser is wrong`);
            }
        }
        expect(bad).toEqual([]);
    });
    it('with boards over its brick draws every made-up window whole: the same ones over and under the line', async () => {
        const root = resolve(process.cwd(), '../..'), bad: string[] = [];
        let houses = 0, cut = 0;
        for (const id of readdirSync(`${root}/town/tiles`)) {
            const looks = (await lookLoaders.get(id)?.()) as HouseLooks | undefined, said = Object.entries(looks ?? {}).filter(([, l]) => l.upper).map(([w]) => w);
            if (!said.length) continue;
            for (const b of loadedTile(root, id)!.t.buildings.filter((q) => said.includes(q.id.split('~')[0]!))) {
                const m = new MeshBuilder(), { style } = houseLook(b);
                addBuilding(m, b, { style });
                const g = m.geometry(), [A, B] = [g.getAttribute('facadeA')!, g.getAttribute('facadeB')!], walls = new Map<string, Map<string, [number, number]>>();
                for (let i = 0; i < A.count; i++) {
                    const c = readCode(B.getX(i)), [v, len, door] = [A.getY(i), A.getZ(i), A.getW(i)];
                    if ((c.style !== FacadeStyle.House && c.style !== FacadeStyle.BrickHouse) || len <= 0 || door < -1.5) continue;
                    const k = [len, door, B.getY(i), B.getZ(i)].map((q) => q.toFixed(2)).join(), l = walls.get(k) ?? new Map<string, [number, number]>(), windows = `${c.mull},${c.trim},${c.door},${(c.brick || c.style === FacadeStyle.BrickHouse) && !c.asBoards}`, to = l.get(windows) ?? [Infinity, -Infinity];
                    l.set(windows, [Math.min(to[0], v), Math.max(to[1], v)]); walls.set(k, l);
                    if (c.asBoards) cut++;
                }
                houses++;
                for (const [k, l] of walls) for (const [, top] of [...l.values()].sort((p, q) => p[1] - q[1]).slice(0, -1)) {
                    const lv = Math.max(+k.split(',')[2]!, 2.2), v = top % lv;
                    // (the sill of the lowest hangs 0.64 m up, the highest ends 0.45 m under the next floor)
                    if (top > 0 && v > 0.64 && v < Math.min(2.35, lv - 0.45)) bad.push(`${id} ${b.id}: the boards begin ${v.toFixed(2)} m over a floor, in the midst of its windows`);
                }
            }
        }
        expect(bad).toEqual([]);
        expect(houses).toBeGreaterThan(20);
        expect(cut).toBeGreaterThan(100);
    }, 120000);
    it('names walls the house has, has a door, and its openings are in their walls', async () => {
        const bad: string[] = [], root = resolve(process.cwd(), '../../town/tiles');
        for (const id of readdirSync(root)) {
            const lines = (await lookLoaders.get(id)?.()) as HouseLooks | undefined, has = (l: TileLook) => l.openings || l.garden?.buildings || l.each?.some((e) => e.openings);
            if (!Object.values(lines ?? {}).some(has)) continue;
            // (with the garages the map lacks, as they are put there)
            const t = (await import(/* @vite-ignore */ `${root}/${id}/tile.gen.json`)) as GenTile, { list, looks } = gardenBuildings(t.buildings, lines, t.terrain[0]!), all = splitRows(applyLooks(list, looks, t.terrain[0]));
            const said = Object.entries(looks ?? {}).filter(([, l]) => l.openings || l.each?.some((e) => e.openings));
            for (const [w, l] of said) for (const b of all.filter((q) => q.openings && q.id.split('~')[0] === w)) {
                const named = namedWalls(b, wallsOf(new MeshBuilder(), b)), placed = placeOpenings(new MeshBuilder(), b);
                if (l.front === undefined) bad.push(`${id} ${w}: openings without a front`);
                for (const k of Object.keys(b.openings!)) if (!named[k as keyof typeof named]) bad.push(`${id} ${w}: no wall ${k}`);
                // (a garage or a shed may have its gate alone)
                if (!l.plain && !mainDoor(b, placed)) bad.push(`${id} ${w}: no door`);
                for (const p of placed) if (p.a - p.o.w / 2 < 0 || p.a + p.o.w / 2 > p.wall.L) bad.push(`${id} ${w}: ${p.o.kind ?? 'window'} at ${p.o.at} is wider than its wall (${p.wall.L.toFixed(1)} m)`);
                // (a pair in the gable stands under its slope)
                const parts = roofParts(b) ?? [];
                for (const p of placed) {
                    const room = Math.min(...[-1, 1].map((k) => wallTopAt(p.wall, p.a + (k * p.o.w) / 2, b, parts, p.a))) - p.y - p.o.h;
                    if (room < -0.05) bad.push(`${id} ${w}: ${p.o.kind ?? 'window'} at ${p.o.at} goes ${(-room).toFixed(2)} m up through the roof`);
                }
                // as it is drawn (openingsFit): no frame over the wall's top, no foot in the ground, a door still one and hardly anything moved
                const d = openingsFit(refineBuildings([b]), t.terrain[0])[0]!, drawn = placeOpenings(new MeshBuilder(), d), roof = roofParts(d) ?? [];
                drawn.forEach((p, i) => {
                    const over = p.y + p.o.h + 0.1 - Math.min(...[-1, 1].map((k) => wallTopAt(p.wall, p.a + k * (p.o.w / 2 + 0.1), d, roof, p.a))), [x, , z] = p.wall.w.at(p.a, 0, 0.15), deep = sampleGrid(t.terrain[0], x, z) - d.base - p.y;
                    const say = (what: string) => bad.push(`${id} ${w}: ${p.o.kind ?? 'window'} at ${p.o.at} ${what}`);
                    if ([-1, 1].some((k) => lowOver(d, p.wall, p.a + k * Math.max(0, p.o.w / 2 - 0.15)) ?.cut !== lowOver(d, p.wall, p.a)?.cut)) say('stands half in the low part (flat, h)');
                    if (isBay(p.o) && bayHead(p, d, roof).through > 0.02) say(`is a bay whose head goes ${bayHead(p, d, roof).through.toFixed(2)} m up through the eaves`);
                    if (over > -0.01) say(`has its frame ${over.toFixed(2)} m over the wall`);
                    if (cellarGate(d, t.terrain[0]!)?.o === p.o) { if (!l.garden?.street?.some((s) => 'drive' in s)) say('is in the cellar, and no drive is said that goes down to it'); } else if (deep > 0.01) say(`stands ${deep.toFixed(2)} m in the ground`);
                    if (/door|garage|gate/.test(p.o.kind ?? '') && p.o.h < Math.min(1.85, placed[i]!.o.h)) say(`is ${p.o.h} m high`);
                    if (!p.o.kind && p.o.h < placed[i]!.o.h * 0.75) say(`is ${p.o.h} m high, not ${placed[i]!.o.h}`);
                });
            }
        }
        expect(bad).toEqual([]);
    });
    it('puts a garage the map lacks where there is room for it: in no other building and in no street', async () => {
        const root = resolve(process.cwd(), '../../town/tiles'), bad: string[] = [];
        for (const id of readdirSync(root)) {
            const lines = (await lookLoaders.get(id)?.()) as HouseLooks | undefined;
            if (!Object.values(lines ?? {}).some((l) => l.garden?.buildings)) continue;
            const t = (await import(/* @vite-ignore */ `${root}/${id}/tile.gen.json`)) as GenTile;
            for (const [w, l] of Object.entries(lines!)) if (l.garden?.buildings && l.front === undefined) bad.push(`${id} ${w}: garden.buildings without a front`);
            bad.push(...inTheWay(t, lines!).map((s) => `${id} ${s}`));
        }
        expect(bad).toEqual([]);
        // (and it does say so)
        const at = (along: [number, number], out: [number, number]) => inTheWay(tile(house()), { w1: { front: 180, garden: { buildings: [{ is: 'garage', along, out }] } } });
        expect(at([17, 20.5], [0, -6])).toEqual([]);
        expect(at([14, 18], [0, -6])).toEqual(['w1+1 stands in w1: is it on the map already?']);
        expect(at([17, 20.5], [10, 4])).toEqual(['w1+1 stands in the street r']);
    });
    it('ends its garden at the edge of its tile: the street and what stands by it are the next one\'s there', () => {
        const garden = { street: [{ wall: 0.7, m: 20 }] } as const, t = tile(seen({ garden })), walls = (g: GenTile) => planGardens(g)[0]!.fences.filter((f) => f.kind === 'wall').flatMap((f) => f.pts.map((p) => p[0]));
        expect(Math.max(...walls(t))).toBeGreaterThan(25);
        expect(Math.max(...walls({ ...t, bounds: { ...t.bounds, maxX: 20 } }))).toBeLessThanOrEqual(20);
    });
});
