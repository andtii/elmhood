// Address + place index for "jump to address". Each address gets a spawn point on the
// pavement of its street, facing the building, so teleporting never lands inside a house.
import type { OsmData, XZ } from './osm.ts';
import { centroid, pointInRing } from './osm.ts';
import type { GenBuilding } from './buildings.ts';
import type { RoadGraph } from './roads.ts';

export type Address = { a: string; street: string; num: string; x: number; z: number; sx: number; sz: number; yaw: number; b?: string };
export type Street = { s: string; x: number; z: number; yaw: number; len: number };
export type Place = { n: string; kind: string; x: number; z: number };

const r2 = (v: number) => Math.round(v * 100) / 100;

function closestOnPolyline(p: XZ, pts: XZ[]) {
  let best = { d: Infinity, x: 0, z: 0, dx: 1, dz: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
    const u = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / L));
    const x = ax + u * dx, z = az + u * dz, d = Math.hypot(p[0] - x, p[1] - z);
    if (d < best.d) best = { d, x, z, dx, dz };
  }
  return best;
}

/** yaw convention: 0 faces -z (north), positive turns towards -x (west). */
const yawTowards = (dx: number, dz: number) => Math.atan2(-dx, -dz);

export function buildAddressIndex(osm: OsmData, buildings: GenBuilding[], roads: RoadGraph) {
  const byStreet = new Map<string, RoadGraph['edges']>();
  for (const e of roads.edges) if (e.name) {
    if (!byStreet.has(e.name)) byStreet.set(e.name, []);
    byStreet.get(e.name)!.push(e);
  }
  const drivable = roads.edges.filter((e) => e.drivable);

  // Address nodes inside a building lend it their address.
  const nodeAddr = osm.points.filter((p) => p.tags['addr:housenumber'] && p.tags['addr:street']);
  const raw: { street: string; num: string; p: XZ; b?: GenBuilding }[] = [];
  for (const b of buildings) {
    if (!b.address) continue;
    const m = b.address.match(/^(.*?)\s+(\S+)$/);
    if (m) raw.push({ street: m[1], num: m[2], p: centroid(b.footprint), b });
  }
  for (const n of nodeAddr) {
    const street = n.tags['addr:street'], num = n.tags['addr:housenumber'];
    const b = buildings.find((bb) => {
      const { cx, cz, len } = bb.obb;
      return Math.hypot(n.p[0] - cx, n.p[1] - cz) < len && pointInRing(n.p, bb.footprint);
    });
    if (b && !b.address) b.address = `${street} ${num}`;
    raw.push({ street, num, p: n.p, b });
  }
  for (const a of osm.areas) {
    const t = a.tags;
    if (t.building || !t['addr:housenumber'] || !t['addr:street']) continue;
    raw.push({ street: t['addr:street'], num: t['addr:housenumber'], p: centroid(a.outer) });
  }

  const seen = new Set<string>();
  const addresses: Address[] = [];
  for (const r of raw) {
    const a = `${r.street} ${r.num}`;
    if (seen.has(a)) continue;
    seen.add(a);
    // stand on the pavement of the address's street (or the nearest drivable road)
    const cands = byStreet.get(r.street) ?? drivable;
    let best = { d: Infinity, x: r.p[0], z: r.p[1], dx: 1, dz: 0, w: 6 };
    for (const e of cands) { const c = closestOnPolyline(r.p, e.pts); if (c.d < best.d) best = { ...c, w: e.width }; }
    const ox = r.p[0] - best.x, oz = r.p[1] - best.z, ol = Math.hypot(ox, oz) || 1;
    const off = Math.min(best.w / 2 + 1.5, ol * 0.5);
    const sx = best.x + (ox / ol) * off, sz = best.z + (oz / ol) * off;
    const entry: Address = { a, street: r.street, num: r.num, x: r2(r.p[0]), z: r2(r.p[1]), sx: r2(sx), sz: r2(sz), yaw: r2(yawTowards(ox, oz)) };
    if (r.b) entry.b = r.b.id;
    addresses.push(entry);
  }
  const collator = new Intl.Collator('sv', { numeric: true });
  addresses.sort((p, q) => collator.compare(p.a, q.a));

  const streets: Street[] = [];
  for (const [s, edges] of byStreet) {
    // midpoint of the street's longest edge, facing along it
    let best = edges[0], bestLen = -1;
    for (const e of edges) {
      let L = 0; for (let i = 0; i < e.pts.length - 1; i++) L += Math.hypot(e.pts[i + 1][0] - e.pts[i][0], e.pts[i + 1][1] - e.pts[i][1]);
      if (L > bestLen) { bestLen = L; best = e; }
    }
    const i = Math.floor((best.pts.length - 1) / 2);
    const [ax, az] = best.pts[i], [bx, bz] = best.pts[Math.min(i + 1, best.pts.length - 1)];
    // stand at the edge of the carriageway, not in the middle of the road
    const dl = Math.hypot(bx - ax, bz - az) || 1;
    const side = best.width / 2 + 1;
    streets.push({ s, x: r2((ax + bx) / 2 + (-(bz - az) / dl) * side), z: r2((az + bz) / 2 + ((bx - ax) / dl) * side), yaw: r2(yawTowards(bx - ax, bz - az)), len: Math.round(bestLen) });
  }
  streets.sort((p, q) => collator.compare(p.s, q.s));

  const places: Place[] = [];
  for (const p of osm.points) if (p.tags.place && p.tags.name) places.push({ n: p.tags.name, kind: p.tags.place, x: p.p[0], z: p.p[1] });
  for (const b of buildings) if (b.name) {
    const [x, z] = centroid(b.footprint);
    places.push({ n: b.name, kind: b.kind, x: r2(x), z: r2(z) });
  }
  places.sort((p, q) => collator.compare(p.n, q.n));
  return { addresses, streets, places };
}
