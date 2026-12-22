// Road lines that OSM has a little off. Hallandsvägen's two carriageways are 7.5 m apart on its bridge
// (from lane line to lane line in the aerial view: two lanes each, a kerbed metre of asphalt between
// them); OSM's lines are 6.7 m apart, which leaves the metre out. Their points move straight out from
// the middle line, so whatever follows the road graph (cars, heights, drawing) moves along.
import { HALLANDSBRON, UNDERPASS, deckPoint, onBridge } from '@elmhood/protocol';
import type { OsmWay } from './osm.ts';

/** metres outward, by x: on the bridge, and on the ramp east of it, where the lines come closer still */
const outward = (x: number) => (x < -229 ? 0 : x <= 68 ? 0.4 : x < 120 ? 0.6 : x < 145 ? 0.9 : 0);
const ROADS = new Set(['w1040197469', 'w4451993', 'w1040197470', 'w70187706', 'w39789273']);
/** The south pavement's line lies in the carriageway. */
const WALK = 'w343282668', WALK_OUT = 2;

/** The ways whose lines are measured: nothing else moves them (off-houses.ts). */
export const MEASURED: ReadonlySet<string> = new Set([...ROADS, WALK, UNDERPASS.tunnel, ...UNDERPASS.ways]);

/** Moves the points in place: the ways that share a point keep sharing it. */
export function fixLines(ways: OsmWay[]) {
  // the cycle tunnel's ends lie out past the road's kerbs, not under its edges
  const tunnel = ways.find((w) => w.id === UNDERPASS.tunnel)?.pts;
  if (tunnel) {
    const ends = [tunnel[0], tunnel.at(-1)!].sort((p, q) => p[1] - q[1]);   // north, south
    ends.forEach((p, i) => { [p[0], p[1]] = UNDERPASS.lines[0][i]; });
  }
  // the paths to it begin there, with no point left where the tunnel now is
  const [[ax, az], [bx, bz]] = UNDERPASS.lines[0], L = Math.hypot(bx - ax, bz - az);
  const inTunnel = ([x, z]: [number, number]) => {
    const s = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, off = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L;
    return s > 0.05 && s < L - 0.05 && off < 3;
  };
  for (const w of ways) {
    if (!tunnel || w.id === UNDERPASS.tunnel || !UNDERPASS.ways.includes(w.id)) continue;
    for (let i = w.pts.length - 1; i >= 0; i--) if (inTunnel(w.pts[i])) { w.pts.splice(i, 1); w.nodes?.splice(i, 1); }
  }
  const moved = new Set<[number, number]>();
  for (const w of ways) {
    if (!ROADS.has(w.id) && w.id !== WALK) continue;
    for (const p of w.pts) {
      if (moved.has(p)) continue;
      moved.add(p);
      const at = onBridge(HALLANDSBRON, p[0], p[1]);
      const d = w.id === WALK ? WALK_OUT : outward(p[0]);
      if (!d) continue;
      const [x, z] = deckPoint(HALLANDSBRON, at.x, at.u + Math.sign(at.u) * d);
      p[0] = Math.round(x * 100) / 100; p[1] = Math.round(z * 100) / 100;
    }
  }
}
