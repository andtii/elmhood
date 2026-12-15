// Ground the terrain model gets wrong. Most were made for Copernicus GLO-30 (a 30 m surface model,
// blurred), which smears a cutting, an embankment or a level forecourt into one smooth slope; Älmhult
// is now on Lantmäteriet's ground (dem.ts), which has them, but at the 2 m the tiles read it a wall
// still comes out a slope. Each fix sets the ground inside a polygon to a measured level and blends it
// back into the model over `blend` metres outside. Levels come from what Street View shows (looked at only, never
// downloaded or traced; AGENTS.md section 5) against fixed references: the top of rail (rail.ts,
// 142.3 m at Älmhult station) and the platform top drawn 0.75 m above the track bed.
// Applied to the terrain model itself (build.ts), so the terrain, roads, bridges, platforms and
// building bases all agree.
import { mapDem, type Dem } from './dem.ts';
import type { XZ } from './osm.ts';
import { HALLANDSBRON, KOPMANTUNNELN, UNDERPASS, along, bridgeHeightAt, deckPoint, onRail, onTunnel, tunnelPoint, underpassAt } from '@elmhood/protocol';

export type GroundFix = {
  name: string;
  seen: string;
  ring: XZ[];
  /** metres outside the ring over which the fix fades back into the terrain model */
  blend: number;
  /** ground level at a point inside the ring */
  level(x: number, z: number): number;
  /** how much of the fix there is at a point, 0..1 (all of it, when left out) */
  share?(x: number, z: number): number;
};

/** Platform top at Älmhult station: rail top 142.3, track bed 0.25 below, platform 0.75 above it. Read
 *  against the rail, so it moves with it (railTop.ts in @elmhood/protocol). */
const PLATFORM_TOP = onRail(142.8);
/** The station side of the tracks: level with platform 1 at the tracks (a 5 cm lip), rising gently
 *  east towards Knutsgatan and south under the Hallandsvägen bridge. */
const stationSide = (x: number, z: number) =>
  PLATFORM_TOP - 0.05 + 0.012 * Math.max(0, x - 20) + 0.015 * Math.max(0, z - 60);

type Edge = number | ((x: number) => number);
/** A ramp of the Hallandsvägen bridge: the ground right under the road (0.06 m: the client lays the
 *  asphalt that much over it), from x to x on its axis. */
const ramp = (east: number, west: number, north: Edge, south: Edge): XZ[] => {
  const n = Math.max(1, Math.ceil((east - west) / 12)), xs = Array.from({ length: n + 1 }, (_, k) => east + ((west - east) * k) / n);
  const at = (x: number, e: Edge) => deckPoint(HALLANDSBRON, x, typeof e === 'number' ? e : e(x));
  return [...xs.map((x) => at(x, north)), ...xs.reverse().map((x) => at(x, south))];
};
const underRoad = (x: number, z: number) => bridgeHeightAt(HALLANDSBRON, x, z) - 0.06;
/** A band `w` metres to either side of a line. */
const beside = (pts: [number, number, number][], w: number): XZ[] => {
  const side = (s: number) => pts.map(([x, z], i): XZ => {
    const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(bx - ax, bz - az);
    return [x - ((bz - az) / L) * s, z + ((bx - ax) / L) * s];
  });
  return [...side(w), ...side(-w).reverse()];
};
/** A point 3 m inside the cycle tunnel from its north end (1) or its south end (0): the hollows begin
 *  there, so they are whole at the portals. */
const inTunnel = (k: number): [number, number, number] => {
  const [[ax, az, ah], [bx, bz]] = UNDERPASS.lines[0], t = 3 / Math.hypot(bx - ax, bz - az), u = k ? t : 1 - t;
  return [ax + (bx - ax) * u, az + (bz - az) * u, ah];
};
/** ... but the bank the tunnel runs through stands. */
const outsideTunnel = (x: number, z: number) => {
  const [[ax, az], [bx, bz]] = UNDERPASS.lines[0], L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L;
  const s = (x - ax) * tx + (z - az) * tz, o = Math.abs((x - ax) * tz - (z - az) * tx);
  return o > 12 ? 1 : 1 - Math.max(0, Math.min(1, (Math.min(s, L - s) - 0.5) / 2));
};
const RAMP_SEEN = 'Street View, Hallandsvägen every 15 m (June 2026): the heights of the cameras, and the houses beside it, '
  + 'a storey below the road by Knutsgatan and the street under its end at Ikeagatan 6 m below';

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
  { name: 'Hallandsvägen up to its bridge from the east', seen: RAMP_SEEN, ring: ramp(146, 72, -13, 12.5), blend: 8, level: underRoad },
  { name: 'Hallandsvägen up to its bridge from the west', seen: RAMP_SEEN, ring: ramp(-228, -362, (x) => (x < -300 ? -10.8 : -12.5), (x) => (x < -330 ? 14.8 : 12.5)), blend: 8, level: underRoad },
  {
    name: 'Ikeagatan under the Hallandsvägen bridge',
    seen: 'Street View, Ikeagatan (May 2026): the street and the car park beside it some 6 m under the deck',
    ring: [[-215, -2], [-196, -2], [-180, 50], [-184, 62], [-222, 72], [-224, 62], [-219.5, 44], [-214.5, 34]],
    blend: 22,
    level: () => onRail(140.3), // read against the deck over it, which moves with the rail
  },
  ...UNDERPASS.lines.map((l, k): GroundFix => ({
    name: `The hollow the path to the cycle tunnel under Hallandsvägen runs in (${k + 1})`,
    seen: 'Street View, Tulpanvägen and Bäckgatan (May and June 2026): the paths run down to the tunnel through grass, the road up on a bank',
    ring: beside(k === 2 ? l : [inTunnel(k ? 1 : 0), ...l.slice(k ? 0 : 1)], 3.2), blend: 6, level: (x, z) => underpassAt(x, z, [l]).h - 0.05, share: outsideTunnel,
  })),
  {
    name: "Köpmantunneln's north bank by its footbridge and stairs",
    seen: "Lantmäteriet's ground across the street every metre: the bank stands level at its top from 16 m north of the "
      + 'middle line; read every 2 m its retaining wall comes out a slope, under the ends of the footbridge and the stairs',
    ring: [...[63, 70, 77, 84, 90].map((x) => tunnelPoint(x, along(KOPMANTUNNELN.north, x) + 3)), ...[90, 84, 77, 70, 63].map((x) => tunnelPoint(x, 19))],
    blend: 5,
    level: (x, z) => along(KOPMANTUNNELN.top.north, onTunnel(x, z).x),
  },
];

/** The terrain model with the fixes applied. */
export function withGroundFixes(dem: Dem, fixes: GroundFix[] = GROUND_FIXES): Dem {
  const boxes = fixes.map((f) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of f.ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return [x0 - f.blend, z0 - f.blend, x1 + f.blend, z1 + f.blend];
  });
  return mapDem(dem, (h, x, z) => {
    let w = 0, target = h;
    fixes.forEach((f, i) => {
      const b = boxes[i];
      if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) return;
      const d = inside([x, z], f.ring) ? 0 : distToRing([x, z], f.ring);
      if (d >= f.blend) return;
      const t = 1 - d / f.blend, wi = t * t * (3 - 2 * t) * (f.share?.(x, z) ?? 1); // smoothstep
      if (wi > w) { w = wi; target = f.level(x, z); }
    });
    return h + (target - h) * w;
  });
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
