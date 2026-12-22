// The doors of the hand-detailed buildings (town/tiles/<id>/buildings/<osmId>/building.tsx), by
// building: builds each one without a browser and reads the doors town-kit recorded (doors.ts), and
// the sliding doors of the rooms one can walk into there (town/tiles/<id>/halls.ts).
// So a shop's door in town/places.gen.json is one people can see.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { openWorkshop } from './hand-made.ts';
import { pointInRing, type XZ } from './osm.ts';
import { TILES } from './paths.ts';

export type HandDoor = { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number; glazed: number; main?: boolean };

type Terrain = { step: number; n: number; origin: XZ; heights: number[] };

function ground(terrain: Terrain[], x: number, z: number): number {
  for (const t of terrain) {
    const u = (x - t.origin[0]) / t.step, v = (z - t.origin[1]) / t.step;
    if (u < 0 || v < 0 || u > t.n - 1 || v > t.n - 1) continue;
    const i = Math.min(t.n - 2, Math.floor(u)), j = Math.min(t.n - 2, Math.floor(v)), a = u - i, b = v - j;
    const h = (p: number, q: number) => t.heights[q * t.n + p];
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
  }
  return NaN;
}

type Hall = { floor: XZ[]; doors: { centre: [number, number, number]; along: [number, number, number]; width: number; height: number }[] };

/** The ways from the street into a building's halls: not the doors between two of its rooms. */
export function streetDoors(halls: Hall[], ring: XZ[]): HandDoor[] {
  return halls.flatMap((h) => h.doors.flatMap(({ centre: [x, y, z], along, width, height }) => {
    const n: XZ = [-along[2], along[0]], s = pointInRing([x + n[0], z + n[1]], h.floor) ? -1 : 1, nx = n[0] * s, nz = n[1] * s;
    const own = [0.5, 1, 1.5].some((d) => pointInRing([x - nx * d, z - nz * d], ring)), out = !pointInRing([x + nx * 1.5, z + nz * 1.5], ring);
    return own && out ? [{ x, y, z, nx, nz, w: width, h: height, glazed: 1 }] : [];
  }));
}

/** The doors of the hand-detailed buildings among `ids`. */
export async function handDoors(ids: Set<string>): Promise<Map<string, HandDoor[]>> {
  const shop = await openWorkshop();
  const out = new Map<string, HandDoor[]>();
  try {
    for (const id of readdirSync(TILES).sort()) {
      const dir = join(TILES, id, 'buildings');
      if (!existsSync(dir)) continue;
      const tile = JSON.parse(readFileSync(join(TILES, id, 'tile.gen.json'), 'utf8'));
      const rooms = join(TILES, id, 'halls.ts');
      const halls: Hall[] = existsSync(rooms) ? (await shop.load<{ halls(t: unknown): Hall[] }>(rooms)).halls(tile) : [];
      for (const b of tile.buildings) {
        const file = join(dir, b.id, 'building.tsx');
        if (!ids.has(b.id) || !existsSync(file)) continue;
        let made: HandDoor[] = [];
        try {
          made = (await shop.build(file, { gen: b, heightAt: (x: number, z: number) => { const y = ground(tile.terrain, x, z); return Number.isNaN(y) ? b.base : y; } })).doors;
        } catch (e) { console.warn(`hand-made doors of ${id}/${b.id}: ${(e as Error).message}`); }
        // the ones people walk in through: on the ground, a whole leaf high (a main door however wide)
        const doors = [...made.filter((d) => d.w < 2 || d.main), ...streetDoors(halls, b.footprint)].filter((d) => {
          const y = ground(tile.terrain, d.x + d.nx, d.z + d.nz);
          return d.h > 1.8 && Math.abs(d.y - (Number.isNaN(y) ? b.base : y)) < 1.1;
        });
        out.set(b.id, doors.map((d) => ({ ...d })));
      }
    }
  } finally { await shop.close(); }
  return out;
}
