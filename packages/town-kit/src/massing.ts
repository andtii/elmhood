// Generated building massing: walls from the footprint, plus a roof by shape.
// Hand-detailed buildings (town/tiles/<id>/buildings/<osmId>/building.tsx) can call these too
// and add facade elements on top.
import { Color, ShapeUtils, Vector2 } from 'three';
import { MeshBuilder, type V3, type FacadeVertex } from './mesh-builder.ts';
import type { GenBuilding, XZ } from './types.ts';
import { wallColour, roofColour, parseColour } from './palette.ts';
import { OVER_HOME, OVER_SMALL, roofParts, type RoofPart } from './wings.ts';
import { SKIN, addGable } from './roofs.ts';
import { houseLook, isHouse } from './house-look.ts';
import { addBlockDetails, addBlockRoof, blockColour, coping, roofMetal, wallsOf } from './block-details.ts';
import { feltOn } from './roof-felt.ts';
import { hallRoof, raisedOf } from './hall-roof.ts';
import { addVillaParts, driveWing } from './villa-parts.ts';
import { cutWindows, type Bare } from './cut-windows.ts';
import { TROLLEYS } from './trolley-sheds.ts';
import { PLASTIC, trolleyShelter } from './parts/car-park.ts';
import { addGlassRooms } from './glass-room.ts';
import { addBalconies, addBalcony, addCarport, addOpenWing, carportWall, type OpenWing } from './house-extras.ts';
import { frontDoor, addHouseDetails, type HouseSite } from './house-details.ts';
import { DOOR_ASIDE, DOOR_AT, FacadeStyle, facadeStyle, facadeLevels, buildingSeed, besideGarage, doorEdge as pickDoorEdge, ringArea, shutAt, type Taken } from './facade.ts';
import { TRIM_PALETTE, cutsWindows, facadeCode, masonryOf, plainStyle, readCode, trimOf, withCode } from './seen-facade.ts';
import { cutOutline, lowParts, topAt, stretches, type LowPart } from './low-part.ts';
import { segDist } from '../../protocol/src/segment.ts';
import { boardWall } from './parts/board-wall.ts';
import { boardStyle, wallStyle, sidesSaid, addGarageOpenings, addSeenWalls, blindWalls, garageOpenings, mainDoor, mainGate, openHoles, placeOpenings } from './seen-walls.ts';

const SINK = 0.6;      // walls start below ground so slopes never show a gap
const OVERHANG = 0.35; // pitched roofs stick out past the walls
const WHITE = new Color(0.8, 0.78, 0.72);

/** Facade parameters for walls drawn by the building shader (createBuildingMaterial). */
export type WallFacade = {
  style: number;
  /** y of the building base (facade v = 0, floor of the ground level) */
  base: number;
  /** storey height in metres */
  levelHeight: number;
  /** wall height above base (top of the facade) */
  wallTop: number;
  /** 0..1 per-building variation */
  seed: number;
  /** index of the ring edge with the front door (-1 / undefined: none) */
  doorEdge?: number;
  /** door position along that edge as a fraction of its length (default 0.5) */
  doorAt?: number;
  /** boards of another colour from this height over the base (a house of brick below and wood above) */
  upper?: { y: number; colour: Color; style: number; /** where they begin in the midst of a row of windows: the style of either, with the same windows in both */ cut: { below: number; style: number } };
  /** where a wall is open: to a carport in the wing behind it, or to what somebody saw there (seen-walls.ts), from the wall's start */
  open?: readonly OpenWing[];
  /** walls of another colour or material than the rest, by wall (looks.ts `sides`) */
  sides?: ReadonlyMap<number, { colour: Color; style: number; gable?: Color }>;
  /** walls whose made-up windows and plinth go up by so much (m), as the ground outside them does */
  lift?: ReadonlyMap<number, number>;
  /** the front door stands in the wall behind such an opening */
  recessed?: boolean;
  /** the front door as seen (seen-walls.ts): how far along its wall, and how high its step is over the floor (m) */
  doorM?: number; doorY?: number;
  /** walls whose openings were seen: no made-up windows in them, nor in the gables */
  blind?: ReadonlySet<number>;
  /** stretches of the ground floor without windows, by wall: another building's wall would cut through them (cut-windows.ts) */
  bare?: ReadonlyMap<number, readonly Bare[]>;
};

export function addWalls(m: MeshBuilder, ring: XZ[], y0: number, y1: number, colour: Color, inward = false, facade?: WallFacade, low: readonly LowPart[] = [], base = 0) {
  const s = Math.sign(ringArea(ring)) * (inward ? -1 : 1);
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const dx = bx - ax, dz = bz - az;
    // For a positive-area ring (x right, z down-screen), outward is (dz, -dx).
    const out: V3 = [dz * s, 0, -dx * s];
    // (a wall that is lower along some of it: drawn stretch by stretch)
    const tops = low.length ? stretches(low, ring[i], ring[(i + 1) % ring.length]) : null;
    if (!facade) {
      const L = Math.hypot(dx, dz) || 1;
      for (const { a0, a1, y0: t0 = Infinity, y1: t1 = Infinity } of tops ?? [{ a0: 0, a1: L }] as ReturnType<typeof stretches>) {
        const [px, pz, qx, qz] = [ax + (dx * a0) / L, az + (dz * a0) / L, a1 === L ? bx : ax + (dx * a1) / L, a1 === L ? bz : az + (dz * a1) / L];
        m.quad([px, y0, pz], [qx, y0, qz], [qx, Math.min(y1, base + t1), qz], [px, Math.min(y1, base + t0), pz], colour, out);
      }
      continue;
    }
    // (one that is low from end to end keeps its made-up windows, as that height has them)
    const least = tops?.length === 1 && tops[0].low ? Math.min(tops[0].y0!, tops[0].y1!) : 0, fits = least >= LEAST_WALL;
    const own = facade.sides?.get(i), as = own ? { ...facade, style: own.style, upper: undefined } : facade, g = fits ? { ...as, wallTop: least, levelHeight: Math.min(as.levelHeight, least) } : as;
    const up = Math.min(facade.lift?.get(i) ?? 0, fits ? least - LEAST_WALL : Infinity), len = Math.hypot(dx, dz), wall = own?.colour ?? colour;
    // (boards that begin in the midst of a row of windows: the wall under them has the same ones, or each would draw half of its own)
    const f = g.upper && !g.blind?.has(i) && cutsWindows(g.upper.y - up, g.levelHeight * (1 - up / g.wallTop), g.doorEdge === i) ? { ...g, style: g.upper.cut.below, upper: { ...g.upper, style: g.upper.cut.style } } : g;
    const door = f.blind?.has(i) ? -2 : f.doorEdge === i ? len * (f.doorAt ?? 0.5) : -1;
    const piece = (a0: number, a1: number, lo: number, hi: number, col: Color, style: number, bare = false, doorAt = door): void => {
      if (tops?.some((s) => s.low)) {
        // (no made-up windows in a wall that is low along some of it only: the house's bays go on past it)
        for (const s of tops) {
          const p = Math.max(a0, s.a0), q = Math.min(a1, s.a1);
          if (q <= p) continue;
          if (!s.low) { quad(p, q, lo, hi, col, style, bare, doorAt); continue; }
          // (under a roof that slopes: cut where that crosses the piece's foot or its top)
          const top = (a: number) => f.base + s.y0! + ((s.y1! - s.y0!) * (a - s.a0)) / (s.a1 - s.a0), k = (top(q) - top(p)) / (q - p);
          const at = [p, ...(Math.abs(k) < 1e-6 ? [] : [lo, hi].map((y) => p + (y - top(p)) / k).filter((a) => a > p + 0.01 && a < q - 0.01)).sort((a, b) => a - b), q];
          for (let j = 1; j < at.length; j++) if (top((at[j - 1] + at[j]) / 2) > lo) quad(at[j - 1], at[j], lo, Math.max(lo, Math.min(hi, top(at[j - 1]))), col, style, bare, fits ? doorAt : -2, Math.max(lo, Math.min(hi, top(at[j]))));
        }
      } else quad(a0, a1, lo, hi, col, style, bare, doorAt);
    };
    const quad = (a0: number, a1: number, lo: number, hi: number, col: Color, style: number, bare: boolean, doorAt: number, hi1 = hi) => {
      // (a length below nothing: a wall without windows, as a gable)
      const fv = (u: number, y: number): FacadeVertex => [u, y - f.base - up, bare ? -len : len, bare ? 0 : doorAt, style, f.levelHeight * (1 - up / f.wallTop), f.wallTop - up, f.seed];
      const at = (u: number, y: number): V3 => u === 0 ? [ax, y, az] : u === len ? [bx, y, bz] : [ax + (dx * u) / len, y, az + (dz * u) / len];
      m.quad(at(a0, lo), at(a1, lo), at(a1, hi1), at(a0, hi), col, out, fv(a0, lo), fv(a1, lo), fv(a1, hi1), fv(a0, hi));
    };
    const split = f.upper ? Math.min(y1, f.base + f.upper.y) : y1, open = f.open?.filter((o) => o.edge === i) ?? [];
    // (an opening that goes up past where the upper boards begin is cut out of them too)
    const past = open.some((o) => f.base + o.y1 > split);
    if (open.length) {
      const strip = (a0: number, a1: number, lo: number, hi: number, bare = false) => {
        if (lo < split) piece(a0, a1, lo, Math.min(hi, split), wall, f.style, bare);
        if (past && hi > split) piece(a0, a1, Math.max(lo, split), hi, f.upper!.colour, f.upper!.style, bare);
      };
      let a = 0;
      // (a wall whose openings were seen has no made-up windows to keep out, and its plinth goes on under this one)
      const all = past ? y1 : split, bare = !f.blind?.has(i);
      for (const o of open) {
        if (o.a0 > a) strip(a, o.a0, y0, all);
        strip(o.a0, o.a1, f.base + o.y1, all, bare);
        strip(o.a0, o.a1, y0, f.base + o.y0, bare);
        a = o.a1;
      }
      if (a < len) strip(a, len, y0, all);
    } else {
      let a = 0;
      // (-2: without windows, but with its plinth and corner boards, as a wall whose openings are said; the storeys over it keep theirs)
      const top = f.levelHeight < f.wallTop - 1 ? Math.min(split, f.base + f.levelHeight) : split;
      for (const [a0, a1] of f.bare?.get(i) ?? []) {
        if (a0 > a) piece(a, a0, y0, split, wall, f.style);
        piece(a0, a1, y0, top, wall, f.style, false, -2);
        if (top < split) piece(a0, a1, top, split, wall, f.style);
        a = a1;
      }
      if (a < len) piece(a, len, y0, split, wall, f.style);
    }
    if (split < y1 && !past) piece(0, len, split, y1, f.upper!.colour, f.upper!.style);
  }
}

/** `slope`: how high it lies at a place, where it isn't level. */
export function addFlatRoof(m: MeshBuilder, ring: XZ[], holes: XZ[][], y: number, colour: Color, slope?: { y: (x: number, z: number) => number; n: V3 }) {
  const contour = ring.map(([x, z]) => new Vector2(x, z));
  const hs = holes.map((h) => h.map(([x, z]) => new Vector2(x, z)));
  const all = [...contour, ...hs.flat()], felt = feltOn(ring, colour), at = (i: number) => felt?.(all[i].x, all[i].y);
  for (const [a, b, c] of ShapeUtils.triangulateShape(contour, hs))
    m.tri([all[a].x, slope?.y(all[a].x, all[a].y) ?? y, all[a].y], [all[b].x, slope?.y(all[b].x, all[b].y) ?? y, all[b].y], [all[c].x, slope?.y(all[c].x, all[c].y) ?? y, all[c].y], colour, slope?.n ?? [0, 1, 0], at(a), at(b), at(c));
}

/**
 * Gabled (hipFrac = 0) or hipped (hipFrac > 0) roof over the oriented bounding box.
 * With `facade`, gable ends get the wall cladding (and a small attic window on houses).
 */
export function addBoxRoof(m: MeshBuilder, b: GenBuilding, y: number, roof: Color, gable: Color, hipped: boolean, facade?: WallFacade) {
  const { cx, cz, angle, len, wid } = b.obb;
  const h = b.roof.height;
  const c = Math.cos(angle), s = Math.sin(angle);
  const L = len / 2 + OVERHANG, W = wid / 2 + OVERHANG;
  const at = (u: number, v: number, yy: number): V3 => [cx + u * c - v * s, yy, cz + u * s + v * c];
  const dir = (u: number, v: number, yy: number): V3 => [u * c - v * s, yy, u * s + v * c];
  // eaves drop a little with the overhang so slopes stay continuous
  const top = y + SKIN, ye = top - (OVERHANG * h) / (wid / 2);
  const hip = hipped ? Math.min(wid / 2, len / 2) : 0;
  const r1 = at(-L + hip, 0, top + h), r2 = at(L - hip, 0, top + h);
  const e = [at(-L, -W, ye), at(L, -W, ye), at(L, W, ye), at(-L, W, ye)];
  m.quad(e[0], e[1], r2, r1, roof, dir(0, -1, 1));
  m.quad(e[2], e[3], r1, r2, roof, dir(0, 1, 1));
  if (hipped) {
    m.tri(e[1], e[2], r2, roof, dir(1, 0, 1));
    m.tri(e[3], e[0], r1, roof, dir(-1, 0, 1));
  } else {
    // gable ends sit on the wall plane, wall-coloured
    const g = (u: number) => [at(u * (len / 2), -wid / 2, y), at(u * (len / 2), wid / 2, y), at(u * (len / 2), 0, y + h)] as const;
    const [a0, a1, a2] = g(-1), [b0, b1, b2] = g(1);
    if (facade) {
      // gable: edgeLen < 0 marks "no storey windows", doorU slot carries the roof height
      const f = facade;
      const fv = (u: number, yy: number): FacadeVertex => [u, yy - f.base, -wid, h, f.style, f.levelHeight, f.wallTop, f.seed];
      m.tri(a0, a1, a2, gable, dir(-1, 0, 0), fv(0, y), fv(wid, y), fv(wid / 2, y + h));
      m.tri(b0, b1, b2, gable, dir(1, 0, 0), fv(0, y), fv(wid, y), fv(wid / 2, y + h));
    } else {
      m.tri(a0, a1, a2, gable, dir(-1, 0, 0));
      m.tri(b0, b1, b2, gable, dir(1, 0, 0));
    }
  }
  // soffit (underside) so the overhang is not see-through from below
  m.quad(e[0], e[1], e[2], e[3], gable.clone().multiplyScalar(0.6), [0, -1, 0]);
}

export function addPyramidRoof(m: MeshBuilder, ring: XZ[], y: number, h: number, colour: Color) {
  let cx = 0, cz = 0;
  for (const [x, z] of ring) { cx += x; cz += z; }
  cx /= ring.length; cz /= ring.length;
  const apex: V3 = [cx, y + h, cz];
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const mx = (ax + bx) / 2 - cx, mz = (az + bz) / 2 - cz;
    m.tri([ax, y, az], [bx, y, bz], apex, colour, [mx, 1, mz]);
  }
}

/** The gutters of a block of flats: sheet metal. */
const BLOCK_GUTTER = new Color('#6f7477');

/** Options for addBuilding; all optional. */
export type BuildingOptions = {
  /** facade style override (FacadeStyle); 0 / false draws plain walls */
  style?: number | false;
  wallColour?: Color;
  roofColour?: Color;
  /** a point on the nearest street: the front door goes on the wall facing it */
  street?: XZ;
  /** whether something stands at a point outside, so the door can't open there */
  taken?: Taken;
  /** whether another building stands at a point outside, as high as a window: one it would cut through isn't drawn */
  against?: (x: number, z: number) => boolean;
  /** the ground's height: the front door keeps off a wall it would hang high up on */
  groundAt?: (x: number, z: number) => number;
  /** explicit front-door edge index into the footprint (-1: no door) */
  doorEdge?: number;
  /** door position along the door edge, 0..1 (default: deterministic 0.35..0.65) */
  doorAt?: number;
  /** storey height override */
  levelHeight?: number;
  /** skip the roof (e.g. a hand-made one is added instead) */
  noRoof?: boolean;
  /**
   * Where the things on a house go (chimney, porch, dormers; house-details.ts): drawn in `m`, with
   * what you can bump into in `solid` too (the same builder: all of it solid). Left out: no things.
   */
  details?: { solid: MeshBuilder; site?: HouseSite; /** no steps or porch at a door that stands here: something else does (a shop's own front) */ bare?: (x: number, z: number) => boolean };
  /** how far walls extend below base (default 0.6) */
  sink?: number;
};

/** The WallFacade addBuilding would use for `b` (handy for hand-detailed buildings). */
export function buildingFacade(b: GenBuilding, opts: BuildingOptions = {}): WallFacade | undefined {
  const style = opts.style === false ? 0 : opts.style ?? facadeStyle(b);
  if (!style) return undefined;
  const seed = buildingSeed(b.rowShed ?? b.id); // a row's sheds: one door, in one place
  const levels = facadeLevels(b, style);
  // a house as seen (looks.ts): its glazing bars, trim, door and boards ride in the style, a shed's trim and boards too (seen-facade.ts)
  const house = style === FacadeStyle.House || style === FacadeStyle.BrickHouse;
  const code = house ? facadeCode({ windows: b.windows, trimColour: b.trimColour, doorColour: b.doorColour, boards: b.boards }, style === FacadeStyle.BrickHouse && masonryOf(b.walls, b.brickSeen, b.colour)) : isOutbuilding(style) ? outbuildingCode(b) : 0;
  // and its front faces the way it was seen to: as a street out there would make it
  const street: XZ | undefined = b.front !== undefined
    ? [b.obb.cx + 40 * Math.sin((b.front * Math.PI) / 180), b.obb.cz - 40 * Math.cos((b.front * Math.PI) / 180)]
    : opts.street;
  // (a front that was seen stays where it was seen)
  const ground = opts.groundAt ?? opts.details?.site?.groundAt, groundAt = b.front === undefined ? ground : undefined;
  const taken = opts.taken ?? opts.details?.site?.taken;
  const picked = pickDoorEdge(b.footprint, street, taken, groundAt && ((x, z) => b.base - groundAt(x, z)));
  const f: WallFacade = {
    style: withCode(style, code), base: b.base, seed, wallTop: b.height,
    levelHeight: opts.levelHeight ?? b.height / levels,
    doorEdge: opts.doorEdge ?? ((house && b.garageDoor && !b.garageSide || b.carport === 'wing') ? besideGarage(b.footprint, picked, taken, (x, z) => b.base - (ground?.(x, z) ?? b.base)) : picked),
    // under a frontispiece or a balcony as seen, the door is in the middle bay (just short of the
    // middle: with an even number of bays the shader's float32 and this would pick different ones)
    doorAt: opts.doorAt ?? (style === FacadeStyle.Church ? 0.5 : b.front !== undefined && (b.dormer === 'frontis' || b.porch === 'balcony' || b.roof.shape === 'gambrel' && !!b.dormers) ? 0.499 : 0.35 + 0.3 * ((seed * 7.31) % 1)),
  };
  // something stands before it there: farther along the wall, towards its ends if it must be
  if (taken && opts.doorAt === undefined && b.front === undefined && f.doorAt !== 0.5) {
    // the whole leaf free, or its middle at least; `wide`: half of it, its casing too
    const free = (wide: number) => [f.doorAt!, ...DOOR_AT, ...DOOR_ASIDE].find((t) => {
      const d = frontDoor(b, { ...f, doorAt: t });
      return !d || !shutAt(taken, d.x, d.z, d.nx, d.nz) && (!wide || [-wide, wide].every((a) => !taken(d.x + d.nz * a + d.nx * 0.5, d.z - d.nx * a + d.nz * 0.5, true)));
    }), at = free(0.65) ?? free(0);
    if (at !== undefined) f.doorAt = at;
  }
  // painted boards over the ground floor: from the upper storey, or over the windows of a single tall one
  if (house && b.upperColour) {
    const y = b.upperFrom !== undefined ? b.upperFrom + (b.foot ?? 0) : levels > 1 ? f.levelHeight : 2.55;
    if (b.height - y > 0.7) {
      const colour = new Color(b.upperColour), same = { windows: b.windows, trimColour: b.trimColour ?? trimOf(colour, seed), doorColour: b.doorColour }, own = readCode(f.style), brick = own.brick || own.style === FacadeStyle.BrickHouse;
      f.upper = { y, colour, style: boardStyle(b), cut: { below: withCode(FacadeStyle.House, facadeCode({ ...same, boards: own.lying ? 'lying' : undefined }, own.laid ? 'laid' : brick, brick)), style: withCode(FacadeStyle.House, facadeCode({ ...same, boards: b.boards })) } };
    }
  }
  if (house && b.sides) f.sides = new Map([...sidesSaid(b)].map(([i, o]) => [i, { colour: new Color(o.wall), style: o.walls ? wallStyle(b, o.walls, o.wall) : f.style, ...(o.gable && { gable: new Color(o.gable) }) }]));
  if ((house || style === FacadeStyle.Apartments) && b.openings) {
    const placed = placeOpenings(NOTHING, b), door = mainDoor(b, placed);
    f.blind = blindWalls(b);
    if (door && opts.doorEdge === undefined) Object.assign(f, { doorEdge: door.wall.i, doorAt: door.a / door.wall.L, doorM: door.a, doorY: door.y, ...(door.deep !== undefined && { recessed: true }) });
  }
  // a garage by itself: the shader's door goes where one was seen
  if (isOutbuilding(style) && (b.openings || b.garageDoor)) {
    const placed = garageOpenings(NOTHING, b, f.doorEdge ?? -1), way = mainGate(placed) ?? mainDoor(b, placed);
    // (walls all said to be bare are blind too)
    if (b.openings) f.blind = blindWalls(b); else if (placed.length) f.blind = new Set([placed[0]!.wall.i]);
    if (way && opts.doorEdge === undefined) Object.assign(f, { doorEdge: way.wall.i, doorAt: way.a / way.wall.L, doorM: way.a, doorY: way.y });
  }
  if (b.openings) { const open = openHoles(b, placeOpenings(NOTHING, b), ground); if (open.length) f.open = open; }
  if (house && opts.against) {
    const d = f.doorEdge ?? -1, [p, q] = [b.footprint[d], b.footprint[(d + 1) % b.footprint.length]];
    const bare = cutWindows(b.footprint, style, opts.against, p && q && { edge: d, at: Math.hypot(q[0] - p[0], q[1] - p[1]) * (f.doorAt ?? 0.5) }, f.blind);
    if (bare.size) f.bare = bare;
  }
  if (house && ground && b.foot !== undefined) {
    const lift = liftOf(b, f, ground);
    if (lift.size) f.lift = lift;
  }
  if (house && b.carport === 'wing') {
    const walls = wallsOf(NOTHING, b), door = walls.find((e) => e.i === f.doorEdge);
    const drop = (x: number, z: number) => b.base - (ground?.(x, z) ?? b.base);
    const w = door && driveWing(b, walls, door, { taken, groundAt: ground });
    if (w) { const [x, , z] = w.w.at(w.L / 2, 0, 1), y0 = -drop(x, z) + 0.03; f.open = [{ edge: w.i, a0: 0.25, a1: w.L - 0.25, y0, y1: Math.min(y0 + 2.2, b.height - 0.3) }]; }
  }
  return f;
}

/** The lowest wall (m) made-up windows are laid out on: as low as one is built. */
const LEAST_WALL = 2.3;

/** How much higher than in front the ground stands at each wall nobody has seen, of a house whose floor lies by the ground in front (`foot`,
 *  tile-looks.ts): its made-up windows and its plinth go up as much, or on a slope the windows behind the house would be at one's knees. */
function liftOf(b: GenBuilding, f: WallFacade, ground: (x: number, z: number) => number): Map<number, number> {
  const lift = new Map<number, number>(), most = b.height - LEAST_WALL * Math.max(1, Math.round(b.height / f.levelHeight));
  for (const e of wallsOf(NOTHING, b)) {
    if (e.i === f.doorEdge || f.blind?.has(e.i)) continue;
    let hi = -Infinity;
    for (let k = 0, n = Math.max(1, Math.ceil(e.L / 2)); k <= n; k++) { const [x, , z] = e.w.at((e.L * k) / n, 0, 0.3); hi = Math.max(hi, ground(x, z)); }
    const up = Math.min(most, hi - b.base - Math.max(0.18, b.foot!));
    if (up > 0.05) lift.set(e.i, up);
  }
  return lift;
}

/** A garage or a shed that stands by itself. */
const isOutbuilding = (style: number) => { const s = plainStyle(style); return s === FacadeStyle.Garage || s === FacadeStyle.Shed; };
/** What a garage's or a shed's style carries: of brick or render where that was seen (its trim then white unless said), else of boards. */
function outbuildingCode(b: GenBuilding, boards = b.boards, masonry = b.walls === 'brick' || b.walls === 'render') {
  return facadeCode({ trimColour: b.trimColour ?? (masonry ? TRIM_PALETTE[0] : undefined), boards }, masonry && masonryOf(b.walls, b.brickSeen, b.colour));
}
/** (for walls that are only measured) */
const NOTHING = new MeshBuilder();

const CANOPY_KINDS = new Set(['roof', 'carport']);
const POST = new Color('#26282a');

/**
 * Open canopy (building=roof / carport): a thin dark slab at the building height on slim posts
 * along the footprint perimeter. No walls, so players can walk underneath.
 */
export function addCanopy(m: MeshBuilder, b: GenBuilding, colour: Color, sink = SINK) {
  const ring = b.footprint, holes = b.holes ?? [];
  const yTop = b.base + b.height, yBot = yTop - 0.18;
  // slab: top, underside and edge strips
  addFlatRoof(m, ring, holes, yTop, colour);
  const contour = ring.map(([x, z]) => new Vector2(x, z));
  const hs = holes.map((h) => h.map(([x, z]) => new Vector2(x, z)));
  const all = [...contour, ...hs.flat()];
  for (const [a, bb, c] of ShapeUtils.triangulateShape(contour, hs))
    m.tri([all[a].x, yBot, all[a].y], [all[bb].x, yBot, all[bb].y], [all[c].x, yBot, all[c].y], colour, [0, -1, 0]);
  addWalls(m, ring, yBot, yTop, colour);
  for (const h of holes) addWalls(m, h, yBot, yTop, colour, true);
  // a pitched roof on it, where one was seen (looks.ts)
  if (b.roofSeen && b.roof.height > 0 && b.roof.shape !== 'flat') addGable(m, box(b), yTop, { roof: colour, wall: new Color(b.colour), trim: parseColour(b.trimColour) ? new Color(b.trimColour) : colour, over: 0.2, gableOver: 0.2 });
  // walls of boards, where they were seen: all that look that way
  for (const { side, h } of (b.carportWalls ?? []).map(carportWall)) {
    const t = (((b.front ?? 0) + { front: 0, left: 90, back: 180, right: 270 }[side]) * Math.PI) / 180, ground = (b.ground ?? b.base) - b.base;
    for (const { w, L } of wallsOf(m, b)) if (w.n[0] * Math.sin(t) - w.n[2] * Math.cos(t) > 0.8) boardWall(w, 0, L, ground - sink, Math.min(yBot - b.base, ground + h), wallColour(b), buildingSeed(b.id));
  }
  // posts: at the corners and every ~3.5 m, inset a little towards the centroid
  let cx = 0, cz = 0;
  for (const [x, z] of ring) { cx += x; cz += z; }
  cx /= ring.length; cz /= ring.length;
  const r = 0.06, y0 = (b.ground ?? b.base) - sink, wood = parseColour(b.trimColour), posts = wood ? new Color(wood) : POST;
  const post = (x: number, z: number) => {
    const dx = cx - x, dz = cz - z, d = Math.hypot(dx, dz) || 1, k = Math.min(0.2, d / 2) / d;
    const px = x + dx * k, pz = z + dz * k;
    addWalls(m, [[px - r, pz - r], [px + r, pz - r], [px + r, pz + r], [px - r, pz + r]], y0, yBot, posts);
  };
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 3.5));
    if (len < 0.8) continue; // tiny jog: the neighbouring corner post covers it
    for (let j = 0; j < n; j++) post(ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n);
  }
}

/** One gable roof over the whole oriented box. */
const box = (b: GenBuilding): RoofPart => ({ cx: b.obb.cx, cz: b.obb.cz, angle: b.obb.angle, u0: -b.obb.len / 2, u1: b.obb.len / 2, W: b.obb.wid / 2, h: b.roof.height, open: [true, true] });

/** The colours a generated building's walls and roof are drawn in (the view from afar uses them too: tools/scripts/midblocks.ts). */
export function coloursOf(b: GenBuilding, house = isHouse(b) ? houseLook(b) : null, styled = false): { wall: Color; roof: Color } {
  if (b.kind === TROLLEYS) return { wall: PLASTIC.clone(), roof: PLASTIC.clone() }; // (a box, far off)
  return { wall: house?.wall ?? (parseColour(b.colour) || styled ? null : blockColour(b, facadeStyle(b))) ?? wallColour(b), roof: house?.roof ?? roofColour(b) };
}

/** Walls + roof for one generated building, appended to `m`. */
export function addBuilding(m: MeshBuilder, b: GenBuilding, opts: BuildingOptions = {}) {
  const house = isHouse(b) && opts.style === undefined ? houseLook(b) : null;
  const own = coloursOf(b, house, opts.style !== undefined), wall = opts.wallColour ?? own.wall, roof = opts.roofColour ?? own.roof;
  if (house && !opts.wallColour) opts = { ...opts, style: house.style };
  const sink = opts.sink ?? SINK;
  if (CANOPY_KINDS.has(b.kind)) return addCanopy(m, b, opts.roofColour ?? roofColour({ ...b, roof: { ...b.roof, shape: 'flat' } }).multiplyScalar(b.roofSeen ? 1 : 0.7), sink);
  if (b.kind === TROLLEYS) {
    // (its collider is asked for by itself, without details)
    const { cx, cz, angle, len, wid } = b.obb, none = new MeshBuilder(), y = opts.groundAt ?? (() => b.ground ?? b.base);
    return trolleyShelter({ m: opts.details ? m : none, solid: opts.details ? none : m, y, month: 6 }, null, cx, cz, angle, len, wid);
  }
  const y0 = (b.ground ?? b.base) - sink, y1 = b.base + b.height;
  const fac = buildingFacade(b, opts);
  const low = b.flatEnd ? lowParts(b) : [];
  addWalls(m, b.footprint, y0, y1, wall, false, fac, low, b.base);
  for (const o of fac?.open ?? []) addOpenWing(m, b, fac?.sides?.get(o.edge)?.colour ?? wall, o);
  const inner = fac && { ...fac, doorEdge: -1, open: undefined, blind: undefined, bare: undefined };
  for (const h of b.holes ?? []) addWalls(m, h, y0, y1, wall, true, inner);
  if (!house && fac && isOutbuilding(fac.style)) addGarageOpenings(m, b, fac.doorEdge ?? -1, new Color(b.trimColour ?? WHITE));
  if (opts.noRoof) return;
  // the higher part of a large hall, solid too, its high windows under its own roof
  const high = !house && fac ? raisedOf(b) : null;
  if (high) {
    const up = { ...b, footprint: high.ring, height: b.height + high.up };
    addWalls(m, high.ring, y1 - 0.1, y1 + high.up, wall, false, { ...fac!, doorEdge: -1, wallTop: up.height, open: undefined, blind: undefined, bare: undefined });
    addFlatRoof(m, high.ring, [], y1 + high.up, roof);
    if (opts.details) coping(wallsOf(m, up), up.height, 0.25, roofMetal(b.id));
  }
  const at = opts.details?.bare && fac && frontDoor(b, fac), bare = !!at && !!opts.details?.bare?.(at.x, at.z);
  if (opts.details && !house && fac) addBlockDetails(m, opts.details.solid, b, fac, wall, opts.details.site, bare, opts.details.bare);
  const shape = b.roof.shape;
  /** the flat roof over the walls, or the ceiling under a pitched one; a low part has its own, and the house's wall over it */
  const lid = (colour: Color) => {
    if (!low.length) return addFlatRoof(m, b.footprint, b.holes ?? [], y1, colour);
    const { house: main, low: parts } = cutOutline(b.footprint, low);
    addFlatRoof(m, main, b.holes ?? [], y1, colour);
    for (const { p, ring, walls } of parts) {
      const y = b.base + p.top + p.slope * p.w;
      addFlatRoof(m, ring, [], y, roof, p.slope ? { y: (x, z) => b.base + topAt(p, x, z), n: [p.n[0] * p.slope, 1, p.n[1] * p.slope] } : undefined);
      for (const [q, r] of walls) {
        const L = Math.hypot(r[0] - q[0], r[1] - q[1]), v = (u: number, h: number): FacadeVertex | undefined => fac && [u, h - b.base, -L, 0, fac.style, fac.levelHeight, fac.wallTop, fac.seed];
        m.quad([q[0], y, q[1]], [r[0], y, r[1]], [r[0], y1, r[1]], [q[0], y1, q[1]], wall, [p.n[0], 0, p.n[1]], v(0, y), v(L, y), v(L, y1), v(0, y1));
      }
      if (house && opts.details) coping(wallsOf(m, { ...b, footprint: ring }).filter((e) => !walls.some(([q]) => q === ring[e.i])), p.slope ? (e, a) => { const [x, , z] = e.w.at(a, 0); return topAt(p, x, z); } : p.top, 0.06, b.trimColour ? house.trim : roofMetal(b.id));
    }
  };
  const boxy = b.rect >= 0.72 && b.roof.height > 0;
  const details = opts.details;
  /** chimney, dormers, downpipes (on the roof's `parts`), and the steps and porch at the door */
  const things = (parts: RoofPart[] | null) => { if (!details || !fac) return; if (!house) { if (parts && plainStyle(fac.style) === FacadeStyle.Apartments) addBlockRoof(m, b, parts); if (parts && plainStyle(fac.style) === FacadeStyle.Industrial) hallRoof(m, b, parts); return; } addVillaParts(m, details.solid, b, house, fac, details.site); addSeenWalls(m, details.solid, b, house, parts, fac.style);
    const front = b.balconyColour || b.carport ? frontDoor(b, fac) : null;
    if (b.balconies) addBalconies(m, details.solid, b, house, parts, fac);
    if (b.glassRooms) addGlassRooms(m, details.solid, b, house);
    if (front) { addBalcony(m, b, house, parts, fac, front); addCarport(m, details.solid, b, house, front, details.site ?? {}); }
    addHouseDetails(m, details.solid, b, house, parts, bare ? { ...fac, doorEdge: -1 } : fac, details.site); };
  const addPitched = (parts: RoofPart[]) => {
    const small = !!fac && isOutbuilding(fac.style);
    const trim = house?.trim ?? (small ? b.trimColour ? new Color(b.trimColour) : WHITE : wall.clone().multiplyScalar(0.85));
    lid(roof); // the ceiling, and a notch's roof
    // gables of painted boards are boards, over walls of brick too
    const boards = house ? b.gableColour || b.upperColour || b.gableBoards && wall : small && b.gableColour, edges = fac?.sides?.size ? wallsOf(NOTHING, b) : [];
    /** a gable over a wall that differs is as that wall is, or of the boards said of it */
    const over = (x: number, z: number) => { const e = edges.find((q) => fac!.sides!.has(q.i) && segDist(x, z, b.footprint[q.i]!, b.footprint[(q.i + 1) % b.footprint.length]!) < 0.3), s = e && fac!.sides!.get(e.i); return s && { wall: s.gable ?? s.colour, facade: { ...fac!, style: s.gable ? boardStyle(b, b.gableBoards) : s.style } }; };
    for (const p of parts) addGable(m, p, y1, {
      roof, ...(fac && plainStyle(fac.style) === FacadeStyle.Industrial && { cover: FacadeStyle.Sheet }), wall: boards ? new Color(boards) : wall, trim, over: small ? OVER_SMALL : OVER_HOME, gableOver: b.row ? 0.04 : small ? 0.2 : 0.35, gutter: house ? house.trim : fac && plainStyle(fac.style) === FacadeStyle.Apartments ? BLOCK_GUTTER : null,
      gambrel: shape === 'gambrel' && b.roofSeen,
    }, fac && boards ? { ...fac, style: small ? withCode(plainStyle(fac.style), outbuildingCode(b, b.gableBoards ?? b.boards, false)) : boardStyle(b, b.gableBoards) } : fac, edges.length ? over : undefined);
    things(parts);
  };
  const wings = (!boxy || b.flatEnd) && shape !== 'flat' ? roofParts(b) : null;
  if (wings) addPitched(wings);
  else if ((shape === 'gabled' || shape === 'gambrel' || shape === 'saltbox' || shape === 'mansard' || shape === 'half-hipped') && boxy) {
    addPitched(b.rect >= 0.96 && !b.rowBody ? [box(b)] : roofParts(b) ?? [box(b)]);
  } else if ((shape === 'hipped' || shape === 'mansard') && boxy) {
    lid(wall);
    addBoxRoof(m, b, y1, roof, wall, true, fac);
    // a home whose hip was seen (looks.ts) or measured keeps its chimney and downpipes too
    things(b.roofSeen || b.heightSource === 'laser' ? [box(b)] : null);
  } else if (shape === 'pyramidal' && b.roof.height > 0) {
    addPyramidRoof(m, b.footprint, y1, b.roof.height, roof);
    things(null);
  } else {
    lid(roof);
    // (a home's roof has its edge of sheet metal, but not where the next home of a row stands against it)
    // (of the house itself: a low end has its own, further down)
    if (house && details) coping(wallsOf(m, low.length ? { ...b, footprint: cutOutline(b.footprint, low).house } : b).filter((e) => { const [x, , z] = e.w.at(e.L / 2, 0, 0.3); return !details.site?.taken?.(x, z, true); }), b.height, 0.1, b.trimColour ? house.trim : roofMetal(b.row ?? b.id));
    things(null);
  }
}
