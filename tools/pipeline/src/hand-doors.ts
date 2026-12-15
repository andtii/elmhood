// The doors of the hand-detailed buildings (town/tiles/<id>/buildings/<osmId>/building.tsx), by
// building: builds each one without a browser and reads the doors town-kit recorded (doors.ts), and
// the sliding doors of the rooms one can walk into there (town/tiles/<id>/halls.ts).
// So a shop's door in town/places.gen.json is one people can see.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { pointInRing, type XZ } from './osm.ts';
import { ROOT, TILES } from './paths.ts';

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

/** Anything asked of it is itself: the canvas a building paints its signs on. */
function nothing(): unknown {
  const p: unknown = new Proxy(function () {}, {
    get: (_, k) => (k === Symbol.toPrimitive ? () => 1 : k === Symbol.iterator ? [][Symbol.iterator].bind([]) : p),
    set: () => true, apply: () => p, construct: () => p as object,
  });
  return p;
}

/** The doors of the hand-detailed buildings among `ids`. */
export async function handDoors(ids: Set<string>): Promise<Map<string, HandDoor[]>> {
  const client = join(ROOT, 'apps/client'), vite = createRequire(join(client, 'package.json')).resolve('vite/package.json');
  const { createServer } = await import(pathToFileURL(join(vite, '../dist/node/index.js')).href);
  const stub = { sigx: 'export const component = (f) => f; export const effect = () => {}; export const signal = (v) => v;', jsx: 'export const jsx = () => null, jsxs = jsx, jsxDEV = jsx, Fragment = null;' };
  const server = await createServer({
    root: client, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true },
    oxc: { jsx: { runtime: 'automatic', importSource: 'sigx' } },
    ssr: { noExternal: true },
    // the tiles' files have no node_modules above them
    resolve: { alias: { three: join(client, 'node_modules/three'), '@elmhood/town-kit': join(ROOT, 'packages/town-kit/src/index.ts') } },
    plugins: [{
      name: 'doors', enforce: 'pre',
      resolveId: (id: string) => id === 'sigx' ? '\0sigx' : id.startsWith('sigx/jsx') ? '\0jsx' : id.startsWith('@sigx/') ? '\0none' : undefined,
      load: (id: string) => id === '\0sigx' ? stub.sigx : id === '\0jsx' ? stub.jsx : id === '\0none' ? 'export default null; export const RigidBody = null, TrimeshCollider = null, CuboidCollider = null, useFrame = () => {}, useThree = () => ({});' : undefined,
    }],
  });
  // what the client's own files ask a browser for as they load
  const page = globalThis as { document?: unknown; location?: unknown };
  page.document ??= nothing();
  page.location ??= new URL('http://localhost/');
  const out = new Map<string, HandDoor[]>();
  try {
    const kit = await server.ssrLoadModule(join(ROOT, 'packages/town-kit/src/doors.ts')) as { handDoors: Map<string, HandDoor> };
    for (const id of readdirSync(TILES).sort()) {
      const dir = join(TILES, id, 'buildings');
      if (!existsSync(dir)) continue;
      const tile = JSON.parse(readFileSync(join(TILES, id, 'tile.gen.json'), 'utf8'));
      const rooms = join(TILES, id, 'halls.ts');
      const halls: Hall[] = existsSync(rooms) ? (await server.ssrLoadModule(rooms)).halls(tile) : [];
      for (const b of tile.buildings) {
        const file = join(dir, b.id, 'building.tsx');
        if (!ids.has(b.id) || !existsSync(file)) continue;
        kit.handDoors.clear();
        try {
          const m = await server.ssrLoadModule(file);
          m.default({ props: { gen: b, heightAt: (x: number, z: number) => { const y = ground(tile.terrain, x, z); return Number.isNaN(y) ? b.base : y; } }, onMounted() {}, onUnmounted() {} });
        } catch (e) { console.warn(`hand-made doors of ${id}/${b.id}: ${(e as Error).message}`); }
        // the ones people walk in through: on the ground, a whole leaf high (a main door however wide)
        const doors = [...[...kit.handDoors.values()].filter((d) => d.w < 2 || d.main), ...streetDoors(halls, b.footprint)].filter((d) => {
          const y = ground(tile.terrain, d.x + d.nx, d.z + d.nz);
          return d.h > 1.8 && Math.abs(d.y - (Number.isNaN(y) ? b.base : y)) < 1.1;
        });
        out.set(b.id, doors.map((d) => ({ ...d })));
      }
    }
  } finally { await server.close(); }
  return out;
}
