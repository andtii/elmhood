// What ends the roof of a garage or a shed that stands by itself: round a flat one an edge that stands out over the walls, along the eaves of a pitched one a
// gutter with its downpipe, and in its gables a vent; and before a door that lies
// over the ground a ramp, or steps to a shed's. Which have a gutter follows from the building's id: a guess. In the buildings' own mesh, a few triangles each.
import { Color } from 'three';
import { ramp, wallsOf } from './block-details.ts';
import { FacadeStyle, walled } from './facade.ts';
import { LocalFrame } from './hand.ts';
import { frontDoor } from './house-details.ts';
import { chance } from './house-look.ts';
import { buildingFacade, type BuildingOptions, type WallFacade } from './massing.ts';
import type { MeshBuilder } from './mesh-builder.ts';
import { downpipe } from './parts/downpipe.ts';
import { eaveGutter } from './parts/gutter.ts';
import { steps } from './parts/steps.ts';
import { plainStyle } from './seen-facade.ts';
import { garageOpenings } from './seen-walls.ts';
import type { GenBuilding } from './types.ts';
import { OVER_SMALL } from './wings.ts';

const WHITE = new Color(0.8, 0.78, 0.72), FELT = new Color('#2c2f31'), ZINC = new Color('#8f9497'), SLOT = new Color('#24272a');
/** A flat roof's edge: so far out over the wall, from so far under the wall's top to so far over it, and in over the roof (m). */
const EDGE = { out: 0.16, down: 0.1, up: 0.07, in: 0.2 };
/** So many garages have gutters, and so many sheds as large as this (m²). */
const GUTTERS = { garage: 0.85, shed: 0.45, from: 9 };

/** The edge of a flat roof: a board out over every wall nothing stands against, its underside, and sheet metal over it. */
function flatEdge(m: MeshBuilder, b: GenBuilding, against?: BuildingOptions['against']) {
  const walls = wallsOf(m, b), trim = b.trimColour ? new Color(b.trimColour) : WHITE, y0 = b.height - EDGE.down, y1 = b.height + EDGE.up;
  // (three places along it: a neighbour may stand against a part of it alone)
  const open = walls.map(({ w, L }) => !against || [0.15, 0.5, 0.85].every((t) => { const [x, , z] = w.at(L * t, 0, 0.3); return !against(x, z); }));
  /** how far the edge goes on past the wall's end, where it meets that of wall `j`: out round a corner, back in one that goes in; not at all where that wall has none */
  const past = (i: number, j: number, s: number) => { if (!open[j]) return 0; const a = walls[i]!.w, n = walls[j]!.w.n, dir = a.f.N(s * a.tu, s * a.tv, 0), turn = dir[0] * n[0] + dir[2] * n[2], same = a.n[0] * n[0] + a.n[2] * n[2]; return (EDGE.out * turn) / Math.max(0.75, 1 + same); };
  walls.forEach(({ w, L }, i) => {
    if (!open[i] || L < 0.3) return;
    const a0 = -past(i, (i + walls.length - 1) % walls.length, -1), a1 = L + past(i, (i + 1) % walls.length, 1), o = EDGE.out;
    w.rect(a0, a1, y0, y1, o, trim);
    m.quad(w.at(0, y0, 0), w.at(L, y0, 0), w.at(a1, y0, o), w.at(a0, y0, o), trim.clone().multiplyScalar(0.7), [0, -1, 0]);
    m.quad(w.at(a0, y1, o), w.at(a1, y1, o), w.at(L, b.height + 0.01, -EDGE.in), w.at(0, b.height + 0.01, -EDGE.in), FELT, [0, 1, 0]);
  });
}

/** A vent in a gable `up` high over the walls' tops, on the wall's plane at `u`. */
function vent(m: MeshBuilder, f: LocalFrame, u: number, d: number, up: number, colour: Color) {
  const y = up * 0.42, on = (v: number, y0: number, y1: number, o: number, c: Color) => { const q = u + d * o; m.quad(f.P(q, -v, y0), f.P(q, v, y0), f.P(q, v, y1), f.P(q, -v, y1), c, f.N(d, 0, 0)); };
  on(0.17, y - 0.11, y + 0.11, 0.02, colour);
  for (const k of [-1, 0, 1]) on(0.13, y + k * 0.06 - 0.016, y + k * 0.06 + 0.016, 0.026, SLOT);
}

/** A door lies so far over the ground (m) that a car or a foot needs help up, and so far that it takes more than this; a ramp's rise for each metre, and its longest; half a made-up door's width. */
const LIFT = { from: 0.12, gate: 1.15, door: 0.8 }, SLOPE = 0.33, LONGEST = 3.5, HALF = { gate: 1.25, door: 0.45 }, STEP = new Color('#a09e98');

/** What leads up to the doors of a garage or a shed `b`: on which wall, its middle along it, half its width, how far under the floor its foot is, and how far out that. Null where the
 *  door lies at the ground, or too high over it. (The plan of the gardens parks its car clear of it.) */
export function doorRamp(b: GenBuilding, f: WallFacade, opts: BuildingOptions, m: MeshBuilder) {
  const gate = plainStyle(f.style) === FacadeStyle.Garage, seen = garageOpenings(m, b, f.doorEdge ?? -1).filter((p) => (p.o.kind === 'garage' || p.o.kind === 'gate' || p.o.kind === 'door') && Math.abs(p.y) < 0.1);
  if (!walled(b) || !opts.groundAt || b.openings && !seen.length) return null;
  const made = frontDoor(b, f), e = seen[0]?.wall ?? wallsOf(m, b).find((q) => q.i === f.doorEdge), mine = seen.filter((p) => p.wall.i === e?.i);
  if (!e || !mine.length && !made) return null;
  const [x0, , z0] = e.w.at(0, 0), [x1, , z1] = e.w.at(1, 0), a = made ? (made.x - x0) * (x1 - x0) + (made.z - z0) * (z1 - z0) : 0, half = gate ? HALF.gate : HALF.door;
  const lo = mine.length ? Math.min(...mine.map((p) => p.a - p.o.w / 2)) : a - half, hi = mine.length ? Math.max(...mine.map((p) => p.a + p.o.w / 2)) : a + half, mid = (lo + hi) / 2;
  const under = (out: number) => { const [x, , z] = e.w.at(mid, 0, out); return opts.groundAt!(x, z) - b.base; }, way = (g: number) => (gate ? Math.min(LONGEST, 0.3 - g / SLOPE) : 0.33 * Math.max(1, Math.round(-g / 0.16)));
  // (the ground may fall on under it: as far down as its foot comes)
  const g = under(way(under(0.6))), out = way(g), [x, , z] = e.w.at(mid, 0, out);
  return g > -LIFT.from || g < -(gate ? LIFT.gate : LIFT.door) || opts.against?.(x, z) || opts.taken?.(x, z) ? null : { e, a: mid, half: Math.min((hi - lo) / 2 + 0.12, mid - 0.02, e.L - mid - 0.02), g, out, gate };
}

/** Draws what ends the roof of `b` in `m`, if it is a garage or a shed, and what leads up to its door, in `solid` too. */
export function outhouseDetails(m: MeshBuilder, b: GenBuilding, opts: BuildingOptions, solid = m) {
  const f = buildingFacade(b, opts), style = f && plainStyle(f.style);
  if (style !== FacadeStyle.Garage && style !== FacadeStyle.Shed || b.kind === 'barn' || !walled(b)) return;
  const up = doorRamp(b, f!, opts, m);
  if (up?.gate) ramp(up.e.w, up.a, up.half, up.g, solid, up.out);
  else if (up) for (const s of new Set([m, solid])) steps(up.e.w, up.a - up.half, up.a + up.half, up.g, 0.02, STEP, 0.33, 0.16, 0, 0.3, s);
  if (b.roof.shape === 'flat' || b.roof.height <= 0) { if (!b.flatEnd) flatEdge(m, b, opts.against); return; }
  // (one pitched roof over the whole of it: those with wings keep theirs plain)
  if (b.roof.shape !== 'gabled' || b.rect < 0.96 || b.flatEnd || b.rowBody) return;
  const { cx, cz, angle, len, wid } = b.obb, r = new LocalFrame(cx, cz, angle, b.base + b.height), trim = b.trimColour ? new Color(b.trimColour) : WHITE, id = b.rowShed ?? b.id;
  const free = (x: number, z: number) => !opts.against?.(x, z);
  for (const d of [-1, 1]) { const [x, , z] = r.P(d * (len / 2 + 0.3), 0, 0); if (b.roof.height > 0.65 && free(x, z)) vent(m, r, (d * len) / 2, d, b.roof.height, trim); }
  if (chance(id, 'gutter') >= (style === FacadeStyle.Garage ? GUTTERS.garage : b.area < GUTTERS.from ? 0 : GUTTERS.shed)) return;
  const colour = [trim, ZINC, FELT][Math.floor(chance(id, 'gutter colour') * 3)]!, over = OVER_SMALL, door = frontDoor(b, f!);
  for (const s of [-1, 1]) {
    const [x, , z] = r.P(0, s * (wid / 2 + 0.4), 0);
    if (!free(x, z)) continue;
    eaveGutter(m, r, -len / 2 - 0.2, len / 2 + 0.2, s, wid / 2 + over, (-over * b.roof.height) / (wid / 2), colour);
    const [nx, , nz] = r.N(0, s, 0), e = wallsOf(m, b).filter((q) => q.w.n[0] * nx + q.w.n[2] * nz > 0.95).sort((p, q) => q.L - p.L)[0];
    // (on the corner board, at the end away from the door: white beside white it looks like a second board)
    if (e && e.L > 1.5) { const off = (a: number) => { const [ax, , az] = e.w.at(a, 0); return door ? Math.hypot(ax - door.x, az - door.z) : a; }, a = off(0) > off(e.L) ? 0.07 : e.L - 0.07, [px, , pz] = e.w.at(a, 0, 1); downpipe(e.w, a, Math.min(0, (opts.groundAt?.(px, pz) ?? b.base) - b.base) + 0.05, b.height - 0.05, colour); }
  }
}
