// Facade styles: which procedural facade (windows, doors, cladding) the building shader draws.
import type { GenBuilding, XZ } from './types.ts';
import { hashString } from '../../protocol/src/hash.ts';
import { segsCross } from '../../protocol/src/segment.ts';

export const FacadeStyle = {
  /** plain vertex colour: roofs, soffits, ceilings */
  None: 0,
  /** wooden house: vertical boards, white corner boards and window casings */
  House: 1,
  /** rendered / brick apartment block, windows on every level */
  Apartments: 2,
  /** shop: big ground-floor windows under a sign band, flats above */
  Shop: 3,
  /** industrial: ribbed metal, a few high windows, a roller door */
  Industrial: 4,
  /** church: tall arched windows */
  Church: 5,
  /** office / school / public: ribbon windows */
  Office: 6,
  /** garage: wooden boards, garage door */
  Garage: 7,
  /** shed / outbuilding: wooden boards, small door, maybe a small window */
  Shed: 8,
  /** hand-modelled wooden wall: vertical board-and-batten only (no procedural windows/trim) */
  Boards: 9,
  /** hand-modelled window pane: facadeA.xy = 0..1 across the pane, facadeB.w = seed */
  Glass: 10,
  /** hand-modelled brick wall (Wall.brick): courses in the wall's colour, mortar between */
  Brick: 14,
  /** hand-modelled wall of cladding panels (Wall.panels): edgeLen and doorU are a panel's size */
  Panels: 15,
  /** hand-modelled wall of render or paint (Wall.plain): a rough coat, not quite even */
  Render: 16,
  /** roof tiles: u along the ridge, v up the slope */
  Tiles: 11,
  /** roof of folded sheet metal */
  Sheet: 12,
  /** roofing felt on a flat roof (roof-felt.ts): u along its strips, v across them */
  Felt: 17,
  /** a house of brick or plaster: House's windows and door without the boards and casings */
  BrickHouse: 13,
} as const;
export type FacadeStyle = (typeof FacadeStyle)[keyof typeof FacadeStyle];

const HOUSE = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'cabin', 'farm', 'residential']);
const FLATS = new Set(['apartments', 'hotel', 'dormitory']);
const SHOP = new Set(['retail', 'commercial', 'supermarket', 'retail;yes', 'kiosk']);
const OFFICE = new Set(['office', 'school', 'college', 'university', 'kindergarten', 'public', 'civic', 'hospital', 'train_station', 'government']);
const INDUSTRIAL = new Set(['industrial', 'warehouse', 'factory', 'container', 'greenhouse', 'manufacture', 'hangar']);
const GARAGE = new Set(['garage', 'garages', 'carport']);
/** A roof on posts. */
export const CANOPY_KINDS: ReadonlySet<string> = new Set(['roof', 'carport']);
/** Has a garage or a shed walls, and so a door? (Their style is that of carports, open roofs and trolley shelters too.) */
export const walled = (b: { kind: string }) => !CANOPY_KINDS.has(b.kind) && b.kind !== 'trolleys';
const SHED = new Set(['shed', 'roof', 'barn', 'service', 'hut', 'stable', 'storage_tank', 'allotment_house', 'trolleys']);
const CHURCH = new Set(['church', 'chapel', 'cathedral', 'religious']);

/** Pick a facade style from the building kind (and size, for untagged `yes` buildings). */
export function facadeStyle(b: Pick<GenBuilding, 'kind' | 'area' | 'levels' | 'roof' | 'height'>): FacadeStyle {
  const k = b.kind;
  if (k === 'silo') return FacadeStyle.None; // (plain steel: out-buildings.ts)
  // (`residential` is said of blocks too: one of three storeys or more is no villa)
  if (HOUSE.has(k)) return b.area > 900 || k === 'residential' && b.levels >= 3 && b.height > 8 ? FacadeStyle.Apartments : FacadeStyle.House;
  if (FLATS.has(k)) return FacadeStyle.Apartments;
  if (SHOP.has(k)) return b.area > 2500 ? FacadeStyle.Industrial : FacadeStyle.Shop;
  if (OFFICE.has(k)) return FacadeStyle.Office;
  if (INDUSTRIAL.has(k)) return FacadeStyle.Industrial;
  if (GARAGE.has(k)) return FacadeStyle.Garage;
  if (SHED.has(k)) return FacadeStyle.Shed;
  if (CHURCH.has(k)) return FacadeStyle.Church;
  // untagged ("yes") and anything else: guess from size and shape
  if (b.area < 40) return FacadeStyle.Shed;
  if (b.levels >= 3) return FacadeStyle.Apartments;
  if (b.area > 1500) return FacadeStyle.Industrial;
  if (b.area > 450 && b.roof.shape === 'flat') return FacadeStyle.Office;
  return FacadeStyle.House;
}

/** Number of storeys the facade shows (tags often say 1 for 1.5-2 storey houses). */
export function facadeLevels(b: Pick<GenBuilding, 'levels' | 'height'>, style: number) {
  if (style === FacadeStyle.Church || style === FacadeStyle.Industrial || style >= FacadeStyle.Garage && style !== FacadeStyle.BrickHouse) return 1;
  return Math.max(1, b.levels, Math.floor(b.height / 2.9));
}

/** Deterministic 0..1 seed for a building. */
export const buildingSeed = (id: string) => (hashString(id + 'f') % 10007) / 10007;

/** The area in a ring, below nothing when it goes round the other way. */
export function ringArea(r: readonly XZ[]) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return a / 2;
}

/** How wide the shader's window bays are, by style (building-material.ts, `sp`): a door stands in the middle of one. */
export const bayWidth = (style: number): number => {
  const s = Math.floor(style + 0.5);
  return s === FacadeStyle.Apartments ? 2.7 : s === FacadeStyle.Shop ? 2.8 : s === FacadeStyle.Industrial ? 6 : s === FacadeStyle.Church ? 4 : s === FacadeStyle.Office ? 3.2 : s === FacadeStyle.Garage || s === FacadeStyle.Shed ? 3.5 : 3;
};

/** Where along its wall a front door may stand (parts of its length). */
export const DOOR_AT = [0.35, 0.5, 0.65] as const;
/** And where it goes when something stands before all of those. */
export const DOOR_ASIDE = [0.22, 0.78, 0.12, 0.88];

/** Steps up to a door are no trouble below this (m). */
const STEEP = 1.2;

/** Does something stand at a point outside a house: a building or a street; `built`: a building only. */
export type Taken = (x: number, z: number, built?: boolean) => boolean;
/** No door can open at (x, z) on a wall, (ox, oz) out of it, or nobody gets out there: something stands right before it, or a building within a metre and a half. */
export const shutAt = (taken: Taken, x: number, z: number, ox: number, oz: number) => taken(x + ox * 0.8, z + oz * 0.8) || [0.3, 1.4].some((k) => taken(x + ox * k, z + oz * k, true));

/** A wall a garage's door fits in: a wing's end `len` long, the house's floor `drop` over the drive (m). */
export const isGarageWall = (len: number, drop: number) => len >= 3.3 && len < 9 && drop < GARAGE_STEP && drop > -0.15;
/** How far the house's floor may lie over a garage's drive (m): the garage's own is lower then. */
export const GARAGE_STEP = 0.6;

/**
 * Where the front door goes when the wall it got, `door`, is the end of a wing with a garage: on the longest
 * other wall that faces the same way, if something can open there and the ground is near enough. `door` itself when there is none.
 * `drop`: how far the ground at a point lies under the floor (m).
 */
export function besideGarage(ring: XZ[], door: number, taken?: Taken, drop: (x: number, z: number) => number = () => 0): number {
  const wall = (i: number) => {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!, dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    return { a, dx, dz, len, ux: dx / len, uz: dz / len };
  };
  if (door < 0) return door;
  const d = wall(door), s = ringArea(ring) > 0 ? 1 : -1;
  if (!isGarageWall(d.len, drop(d.a[0] + d.dx / 2 + d.uz * s, d.a[1] + d.dz / 2 - d.ux * s))) return door;
  let best = door, most = 2.2;
  for (let i = 0; i < ring.length; i++) {
    const w = wall(i);
    if (i === door || w.len < most || w.ux * d.ux + w.uz * d.uz < 0.9) continue;
    if (taken && DOOR_AT.every((t) => shutAt(taken, w.a[0] + w.dx * t, w.a[1] + w.dz * t, w.uz * s, -w.ux * s))) continue;
    if (DOOR_AT.some((t) => drop(w.a[0] + w.dx * t + w.uz * s, w.a[1] + w.dz * t - w.ux * s) > STEEP)) continue;   // (doorEdge)
    best = i; most = w.len;
  }
  return best;
}

/**
 * Index of the footprint edge that gets the front door: the edge facing `street` (if given),
 * weighted by length, otherwise the longest edge. -1 if no edge is long enough. `taken`: whether
 * something else stands at a point outside, so no door can open there (buildingFacade puts it where
 * the wall is free). A wall that sees the street only through the building's other wing (across its own
 * yard) counts as one that doesn't face it. `drop`: how far the ground
 * there lies under the floor (m): a door STEEP or more over it goes on another wall if it can.
 */
export function doorEdge(ring: XZ[], street?: XZ, taken?: Taken, drop?: (x: number, z: number) => number): number {
  const s = Math.sign(ringArea(ring));
  let cx = 0, cz = 0;
  for (const [x, z] of ring) { cx += x; cz += z; }
  cx /= ring.length; cz /= ring.length;
  let best = -1, bestScore = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 2.2) continue;
    let score = len;
    const ox = (dz * s) / len, oz = (-dx * s) / len; // outward unit normal
    const shut = taken ? DOOR_AT.filter((t) => shutAt(taken, ax + dx * t, az + dz * t, ox, oz)).length : 0;
    if (shut === DOOR_AT.length) continue;
    if (street) {
      let tx = street[0] - (ax + bx) / 2, tz = street[1] - (az + bz) / 2;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      let facing = ox * tx + oz * tz;
      if (facing > 0) {
        const from: XZ = [(ax + bx) / 2 + ox * 0.1, (az + bz) / 2 + oz * 0.1];
        if (ring.some((p, k) => k !== i && segsCross(from, street, p, ring[(k + 1) % ring.length]!))) facing = -0.5;
      }
      // (of two walls that face it alike, the one nearer to it)
      score = facing * 10 + Math.min(len, 12) * 0.25 - tl * 0.05;
    }
    score -= shut * 2;
    // a metre over STEEP costs more than facing sideways to the street, a metre and a half more than turning away from it
    if (drop) score -= 15 * Math.max(0, Math.max(...DOOR_AT.map((t) => drop(ax + dx * t + ox, az + dz * t + oz))) - STEEP);
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return best;
}
