// The front doors of the homes and the stairwell doors of the flats, for whoever opens them (the client's townsfolk/homeDoors.ts): where each is, how
// large, at which side its handle is, and what its leaves are made of: the very pieces the building has it drawn with, for the same material, so that
// an open door looks as the shut one does, its lit glass in the evening too. Pure.
import { Color } from 'three';
import { FacadeStyle, buildingSeed } from './facade.ts';
import { STAIR_FRAME, STAIR_GLASS, stairDoors } from './block-details.ts';
import { frontDoor, type HouseSite } from './house-details.ts';
import { isHouse } from './house-look.ts';
import { buildingFacade, coloursOf, type BuildingOptions, type WallFacade } from './massing.ts';
import { MeshBuilder, type FacadeVertex, type V3 } from './mesh-builder.ts';
import { DOOR_PALETTE, doorHand, doorPaint, nearest, plainStyle } from './seen-facade.ts';
import { DOOR_PLAIN, doorFaces, glassFaces, mainDoor, placeOpenings, type DoorFace } from './seen-walls.ts';
import type { GenBuilding } from './types.ts';

type RGB = [number, number, number];
/** A flat piece of a leaf: from the door's middle to the right as seen from outside, up from its sill, out from the leaf (m). `glass`: a pane, by its number,
 *  `flip`: its picture runs the other way. `wall`: a piece of the wall as the shader draws it: u = wall[0] + wall[1] · x, v = wall[2] + y, and the rest
 *  of its facade data. */
export type Face = { x0: number; x1: number; y0: number; y1: number; out: number; c: RGB; glass?: number; flip?: boolean; wall?: number[] };
/** A door: the middle of its threshold on the wall, the way out, its size (m), its leaves' edges' colour; `leaves`: one, or two that part in the middle;
 *  `right`: its handle is to the right as seen from outside; `out`: so far out from the wall what is drawn of it reaches. */
export type HomeDoor = { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number; edge: RGB; leaves: 1 | 2; right: boolean; out: number; faces: Face[] };

const NOTHING = new MeshBuilder();
const rgb = (c: Color): RGB => [c.r, c.g, c.b];
/** Those pieces, `up` higher; `t`: 1 where going along the wall is to the right as seen from outside, else -1. */
const turned = (faces: readonly DoorFace[], t: number, up = 0): Face[] => faces.map((f) => ({ x0: t > 0 ? f.x0 : -f.x1, x1: t > 0 ? f.x1 : -f.x0, y0: f.y0 + up, y1: f.y1 + up, out: f.out, c: rgb(f.c), ...(f.glass !== undefined && { glass: f.glass, ...(t < 0 && { flip: true }) }) }));

/** The door the shader draws in wall `i` of `b`, `u` along it, `w` wide, from `v` to `v` + `h`: a piece of that wall. */
function drawn(b: GenBuilding, f: WallFacade, i: number, u: number, t: number, w: number, v: number, h: number, wall: Color): Face {
  const [p, q] = [b.footprint[i]!, b.footprint[(i + 1) % b.footprint.length]!], len = Math.hypot(q[0] - p[0], q[1] - p[1]), own = f.sides?.get(i), up = f.lift?.get(i) ?? 0;
  // (as addWalls has it; a level's height below nothing says that it is a leaf)
  return { x0: -w / 2, x1: w / 2, y0: 0, y1: h, out: 0, c: rgb(own?.colour ?? wall), wall: [u, t, v, len, len * (f.doorAt ?? 0.5), own?.style ?? f.style, -f.levelHeight * (1 - up / f.wallTop), f.wallTop - up, f.seed] };
}

/** Those of `b`; none of one in a recess (its door is not in the wall). */
export function homeDoors(b: GenBuilding, opts: BuildingOptions, site: HouseSite): HomeDoor[] {
  const f = buildingFacade(b, opts);
  if (!f) return [];
  /** Whether going along wall `i` is to the right, as seen from outside with the way out (nx, nz). */
  const along = (i: number, nx: number, nz: number) => { const [p, q] = [b.footprint[i]!, b.footprint[(i + 1) % b.footprint.length]!]; return (q[0] - p[0]) * nz - (q[1] - p[1]) * nx > 0 ? 1 : -1; };
  if (plainStyle(f.style) === FacadeStyle.Apartments) {
    const placed = b.openings ? placeOpenings(NOTHING, b) : [];
    return stairDoors(b, f, site).map(({ x, z, nx, nz, y, edge, a, main, seen }): HomeDoor => {
      const at = { x, z, nx, nz, right: true }, t = along(edge, nx, nz);
      if (seen) {
        const k = placed.findIndex((p) => p.o.kind === 'door' && p.wall.i === edge && p.a === a), o = placed[k]!.o, c = new Color(o.colour ?? DOOR_PLAIN), frame = o.colour ? c : new Color(b.trimColour ?? '#c9cbca');
        if (!o.panes) return { ...at, y: b.base + y, w: o.w, h: o.h, edge: rgb(c), leaves: 1, right: t > 0, out: 0.1, faces: turned(doorFaces(o, c), t) };
        return { ...at, y: b.base + y, w: o.w, h: o.h, edge: rgb(frame), leaves: o.panes > 1 ? 2 : 1, right: t > 0, out: 0.06, faces: [{ x0: -o.w / 2, x1: o.w / 2, y0: 0, y1: o.h, out: 0.04, c: rgb(frame) }, ...turned(glassFaces(b.id, k, o), t)] };
      }
      if (main) return { ...at, y: b.base, w: 1.5, h: Math.min(2.3, f.wallTop - 0.2), edge: [0.06, 0.035, 0.02], leaves: 2, out: 0.01, faces: [drawn(b, f, edge, a, t, 1.5, 0, Math.min(2.3, f.wallTop - 0.2), coloursOf(b).wall)] };
      return { ...at, y: b.base, w: 1.8, h: 2.4, edge: rgb(STAIR_FRAME), leaves: 2, out: 0.075, faces: [{ x0: -0.9, x1: 0.9, y0: 0.02, y1: 2.4, out: 0.06, c: rgb(STAIR_FRAME) }, ...turned(STAIR_GLASS, t)] };
    });
  }
  const d = isHouse(b) && !f.recessed ? frontDoor(b, f) : null;
  if (!d) return [];
  const i = f.doorEdge!, t = along(i, d.nx, d.nz), at = { x: d.x, z: d.z, nx: d.nx, nz: d.nz, leaves: 1 as const };
  const seen = b.openings && mainDoor(b, placeOpenings(NOTHING, b));
  if (seen) {
    const c = new Color(seen.o.colour ?? DOOR_PLAIN);
    return [{ ...at, y: b.base + seen.y, w: seen.o.w, h: seen.o.h, edge: rgb(c), right: t > 0, out: 0.095, faces: turned(doorFaces(seen.o, c), t) }];
  }
  const seed = buildingSeed(b.rowShed ?? b.id), said = nearest(DOOR_PALETTE, b.doorColour), h = Math.min(2.1, f.wallTop - 0.5), p = b.footprint[i]!;
  return [{ ...at, y: b.base + 0.3 + (f.lift?.get(i) ?? 0), w: 1, h, edge: said ? rgb(new Color(DOOR_PALETTE[said - 1])) : [...doorPaint(seed)], right: t * doorHand(seed) > 0, out: 0.01, faces: [drawn(b, f, i, Math.hypot(d.x - p[0], d.z - p[1]), t, 1, 0.3, h, coloursOf(b).wall)] }];
}

/** How thick a leaf is, and how far over the landing it hangs: clear of a mat (m). */
export const LEAF = 0.035, OVER = 0.02;
/** The leaf of `d` that hangs at its right side (`side` 1) or its left (-1), its hinge at the origin, shut: x to the right, y up, z out. Both its faces are the shut door's. */
export function leafOf(d: HomeDoor, side: 1 | -1): MeshBuilder {
  const m = new MeshBuilder(), w = d.w / 2, [lo, hi] = d.leaves === 1 ? [-w, w] : side > 0 ? [0, w] : [-w, 0], hinge = side * w, least = Math.min(...d.faces.map((f) => f.out)), c = new Color();
  for (const f of d.faces) {
    const x0 = Math.max(lo, f.x0), x1 = Math.min(hi, f.x1);
    const y0 = Math.max(OVER, f.y0);
    if (x1 - x0 < 1e-3) continue;
    c.setRGB(...f.c);
    const fv = (x: number, y: number): FacadeVertex | undefined => {
      if (f.glass !== undefined) { const u = (x - f.x0) / (f.x1 - f.x0); return [f.flip ? 1 - u : u, (y - f.y0) / (f.y1 - f.y0), 0, 0, FacadeStyle.Glass, 0, 0, f.glass]; }
      return f.wall && [f.wall[0]! + f.wall[1]! * x, f.wall[2]! + y, f.wall[3]!, f.wall[4]!, f.wall[5]!, f.wall[6]!, f.wall[7]!, f.wall[8]!];
    };
    for (const s of [1, -1]) {
      const z = s > 0 ? LEAF + f.out - least : least - f.out, P = (x: number, y: number): V3 => [x - hinge, y, z];
      m.quad(P(x0, y0), P(x1, y0), P(x1, f.y1), P(x0, f.y1), c, [0, 0, s], fv(x0, y0), fv(x1, y0), fv(x1, f.y1), fv(x0, f.y1));
    }
  }
  // (the edge one sees as it stands open)
  const x = -side * d.w / (d.leaves === 1 ? 1 : 2);
  m.quad([x, OVER, 0], [x, OVER, LEAF], [x, d.h, LEAF], [x, d.h, 0], c.setRGB(...d.edge), [-side, 0, 0]);
  return m;
}
