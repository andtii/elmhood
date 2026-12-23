// What Lantmäteriet's and OpenStreetMap's maps have for outbuildings, put right as a tile is loaded, before they get their looks
// (refineBuildings): a shed or garage that is there twice, the round ones, and the barns of the villages, which the map calls
// no more than outbuildings. Those with a line in looks.ts and those made by hand stay as they are. Pure.
import { inRing } from '../../protocol/src/ring.ts';
import { countryLook } from './country-look.ts';
import type { GenBuilding, GenTile, XZ } from './types.ts';

/** A round one, a silo or a tank: walls of steel under a low cone (that it is one is a guess from its shape). */
export const SILO = 'silo';
const STEEL = '#b9bdbd', CONE = '#8d9294';

/** Is an outline a circle, as near as its corners get? */
export function isRound(ring: readonly XZ[]): boolean {
  if (ring.length < 12) return false;
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length, d = ring.map(([x, z]) => Math.hypot(x - cx, z - cz));
  return Math.min(...d) > 0.93 * Math.max(...d);
}

const SMALL = /^(shed|garage|garages)$/;
/** With this much of itself in the others it is there twice. */
const TWICE = 0.9;
/** How much of `b` lies in `others`, by points half a metre apart. */
function covered(b: GenBuilding, others: readonly GenBuilding[]): number {
  const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]), x1 = Math.max(...xs), z1 = Math.max(...zs);
  let all = 0, on = 0;
  for (let x = Math.min(...xs) + 0.25; x < x1; x += 0.5) for (let z = Math.min(...zs) + 0.25; z < z1; z += 0.5) if (inRing(b.footprint, x, z)) { all++; if (others.some((o) => inRing(o.footprint, x, z))) on++; }
  return all ? on / all : 0;
}

/** An outbuilding so big (m²) is a barn, but for a row of garages: narrow, and as long as so many times that. */
const BARN = 140, ROW = { wid: 8, times: 3 };
/** A barn's walls (m), where nobody has measured them: under a wide roof, and a narrow one. */
const WALLS = [3.6, 3] as const;
const barn = ({ kind, area, obb, colour }: GenBuilding) => kind === 'garages' && area >= BARN && !colour && !(obb.wid < ROW.wid && obb.len > ROW.times * obb.wid);

/** A tile's buildings with that put right. `village`: it lies in one of the region's towns, not in Älmhult, whose big garages are garages. */
export function outBuildings(list: readonly GenBuilding[], areas: GenTile['areas'], keep: (id: string) => boolean, village: boolean): GenBuilding[] {
  const works = areas.filter((a) => a.kind === 'industrial'), gone = new Set<GenBuilding>();
  for (const b of list) {
    if (!SMALL.test(b.kind) || b.area > 60 || keep(b.id)) continue;
    const near = list.filter((o) => o !== b && !gone.has(o) && Math.abs(o.obb.cx - b.obb.cx) < 40 && Math.abs(o.obb.cz - b.obb.cz) < 40);
    if (covered(b, near) > TWICE) gone.add(b);
  }
  return list.filter((b) => !gone.has(b)).map((b) => {
    if (keep(b.id)) return b;
    if (isRound(b.footprint) && (b.kind === 'yes' || b.kind === 'silo' || b.kind === 'storage_tank')) return { ...b, kind: SILO, colour: b.colour ?? STEEL, roofColour: b.roofColour ?? CONE, roof: { shape: 'pyramidal', height: Math.round(b.obb.wid * 1.5) / 10 } };
    if (!village || !barn(b) || works.some((a) => inRing(a.ring, b.obb.cx, b.obb.cz))) return b;
    // (measured, it keeps its walls' height and its roof; else nobody has said what roof it has: a pitched one, as every barn out in the country (tools/pipeline far-houses.ts, countryRoof))
    const red: GenBuilding = { ...b, kind: 'barn', roof: b.heightSource === 'laser' ? b.roof : { shape: 'gabled', height: Math.round(Math.min(Math.max(b.obb.wid * 0.32, 1), 6) * 100) / 100, ridge: b.obb.angle } }, { wall, roof } = countryLook(red);
    return { ...red, colour: `#${wall.getHexString()}`, roofColour: b.roofColour ?? `#${roof.getHexString()}`, ...(b.heightSource === 'default' ? { height: Math.max(b.height, WALLS[b.obb.wid < 10 ? 1 : 0]) } : {}) };
  });
}
