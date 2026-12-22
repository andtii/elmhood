// A room of glass built onto a house's wall, as it was seen (looks.ts `glassRooms`): boards up to a sill, panes over it that are lit at
// night as the house's own, and a roof that leans on the wall. It stands outside the outline on the map, so where it may stand is worked
// out once as the tile loads (`roomsFit`), and everything goes by that: the drawing, what is solid, and what keeps clear of it
// (`roomsAsBuildings`, world/site.ts). Pure, tested.
import { Color } from 'three';
import type { MeshBuilder, V3 } from './mesh-builder.ts';
import type { GenBuilding, GenTile, SeenRoom, XZ } from './types.ts';
import { sampleGrid } from '../../protocol/src/gridHeight.ts';
import { inRing } from '../../protocol/src/ring.ts';
import { lineDist, outsideDist } from '../../protocol/src/segment.ts';
import { chance, isVilla, type HouseLook } from './house-look.ts';
import { Wall } from './hand.ts';
import { wallsOf } from './block-details.ts';
import { namedWalls, placeOpenings, mainDoor, wallTopAt } from './seen-walls.ts';
import { rightAtEnd } from './villa-parts.ts';
import { roofParts } from './wings.ts';

/** (for walls that are only measured) */
const NOTHING = null as unknown as MeshBuilder;
const FELT = new Color('#3a3c3e');
/** The roof rises so much a metre to the wall, and ends so far under the wall's top (the house's own eaves hang there). */
const LEAN = 0.12, UNDER = 0.45;
/** Shallower or lower than this it is no room (m). */
const LEAST = { deep: 1, high: 1.9, wide: 1 };

/** The rooms that have a place, each as large as there is room for: not in another building, a street, or the neighbour's half of what lies between
 *  the two homes, not before the front door that was seen, and under the house's own roof. The others are left out. */
export function roomsFit(list: readonly GenBuilding[], terrain: GenTile['terrain'][0], roads: GenTile['roads'] = []): GenBuilding[] {
  return list.map((b) => {
    if (!b.glassRooms) return b;
    const walls = wallsOf(NOTHING, b), named = namedWalls(b, walls), door = mainDoor(b, placeOpenings(NOTHING, b)), parts = roofParts(b) ?? [];
    const others = list.filter((o) => o !== b && Math.hypot(o.obb.cx - b.obb.cx, o.obb.cz - b.obb.cz) < 60), streets = roads.filter((r) => !r.tunnel && r.pts.length > 1);
    const free = ([x, z]: XZ) => !others.some((o) => inRing(o.footprint, x, z) || isVilla(o) && outsideDist(o.footprint, x, z) < outsideDist(b.footprint, x, z)) && !streets.some((r) => lineDist(r.pts, x, z) < r.width / 2 + 0.3);
    const glassRooms = b.glassRooms.flatMap((o): SeenRoom[] => {
      const e = named[o.wall];
      if (!e) return [];
      const wide = Math.min(o.w ?? 3.5, e.L), left = o.at === undefined ? e.L / 2 : o.at < 0 ? e.L + o.at : o.at, a = Math.max(wide / 2, Math.min(e.L - wide / 2, rightAtEnd(e.w) ? left : e.L - left)), a0 = a - wide / 2, a1 = a + wide / 2;
      if (wide < LEAST.wide || door?.wall.i === e.i && door.a + door.o.w / 2 > a0 && door.a - door.o.w / 2 < a1) return [];
      const at = (s: number, d: number): XZ => { const [x, , z] = e.w.at(s, 0, d); return [x, z]; };
      let deep = o.deep ?? 2.5;
      while (deep >= LEAST.deep && ![0, 0.5, 1].every((k) => [0.4, 0.7, 1].every((d) => free(at(a0 + wide * k, deep * d))))) deep -= 0.25;
      if (deep < LEAST.deep) return [];
      const ring = [at(a0, 0), at(a1, 0), at(a1, deep), at(a0, deep)], ground = [...ring, at(a, deep)].map(([x, z]) => sampleGrid(terrain, x, z) - b.base);
      // (heights are over the ground before the house, as an opening's; where it climbs, over the ground there)
      const zero = Math.max(b.foot ?? 0, Math.max(...ground) - 0.1), most = Math.min(...[a0 + 0.1, a, a1 - 0.1].map((s) => wallTopAt(e, s, b, parts))) - UNDER, low = Math.min(zero + (o.h ?? 2.4), most - LEAN * deep);
      return low - zero < LEAST.high ? [] : [{ ...o, stands: { edge: e.i, a0, a1, deep, ring, foot: Math.min(...ground) - 0.3, zero, low } }];
    });
    return { ...b, glassRooms };
  });
}

/** They as buildings of their own, for whoever asks what stands where. */
export const roomsAsBuildings = (list: readonly GenBuilding[]): GenBuilding[] => list.flatMap((b) => (b.glassRooms ?? []).flatMap((o, i) => o.stands
  ? [{ ...b, id: `${b.id}+${i}`, footprint: o.stands.ring, holes: undefined, height: o.stands.low, area: 0 }] : []));

/** Draws them, solid. */
export function addGlassRooms(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, look: HouseLook) {
  (b.glassRooms ?? []).forEach((o, i) => {
    if (!o.stands) return;
    const { edge, a0, a1, deep, foot, zero, low } = o.stands, w = wallsOf(m, b)[edge]!.w, f = w.f, high = low + LEAN * deep, sill = Math.min(zero + (o.sill ?? 0.7), low - 0.6);
    const boards = o.colour ? new Color(o.colour) : look.wall, roof = o.roof ? new Color(o.roof) : FELT, trim = look.trim, seed = chance(b.id, `gr${i}`); // (one room: its panes are lit together)
    const sides: [Wall, boolean][] = [[new Wall(m, f, ...w.uv(a0, deep), w.tu, w.tv, w.nu, w.nv, a1 - a0), false], [new Wall(m, f, ...w.uv(a0, 0), w.nu, w.nv, -w.tu, -w.tv, deep), true], [new Wall(m, f, ...w.uv(a1, 0), w.nu, w.nv, w.tu, w.tv, deep), true]];
    sides.forEach(([s, slopes]) => {
      const L = s.len, n = Math.max(1, Math.round(L / 0.85)), bay = (L - 0.06) / n;
      s.rect(0, L, foot, sill, 0, boards);
      s.rect(0, L, sill, low, 0, trim);
      for (let j = 0; j < n; j++) s.pane(0.03 + bay * j + 0.03, 0.03 + bay * (j + 1) - 0.03, sill + 0.06, low - 0.1, 0.02, seed);
      s.block(0, L, sill - 0.03, sill + 0.03, 0, 0.04, trim);
      if (slopes) m.tri(s.at(0, low), s.at(L, low), s.at(0, high), trim, s.n);
      solid.quad(s.at(0, foot), s.at(L, foot), s.at(L, low), s.at(0, slopes ? high : low), trim, s.n);
    });
    // the roof, a little over the walls, falling from the house
    const over = 0.12, fall = (d: number) => high - LEAN * d + 0.02, P = (a: number, d: number, up: number): V3 => w.at(a, fall(d) + up, d), [l, r, d] = [a0 - over, a1 + over, deep + over], T = 0.1;
    for (const t of new Set([m, solid])) t.quad(P(l, 0, T), P(r, 0, T), P(r, d, T), P(l, d, T), roof, [0, 1, 0]);
    m.quad(P(l, 0, 0), P(r, 0, 0), P(r, d, 0), P(l, d, 0), trim, [0, -1, 0]);
    m.quad(P(l, d, 0), P(r, d, 0), P(r, d, T), P(l, d, T), trim, w.n);
    for (const [a, s] of [[l, -1], [r, 1]] as const) m.quad(P(a, 0, 0), P(a, d, 0), P(a, d, T), P(a, 0, T), trim, f.N(w.tu * s, w.tv * s, 0));
  });
}
