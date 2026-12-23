// What looks.ts can say stands on and by a house (town-kit's house-extras.ts, villa-parts.ts): roof windows, a balcony in the gable,
// a carport, boards over brick, two garage doors or a wide one.
import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { FacadeStyle, MeshBuilder, addBuilding, applyLooks, buildingFacade, carportAt, frontDoor, garageAt, readCode, refineBuildings, type GenBuilding, type TileLook } from '@elmhood/town-kit';

const house = (o: Partial<GenBuilding> = {}): GenBuilding => ({
    id: 'w1', kind: 'yes', footprint: [[0, 0], [16, 0], [16, 9], [0, 9]], base: 10, ground: 9.8, height: 3, levels: 1,
    roof: { shape: 'gabled', height: 3.4 }, heightSource: 'laser', rect: 1, obb: { cx: 8, cz: 4.5, angle: 0, len: 16, wid: 9 }, area: 144, ...o,
});
// an L whose wing looks south (z grows), as the front does
const wing = house({ footprint: [[0, 0], [18, 0], [18, 14], [12, 14], [12, 8], [0, 8]], rect: 0.71, area: 180, obb: { cx: 9, cz: 7, angle: 0, len: 18, wid: 14 } });
const PLAIN = { wall: '#8d4a35', walls: 'brick', roofShape: 'gabled', type: 'attic', front: 180, porch: 'steps', garage: false, bay: false, gable: false, dormers: 0, chimneys: 0 } as const satisfies TileLook;
const seen = (l: Partial<TileLook>, b = house()) => refineBuildings(applyLooks([b], { w1: { ...PLAIN, ...l } }))[0]!;
type Point = { x: number; y: number; z: number; r: number; g: number; b: number; style: number; len: number };
const how = (ground = 9.8, taken?: (x: number, z: number) => boolean) => { const site = { groundAt: () => ground, taken }; return { site, opts: { street: [8, 60] as [number, number], ...site } }; };
function draw(b: GenBuilding, h = how()) {
    const m = new MeshBuilder(), solid = new MeshBuilder();
    addBuilding(m, b, { ...h.opts, details: { solid, site: h.site } });
    addBuilding(solid, b, h.opts);
    const read = (q: MeshBuilder): Point[] => {
        const g = q.geometry(), p = g.getAttribute('position')!, c = g.getAttribute('color')!, f = g.getAttribute('facadeB'), a = g.getAttribute('facadeA');
        return Array.from({ length: p.count }, (_, i) => ({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), r: c.getX(i), g: c.getY(i), b: c.getZ(i), style: f ? f.getX(i) : 0, len: a ? a.getZ(i) : 0 }));
    };
    return { m: read(m), solid: read(solid) };
}
const glass = (l: Point[]) => l.filter((q) => q.style === FacadeStyle.Glass);
const green = (l: Point[]) => l.filter((q) => q.g > 5 * Math.max(q.r, q.b, 0.01));

describe('what a line in looks.ts puts on a house', () => {
    it('roof windows, as many as were seen, in the slope they were seen in', () => {
        const panes = (l: Partial<TileLook>, b?: GenBuilding) => glass(draw(seen(l, b)).m).filter((q) => q.y > 13);
        expect(panes({})).toHaveLength(0);
        for (const n of [1, 2, 4]) expect(panes({ roofWindows: n })).toHaveLength(4 * n);
        expect(panes({ roofWindows: 2 }).every((q) => q.z > 4.5)).toBe(true);
        expect(panes({ roofWindows: 2, roofWindowSide: 'back' }).every((q) => q.z < 4.5)).toBe(true);
        // the gable to the street: seen from the south, right is east
        const turned = house({ footprint: [[0, 0], [9, 0], [9, 16], [0, 16]], obb: { cx: 4.5, cz: 8, angle: Math.PI / 2, len: 16, wid: 9 } });
        expect(panes({ roofWindows: 2 }, turned).every((q) => q.x > 4.5)).toBe(true);
        expect(panes({ roofWindows: 2, roofWindowSide: 'left' }, turned).every((q) => q.x < 4.5)).toBe(true);
    });
    it('roof windows keep clear of a dormer', () => {
        const l = draw(seen({ roofWindows: 2, dormers: 1, dormer: 'shed' })).m;
        const roof = glass(l).filter((q) => q.y > 13 && (q.x < 4 || q.x > 12));
        expect(roof).toHaveLength(8);
    });
    it('solar panels as they were seen: in that slope, so many, on the tiles and clear of what stands there', () => {
        const turned = house({ footprint: [[0, 0], [9, 0], [9, 16], [0, 16]], obb: { cx: 4.5, cz: 8, angle: Math.PI / 2, len: 16, wid: 9 } });
        // (nothing else on this house is blue)
        const cells = (l: Partial<TileLook>, b?: GenBuilding) => draw(seen(l, b)).m.filter((q) => q.style === 0 && q.b > 2 * q.g && q.g > 1.5 * q.r), span = (l: number[]) => [Math.min(...l), Math.max(...l)];
        expect(cells({})).toHaveLength(0);
        const six = cells({ solar: { cols: 6 } }), [x0, x1] = span(six.map((q) => q.x));
        expect([six.length, x1! - x0!, (x0! + x1!) / 2].map((v) => Math.round(v * 100) / 100)).toEqual([4, 6.3, 8]);
        // the slope to the street, every corner a hand over the tiles
        for (const q of six) { expect(q.z).toBeGreaterThan(4.5); expect(q.y - (13 + ((9 - q.z) * 3.4) / 4.5)).toBeCloseTo(0.14, 1); }
        expect(cells({ solar: { cols: 6, side: 'back' } }).every((q) => q.z < 4.5)).toBe(true);
        expect(span(cells({ solar: { cols: 4, at: 4 } }).map((q) => q.x)).map(Math.round)).toEqual([2, 6]);
        // the gable to the street: the right slope, and from that gable (z 16) in
        const far = cells({ solar: { cols: 4, at: 4 } }, turned);
        expect(far.every((q) => q.x > 4.5)).toBe(true);
        expect(span(far.map((q) => q.z)).map(Math.round)).toEqual([10, 14]);
        // no more than there is room for, on a hip too, and beside a dormer
        expect(span(cells({ solar: { cols: 40 } }).map((q) => q.x)).map(Math.round)).toEqual([1, 15]);
        const hip = cells({ solar: { cols: 40 }, roofShape: 'hipped' });
        for (const q of hip) expect(Math.min(q.x, 16 - q.x)).toBeGreaterThan(9 - q.z);
        const beside = cells({ solar: { cols: 40 }, dormers: 1, dormer: 'shed', dormerAt: { at: 4, w: 4 } });
        expect(beside).toHaveLength(4);
        expect(Math.min(...beside.map((q) => q.x))).toBeGreaterThan(6);
        // several fields, each where it was seen, or beside the one before it; and panels that lie
        const two = cells({ solar: [{ cols: 3, at: 4 }, { cols: 2, at: 12 }, { cols: 5, rows: 1, side: 'back' }] }), of = (l: typeof two) => span(l.map((q) => q.x)).map((v) => Math.round(v * 10) / 10);
        expect(two).toHaveLength(12);
        expect([of(two.filter((q) => q.z > 4.5 && q.x < 8)), of(two.filter((q) => q.z > 4.5 && q.x > 8)), of(two.filter((q) => q.z < 4.5))]).toEqual([[2.4, 5.6], [10.9, 13.1], [5.4, 10.6]]);
        const met = cells({ solar: [{ cols: 4, at: 5 }, { cols: 4, at: 6 }] });
        expect(Math.min(...met.slice(4).map((q) => q.x))).toBeGreaterThan(Math.max(...met.slice(0, 4).map((q) => q.x)) + 0.2);
        const lying = cells({ solar: { cols: 3, rows: 2, lying: true } });
        expect(Math.max(...lying.map((q) => q.x)) - Math.min(...lying.map((q) => q.x))).toBeCloseTo(5.25, 2);
        expect(Math.max(...lying.map((q) => q.y)) - Math.min(...lying.map((q) => q.y))).toBeCloseTo((2.1 * 3.4) / Math.hypot(4.5, 3.4), 1);
        // and roof windows keep clear of them
        for (const q of glass(draw(seen({ solar: { cols: 6 }, roofWindows: 2 })).m).filter((g) => g.y > 13)) expect(Math.abs(q.x - 8)).toBeGreaterThan(3.15);
    });
    it('railings at the steps up to the front door, round the landing and down both sides', () => {
        const rail = (l: Partial<TileLook>, h = how(9)) => draw(seen({ stepRail: '#00ff00', ...l }), h), at = (q: Point[], k: 'x' | 'y' | 'z') => [Math.min(...q.map((p) => p[k])), Math.max(...q.map((p) => p[k]))];
        expect(green(draw(seen({}), how(9)).m)).toHaveLength(0);
        const q = green(rail({}).m), door = buildingFacade(seen({}), how(9).opts)!, x = frontDoor(seen({}), door)!.x;
        // as far to each side, from the wall to the foot of the steps, a handrail 0.9 m over the floor and over the last step
        expect(at(q, 'x')[0]! + at(q, 'x')[1]!).toBeCloseTo(2 * x, 3);
        expect(at(q, 'z')[0]).toBeCloseTo(9, 1);
        expect(at(q, 'z')[1]! - 9).toBeGreaterThan(2);
        expect(at(q, 'y')[1]! - 10.3).toBeCloseTo(0.92, 1);
        const foot = q.filter((p) => p.z > at(q, 'z')[1]! - 0.1);
        expect(at(foot, 'y')[1]).toBeLessThan(10.4);
        // nobody has to climb over them: the way down between them is free
        expect(q.filter((p) => Math.abs(p.x - x) < 0.6)).toHaveLength(0);
        expect(green(rail({}).solid).length).toBeGreaterThan(0);
        // none where there are no steps to speak of, and under a gabled porch only down the flight
        expect(green(rail({}, how(10.1)).m)).toHaveLength(0);
        expect(Math.min(...green(rail({ porch: 'gabled' }).m).map((p) => p.z))).toBeGreaterThan(9.5);
        // steps along the wall, where the street is too near
        const beside = green(rail({}, how(8.6, (_, z) => z > 10.3)).m);
        expect(beside.length).toBeGreaterThan(0);
        expect(at(beside, 'z')[1]).toBeLessThan(10.2);
        expect(at(beside, 'x')[1]! - at(beside, 'x')[0]!).toBeGreaterThan(2.5);
    });
    it('dormers in whichever slopes they were seen, each where it was, as wide and of its kind', () => {
        const three = [{ at: 4, w: 4.4, kind: 'shed', colour: '#00ff00' }, { at: 11.5, w: 1.9 }, { side: 'back', at: 8, w: 6, kind: 'shed', colour: '#00ff00' }] as const;
        const steep = house({ roof: { shape: 'gabled', height: 4.4 } }), l = draw(seen({ dormers: 1, dormerAt: three }, steep)).m, boards = green(l), span = (q: Point[]) => [Math.min(...q.map((p) => p.x)), Math.max(...q.map((p) => p.x))].map((v) => Math.round(v * 10) / 10);
        expect(span(boards.filter((q) => q.z > 4.5))).toEqual([1.8, 6.2]);
        expect(span(boards.filter((q) => q.z < 4.5))).toEqual([5, 11]);
        // three windows in the roof, the gabled one's by itself
        expect(glass(l).filter((q) => q.y > 13.2 && q.z > 4.5 && q.x > 10.5 && q.x < 12.5).length).toBeGreaterThan(0);
        // the gable to the street: left and right as seen from it, and from it in (z 16)
        const turned = house({ footprint: [[0, 0], [9, 0], [9, 16], [0, 16]], obb: { cx: 4.5, cz: 8, angle: Math.PI / 2, len: 16, wid: 9 }, roof: { shape: 'gabled', height: 4.4 } });
        const left = green(draw(seen({ dormerAt: [{ side: 'left', at: 5, w: 4, kind: 'shed', colour: '#00ff00' }] }, turned)).m);
        expect(left.length).toBeGreaterThan(0);
        expect(left.every((q) => q.x < 4.5)).toBe(true);
        expect([Math.min(...left.map((q) => q.z)), Math.max(...left.map((q) => q.z))].map(Math.round)).toEqual([9, 13]);
        // an empty list: none; past the roof's end: as far out as there is room
        expect(green(draw(seen({ dormers: 2, dormer: 'shed', dormerAt: [], wall: '#00ff00', gable: false })).m).filter((q) => q.y > 13.2 && q.x > 0.1 && q.x < 15.9)).toHaveLength(0);
        expect(span(green(draw(seen({ dormerAt: [{ at: 0, w: 4, kind: 'shed', colour: '#00ff00' }] }, steep)).m))).toEqual([0.4, 4.4]);
        // solar panels and roof windows give way
        const panes = glass(draw(seen({ roofWindows: 2, dormerAt: [{ at: 8, w: 4, kind: 'shed' }] }, steep)).m).filter((q) => q.y > 13 && Math.abs(q.x - 8) > 2.1);
        expect(panes).toHaveLength(8);
    });
    it('a balcony in the gable towards the street, and on the front of a house of two storeys', () => {
        const turned = house({ footprint: [[0, 0], [9, 0], [9, 16], [0, 16]], obb: { cx: 4.5, cz: 8, angle: Math.PI / 2, len: 16, wid: 9 } });
        const rail = green(draw(seen({ balcony: '#00ff00' }, turned)).m);
        expect(rail.length).toBeGreaterThan(20);
        expect([Math.min(...rail.map((q) => q.y)) > 12.6, Math.max(...rail.map((q) => q.y)) < 14, Math.min(...rail.map((q) => q.z)) >= 16]).toEqual([true, true, true]);
        // no gable towards the street, one storey and a half: none
        expect(green(draw(seen({ balcony: '#00ff00' })).m)).toHaveLength(0);
        const two = green(draw(seen({ balcony: '#00ff00', type: 'two' }, house({ height: 5.6 }))).m);
        expect(Math.min(...two.map((q) => q.y))).toBeCloseTo(12.85, 1);
    });
    it('balconies on whichever walls they were seen, where they were, as deep and as wide', () => {
        const at = (l: Partial<TileLook>, b?: GenBuilding) => { const q = green(draw(seen(l, b)).m), span = (k: 'x' | 'y' | 'z') => [Math.min(...q.map((p) => p[k])), Math.max(...q.map((p) => p[k]))].map((v) => Math.round(v * 10) / 10); return q.length ? { x: span('x'), y: span('y'), z: span('z') } : null; };
        // in the gable to the right as seen from the street (east), in its middle, over the ground floor
        expect(at({ balconies: [{ wall: 'right', colour: '#00ff00' }] })).toEqual({ x: [16, 17.3], y: [12.8, 13.8], z: [3, 6] });
        // on a house of two storeys: at the front, from its left corner, as wide and deep as was seen
        const two = house({ height: 5.6 });
        expect(at({ type: 'two', balconies: [{ at: 3, w: 4, deep: 2, colour: '#00ff00' }] }, two)).toEqual({ x: [1, 5], y: [12.9, 13.9], z: [9, 11] });
        // several; none where the roof is too low over it
        const four = draw(seen({ type: 'two', balconies: [2, 5, -5, -2].map((x) => ({ at: x, w: 2.4, colour: '#00ff00' })) }, two)).m;
        expect(new Set(green(four).map((q) => Math.floor(q.x / 4)))).toEqual(new Set([0, 1, 2, 3]));
        expect(at({ balconies: [{ colour: '#00ff00' }] })).toBeNull();
        // on posts one bumps into
        const posts = draw(seen({ type: 'two', balconies: [{ colour: '#00ff00', posts: true }] }, two)).solid.filter((q) => q.z > 9.9 && q.y > 12);
        expect(posts.length).toBeGreaterThan(0);
        // the wall's openings say its doors: no other is made up
        const doors = (l: Partial<TileLook>) => glass(draw(seen({ type: 'two', balconies: [{ colour: '#00ff00' }], ...l }, two)).m).filter((q) => q.z > 9 && q.y > 12.8).length;
        expect([doors({}), doors({ openings: { front: [] } })]).toEqual([8, 0]);
    });
    it('chimneys each where they were seen, of their colour and width, in the slope they stood in', () => {
        const green = (chimneys: TileLook['chimneys'], b?: GenBuilding) => draw(seen({ chimneys }, b)).m.filter((q) => q.g > 5 * Math.max(q.r, q.b, 0.01)), mid = (l: number[]) => (Math.min(...l) + Math.max(...l)) / 2, wide = (l: number[]) => Math.max(...l) - Math.min(...l);
        const one = green([{ at: 4, colour: '#00ff00', w: 1 }]);
        expect(mid(one.map((q) => q.x))).toBeCloseTo(4);
        expect(wide(one.map((q) => q.x))).toBeCloseTo(1);
        // over the ridge (13 + 3.4), and no farther out than the roof goes
        expect(Math.max(...one.map((q) => q.y))).toBeGreaterThan(16.8);
        expect(Math.max(...green([{ at: 40, colour: '#00ff00' }]).map((q) => q.x))).toBeLessThan(16);
        const [front, back] = (['front', 'back'] as const).map((side) => mid(green([{ at: 8, colour: '#00ff00', side }]).map((q) => q.z)));
        expect([front! > 4.7, back! < 4.3]).toEqual([true, true]);
        // the gable to the street: from that gable in
        const turned = house({ footprint: [[0, 0], [9, 0], [9, 16], [0, 16]], obb: { cx: 4.5, cz: 8, angle: Math.PI / 2, len: 16, wid: 9 } });
        expect(mid(green([{ at: 3, colour: '#00ff00' }], turned).map((q) => q.z))).toBeCloseTo(13);
        // as many as were seen, one without a place somewhere on the ridge; brick where no colour was said
        const colour = '#00ff00', n = (l: TileLook['chimneys']) => green(l).length / one.length;
        expect([n([{ colour }]), n([{ at: 3, colour }, { at: 7, colour }, { at: 12, colour }]), n([])]).toEqual([1, 3, 0]);
        expect(green([{ at: 3 }])).toHaveLength(0);
        // 'metal' has one black, the same as its number
        const all = (c: string) => draw(seen({ chimneys: [{ at: 3, colour: c }] })).m;
        expect(all('metal')).toEqual(all('#26282b'));
    });
    it('a carport at the end it was seen at, solid but open, and none where something stands', () => {
        const at = (side: 'left' | 'right', h = how()) => carportAt(seen({ carport: side }), { nx: 0, nz: 1 }, h.site);
        const mid = (c: ReturnType<typeof at>) => c!.f.P(c!.w / 2, 0, 0)[0];
        expect(mid(at('right'))).toBeGreaterThan(16);
        expect(mid(at('left'))).toBeLessThan(0);
        expect(at('right', how(9.8, (x) => x > 17))).toBeUndefined();
        expect(at('right', how(8))).toBeUndefined();
        for (const side of ['left', 'right'] as const) {
            const beside = draw(seen({ carport: side, trim: '#00ff00' })).solid.filter((q) => q.x < -0.5 || q.x > 16.5);
            expect(beside.length).toBeGreaterThan(30);
            // in line with the front, nothing between the floor and the roof but posts at the outer edge
            expect(Math.max(...beside.map((q) => q.z))).toBeLessThan(9.3);
            expect(beside.filter((q) => q.y > 10 && q.y < 12).length).toBe(0);
        }
    });
    it('a carport\'s floor lies on the ground, also where it falls: no edge to drive up over, no grass through it', () => {
        // (0.9 m down over its depth to the street, a hump in the middle)
        for (const hump of [0, 0.2]) {
            const groundAt = (_: number, z: number) => 9.9 - (0.9 * (z - 3.4)) / 5.6 + (Math.abs(z - 6.2) < 1 ? hump : 0), c = carportAt(seen({ carport: 'right' }), { nx: 0, nz: 1 }, { groundAt })!, base = c.f.base ?? 10;
            const [b0, b1, f0, f1] = c.floor, over = [[b0, 3.4], [b1, 3.4], [f0, 9], [f1, 9]].map(([y, z]) => y! + base - groundAt(0, z!));
            for (const o of over) { expect(o).toBeGreaterThan(0); expect(o).toBeLessThan(0.1 + hump); }
            expect((b0 + f0) / 2 + base).toBeGreaterThan(groundAt(0, 6.2));
        }
    });
    it('walls of boards on the sides of a carport where they were seen, solid', () => {
        const own = (l: Partial<TileLook>) => { const d = draw(seen({ walls: 'wood', wall: '#00ff00', gable: '#ffffff', carport: 'right', ...l })); return [d.m, d.solid].map((q) => green(q).filter((p) => p.x > 16.1)); };
        expect(own({}).map((q) => q.length)).toEqual([0, 0]);
        for (const q of own({ carportWalls: ['right'] })) { expect(q.length).toBeGreaterThan(0); expect(q.every((p) => p.x > 18.9 && p.z > 3.3)).toBe(true); }
        // the back one goes from the house to that side, and the house's own side has none
        const [back] = own({ carportWalls: ['back', 'left'] });
        expect([Math.min(...back!.map((p) => p.z)), Math.max(...back!.map((p) => p.z))].map((v) => Math.round(v * 10) / 10)).toEqual([3.4, 3.5]);
        // only so high as was seen
        expect(Math.max(...own({ carportWalls: [{ side: 'right', h: 1.4 }] })[0]!.map((p) => p.y))).toBeCloseTo(11.2, 5);
        // a building that is a carport
        const lone = house({ footprint: [[0, 0], [4, 0], [4, 7], [0, 7]], obb: { cx: 2, cz: 3.5, angle: 0, len: 4, wid: 7 }, area: 28, height: 2.3 }), l = applyLooks([lone], { w1: { plain: 'carport', wall: '#00ff00', trim: '#ffffff', front: 180, carportWalls: ['left'] } })[0]!;
        const m = new MeshBuilder();
        addBuilding(m, l);
        const c = m.geometry(), col = c.getAttribute('color')!, p = c.getAttribute('position')!, xs = Array.from({ length: p.count }, (_, i) => i).filter((i) => col.getY(i) > 5 * Math.max(col.getX(i), 0.01)).map((i) => p.getX(i));
        expect(xs.length).toBeGreaterThan(0);
        expect(Math.max(...xs)).toBeLessThan(0.1);
        const low = new MeshBuilder();
        addBuilding(low, { ...l, carportWalls: [{ side: 'front', h: 1.4 }] });
        const q = low.geometry(), qc = q.getAttribute('color')!, qp = q.getAttribute('position')!, ys = Array.from({ length: qp.count }, (_, i) => i).filter((i) => qc.getY(i) > 5 * Math.max(qc.getX(i), 0.01)).map((i) => [qp.getY(i), qp.getZ(i)]);
        expect([Math.max(...ys.map((v) => v[0]!)), Math.min(...ys.map((v) => v[1]!))].map((v) => Math.round(v * 100) / 100)).toEqual([11.2, 6.94]);
    });
    it('a wing open as a carport: no wall there, for the eye or the feet', () => {
        const shut = seen({}, wing), open = seen({ carport: 'wing' }, wing), h = how();
        expect(buildingFacade(shut, h.opts)!.open).toBeUndefined();
        const f = buildingFacade(open, h.opts)!;
        expect(f.open!.map((o) => o.edge)).toEqual([2]);
        expect(f.doorEdge).toBe(4);
        const d = draw(open);
        for (const l of [d.m, d.solid]) expect(Math.min(...l.filter((q) => q.x > 12.2 && q.x < 17.8 && q.y > 9.7 && q.y < 11).map((q) => q.z))).toBeLessThan(10);
        // over the opening the wall has no windows
        expect(d.m.filter((q) => q.x > 12.2 && q.x < 17.8 && q.z === 14 && q.y > 11.7 && q.y < 13 && q.len > 0)).toHaveLength(0);
        // a drive too far below: shut
        expect(buildingFacade(open, how(8.8).opts)!.open).toBeUndefined();
    });
    it('painted boards over brick: the upper storey and the gables', () => {
        const at = (l: Partial<TileLook>, b?: GenBuilding) => green(draw(seen(l, b)).m);
        const two = at({ upper: '#00ff00', type: 'two' }, house({ height: 5.6 }));
        expect(Math.min(...two.map((q) => q.y))).toBeCloseTo(12.8, 1);
        expect(Math.max(...two.map((q) => q.y))).toBeCloseTo(19, 1);
        expect(two.every((q) => !readCode(q.style).brick)).toBe(true);
        // one storey: the gables alone
        expect(Math.min(...at({ upper: '#00ff00' }).map((q) => q.y))).toBeCloseTo(13, 5);
        expect(at({ gable: '#00ff00' }).length).toBe(6);
    });
    it('a wall of another colour or material than the rest, its gable too, and the boards of a gable that run another way', () => {
        const sides = { left: { wall: '#00ff00', walls: 'wood' }, right: { wall: '#00ff00' } } as const, q = green(draw(seen({ sides, gable: '#ffffff' })).m), at = (x: number) => q.filter((p) => Math.abs(p.x - x) < 0.01);
        expect(at(0).length + at(16).length).toBe(q.length);
        for (const x of [0, 16]) expect([Math.min(...at(x).map((p) => p.y)) < 9.8, Math.round(Math.max(...at(x).map((p) => p.y)) * 10) / 10]).toEqual([true, 16.4]);
        // the left one of boards, the right one of brick as the rest
        expect([at(0).every((p) => readCode(p.style).brick || p.style === FacadeStyle.BrickHouse), at(16).every((p) => p.style === FacadeStyle.BrickHouse || readCode(p.style).brick)]).toEqual([false, true]);
        // boards in that one's gable alone, over its own brick
        const west = draw(seen({ walls: 'brick', gable: false, sides: { left: { wall: '#6a4a3e', walls: 'brick', gable: '#00ff00' } } })).m.filter((p) => p.x === 0 && p.g > 5 * Math.max(p.r, 0.01));
        expect(west).toHaveLength(3);
        expect(west.every((p) => p.y >= 13 - 1e-4 && !readCode(p.style).brick && p.style !== FacadeStyle.BrickHouse)).toBe(true);
        // the house's own colour stays on the others, and a wall set back may differ from the foremost
        const back = green(draw(seen({ sides: { front2: { wall: '#00ff00' } } }, wing)).m);
        expect(back.length).toBeGreaterThan(0);
        expect(back.every((p) => p.z === 8)).toBe(true);
        const lying = (l: Partial<TileLook>) => draw(seen({ walls: 'wood', boards: 'standing', ...l })).m.filter((p) => readCode(p.style).lying).map((p) => p.y);
        expect(lying({})).toHaveLength(0);
        expect(Math.min(...lying({ gableBoards: 'lying' }))).toBeCloseTo(13, 5);
    });
    it('two garage doors or a wide one, where there is room; else one', () => {
        const h = how(), doors = (l: Partial<TileLook>, b: GenBuilding) => { const s = seen({ garage: '#00ff00', ...l }, b); return garageAt(new MeshBuilder(), s, buildingFacade(s, h.opts)!, h.site)?.doors; };
        expect(doors({}, wing)).toEqual([2.5]);
        expect(doors({ garageDoors: 2 }, wing)).toEqual([2.4, 2.4]);
        expect(doors({ garageDoors: 'wide' }, wing)).toEqual([4.8]);
        expect(doors({ garageDoors: 2, garageSide: 'right' }, house())).toHaveLength(2);
        const narrow = { ...wing, footprint: [[0, 0], [18, 0], [18, 14], [14, 14], [14, 8], [0, 8]] as [number, number][] };
        expect(doors({ garageDoors: 2 }, narrow)).toEqual([2.5]);
        const x = green(draw(seen({ garage: '#00ff00', garageDoors: 2, garageSide: 'left' }, house())).m).map((q) => q.x);
        expect([Math.min(...x) > 0.2, Math.max(...x) < 6]).toEqual([true, true]);
    });
    it('a plain building seen as a carport stands on posts, under its own roof', () => {
        const small = house({ footprint: [[0, 0], [6, 0], [6, 5], [0, 5]], obb: { cx: 3, cz: 2.5, angle: 0, len: 6, wid: 5 }, area: 30, height: 2.4, roof: { shape: 'gabled', height: 1.2 } });
        const [flat] = applyLooks([small], { w1: { wall: '#333333', plain: 'carport', roofShape: 'flat' } }), [pitched] = applyLooks([small], { w1: { wall: '#333333', plain: 'carport', roofShape: 'gabled' } });
        expect(flat!.kind).toBe('carport');
        const top = (b: GenBuilding) => Math.max(...draw(b).m.map((q) => q.y));
        expect(top(flat!)).toBeCloseTo(12.4, 5);
        expect(top(pitched!)).toBeGreaterThan(13.5);
    });

    describe('on the roof of a home nobody has seen', () => {
        const pale = new Color('#dcdcd8'), homes = Array.from({ length: 60 }, (_, k) => `r${k}`);
        /** its vents' corners: small pale boxes over the walls (the trim is another white) */
        const vents = (id: string, l: Partial<TileLook> = {}) => draw({ ...seen({ type: 'low', chimneys: 1, roof: '#4a4a4c', ...l }), id }).m.filter((q) => Math.abs(q.r - pale.r) < 1e-3 && Math.abs(q.b - pale.b) < 1e-3 && q.y > 13);
        const have = (l: Partial<TileLook> = {}) => homes.filter((id) => vents(id, l).length).length;
        it('small vents near the ridge on most low ones and few others, in the tiles and clear of the chimney', () => {
            expect(have()).toBeGreaterThan(30);
            expect(have({ type: 'attic' })).toBeLessThan(20);
            // (walls 3 m high and 9 m apart, a ridge 3.4 over them)
            for (const id of homes) { const v = vents(id); if (!v.length) continue; expect(Math.min(...v.map((q) => q.y))).toBeLessThan(13 + 3.4 * (1 - 0.93 / 4.5)); expect(Math.max(...v.map((q) => q.y))).toBeLessThan(16.6); expect(v.every((q) => Math.abs(Math.abs(q.z - 4.5) - 0.8) < 0.14)).toBe(true); }
        });
        it('none where its walls or its roof were seen', () => {
            for (const l of [{ openings: { front: [] } }, { roofWindows: 2 }, { solar: { cols: 4 } }] satisfies Partial<TileLook>[]) expect(have(l)).toBe(0);
        });
        it('an edge of sheet metal round a flat one, but not against the next home', () => {
            const flat = seen({ roofShape: 'flat', trim: '#00ff00' }), edge = (taken?: (x: number, z: number) => boolean) => green(draw(flat, how(9.8, taken)).m).filter((q) => q.y > 13.05);
            const ends = (l: Point[]) => [Math.min(...l.map((q) => q.x)), Math.max(...l.map((q) => q.x))].map((v) => Math.round(v * 100) / 100);
            expect(ends(edge())).toEqual([-0.06, 16.06]);
            expect(edge((x) => x > 16).filter((q) => q.z > 1 && q.z < 8 && q.x > 15)).toEqual([]);
            expect(edge((x) => x > 16).length).toBeLessThan(edge().length);
        });
    });
});
