// The walls of a house as they were seen, opening by opening (looks.ts `openings`): each window, door and garage door where it
// is and as big as it is, instead of the row of windows the building shader makes up. And what lies on such walls: battens, a
// band at the eaves (`battens`, `band`). All in the house's own mesh, a few triangles each. Pure, tested.
import { Color } from 'three';
import type { MeshBuilder } from './mesh-builder.ts';
import { sampleGrid } from '../../protocol/src/pastEdge.ts';
import { r2 } from '../../protocol/src/num.ts';
import type { GenBuilding, GenTile } from './types.ts';
import { OVER_HOME, inPart, roofParts, type RoofPart } from './wings.ts';
import { facadeCode, masonryOf, withCode } from './seen-facade.ts';
import { lowIn, lowParts, stretches, topAt } from './low-part.ts';
import type { HouseLook } from './house-look.ts';
import { wallsOf } from './block-details.ts';
import { GATES, PIER, across, rightAtEnd } from './villa-parts.ts';
import { chance } from './house-look.ts';
import { FacadeStyle, bayWidth } from './facade.ts';
import { awning } from './parts/awning.ts';
import { BALCONY } from './parts/side-steps.ts';
import { barRail } from './parts/bar-rail.ts';
import { wallFan } from './parts/wall-fan.ts';
import { Wall } from './hand.ts';
import { garageLeaf, leafKind } from './garage-leaf.ts';
import { depthBehind, type OpenWing } from './house-extras.ts';

/** Which wall, as seen from the street: the one farthest out of those that look that way, or (`2`) the next one, set back, or (`3`) the one behind that. */
export type WallName = `${keyof typeof SIDES}${'' | '2' | '3'}`;

/** An opening in a wall. Heights are over the ground in front of the house. */
export type Opening = {
  /** its middle, in metres from the wall's left corner as seen from outside (past its end: on the next piece of the same straight wall, where the
   *  outline cuts it); below 0: from its right one */
  at: number;
  /** width and height (m) */
  w: number; h: number;
  /** its lower edge (m): a window's sill (0.95 left out), a door's step (the plinth's top left out), a garage's floor (the ground; 0.7 m
   *  or more under it: a garage in the cellar, and the garden's drive goes down to it), as an open
   *  one's, unless a door stands in it: then as the door's */
  y?: number;
  /** window (left out); a door; a garage door (garage-leaf.ts), or `gate`: two leaves of boards; a hatch or shutter of boards; `open`: nothing at
   *  all, one goes in under the house's own roof (a carport in the outline, a door in a recess, a veranda) */
  kind?: 'window' | 'door' | 'garage' | 'gate' | 'hatch' | 'open';
  /** an open one: how far in it goes (m; left out: a car's length, or as far as the house does), what is in the wall behind it (`at` from the
   *  opening's own left edge, heights over its floor), and a railing before it, in this colour, open at the front door */
  deep?: number; back?: readonly Opening[]; rail?: string;
  /** the leaf's colour, '#rrggbb' (the walls' own for a hatch) */
  colour?: string;
  /** a hatch that is no hatch but a part of the wall of another material, in its colour: boards from the sills up, a pier of brick. It lies under what is in the
   *  wall there, and goes up to the eaves where it nearly does. `boards`: how its boards run (as the house's) */
  walls?: 'wood' | 'brick' | 'render'; boards?: 'standing' | 'lying';
  /** panes beside each other in a window (1), or small ones at the top of a door (none) */
  panes?: number;
  /** a bar across a window too */
  bars?: boolean;
  /** a round window, as wide as `w` (and no higher than `h`); `half`: only its upper half, flat below */
  round?: true | 'half';
  /** an awning over it, in this colour */
  awning?: string;
  /** a window that stands out from the wall, a bay (burspråk): so far (m); `colour` is then its walls' (the house's left out), `roof` its little
   *  roof's (the trim's), and `from` how high over the ground it begins (just under its sill; 0: it stands on the ground) */
  out?: number; roof?: string; from?: number;
  /** of several doors, the one that is the front door (else the first in the wall set back, or in the front) */
  main?: boolean;
};
export type Openings = Partial<Record<WallName, readonly Opening[]>>;
/** As a line in looks.ts says one: with lists for `at` and `y` it is a whole pattern, one at each of them (every so often along the wall, at every storey). */
export type OpeningSaid = Omit<Opening, 'at' | 'y'> & { at: number | readonly number[]; y?: number | readonly number[] };
export type OpeningsSaid = Partial<Record<WallName, readonly OpeningSaid[]>>;

/** Its patterns laid out, opening by opening. */
export function spreadOpenings(said: OpeningsSaid): Openings {
  const list = <T>(v: T | readonly T[]) => (Array.isArray(v) ? v : [v]) as readonly T[];
  return Object.fromEntries(Object.entries(said).map(([side, l]) => [side, l!.flatMap((o) => (typeof o.at === 'number' && typeof o.y !== 'object' ? [o as Opening] : list(o.y).flatMap((y) => list(o.at).map((at): Opening => ({ ...o, at, y })))))]));
}

/** (for walls that are only measured) */
const NOTHING = null as unknown as MeshBuilder;
type Edge = ReturnType<typeof wallsOf>[number];
/** An opening on its wall: `a` along the wall's own direction, `y` over the floor. */
export type Placed = { wall: Edge; a: number; y: number; o: Opening; /** it stands in the wall behind an open one, so far in (m) */ deep?: number };

/** How wide an opening's frame is (m). */
const CASING = 0.1;

/** How far in an open one goes: as was seen, no farther than the house. */
const openDepth = (b: GenBuilding, p: Placed) => Math.max(0.3, Math.min(p.o.deep ?? 5.5, depthBehind(b, p.wall.w, p.a) - 0.3));

const SIDES = { front: 0, left: 90, back: 180, right: 270 } as const;

/** The walls a house's names mean. */
export function namedWalls(b: GenBuilding, walls: readonly Edge[]): Partial<Record<WallName, Edge>> {
  const out: Partial<Record<WallName, Edge>> = {};
  for (const [side, turn] of Object.entries(SIDES) as [keyof typeof SIDES, number][]) {
    const t = (((b.front ?? 0) + turn) * Math.PI) / 180, x = Math.sin(t), z = -Math.cos(t);
    const far = (e: Edge) => { const [px, , pz] = e.w.at(0, 0); return px * x + pz * z; };
    const facing = walls.filter((e) => e.L > 1.4 && e.w.n[0] * x + e.w.n[2] * z > 0.8).sort((p, q) => far(q) - far(p) || q.L - p.L);
    // (a jog of a hand's breadth is no other wall)
    const next = facing.find((e) => far(facing[0]!) - far(e) > 0.6);
    // (nor is a short piece of it that stands a little farther out: the wall is its longest piece)
    if (facing[0]) out[side] = facing.filter((e) => far(facing[0]!) - far(e) < 0.4).reduce((p, q) => (q.L > p.L + 0.01 ? q : p));
    if (next) out[`${side}2`] = next;
    const third = next && facing.find((e) => far(next) - far(e) > 0.6);
    if (third) out[`${side}3`] = third;
  }
  return out;
}

/** The walls that look another way than the rest of the house (looks.ts `sides`), by their edge: which of its sides' words holds for each. */
export function sidesSaid(b: GenBuilding): Map<number, NonNullable<NonNullable<GenBuilding['sides']>[WallName]>> {
  const out: ReturnType<typeof sidesSaid> = new Map();
  if (!b.sides) return out;
  const walls = wallsOf(NOTHING, b);
  for (const [side, turn] of Object.entries(SIDES) as [keyof typeof SIDES, number][]) {
    const t = (((b.front ?? 0) + turn) * Math.PI) / 180, x = Math.sin(t), z = -Math.cos(t), back = b.sides[`${side}2`], third = b.sides[`${side}3`], own = b.sides[side];
    if (!own && !back && !third) continue;
    const facing = walls.filter((e) => e.w.n[0] * x + e.w.n[2] * z > 0.8), far = (e: Edge) => { const [px, , pz] = e.w.at(0, 0); return px * x + pz * z; }, most = Math.max(...facing.map(far));
    const next = Math.max(...facing.filter((e) => e.L > 1.4).map(far).filter((f) => most - f > 0.6));
    for (const e of facing) { const said = next - far(e) > 0.6 && third || most - far(e) > 0.6 && back || own; if (said) out.set(e.i, said); }
  }
  return out;
}

/** The piece of a wall that is `left` metres to the right of its left corner, and how far along that: many an outline cuts a straight wall in two,
 *  where another building meets it, and a wall's name means the longest piece. */
function pieceAt(walls: readonly Edge[], wall: Edge, left: number): [Edge, number] {
  const n = walls.length;
  for (let k = 0; left > wall.L && k < n; k++) {
    const next = walls[(wall.i + (rightAtEnd(wall.w) ? 1 : n - 1)) % n]!;
    if (next.w.n[0] * wall.w.n[0] + next.w.n[2] * wall.w.n[2] < 0.9995) break;
    left -= wall.L; wall = next;
  }
  return [wall, left];
}

/** What stands on or by a wall, `w` wide with its middle `at` metres from the wall's left corner as an opening's (below 0: from its right one; the wall's
 *  middle left out), moved in where it would reach past an end: its middle along the wall's own direction, and how wide it is. */
export function onWall(e: Edge, at: number | undefined, w: number): { a: number; wide: number } {
  const wide = Math.min(w, e.L), left = at === undefined ? e.L / 2 : at < 0 ? e.L + at : at;
  return { a: Math.max(wide / 2, Math.min(e.L - wide / 2, rightAtEnd(e.w) ? left : e.L - left)), wide };
}

/** Where a house's openings are; none for one nobody has said them of. */
export function placeOpenings(m: MeshBuilder, b: GenBuilding): Placed[] {
  if (!b.openings) return [];
  const walls = wallsOf(m, b), named = namedWalls(b, walls), foot = b.foot ?? 0;
  return (Object.entries(b.openings) as [WallName, readonly Opening[]][]).flatMap(([name, list]) => {
    const whole = named[name];
    if (!whole) return [];
    return list.flatMap((o): Placed[] => {
      const [wall, left] = pieceAt(walls, whole, o.at < 0 ? whole.L + o.at : o.at);
      const step = o.kind === 'door' || o.kind === 'open' && !!o.back?.some((q) => q.kind === 'door');
      const y = foot + (o.y ?? (step ? b.plinthSeen ?? 0.2 : o.kind === 'garage' || o.kind === 'gate' || o.kind === 'open' ? 0.02 : 0.95)), along = (l: number) => (rightAtEnd(wall.w) ? l : wall.L - l), p: Placed = { wall, a: along(left), y, o };
      if (o.kind !== 'open') return [p];
      const deep = openDepth(b, p);
      return [p, ...(o.back ?? []).map((q): Placed => {
        const y0 = q.y ?? (q.kind && q.kind !== 'hatch' ? 0.02 : 0.75);
        return { wall, a: along(left - o.w / 2 + (q.at < 0 ? o.w + q.at : q.at)), y: y + y0, o: q.h > o.h - y0 - CASING ? { ...q, h: o.h - y0 - CASING } : q, deep };
      })];
    });
  });
}

/** An awning reaches so far (m) to each side of its window and over it. */
const AWNING = { side: 0.15, up: 0.12 };
/** An opening's foot is so far over the ground before it (m) when it is lifted, a window's sill farther; so much wall is left between its
 *  frame and the eaves, or the frame of the one above; and no door and no garage door is made lower than this but where the wall ends. */
const CLEAR = 0.02, SILL = 0.15, OVER = 0.02, DOOR = 1.95;

/** The openings that were seen, none of them in the ground and no frame over its wall's top. A floor is laid by the mean of the ground in
 *  front (tile-looks.ts), so where the street climbs along the wall a door or a garage door at its upper end would stand with its foot in
 *  it: it is moved up to the ground before its middle, where the drive meets it, and made lower only where the wall has no room for that.
 *  One that reaches over the eaves, or a gable's slope, is moved down, or made lower where it has something under it. By the house as it
 *  is drawn: after refineBuildings. A garage door in the cellar stays as deep as it was seen (`cellarGate`), until the drive down to it is laid: `dug` is how low
 *  its foot then lies, null where there is no room for a drive, and the door is lifted as any other. */
export function openingsFit(list: readonly GenBuilding[], terrain: GenTile['terrain'][0], dug?: (b: GenBuilding) => number | null): GenBuilding[] {
  return list.map((b) => {
    if (!b.openings) return b;
    const fit = new Map<Opening, Opening>(), foot = b.foot ?? 0, placed = placeOpenings(NOTHING, b), parts = roofParts(b) ?? [];
    for (const p of placed) {
      if (p.deep !== undefined) continue; // (it goes with the opening before it)
      const down = isCellar(b, p, terrain) ? dug?.(b) : null;
      if (down === undefined) continue;
      const { wall, a, y, o } = p, window = !o.kind || o.kind === 'window' || o.kind === 'hatch', reach = o.w / 2 + (o.awning ? AWNING.side : CASING), frame = o.awning ? AWNING.up : CASING;
      const ground = Math.max(...(window ? [-1, 0, 1] : [0]).map((s) => { const [x, , z] = wall.w.at(a + (s * o.w) / 2, 0, 0.15); return sampleGrid(terrain, x, z) - b.base; }));
      const others = placed.filter((q) => q !== p && q.deep === undefined && q.wall === wall && Math.abs(q.a - a) < q.o.w / 2 + reach), eaves = Math.min(...[-1, 1].map((s) => wallTopAt(wall, a + s * reach, b, parts, a)));
      const top = (o.kind === 'open' ? Math.min(eaves, b.height) : eaves) - frame - OVER, roof = Math.min(top, ...others.filter((q) => q.y >= y + o.h).map((q) => q.y - 2 * CASING)), under = Math.max(ground + (window ? SILL : CLEAR), ...others.filter((q) => q.y + q.o.h <= y).map((q) => q.y + q.o.h + 2 * CASING));
      let low = down !== null ? down - b.base + CLEAR : ground < y ? y : ground + (window ? SILL : CLEAR), h: number = o.h;
      if (low > y) h = Math.min(h, Math.max(window ? 0 : DOOR, roof - low));
      if (window && low + h > top) low = Math.max(Math.min(low, under), top - h);
      h = Math.min(h, top - low);
      if (Math.abs(low - y) > 0.005 || o.h - h > 0.005) fit.set(o, { ...o, y: r2(low - foot), h: Math.floor(h * 100 + 0.001) / 100 });
    }
    if (!fit.size) return b;
    return { ...b, openings: Object.fromEntries(Object.entries(b.openings).map(([side, l]) => [side, l!.map((o) => fit.get(o) ?? o)])) };
  });
}

/** A garage door whose foot lies so far under the ground before it (m) is in the cellar; less is only the ground's unevenness. */
const CELLAR = 0.7;
const isCellar = (b: GenBuilding, p: Placed, terrain: GenTile['terrain'][0]) => {
  if ((p.o.kind !== 'garage' && p.o.kind !== 'gate') || (p.o.y ?? 0) >= 0) return false;
  const [x, , z] = p.wall.w.at(p.a, 0, 0.3);
  return sampleGrid(terrain, x, z) - b.base - p.y >= CELLAR;
};
/** The garage door in its cellar, if it has one. */
export const cellarGate = (b: GenBuilding, terrain: GenTile['terrain'][0]): Placed | undefined => (b.openings ? placeOpenings(NOTHING, b).find((p) => p.deep === undefined && isCellar(b, p, terrain)) : undefined);

/** The front door among them. */
export function mainDoor(b: GenBuilding, placed: readonly Placed[]): Placed | undefined {
  const doors = placed.filter((p) => p.o.kind === 'door');
  if (doors.length < 2) return doors[0];
  const named = namedWalls(b, wallsOf(NOTHING, b));
  return doors.find((p) => p.o.main) ?? doors.find((p) => p.wall.i === named.front2?.i) ?? doors.find((p) => p.wall.i === named.front?.i) ?? doors[0];
}

/** The garage door the drive leads to, or the open carport: the widest. */
export const mainGate = (placed: readonly Placed[]): Placed | undefined =>
  placed.filter((p) => p.o.kind === 'garage' || p.o.kind === 'gate' || p.o.kind === 'open' && (p.o.deep ?? 5.5) > 3.5).sort((p, q) => q.o.w - p.o.w)[0];

/** What the open ones cut out of the walls, along each from its start. `ground`: a carport's floor goes by it, or grass would stand up through it. */
export function openHoles(b: GenBuilding, placed: readonly Placed[], ground?: (x: number, z: number) => number): OpenWing[] {
  const out: OpenWing[] = [];
  for (const p of placed.filter((q) => q.o.kind === 'open').sort((q, r) => q.a - r.a)) {
    const a0 = Math.max(0.05, p.a - p.o.w / 2, ...out.filter((o) => o.edge === p.wall.i).map((o) => o.a1 + 0.05)), a1 = Math.min(p.wall.L - 0.05, p.a + p.o.w / 2), y1 = Math.min(p.y + p.o.h, Math.min(b.height, ...[-1, 1].map((k) => wallTopAt(p.wall, p.a + (k * p.o.w) / 2, b, [], p.a))) - 0.08), deep = openDepth(b, p);
    if (a1 - a0 < 0.4 || y1 - p.y < 1) continue;
    const floor = (a: number, o: number) => { const [x, , z] = p.wall.w.at(a, 0, o); return Math.max(p.y, Math.min(p.y + 0.8, (ground?.(x, z) ?? -Infinity) - b.base + 0.05)); };
    out.push({ edge: p.wall.i, a0, a1, y0: p.y, y1, deep, floor: [floor(a0, 0), floor(a1, 0), floor(a0, -deep), floor(a1, -deep)] });
  }
  return out;
}

const STEP = new Color('#a3a19b'), PANE = new Color('#d9d8d2'), BLACK = new Color(0, 0, 0);

/** A flat piece of a door: along the wall from its middle, up from its sill, out from the wall (m); `glass`: a pane, by its number. */
export type DoorFace = { x0: number; x1: number; y0: number; y1: number; out: number; c: Color; glass?: number };
/** What a front door that was seen is made of: its leaf first, then its panels, its panes and its handle. */
export function doorFaces(o: Pick<Opening, 'w' | 'h' | 'panes'>, col: Color): DoorFace[] {
  const hw = o.w / 2, line = col.clone().multiplyScalar(0.72), n = o.panes ?? 0, pw = (o.w - 0.28) / (n || 1);
  return [
    { x0: -hw, x1: hw, y0: 0, y1: o.h, out: 0.068, c: col },
    ...([[0.15, 0.95], [1.05, n ? 1.5 : o.h - 0.15]] as const).map(([y0, y1]) => ({ x0: -hw + 0.14, x1: hw - 0.14, y0, y1, out: 0.09, c: line })),
    ...Array.from({ length: n }, (_, i) => ({ x0: -hw + 0.16 + pw * i, x1: -hw + 0.12 + pw * (i + 1), y0: 1.6, y1: o.h - 0.15, out: 0.09, c: BLACK, glass: 0.3 + 0.1 * i })),
    { x0: hw - 0.11, x1: hw - 0.06, y0: 1, y1: 1.12, out: 0.09, c: PANE },
  ];
}
/** The colour of a door nobody has said one of. */
export const DOOR_PLAIN = '#4a4038';

/** A round window or the upper half of one: a disc of a casing with the glass on it. */
function drawRound(w: Wall, a: number, y: number, o: Opening, trim: Color, seed: number) {
  const half = o.round === 'half', r = Math.min(o.w / 2, half ? o.h : o.h / 2), cy = half ? y : y + r, from = half ? 0 : -Math.PI, n = half ? 8 : 16, R = r + CASING;
  wallFan(w, a, cy, R, from, Math.PI, 0.045, trim, n);
  for (let i = 0; i < n; i++) {
    const [p, q] = [i, i + 1].map((j) => from + ((Math.PI - from) * j) / n) as [number, number], mid = (p + q) / 2;
    const on = (t: number, out: number) => w.at(a + R * Math.cos(t), cy + R * Math.sin(t), out);
    w.m.quad(on(p, 0), on(q, 0), on(q, 0.045), on(p, 0.045), trim, w.f.N(w.tu * Math.cos(mid), w.tv * Math.cos(mid), Math.sin(mid)));
  }
  wallFan(w, a, cy, r, from, Math.PI, 0.066, BLACK, n, (x, h) => [(x - a + r) / (2 * r), (h - cy + r) / (2 * r), 0, 0, FacadeStyle.Glass, 0, 0, seed]);
  if (half) w.block(a - R - 0.02, a + R + 0.02, y - CASING, y, 0, 0.08, trim);
}

/** The facade style of a house's boards, whatever its other walls are of. */
export const boardStyle = (b: GenBuilding, boards = b.boards) => withCode(FacadeStyle.House, facadeCode({ windows: b.windows, trimColour: b.trimColour, doorColour: b.doorColour, boards }));
/** And of a wall, or a part of one, of that material and colour. */
export const wallStyle = (b: GenBuilding, walls: 'wood' | 'brick' | 'render', colour: string | undefined, boards = b.boards) =>
  walls === 'wood' ? boardStyle(b, boards) : withCode(FacadeStyle.BrickHouse, facadeCode({ windows: b.windows, trimColour: b.trimColour, doorColour: b.doorColour }, masonryOf(walls, true, colour)));

/** A field goes on up to the eaves when it ends no farther under them (m); and it lies so far out from the wall, under its windows' casings. */
const FIELD = { near: 0.35, out: 0.02 };
/** A part of a wall that is of another material. */
function drawField({ a, y, o, wall: { w, L } }: Placed, b: GenBuilding, k: number) {
  const top = y + o.h, y1 = Math.abs(b.height - top) < FIELD.near ? b.height : top, style = wallStyle(b, o.walls!, o.colour ?? b.colour, o.boards), seed = chance(b.id, `op${k}`);
  // (a length below nothing: without windows, as a gable)
  w.rect(Math.max(0, a - o.w / 2), Math.min(L, a + o.w / 2), y, y1, FIELD.out, new Color(o.colour ?? b.colour ?? '#888'), (u, h) => [u, h, -L, 0, style, 2.8, b.height, seed]);
}

/** A bay's walls go so far past its window (m): to the sides, over it and under it; and its roof falls so much from the wall, and reaches so far over. */
const BAY = { side: 0.2, up: 0.2, under: 0.45, fall: 0.22, over: 0.1 };
/** How high a bay's walls go and how much its roof falls: under the wall's top, lower and flatter where that is near; `through`: so far (m) its head is up in the house's
 *  own eaves all the same (`parts`: its roofs; a gable has none in the way). */
export function bayHead(p: Placed, b: GenBuilding, parts: readonly RoofPart[]): { y1: number; fall: number; through: number } {
  const hw = p.o.w / 2 + BAY.side, room = Math.min(...[-1, 0, 1].map((k) => wallTopAt(p.wall, Math.max(0.05, Math.min(p.wall.L - 0.05, p.a + k * hw)), b, parts, p.a))), head = p.y + p.o.h + CASING;
  const y1 = Math.max(head, Math.min(p.y + p.o.h + BAY.up, room - BAY.fall - 0.1)), fall = Math.max(0.04, Math.min(BAY.fall, room - y1 - 0.1)), main = parts[0];
  // (the eaves hang down over it as far as they reach)
  const slope = !main || lowOver(b, p.wall, p.a) || wallTopAt(p.wall, p.a, b, parts) > b.height + 0.05 ? 0 : main.h / main.W;
  return { y1, fall, through: head - (b.height - slope * Math.min(OVER_HOME, p.o.out ?? 0)) };
}
export const isBay = (o: Opening) => (o.kind ?? 'window') === 'window' && !!o.out && !o.round;
/** Its box, on a wall: from where to where along it, and how high. */
const bayBox = ({ a, y, o }: Placed, foot: number) => ({ a0: a - o.w / 2 - BAY.side, a1: a + o.w / 2 + BAY.side, y0: o.from === undefined ? y - BAY.under : foot + o.from - (o.from > 0 ? 0 : 0.5), y1: y + o.h + CASING });

/** A bay without its window: its walls with a pane in each side, and a roof that leans on the house. */
function drawBay(p: Placed, b: GenBuilding, trim: Color, seed: number, style: number, parts: readonly RoofPart[]) {
  const { wall: { w }, y, o } = p, out = o.out!, { a0, a1, y0 } = bayBox(p, b.foot ?? 0), { y1, fall } = bayHead(p, b, parts), roof = o.roof ? new Color(o.roof) : trim, [l, r, d, m] = [a0 - BAY.over, a1 + BAY.over, out + BAY.over, w.m];
  const col = new Color(o.colour ?? b.colour ?? '#888');
  // (of what the house's walls are of: boards, brick, render; a length below nothing: without windows, as a gable)
  const face = (on: Wall, L: number, l0 = 0) => on.rect(l0, l0 + L, y0, y1, 0, col, (a, h) => [a - l0, h, -L, 0, style, 2.8, Math.max(y1, 2.8), seed]);
  face(new Wall(m, w.f, ...w.uv(0, out), w.tu, w.tv, w.nu, w.nv, w.len), a1 - a0, a0);
  m.quad(w.at(a0, y0, 0), w.at(a1, y0, 0), w.at(a1, y0, out), w.at(a0, y0, out), col, [0, -1, 0]);
  for (const [a, k] of [[a0, -1], [a1, 1]] as const) {
    const s = new Wall(m, w.f, ...w.uv(a, k < 0 ? 0 : out), k < 0 ? w.nu : -w.nu, k < 0 ? w.nv : -w.nv, w.tu * k, w.tv * k, out);
    face(s, out);
    // (a pane where the side is wide enough for one)
    if (out <= 0.4) continue;
    s.rect(0.08, out - 0.08, y - 0.06, y + o.h + 0.06, 0.02, trim);
    s.pane(0.14, out - 0.14, y, y + o.h, 0.035, seed);
  }
  const at = (a: number, e: number, up = 0) => w.at(a, y1 + (e ? 0 : fall) + up, e), T = 0.07;
  m.quad(at(l, 0, T), at(r, 0, T), at(r, d, T), at(l, d, T), roof, [w.n[0] * fall, d, w.n[2] * fall]);
  m.quad(at(l, d), at(r, d), at(r, d, T), at(l, d, T), roof, w.n);
  m.quad(w.at(l, y1, 0), w.at(r, y1, 0), at(r, d), at(l, d), trim, [0, -1, 0]);
  for (const [a, k] of [[l, -1], [r, 1]] as const) m.quad(w.at(a, y1, 0), at(a, d), at(a, d, T), at(a, 0, T), roof, w.f.N(w.tu * k, w.tv * k, 0));
}

function draw(p: Placed, b: GenBuilding, look: Pick<HouseLook, 'trim'>, k: number, style: number = FacadeStyle.House, parts: readonly RoofPart[] = []) {
  if (p.o.kind === 'hatch' && p.o.walls) return drawField(p, b, k);
  // (a bay's window is in the wall it has out there)
  if (isBay(p.o)) drawBay(p, b, look.trim, chance(b.id, `op${k}`), style, parts);
  const inward = isBay(p.o) ? -p.o.out! : p.deep;
  const { a, y, o, wall } = p, w = inward ? new Wall(wall.w.m, wall.w.f, ...wall.w.uv(0, -inward), wall.w.tu, wall.w.tv, wall.w.nu, wall.w.nv, wall.L) : wall.w, kind = o.kind ?? 'window', hw = o.w / 2, top = y + o.h, col = new Color(o.colour ?? (kind === 'hatch' ? b.colour ?? '#888' : DOOR_PLAIN)), line = col.clone().multiplyScalar(0.72);
  if (kind === 'open') return;
  if (kind === 'hatch') {
    w.block(a - hw, a + hw, y, top, 0, 0.05, col);
    for (const [x0, x1, y0, y1] of [[a - hw, a + hw, y, y + 0.05], [a - hw, a + hw, top - 0.05, top], [a - hw, a - hw + 0.05, y, top], [a + hw - 0.05, a + hw, y, top]] as const) w.rect(x0, x1, y0, y1, 0.07, line);
  } else {
    if (kind === 'window' && o.round) return drawRound(w, a, y, o, look.trim, chance(b.id, `op${k}`));
    w.block(a - hw - CASING, a + hw + CASING, kind === 'window' ? y - CASING : y, top + CASING, 0, 0.045, look.trim);
    if (kind === 'window') {
      const n = o.panes ?? 1, seed = chance(b.id, `op${k}`);
      w.pane(a - hw, a + hw, y, top, 0.066, seed, true);
      for (let i = 1; i < n; i++) { const x = a - hw + (o.w * i) / n; w.rect(x - 0.045, x + 0.045, y, top, 0.09, look.trim); }
      if (o.bars) w.rect(a - hw, a + hw, y + o.h * 0.62, y + o.h * 0.62 + 0.05, 0.09, look.trim);
      w.block(a - hw - CASING - 0.02, a + hw + CASING + 0.02, y - CASING - 0.03, y - CASING + 0.02, 0, 0.08, look.trim);
    } else {
      if (kind === 'garage') garageLeaf(w, a - hw, a + hw, y, top, 0.068, col, leafKind(chance(b.id, 'leaf')), chance(b.id, 'leafs'));
      else w.rect(a - hw, a + hw, y, top, 0.068, col, kind === 'gate' ? (q, v) => [q - a, v - y, o.w, -1, FacadeStyle.Boards, 3, o.h, 0.5] : undefined);
      if (kind === 'gate') for (const x of [-0.5, 0, 0.5]) w.rect(a + x * o.w - (x > 0 ? 0.05 : x < 0 ? 0 : 0.015), a + x * o.w + (x > 0 ? 0 : x < 0 ? 0.05 : 0.015), y, top, 0.09, line);
      else if (kind === 'door') {
        for (const f of doorFaces(o, col).slice(1)) if (f.glass === undefined) w.rect(a + f.x0, a + f.x1, y + f.y0, y + f.y1, f.out, f.c); else w.pane(a + f.x0, a + f.x1, y + f.y0, y + f.y1, f.out, f.glass);
      }
    }
  }
  if (o.awning) awning(w.m, w, a, o.w + 2 * AWNING.side, top + AWNING.up, new Color(o.awning), 0.8, 0.55, 0.16);
}

/** The panes of opening `k` of block `id`, a stairwell's entrance. */
export const glassFaces = (id: string, k: number, o: Pick<Opening, 'w' | 'h' | 'panes'>): DoorFace[] => Array.from({ length: o.panes ?? 1 }, (_, i, n = o.panes ?? 1) => ({ x0: -o.w / 2 + (o.w * i) / n + 0.09, x1: -o.w / 2 + (o.w * (i + 1)) / n - 0.09, y0: 0.12, y1: o.h - 0.08, out: 0.055, c: BLACK, glass: chance(id, `op${k}:${i}`) }));

/** The openings of a block of flats: many, so each window is a few flat pieces. A door with `panes` is an entrance: so many leaves of glass beside each other. */
export function addBlockOpenings(m: MeshBuilder, b: GenBuilding, trim: Color) {
  placeOpenings(m, b).forEach((p, k) => {
    const { a, y, o, wall: { w } } = p, kind = o.kind ?? 'window', hw = o.w / 2, top = y + o.h, seed = (i: number) => chance(b.id, `op${k}:${i}`), n = o.panes ?? 1;
    if (kind === 'hatch' && o.walls) return drawField(p, b, k);
    if (kind === 'hatch' && o.colour) return w.rect(a - hw, a + hw, y, top, 0.025, new Color(o.colour));
    if (kind === 'door' && o.panes) {
      w.rect(a - hw - CASING, a + hw + CASING, y - 0.1, top + CASING, 0.04, o.colour ? new Color(o.colour) : trim);
      for (const f of glassFaces(b.id, k, o)) w.pane(a + f.x0, a + f.x1, y + f.y0, y + f.y1, f.out, f.glass!);
      return;
    }
    if (kind !== 'window' || o.round || isBay(o)) return draw(p, b, { trim }, k);
    w.rect(a - hw - 0.07, a + hw + 0.07, y - 0.09, top + 0.07, 0.04, trim);
    w.pane(a - hw, a + hw, y, top, 0.055, seed(0), true);
    for (let i = 1; i < n; i++) { const x = a - hw + (o.w * i) / n; w.rect(x - 0.04, x + 0.04, y, top, 0.07, trim); }
    if (o.bars) w.rect(a - hw, a + hw, y + o.h * 0.62, y + o.h * 0.62 + 0.05, 0.07, trim);
    if (o.awning) awning(w.m, w, a, o.w + 2 * AWNING.side, top + AWNING.up, new Color(o.awning), 0.8, 0.55, 0.16);
  });
}

/** What is said of the walls of a garage or shed that stands by itself: its `openings`, or else its door's colour (`garage`), and then as many doors
 *  as were seen in the middle of the wall `doorEdge`; one where there is no room for more. */
export function garageOpenings(m: MeshBuilder, b: GenBuilding, doorEdge: number): Placed[] {
  if (b.openings) return placeOpenings(m, b);
  const wall = b.garageDoor ? wallsOf(m, b).find((e) => e.i === doorEdge) : undefined;
  if (!wall) return [];
  const y = 0.02, h = Math.min(2.1, b.height - y - 0.15), wide = GATES[b.garageDoors ?? 1], doors = across(wide) < wall.L - 0.4 ? wide : [Math.min(GATES[1][0], wall.L - 0.4)];
  let a = (wall.L - across(doors)) / 2;
  return doors.map((w): Placed => { const p: Placed = { wall, a: a + w / 2, y, o: { at: a + w / 2, w, h, kind: 'garage', colour: b.garageDoor } }; a += w + PIER; return p; });
}

/** Draws them. */
export const addGarageOpenings = (m: MeshBuilder, b: GenBuilding, doorEdge: number, trim: Color) => garageOpenings(m, b, doorEdge).forEach((p, k) => draw(p, b, { trim: b.casingColour ? new Color(b.casingColour) : trim }, k));

/** How high over the floor the wall goes at `a`: to the roof of a low part (low-part.ts; an opening is in the part its middle, `mid`, is in), to the eaves, and up in a gable that stands on it. */
export function wallTopAt(e: Edge, a: number, b: GenBuilding, parts: readonly RoofPart[], mid = a): number {
  const [x, , z] = e.w.at(a, 0), low = b.flatEnd && lowOver(b, e, mid);
  if (low) return topAt(low, x, z);
  let up = 0;
  for (const p of parts) for (const [u, d, open] of [[p.u0, -1, p.open[0]], [p.u1, 1, p.open[1]]] as const) {
    const c = Math.cos(p.angle), s = Math.sin(p.angle), [pu, pv] = inPart(p, x, z);
    if (open && Math.abs(pu - u) < 0.4 && Math.abs(pv) < p.W && (e.w.n[0] * c + e.w.n[2] * s) * d > 0.9) up = Math.max(up, p.h * (1 - Math.abs(pv) / p.W));
  }
  return b.height + up;
}

/** The low part the wall is in at `a`. */
export const lowOver = (b: GenBuilding, e: Edge, a: number) => { const [x, , z] = e.w.at(a, 0); return lowIn(lowParts(b), x, z); };

/** Where a wall is a low part's, along it: the board along the house's eaves doesn't go on there. */
const lowOn = (b: GenBuilding, e: Edge) => stretches(lowParts(b), b.footprint[e.i]!, b.footprint[(e.i + 1) % b.footprint.length]!).flatMap((s) => (!s.low ? [] : [[s.a0, s.a1] as const]));

/** From where to where along a wall its gable is at least so high (m over the floor); null where none is. */
function gableRun(e: Edge, y: number, b: GenBuilding, parts: readonly RoofPart[]): readonly [number, number] | null {
  const on = Array.from({ length: Math.floor(e.L / 0.1) + 1 }, (_, i) => i * 0.1).filter((a) => wallTopAt(e, a, b, parts) > y);
  return on.length > 5 ? [on[0]!, on[on.length - 1]!] : null;
}

/** Battens up the walls and a board along the eaves, clear of what is in the wall. */
function addBattens(m: MeshBuilder, b: GenBuilding, placed: readonly Placed[], parts: readonly RoofPart[], style: number) {
  // (battens as the walls catch the light and throw a shadow: a shade off)
  const col = b.battens ? new Color(b.battens).multiplyScalar(b.battens === b.colour ? 0.86 : 1) : null, foot = Math.max(0.38, b.foot ?? 0), hw = 0.06;
  const said = b.band, bands = !said ? [] : typeof said === 'string' ? [{ col: new Color(said), y0: b.height - 0.3, y1: b.height - 0.05 }] : ('y' in said ? [said] : said).map((s) => ({ col: new Color(s.colour), y0: s.y + (b.foot ?? 0), y1: s.y + (b.foot ?? 0) + (s.h ?? 0.3) }));
  for (const e of wallsOf(m, b)) {
    if (e.L < 0.8) continue;
    const mine = placed.filter((p) => p.wall.i === e.i && p.deep === undefined), n = Math.max(1, Math.round(e.L / 1.05)), bays = Math.max(1, Math.floor(e.L / bayWidth(style) + 0.5)), bay = e.L / bays;
    // (where the shader draws the windows, one in the middle of each bay, between them)
    const at = b.openings && (mine.length || blindWalls(b, [e]).has(e.i)) || e.L < 1.5 ? Array.from({ length: n - 1 }, (_, i) => (e.L * (i + 1)) / n)
      : Array.from({ length: bays }, (_, i) => [i * bay + 0.45, (i + 1) * bay - 0.45]).flat();
    if (col) for (const a of at) {
      let y = foot;
      const top = wallTopAt(e, a, b, parts) - 0.12, cuts = mine.filter((p) => Math.abs(a - p.a) < p.o.w / 2 + CASING + hw).sort((p, q) => p.y - q.y);
      for (const c of cuts) { if (c.y - CASING - y > 0.1) e.w.rect(a - hw, a + hw, y, c.y - CASING, 0.022, col); y = Math.max(y, c.y + c.o.h + CASING); }
      if (top - y > 0.1) e.w.rect(a - hw, a + hw, y, top, 0.022, col);
    }
    for (const { col: band, y0, y1 } of bands) {
      // (over the eaves: where a gable stands on the wall, between its slopes)
      const high = y1 > b.height + 0.01 ? gableRun(e, y1, b, parts) : [0, e.L] as const;
      if (!high) continue;
      // (not over a door as high as the wall; it stands out from the wall, where the roof is lower: it ends under it)
      const cuts = mine.filter((p) => !(p.o.kind === 'hatch' && p.o.walls) && p.y - CASING < Math.max(y1, Math.min(b.height, y1 + 0.05)) && p.y + p.o.h + CASING > y0).map((p) => [p.a - p.o.w / 2 - CASING, p.a + p.o.w / 2 + CASING] as const).concat(b.flatEnd ? lowOn(b, e) : []).sort((p, q) => p[0] - q[0]);
      let a = high[0];
      for (const [c0, c1] of [...cuts, [high[1], high[1]] as const]) { const to = Math.min(c0, high[1]); if (to - a > 0.05) e.w.rect(a, to, y0, y1, 0.034, band); a = Math.max(a, c1); }
    }
  }
}

/** The walls whose windows the shader leaves out: those with openings said, an empty list too. */
export function blindWalls(b: GenBuilding, walls: readonly Edge[] = wallsOf(NOTHING, b)): Set<number> {
  if (!b.openings) return new Set();
  const named = namedWalls(b, wallsOf(NOTHING, b)), said = new Set([...(Object.keys(b.openings) as WallName[]).flatMap((k) => named[k]?.i ?? []), ...placeOpenings(NOTHING, b).map((p) => p.wall.i)]);
  return new Set(walls.filter((e) => said.has(e.i)).map((e) => e.i));
}

/** The railing before an open one, between its sides, with room to go in to the front door. */
function openRail(solid: MeshBuilder, p: Placed, main: Placed | undefined) {
  const { wall: { w }, a, y, o } = p, a0 = a - o.w / 2 + 0.05, a1 = a + o.w / 2 - 0.05, inside = main?.deep !== undefined && main.wall.i === p.wall.i && Math.abs(main.a - a) < o.w / 2;
  for (const [s, e] of inside ? [[a0, main.a - 0.6], [main.a + 0.6, a1]] as const : [[a0, a1]] as const) {
    if (e - s < 0.3) continue;
    barRail(w, s, e, y, 0.95, -0.08, new Color(o.rail), 0.16, e - s);
    for (const out of [-0.04, -0.12]) w.rect(s, e, y, y + 0.95, out, STEP, undefined, solid);
  }
}

/** Draws a house's openings, battens and band. `solid` gets the steps at its other doors. */
export function addSeenWalls(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, { trim }: HouseLook, parts: readonly RoofPart[] | null, style: number) {
  if (!b.openings && !b.battens && !b.band) return;
  const placed = placeOpenings(m, b), main = mainDoor(b, placed), look = { trim: b.casingColour ? new Color(b.casingColour) : trim };
  placed.forEach((p, k) => {
    draw(p, b, look, k, style, parts ?? []);
    if (p.o.rail) openRail(solid, p, main);
    if (isBay(p.o)) { const { a0, a1, y0, y1 } = bayBox(p, b.foot ?? 0); p.wall.w.block(a0, a1, y0, y1, 0, p.o.out!, STEP, solid); }
    // (a step before each further door; one as high up as a balcony's has none)
    if (p.o.kind === 'door' && p !== main && p.deep === undefined && p.y - (b.foot ?? 0) < BALCONY) for (const t of new Set([m, solid])) p.wall.w.block(p.a - p.o.w / 2 - 0.15, p.a + p.o.w / 2 + 0.15, (b.foot ?? 0) - 0.4, p.y, 0, 0.5, STEP, t);
  });
  addBattens(m, b, placed, parts ?? [], style);
}
