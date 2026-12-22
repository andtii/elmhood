// Generated building massing from OSM footprints. Heights and roof shapes come from tags when
// present, otherwise from Swedish small-town defaults, which lm-roofs.ts replaces where Lantmäteriet's
// laser data has measured the roof (heightSource tells which you got).
import type { OsmArea, XZ } from './osm.ts';
import { signedArea, centroid } from './osm.ts';
import type { Dem } from './dem.ts';

export type Roof = { shape: string; height: number; ridge?: number; main?: XZ }; // ridge: angle (rad) of the ridge in x/z; main: the middle of the part it lies over, when not the largest
export type GenBuilding = {
  id: string; kind: string; name?: string; address?: string;
  footprint: XZ[]; holes?: XZ[][];
  base: number;          // floor level: highest ground along the footprint, metres
  ground: number;        // lowest ground along the footprint (walls reach down to it)
  height: number;        // eaves height above base (walls), metres
  levels: number;
  roof: Roof;
  heightSource: 'osm' | 'levels' | 'default' | 'laser';
  colour?: string; roofColour?: string; material?: string;
  rect: number;          // footprint area / oriented-bounding-box area (1 = rectangle)
  obb: { cx: number; cz: number; angle: number; len: number; wid: number };
  area: number;
};

const r2 = (v: number) => Math.round(v * 100) / 100;
const num = (v?: string) => { const n = parseFloat((v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : undefined; };
const HOUSE = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'residential', 'farm', 'cabin', 'villa']);
const SMALL = new Set(['garage', 'garages', 'shed', 'carport', 'roof', 'hut', 'container', 'kiosk']);
const BIG = new Set(['retail', 'commercial', 'industrial', 'warehouse', 'supermarket', 'office', 'school',
  'college', 'hospital', 'civic', 'public', 'train_station', 'fire_station', 'sports_hall', 'hotel']);
const LEVEL_H = 3;
/** A transformer, a pump house: `service`, and no bigger than this (m²). As low as a shed, with a flat roof. */
export const HUT = 45;

export function cleanRing(ring: XZ[], ccw = true): XZ[] {
  const out: XZ[] = [];
  for (const p of ring) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) out.push(p);
  }
  if (out.length > 2) { const a = out[0], b = out[out.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05) out.pop(); }
  // drop collinear points
  for (let i = 0; out.length > 3 && i < out.length;) {
    const a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cross) < 0.01) out.splice(i, 1); else i++;
  }
  if ((signedArea(out) > 0) !== ccw) out.reverse();
  return out;
}

/** Minimum-area oriented bounding box (edge directions of the polygon as candidates). */
function obbOf(ring: XZ[]) {
  let best = { area: Infinity, angle: 0, cx: 0, cz: 0, len: 0, wid: 0 };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const c = Math.cos(ang), s = Math.sin(ang);
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const [x, z] of ring) {
      const u = x * c + z * s, v = -x * s + z * c;
      minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    const area = (maxU - minU) * (maxV - minV);
    if (area < best.area - 1e-6) {
      const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2;
      let angle = ang, len = maxU - minU, wid = maxV - minV;
      if (wid > len) { [len, wid] = [wid, len]; angle += Math.PI / 2; }
      angle = ((angle % Math.PI) + Math.PI) % Math.PI; // ridge direction is undirected
      best = { area, angle, cx: cu * c - cv * s, cz: cu * s + cv * c, len, wid };
    }
  }
  return best;
}

export function genBuilding(a: OsmArea, dem: Dem): GenBuilding | null {
  const t = a.tags;
  const kind = t.building ?? 'yes';
  if (kind === 'no' || kind === 'construction' || kind === 'ruins') return null;
  const footprint = cleanRing(a.outer);
  if (footprint.length < 3) return null;
  const area = Math.abs(signedArea(footprint));
  if (area < 4) return null;
  const obb = obbOf(footprint);
  const rect = r2(area / obb.area);

  const levelsTag = num(t['building:levels']);
  const roofLevels = num(t['roof:levels']) ?? 0;
  let levels = levelsTag ?? (SMALL.has(kind) ? 1 : kind === 'apartments' ? 3 : BIG.has(kind) ? 2
    : kind === 'church' || kind === 'chapel' ? 1 : HOUSE.has(kind) ? 1 : area > 250 ? 2 : 1);

  // Roof shape: tag, else gabled for house-like footprints, flat for big boxes.
  const houseLike = HOUSE.has(kind) || ((kind === 'yes' || SMALL.has(kind)) && area < 260) || kind === 'church' || kind === 'chapel';
  let shape = t['roof:shape'] ?? (houseLike && rect > 0.8 ? 'gabled' : houseLike ? 'hipped' : 'flat');
  if ((shape === 'gabled' || shape === 'gambrel' || shape === 'saltbox') && rect < 0.75) shape = 'hipped';
  const roofH = shape === 'flat' ? 0
    : num(t['roof:height']) ?? r2(Math.min(Math.max(obb.wid * (kind === 'church' ? 0.6 : 0.32), 1), SMALL.has(kind) ? 2 : 6));

  let height: number, heightSource: GenBuilding['heightSource'];
  const hTag = num(t.height), minH = num(t.min_height) ?? 0;
  if (hTag != null) { height = Math.max(hTag - minH - roofH, 2); heightSource = 'osm'; levels = levelsTag ?? Math.max(1, Math.round(height / LEVEL_H)); }
  else if (levelsTag != null) { height = levels * LEVEL_H + 0.5; heightSource = 'levels'; }
  else {
    heightSource = 'default';
    height = SMALL.has(kind) || (kind === 'service' && area < HUT) ? 2.6 : kind === 'church' ? 9 : kind === 'apartments' ? 3 * LEVEL_H + 0.5
      : HOUSE.has(kind) || (kind === 'yes' && area < 260) ? 3.6 : BIG.has(kind) || area > 600 ? 7 : 6;
  }
  void roofLevels;

  // Ground along the footprint (corners + every ~2 m of each edge). The floor (base, facade
  // v = 0) sits at the highest ground point so slopes never bury the ground floor; walls reach
  // down to the lowest point (`ground`), which shows as a taller plinth on the downhill side.
  let hi = -Infinity, lo = Infinity;
  for (let i = 0; i < footprint.length; i++) {
    const [ax, az] = footprint[i], [bx, bz] = footprint[(i + 1) % footprint.length];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
    for (let j = 0; j < n; j++) {
      const h = dem.height(ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n);
      hi = Math.max(hi, h); lo = Math.min(lo, h);
    }
  }
  const base = hi + 0.05;

  const b: GenBuilding = {
    id: a.id, kind, footprint, base: r2(base), ground: r2(lo), height: r2(height), levels,
    roof: { shape, height: roofH }, heightSource, rect,
    obb: { cx: r2(obb.cx), cz: r2(obb.cz), angle: Math.round(obb.angle * 1e4) / 1e4, len: r2(obb.len), wid: r2(obb.wid) },
    area: r2(area),
  };
  if (shape !== 'flat') b.roof.ridge = b.obb.angle;
  if (a.holes.length) b.holes = a.holes.map((h) => cleanRing(h, false)).filter((h) => h.length > 2);
  if (t.name) b.name = t.name;
  if (t['addr:street']) b.address = `${t['addr:street']} ${t['addr:housenumber'] ?? ''}`.trim();
  if (t['building:colour']) b.colour = t['building:colour'];
  if (t['roof:colour']) b.roofColour = t['roof:colour'];
  if (t['building:material']) b.material = t['building:material'];
  return b;
}

export { centroid };
