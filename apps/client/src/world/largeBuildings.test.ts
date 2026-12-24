import { describe, expect, it } from 'vitest';
import { barnGates } from '../../../../packages/town-kit/src/barn-details.ts';
import { wallsOf } from '../../../../packages/town-kit/src/block-details.ts';
import { FacadeStyle, facadeStyle } from '../../../../packages/town-kit/src/facade.ts';
import { heightOf, kindByPlaces, largeBuildings, lowerOf, purposeOf, roofOf } from '../../../../packages/town-kit/src/large-buildings.ts';
import { officesOf, worksGates } from '../../../../packages/town-kit/src/works-details.ts';
import { raisedOf } from '../../../../packages/town-kit/src/hall-roof.ts';
import { MeshBuilder } from '../../../../packages/town-kit/src/mesh-builder.ts';
import { housesOf } from './asLoaded.ts';
import type { GenBuilding, GenTile, XZ } from '../../../../packages/town-kit/src/types.ts';

const box = (id: string, cx: number, cz: number, len: number, wid: number, more: Partial<GenBuilding> = {}): GenBuilding => ({
  id, kind: 'yes', footprint: [[cx - len / 2, cz - wid / 2], [cx + len / 2, cz - wid / 2], [cx + len / 2, cz + wid / 2], [cx - len / 2, cz + wid / 2]] as XZ[], base: 100, height: 7, levels: 2, area: len * wid, rect: 1,
  roof: { shape: 'flat', height: 0 }, obb: { cx, cz, angle: 0, len, wid }, colour: undefined, heightSource: 'default', ...more,
} as unknown as GenBuilding);
const land = (kind: string): GenTile['areas'] => [{ kind, ring: [[-500, -500], [500, -500], [500, 500], [-500, 500]] }] as unknown as GenTile['areas'];
const none = () => false, gabled = { roof: { shape: 'gabled', height: 3 } } as Partial<GenBuilding>;

describe('large buildings', () => {
  it('are what their land, size and neighbours say, and what the map says stands', () => {
    const on = (k: string) => (q: string) => q === k;
    expect(purposeOf(box('a', 0, 0, 30, 12), on('industrial'), 0)).toBe('industrial');
    expect(purposeOf(box('a', 0, 0, 30, 12, gabled), on('commercial'), 0)).toBe('retail');
    expect(purposeOf(box('a', 0, 0, 40, 14, gabled), none, 0)).toBe('barn');
    expect(purposeOf(box('a', 0, 0, 40, 14), none, 0)).toBe('industrial');
    expect(purposeOf(box('a', 0, 0, 40, 14, gabled), on('residential'), 9)).toBe('public');
    expect(purposeOf(box('a', 0, 0, 12, 10, gabled), on('industrial'), 0)).toBeUndefined();
    expect(purposeOf(box('a', 0, 0, 40, 14, { kind: 'school' }), on('industrial'), 0)).toBeUndefined();
  });
  it('are what they hold, where a place in them says it, before their land and size do', () => {
    expect(kindByPlaces(['preschool', 'school'])).toBe('kindergarten');
    expect([['office'], ['grocery', 'health'], ['school', 'sport'], []].map(kindByPlaces)).toEqual([undefined, undefined, undefined, undefined]);
    const houses = housesOf([{ b: 'a', kind: 'preschool' }, { b: 'b', kind: 'office' }, { kind: 'school' }]);
    expect([houses.has('a'), houses.has('b'), houses.has('c'), houses.get!('b')]).toEqual([true, true, false, '']);
    // a preschool out by the fields under a flat roof (Hallaryd's), beside a works' hall that is one, and a barn the map calls a barn
    const list = [box('a', 0, 0, 40, 16), box('b', 200, 0, 40, 16), box('c', 0, 200, 40, 16, { kind: 'barn' })], out = largeBuildings(list, [], none, (id) => (id === 'b' ? undefined : 'kindergarten'));
    expect(out.map(facadeStyle)).toEqual([FacadeStyle.Office, FacadeStyle.Industrial, FacadeStyle.Shed]);
  });
  it('get walls as high as such a one has, only where nobody measured them', () => {
    const [guess, laser] = largeBuildings([box('a', 0, 0, 40, 20), box('b', 300, 0, 40, 20, { height: 9.1, heightSource: 'laser' })], land('industrial'), none);
    expect(guess!.height).toBeGreaterThan(4.9); expect(guess!.height).toBeLessThan(7.1); expect(guess!.levels).toBe(1);
    expect(laser!.height).toBe(9.1);
    expect(heightOf({ id: 'a', kind: 'house', area: 300 }, FacadeStyle.House)).toBeNull();
  });
  it('leave alone those with a line or made by hand, the small ones, and a colour that is said', () => {
    const list = [box('a', 0, 0, 40, 20), box('b', 100, 0, 12, 10), box('c', 200, 0, 40, 20, { colour: '#123456' })], out = largeBuildings(list, land('industrial'), (id) => id === 'a');
    expect(out[0]).toBe(list[0]); expect(out[1]).toBe(list[1]); expect(out[2]!.colour).toBe('#123456');
  });
  it('are not of one colour side by side, and the same every time', () => {
    const list = Array.from({ length: 60 }, (_, i) => box(`w${i}`, (i % 6) * 70 - 200, Math.floor(i / 6) * 70 - 300, 50, 20)), out = largeBuildings(list, land('industrial'), none);
    let same = 0;
    for (let i = 0; i < 60; i++) if (i % 6 && out[i]!.colour === out[i - 1]!.colour) same++;
    expect(same).toBeLessThan(5);
    expect(largeBuildings(list, land('industrial'), none)).toEqual(out);
  });
  it('have the lower part of their walls under the high windows', () => {
    const got = Array.from({ length: 200 }, (_, i) => ({ height: 4 + (i % 50) / 10, l: lowerOf({ id: `w${i}`, area: 900, height: 4 + (i % 50) / 10 }) }));
    for (const { height, l } of got) if (l) expect(l.h).toBeLessThanOrEqual(height - 2.05);
    expect(new Set(got.map((g) => g.l?.of)).size).toBe(3);
  });
  it('a barn has a gate where one can drive up to it, clear of its door, and none where one can not', () => {
    const b = box('barn1', 0, 0, 40, 14, { kind: 'barn', height: 4.4, ...gabled }), walls = wallsOf(new MeshBuilder(), b), door = walls[0]!;
    expect(facadeStyle(b)).toBe(FacadeStyle.Shed);
    const open = { free: () => true, rise: () => 0 };
    const gates = barnGates(b, walls, door, 20, open);
    expect(gates.length).toBeGreaterThan(0);
    for (const g of gates) { expect(g.h).toBeLessThan(b.height); expect(g.a - g.hw).toBeGreaterThan(0); expect(g.a + g.hw).toBeLessThan(g.e.L); if (g.e === door) expect(Math.abs(g.a - 20)).toBeGreaterThan(g.hw + 0.5); }
    expect(barnGates(b, walls, door, 20, { ...open, free: () => false })).toEqual([]);
    expect(barnGates(b, walls, door, 20, { ...open, rise: () => -3 })).toEqual([]);
  });
  it('a large store has its docks in a row, on their wall and clear of each other, a low one none', () => {
    const open = { free: () => true, rise: () => 0 }, all = Array.from({ length: 40 }, (_, i) => box(`w${i}`, 0, 0, 110, 40, { kind: 'warehouse', height: 8 }));
    let rows = 0;
    for (const b of all) {
      const walls = wallsOf(new MeshBuilder(), b), gates = worksGates(b, walls, walls[0], open);
      if (gates.filter((g) => g.dock).length > 6) rows++;
      for (const g of gates) { expect(g.a - g.hw).toBeGreaterThan(0); expect(g.a + g.hw).toBeLessThan(g.e.L); expect(g.y + g.h).toBeLessThan(b.height); for (const o of gates) if (o !== g && o.e === g.e) expect(Math.abs(o.a - g.a)).toBeGreaterThan(g.hw + o.hw); }
      const at = officesOf(b, walls[0]!, 55);
      expect(at).not.toBeNull(); expect(at![0] > 57 || at![1] < 53).toBe(true);
      expect(worksGates({ ...b, height: 2.6 }, walls, walls[0], open).every((g) => !g.dock)).toBe(true);
    }
    expect(rows).toBeGreaterThan(15);
  });
  it('a large hall may have a higher part, well inside its walls, never one that is measured or pitched', () => {
    const all = Array.from({ length: 60 }, (_, i) => box(`w${i}`, 30, 10, 90, 40, { kind: 'warehouse', height: 7 })), got = all.map(raisedOf);
    expect(got.filter(Boolean).length).toBeGreaterThan(20); expect(got.filter((r) => !r).length).toBeGreaterThan(10);
    for (const r of got) for (const [x, z] of r?.ring ?? []) { expect(Math.abs(x - 30)).toBeLessThan(44.6); expect(Math.abs(z - 10)).toBeLessThan(19.6); }
    for (const b of all) { expect(raisedOf({ ...b, heightSource: 'laser' })).toBeNull(); expect(raisedOf({ ...b, ...gabled })).toBeNull(); }
    // an L: the higher part stays out of its cut corner
    for (const b of all) for (const [x, z] of raisedOf({ ...b, footprint: [[-15, -10], [75, -10], [75, 10], [20, 10], [20, 30], [-15, 30]] })?.ring ?? []) expect(x > 20 && z > 10).toBe(false);
  });
  it('a hall that is a plain box has a pitched roof as often as a flat one, only where nobody measured it', () => {
    const list = Array.from({ length: 60 }, (_, i) => box(`w${i}`, (i % 6) * 150 - 400, Math.floor(i / 6) * 90 - 450, 40, 20)), out = largeBuildings(list, land('industrial'), none), pitched = out.filter((b) => b.roof.height > 0);
    expect(pitched.length).toBeGreaterThan(20); expect(pitched.length).toBeLessThan(45);
    for (const b of pitched) expect(b.roof.height / b.obb.wid).toBeLessThan(0.17);
    expect(largeBuildings(list.map((b) => ({ ...b, heightSource: 'laser' as const })), land('industrial'), none).every((b) => b.roof.height === 0)).toBe(true);
    expect(roofOf(box('a', 0, 0, 40, 14, { kind: 'school' }), FacadeStyle.Office).height).toBe(0);
  });
});
