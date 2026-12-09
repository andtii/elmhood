// Ground the terrain model gets wrong. The only terrain we have here is Copernicus GLO-30 (a 30 m
// surface model, blurred): it smears a cutting, an embankment or a level forecourt into one smooth
// slope. Each fix sets the ground inside a polygon to a measured level and blends it back into the
// model over `blend` metres outside. Levels come from what Street View shows (looked at only, never
// downloaded or traced; AGENTS.md section 5) against fixed references: the top of rail (rail.ts,
// 142.3 m at Älmhult station) and the platform top drawn 0.75 m above the track bed.
// Applied to the terrain model itself (build.ts), so the terrain, roads, bridges, platforms and
// building bases all agree.
import type { Dem } from './dem.ts';
import type { XZ } from './osm.ts';

export type GroundFix = {
  name: string;
  seen: string;
  ring: XZ[];
  /** metres outside the ring over which the fix fades back into the terrain model */
  blend: number;
  /** ground level at a point inside the ring */
  level(x: number, z: number): number;
};

/** Platform top at Älmhult station: rail top 142.3, track bed 0.25 below, platform 0.75 above it. */
const PLATFORM_TOP = 142.8;
/** The station side of the tracks: level with platform 1 at the tracks (a 5 cm lip), rising gently
 *  east towards Knutsgatan and south under the Hallandsvägen bridge. */
const stationSide = (x: number, z: number) =>
  PLATFORM_TOP - 0.05 + 0.012 * Math.max(0, x - 20) + 0.015 * Math.max(0, z - 60);

export const GROUND_FIXES: GroundFix[] = [
  {
    name: 'Station forecourt and bus terminal',
    seen: 'Street View, the bus terminal south of the station (June 2011) and Knutsgatan (May 2026): '
      + 'the terminal, the shelter island and platform 1 are one level, no step to the platform',
    ring: [[15, -40], [45, -40], [72, -30], [75, 2], [70, 40], [66, 52], [62, 75], [14, 75], [16, -24]],
    blend: 15,
    level: stationSide,
  },
  {
    name: 'Knutsgatan under the Hallandsvägen bridge, and the car park under the deck',
    seen: 'Street View, 8 and 12 Knutsgatan (May 2026): Knutsgatan dips between retaining walls and '
      + 'passes under the bridge with about 5 m clear (4.5 m height sign); the car park under the deck '
      + 'is level with the street, the station side; Hallandsvägen east of the bridge is level with the houses',
    ring: [[14, 75], [62, 75], [60, 90], [57, 103], [55, 116], [53, 126], [0, 118], [5, 95]],
    blend: 30,
    level: stationSide,
  },
];

/** The terrain model with the fixes applied. */
export function withGroundFixes(dem: Dem, fixes: GroundFix[] = GROUND_FIXES): Dem {
  const boxes = fixes.map((f) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of f.ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return [x0 - f.blend, z0 - f.blend, x1 + f.blend, z1 + f.blend];
  });
  return {
    source: dem.source,
    height(x, z) {
      const h = dem.height(x, z);
      let w = 0, target = h;
      fixes.forEach((f, i) => {
        const b = boxes[i];
        if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) return;
        const d = inside([x, z], f.ring) ? 0 : distToRing([x, z], f.ring);
        if (d >= f.blend) return;
        const t = 1 - d / f.blend, wi = t * t * (3 - 2 * t); // smoothstep
        if (wi > w) { w = wi; target = f.level(x, z); }
      });
      return h + (target - h) * w;
    },
  };
}

function inside(p: XZ, ring: XZ[]): boolean {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

function distToRing(p: XZ, ring: XZ[]): number {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    const s = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / l2));
    best = Math.min(best, Math.hypot(p[0] - ax - dx * s, p[1] - az - dz * s));
  }
  return best;
}
