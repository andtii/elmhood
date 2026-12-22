// The walls of a house as they were seen, opening by opening (looks.ts `openings`): each window, door and garage door where it
// is and as big as it is, instead of the row of windows the building shader makes up. And what lies on such walls: battens, a
// band at the eaves (`battens`, `band`). All in the house's own mesh, a few triangles each. Pure, tested.
import { Color } from 'three';
import type { MeshBuilder } from './mesh-builder.ts';
import type { GenBuilding } from './types.ts';
import type { RoofPart } from './wings.ts';
import type { HouseLook } from './house-look.ts';
import { wallsOf } from './block-details.ts';
import { GATES, PIER, across, rightAtEnd } from './villa-parts.ts';
import { chance } from './house-look.ts';
import { bayWidth } from './facade.ts';
import { awning } from './parts/awning.ts';

/** Which wall, as seen from the street: the one farthest out of those that look that way, or (`2`) the next one, set back. */
export type WallName = 'front' | 'front2' | 'left' | 'left2' | 'right' | 'right2' | 'back' | 'back2';

/** An opening in a wall. Heights are over the ground in front of the house. */
export type Opening = {
  /** its middle, in metres from the wall's left corner as seen from outside; below 0: from its right one */
  at: number;
  /** width and height (m) */
  w: number; h: number;
  /** its lower edge (m): a window's sill (0.95 left out), a door's step (the plinth's top left out), a garage's floor (the ground) */
  y?: number;
  /** window (left out); a door; a garage door with a ribbed leaf, or `gate`: two leaves of boards; a hatch or shutter of boards */
  kind?: 'window' | 'door' | 'garage' | 'gate' | 'hatch';
  /** the leaf's colour, '#rrggbb' (the walls' own for a hatch) */
  colour?: string;
  /** panes beside each other in a window (1), or small ones at the top of a door (none) */
  panes?: number;
  /** a bar across a window too */
  bars?: boolean;
  /** an awning over it, in this colour */
  awning?: string;
  /** of several doors, the one that is the front door (else the first in the wall set back, or in the front) */
  main?: boolean;
};
export type Openings = Partial<Record<WallName, readonly Opening[]>>;

type Edge = ReturnType<typeof wallsOf>[number];
/** An opening on its wall: `a` along the wall's own direction, `y` over the floor. */
export type Placed = { wall: Edge; a: number; y: number; o: Opening };

const SIDES = { front: 0, left: 90, back: 180, right: 270 } as const;

/** The walls a house's names mean. */
export function namedWalls(b: GenBuilding, walls: readonly Edge[]): Partial<Record<WallName, Edge>> {
  const out: Partial<Record<WallName, Edge>> = {};
  for (const [side, turn] of Object.entries(SIDES) as [keyof typeof SIDES, number][]) {
    const t = (((b.front ?? 0) + turn) * Math.PI) / 180, x = Math.sin(t), z = -Math.cos(t);
    const far = (e: Edge) => { const [px, , pz] = e.w.at(0, 0); return px * x + pz * z; };
    const facing = walls.filter((e) => e.L > 1.5 && e.w.n[0] * x + e.w.n[2] * z > 0.8).sort((p, q) => far(q) - far(p) || q.L - p.L);
    // (a jog of a hand's breadth is no other wall)
    const next = facing.find((e) => far(facing[0]!) - far(e) > 0.6);
    // (nor is a short piece of it that stands a little farther out: the wall is its longest piece)
    if (facing[0]) out[side] = facing.filter((e) => far(facing[0]!) - far(e) < 0.4).reduce((p, q) => (q.L > p.L + 0.01 ? q : p));
    if (next) out[`${side}2`] = next;
  }
  return out;
}

/** Where a house's openings are; none for one nobody has said them of. */
export function placeOpenings(m: MeshBuilder, b: GenBuilding): Placed[] {
  if (!b.openings) return [];
  const named = namedWalls(b, wallsOf(m, b)), foot = b.foot ?? 0;
  return (Object.entries(b.openings) as [WallName, readonly Opening[]][]).flatMap(([name, list]) => {
    const wall = named[name];
    if (!wall) return [];
    return list.map((o): Placed => {
      const left = o.at < 0 ? wall.L + o.at : o.at, y = o.y ?? (o.kind === 'door' ? b.plinthSeen ?? 0.2 : o.kind === 'garage' || o.kind === 'gate' ? 0.02 : 0.95);
      return { wall, a: rightAtEnd(wall.w) ? left : wall.L - left, y: foot + y, o };
    });
  });
}

/** The front door among them. */
export function mainDoor(b: GenBuilding, placed: readonly Placed[]): Placed | undefined {
  const doors = placed.filter((p) => p.o.kind === 'door');
  if (doors.length < 2) return doors[0];
  const named = namedWalls(b, wallsOf(null as unknown as MeshBuilder, b));
  return doors.find((p) => p.o.main) ?? doors.find((p) => p.wall.i === named.front2?.i) ?? doors.find((p) => p.wall.i === named.front?.i) ?? doors[0];
}

/** The garage door the drive leads to: the widest. */
export const mainGate = (placed: readonly Placed[]): Placed | undefined =>
  placed.filter((p) => p.o.kind === 'garage' || p.o.kind === 'gate').sort((p, q) => q.o.w - p.o.w)[0];

const CASING = 0.1, STEP = new Color('#a3a19b'), PANE = new Color('#d9d8d2');

function draw(p: Placed, b: GenBuilding, look: Pick<HouseLook, 'trim'>, k: number) {
  const { a, y, o, wall: { w } } = p, kind = o.kind ?? 'window', hw = o.w / 2, top = y + o.h, col = new Color(o.colour ?? (kind === 'hatch' ? b.colour ?? '#888' : '#4a4038')), line = col.clone().multiplyScalar(0.72);
  if (kind === 'hatch') {
    w.block(a - hw, a + hw, y, top, 0, 0.05, col);
    for (const [x0, x1, y0, y1] of [[a - hw, a + hw, y, y + 0.05], [a - hw, a + hw, top - 0.05, top], [a - hw, a - hw + 0.05, y, top], [a + hw - 0.05, a + hw, y, top]] as const) w.rect(x0, x1, y0, y1, 0.07, line);
  } else {
    w.block(a - hw - CASING, a + hw + CASING, kind === 'window' ? y - CASING : y, top + CASING, 0, 0.045, look.trim);
    if (kind === 'window') {
      const n = o.panes ?? 1, seed = chance(b.id, `op${k}`);
      w.pane(a - hw, a + hw, y, top, 0.066, seed);
      for (let i = 1; i < n; i++) { const x = a - hw + (o.w * i) / n; w.rect(x - 0.045, x + 0.045, y, top, 0.09, look.trim); }
      if (o.bars) w.rect(a - hw, a + hw, y + o.h * 0.62, y + o.h * 0.62 + 0.05, 0.09, look.trim);
      w.block(a - hw - CASING - 0.02, a + hw + CASING + 0.02, y - CASING - 0.03, y - CASING + 0.02, 0, 0.08, look.trim);
    } else {
      w.rect(a - hw, a + hw, y, top, 0.068, col);
      if (kind === 'garage') for (let q = 0.5; q < o.h - 0.2; q += 0.5) w.rect(a - hw, a + hw, y + q, y + q + 0.03, 0.09, line);
      else if (kind === 'gate') for (const x of [-0.5, 0, 0.5]) w.rect(a + x * o.w - (x > 0 ? 0.05 : x < 0 ? 0 : 0.015), a + x * o.w + (x > 0 ? 0 : x < 0 ? 0.05 : 0.015), y, top, 0.09, line);
      else {
        for (const [y0, y1] of [[0.15, 0.95], [1.05, o.panes ? 1.5 : o.h - 0.15]] as const) w.rect(a - hw + 0.14, a + hw - 0.14, y + y0, y + y1, 0.09, line);
        for (let i = 0, n = o.panes ?? 0; i < n; i++) { const pw = (o.w - 0.28) / n, x = a - hw + 0.14 + pw * i; w.pane(x + 0.02, x + pw - 0.02, y + 1.6, top - 0.15, 0.09, 0.3 + 0.1 * i); }
        w.rect(a + hw - 0.11, a + hw - 0.06, y + 1, y + 1.12, 0.09, PANE);
      }
    }
  }
  if (o.awning) awning(w.m, w, a, o.w + 0.3, top + 0.12, new Color(o.awning), 0.8, 0.55, 0.16);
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
export const addGarageOpenings = (m: MeshBuilder, b: GenBuilding, doorEdge: number, trim: Color) => garageOpenings(m, b, doorEdge).forEach((p, k) => draw(p, b, { trim }, k));

/** How high over the floor the wall goes at `a`: to the eaves, and up in a gable that stands on it. */
export function wallTopAt(e: Edge, a: number, b: GenBuilding, parts: readonly RoofPart[]): number {
  const [x, , z] = e.w.at(a, 0);
  let up = 0;
  for (const p of parts) for (const [u, d, open] of [[p.u0, -1, p.open[0]], [p.u1, 1, p.open[1]]] as const) {
    const c = Math.cos(p.angle), s = Math.sin(p.angle), pu = (x - p.cx) * c + (z - p.cz) * s, pv = -(x - p.cx) * s + (z - p.cz) * c;
    if (open && Math.abs(pu - u) < 0.4 && Math.abs(pv) < p.W && (e.w.n[0] * c + e.w.n[2] * s) * d > 0.9) up = Math.max(up, p.h * (1 - Math.abs(pv) / p.W));
  }
  return b.height + up;
}

/** Battens up the walls and a board along the eaves, clear of what is in the wall. */
function addBattens(m: MeshBuilder, b: GenBuilding, placed: readonly Placed[], parts: readonly RoofPart[], style: number) {
  // (battens as the walls catch the light and throw a shadow: a shade off)
  const col = b.battens ? new Color(b.battens).multiplyScalar(b.battens === b.colour ? 0.86 : 1) : null, band = b.band ? new Color(b.band) : null, foot = Math.max(0.38, b.foot ?? 0), hw = 0.06;
  for (const e of wallsOf(m, b)) {
    if (e.L < 0.8) continue;
    const mine = placed.filter((p) => p.wall.i === e.i), n = Math.max(1, Math.round(e.L / 1.05)), bays = Math.max(1, Math.floor(e.L / bayWidth(style) + 0.5)), bay = e.L / bays;
    // (where the shader draws the windows, one in the middle of each bay, between them)
    const at = b.openings && (mine.length || blindWalls(b, [e]).has(e.i)) || e.L < 1.5 ? Array.from({ length: n - 1 }, (_, i) => (e.L * (i + 1)) / n)
      : Array.from({ length: bays }, (_, i) => [i * bay + 0.45, (i + 1) * bay - 0.45]).flat();
    if (col) for (const a of at) {
      let y = foot;
      const top = wallTopAt(e, a, b, parts) - 0.12, cuts = mine.filter((p) => Math.abs(a - p.a) < p.o.w / 2 + CASING + hw).sort((p, q) => p.y - q.y);
      for (const c of cuts) { if (c.y - CASING - y > 0.1) e.w.rect(a - hw, a + hw, y, c.y - CASING, 0.022, col); y = Math.max(y, c.y + c.o.h + CASING); }
      if (top - y > 0.1) e.w.rect(a - hw, a + hw, y, top, 0.022, col);
    }
    if (band) {
      // (not over a door as high as the wall)
      const y0 = b.height - 0.3, cuts = mine.filter((p) => p.y - CASING < b.height && p.y + p.o.h + CASING > y0).map((p) => [p.a - p.o.w / 2 - CASING, p.a + p.o.w / 2 + CASING] as const).sort((p, q) => p[0] - q[0]);
      let a = 0;
      for (const [c0, c1] of [...cuts, [e.L, e.L] as const]) { if (c0 - a > 0.05) e.w.rect(a, c0, y0, b.height + 0.02, 0.034, band); a = Math.max(a, c1); }
    }
  }
}

/** The walls whose windows the shader leaves out: those with openings said, an empty list too. */
export function blindWalls(b: GenBuilding, walls: readonly Edge[] = wallsOf(null as unknown as MeshBuilder, b)): Set<number> {
  if (!b.openings) return new Set();
  const named = namedWalls(b, wallsOf(null as unknown as MeshBuilder, b)), said = new Set((Object.keys(b.openings) as WallName[]).flatMap((k) => named[k]?.i ?? []));
  return new Set(walls.filter((e) => said.has(e.i)).map((e) => e.i));
}

/** Draws a house's openings, battens and band. `solid` gets the steps at its other doors. */
export function addSeenWalls(m: MeshBuilder, solid: MeshBuilder, b: GenBuilding, look: HouseLook, parts: readonly RoofPart[] | null, style: number) {
  if (!b.openings && !b.battens && !b.band) return;
  const placed = placeOpenings(m, b), main = mainDoor(b, placed);
  placed.forEach((p, k) => {
    draw(p, b, look, k);
    if (p.o.kind === 'door' && p !== main) for (const t of new Set([m, solid])) p.wall.w.block(p.a - p.o.w / 2 - 0.15, p.a + p.o.w / 2 + 0.15, (b.foot ?? 0) - 0.4, p.y, 0, 0.5, STEP, t);
  });
  addBattens(m, b, placed, parts ?? [], style);
}
