// Helpers for hand-detailed buildings (town/tiles/<id>/buildings/<osmId>/building.tsx).
//
// Everything is built in a building's local frame (LocalFrame): u along the long axis of the
// footprint's oriented box, v across it, y above the building base. Walls (Wall) are planes in
// that frame with their own coordinate a (metres along the wall) and y; they add boards,
// windows, doors and trim as real geometry. Roofs: gableRoof (ridge along a frame's first axis)
// and dormer (a gable dormer standing on a gableRoof). Wall surfaces (boards, plain, gable) are
// emitted by Wall.done() with the openings of its windows and doors cut out.
//
// All geometry goes into MeshBuilders: draw `body` with createBuildingMaterial() so wooden
// walls (FacadeStyle.Boards) get board-and-batten shading and window panes (FacadeStyle.Glass)
// get an interior and sky reflections; plain parts keep their vertex colour.
import { Color, DataUtils } from 'three';
import { MeshBuilder, type FacadeVertex, type V3 } from './mesh-builder.ts';
import { FacadeStyle } from './facade.ts';
import type { GenBuilding } from './types.ts';
import { LOW, PANE, recordDoor, recordPane, recordWindow } from './doors.ts';
import { covering, roofCover } from './parts/roof-cover.ts';

/** A 2D frame on the ground: P(u, v, y) -> world, origin (cx, cz) rotated by `angle`. */
export class LocalFrame {
  readonly c: number;
  readonly s: number;
  readonly cx: number; readonly cz: number; readonly angle: number; readonly base: number;
  // (fields written out, here and in Wall: node reads this file as it is, for tools/scripts)
  constructor(cx: number, cz: number, angle: number, base: number) {
    this.cx = cx; this.cz = cz; this.angle = angle; this.base = base;
    this.c = Math.cos(angle);
    this.s = Math.sin(angle);
  }
  /** Frame of a generated building's oriented box: u along `len`, v along `wid`, y above `base`. */
  static of(g: GenBuilding) {
    return new LocalFrame(g.obb.cx, g.obb.cz, g.obb.angle, g.base);
  }
  P = (u: number, v: number, y: number): V3 => [this.cx + u * this.c - v * this.s, this.base + y, this.cz + u * this.s + v * this.c];
  /** A direction (no translation). */
  N = (u: number, v: number, y: number): V3 => [u * this.c - v * this.s, y, u * this.s + v * this.c];
  /** A frame at (u, v) of this one, turned by `turn` radians (Math.PI / 2: first axis along v). */
  sub(u: number, v: number, turn: number) {
    const [x, , z] = this.P(u, v, 0);
    return new LocalFrame(x, z, this.angle + turn, this.base);
  }
}

/** Which of a box's lying faces are left out, and its top's own colour. */
export type BoxFaces = { top?: boolean | Color; under?: boolean };

/** An axis-aligned box in a frame: all six faces, or without its top or its underside (`o`). */
export function frameBox(m: MeshBuilder, f: Pick<LocalFrame, 'P' | 'N'>, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, col: Color, o: BoxFaces = {}) {
  const p = f.P, n = f.N, top = o.top ?? true;
  if (top) m.quad(p(u0, v0, y1), p(u1, v0, y1), p(u1, v1, y1), p(u0, v1, y1), top === true ? col : top, n(0, 0, 1));
  if (o.under ?? true) m.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v1, y0), p(u0, v1, y0), col, n(0, 0, -1));
  m.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v0, y1), p(u0, v0, y1), col, n(0, -1, 0));
  m.quad(p(u0, v1, y0), p(u1, v1, y0), p(u1, v1, y1), p(u0, v1, y1), col, n(0, 1, 0));
  m.quad(p(u0, v0, y0), p(u0, v1, y0), p(u0, v1, y1), p(u0, v0, y1), col, n(-1, 0, 0));
  m.quad(p(u1, v0, y0), p(u1, v1, y0), p(u1, v1, y1), p(u1, v0, y1), col, n(1, 0, 0));
}

/** A box between two plan points (any direction), `w` wide, from y0 to y1 at each end. */
export function beamBetween(m: MeshBuilder, a: [number, number], b: [number, number], ya: number, yb: number, w: number, t: number, col: Color) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
  const nx = (-dz / L) * (w / 2), nz = (dx / L) * (w / 2);
  const c = (p: [number, number], y: number, s: number): V3 => [p[0] + nx * s, y, p[1] + nz * s];
  const A0 = c(a, ya, -1), A1 = c(a, ya, 1), B0 = c(b, yb, -1), B1 = c(b, yb, 1);
  const T = (v: V3): V3 => [v[0], v[1] + t, v[2]];
  m.quad(T(A0), T(B0), T(B1), T(A1), col, [0, 1, 0]);
  m.quad(A0, B0, B1, A1, col, [0, -1, 0]);
  m.quad(A0, B0, T(B0), T(A0), col, [-nx, 0, -nz]);
  m.quad(A1, B1, T(B1), T(A1), col, [nx, 0, nz]);
  m.quad(A0, A1, T(A1), T(A0), col, [-dx, 0, -dz]);
  m.quad(B0, B1, T(B1), T(B0), col, [dx, 0, dz]);
}

export type WindowOptions = {
  /** casing boards (foder) colour and width */
  casing: Color;
  casingW?: number;
  /** sash (båge) colour */
  sash: Color;
  /** how far the glass sits behind the wall face */
  recess?: number;
  /** horizontal transom at this fraction of the height (null: none) */
  transom?: number | null;
  /** number of vertical sashes (1, 2 ...) */
  sashes?: number;
  /** small panes: extra glazing bars [columns, rows] per sash */
  grid?: [number, number];
  /** a wider crown board with a drip cap over the top casing */
  crown?: boolean;
  seed?: number;
};

export type DoorOptions = {
  colour: Color;
  casing: Color;
  casingW?: number;
  /** two leaves */
  double?: boolean;
  /** glazed upper part of each leaf (fraction of the height), 0: solid panels */
  glazed?: number;
  /** fanlight (glass) above the door, metres */
  fanlight?: number;
  sash?: Color;
  crown?: boolean;
  /** a door into a room one can walk into (a hall, AGENTS.md section 18): only the opening is built;
   *  the client draws the leaf, shut and swung open (apps/client/src/places/DoorSet.ts) */
  way?: boolean;
  /** the building's main door (a church's under its tower): the place in the building gets it as its door
   *  (town/places.gen.json, tools/pipeline/src/places.ts snapDoors), however far it is from the place's point */
  main?: boolean;
};

/** So far under a window's opening its sill board lies (m), and it stands out less than the sill of sheet metal or stone
 *  that a building lays there with its top at the opening: in one plane with that one the two flickered. */
const UNDER = 0.02;

/**
 * A wall plane in a frame: through (ou, ov), running along (tu, tv) for `len` metres, facing
 * (nu, nv). Its own coordinates: a along the wall from the origin, y up, `out` in front.
 */
export class Wall {
  readonly n: V3;
  readonly m: MeshBuilder; readonly f: LocalFrame;
  readonly ou: number; readonly ov: number; readonly tu: number; readonly tv: number;
  readonly nu: number; readonly nv: number; readonly len: number;
  constructor(m: MeshBuilder, f: LocalFrame, ou: number, ov: number, tu: number, tv: number, nu: number, nv: number, len: number) {
    this.m = m; this.f = f; this.ou = ou; this.ov = ov; this.tu = tu; this.tv = tv; this.nu = nu; this.nv = nv; this.len = len;
    this.n = f.N(nu, nv, 0);
  }
  /** Wall from corner (u0, v0) to (u1, v1), facing (nu, nv). */
  static between(m: MeshBuilder, f: LocalFrame, u0: number, v0: number, u1: number, v1: number, nu: number, nv: number) {
    const L = Math.hypot(u1 - u0, v1 - v0);
    return new Wall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
  }
  at = (a: number, y: number, out = 0): V3 =>
    this.f.P(this.ou + this.tu * a + this.nu * out, this.ov + this.tv * a + this.nv * out, y);
  /** u, v of a point on the wall (for placing things in the frame). */
  uv = (a: number, out = 0): [number, number] => [this.ou + this.tu * a + this.nu * out, this.ov + this.tv * a + this.nv * out];

  rect(a0: number, a1: number, y0: number, y1: number, out: number, col: Color, fv?: (a: number, y: number) => FacadeVertex, m = this.m) {
    m.quad(this.at(a0, y0, out), this.at(a1, y0, out), this.at(a1, y1, out), this.at(a0, y1, out), col, this.n,
      fv?.(a0, y0), fv?.(a1, y0), fv?.(a1, y1), fv?.(a0, y1));
  }
  /** A block standing out from the wall, from depth o0 to o1 (front at o1). Back face omitted. */
  block(a0: number, a1: number, y0: number, y1: number, o0: number, o1: number, col: Color, m = this.m) {
    const { at } = this, f = this.f;
    this.rect(a0, a1, y0, y1, o1, col, undefined, m);
    m.quad(at(a0, y1, o0), at(a1, y1, o0), at(a1, y1, o1), at(a0, y1, o1), col, [0, 1, 0]);
    m.quad(at(a0, y0, o0), at(a1, y0, o0), at(a1, y0, o1), at(a0, y0, o1), col, [0, -1, 0]);
    m.quad(at(a0, y0, o0), at(a0, y1, o0), at(a0, y1, o1), at(a0, y0, o1), col, f.N(-this.tu, -this.tv, 0));
    m.quad(at(a1, y0, o0), at(a1, y1, o0), at(a1, y1, o1), at(a1, y0, o1), col, f.N(this.tu, this.tv, 0));
  }
  /** Openings (windows, doors) cut out of the wall surfaces: [a0, a1, y0, y1]. */
  readonly holes: [number, number, number, number][] = [];
  private surfaces: { a0: number; a1: number; y0: number; top: (a: number) => number; breaks: number[]; col: Color; fv: (a: number, y: number) => FacadeVertex }[] = [];

  /**
   * Wooden boards (board-and-batten shading from the building material). Like gable(), the
   * surface is emitted by done(), with the openings of window() / door() cut out.
   */
  boards(a0: number, a1: number, y0: number, y1: number, col: Color, seed = 0.5) {
    const fv = (a: number, y: number): FacadeVertex => [a, y, this.len, -1, FacadeStyle.Boards, 3, y1, seed];
    this.surfaces.push({ a0, a1, y0, top: () => y1, breaks: [], col, fv });
  }
  /** A plain (rendered / painted) wall surface, openings cut out at done(). */
  plain(a0: number, a1: number, y0: number, y1: number, col: Color) {
    this.surfaces.push({ a0, a1, y0, top: () => y1, breaks: [], col, fv: rendered(a0, a1, y0, y1) ?? (() => NO_FV) });
  }
  /** Brickwork in this colour (courses and mortar from the building material), openings cut out at done(). */
  brick(a0: number, a1: number, y0: number, y1: number, col: Color, seed = 0.5) {
    const fv = (a: number, y: number): FacadeVertex => [a, y, this.len, -1, FacadeStyle.Brick, 3, y1, seed];
    this.surfaces.push({ a0, a1, y0, top: () => y1, breaks: [], col, fv });
  }
  /** Cladding panels `pw` x `ph` metres (terracotta, fibre cement) from the surface's lower left corner, openings cut out at done(). */
  panels(a0: number, a1: number, y0: number, y1: number, col: Color, pw = 1.2, ph = 0.6, seed = 0.5) {
    // the joints count from a0 and y0; y0 keeps its height for the shade at the foot of the wall
    const fv = (a: number, y: number): FacadeVertex => [a - a0, y - y0 + Math.ceil(Math.max(y0, 0) / ph) * ph, pw, ph, FacadeStyle.Panels, 3, y1 - y0 + Math.ceil(Math.max(y0, 0) / ph) * ph, seed];
    this.surfaces.push({ a0, a1, y0, top: () => y1, breaks: [], col, fv });
  }
  /** Boarded gable triangle over [a0, a1] from y0 to the apex (aApex, yApex). */
  gable(a0: number, a1: number, y0: number, aApex: number, yApex: number, col: Color, seed = 0.5) {
    const fv = (a: number, y: number): FacadeVertex => [a, y, -this.len, -1, FacadeStyle.Boards, 3, yApex, seed];
    this.under(y0, [[a0, y0], [aApex, yApex], [a1, y0]], col, fv);
  }
  /** A gable rendered or painted, its coat one with the plain() wall's under it: from y0 up to the line through `top`'s points [a, y], from the left. */
  plainGable(y0: number, top: readonly [number, number][], col: Color) {
    this.under(y0, top, col, rendered(top[0]![0], top.at(-1)![0], y0, Math.max(...top.map((p) => p[1]))) ?? (() => NO_FV));
  }
  private under(y0: number, line: readonly [number, number][], col: Color, fv: (a: number, y: number) => FacadeVertex) {
    const top = (a: number) => {
      const i = Math.max(1, line.findIndex((p, k) => k > 0 && a <= p[0])), [pa, py] = line[i - 1]!, [qa, qy] = line[i]!;
      return py + ((qy - py) * (a - pa)) / (qa - pa || 1);
    };
    this.surfaces.push({ a0: line[0]![0], a1: line.at(-1)![0], y0, top, breaks: line.slice(1, -1).map((p) => p[0]), col, fv });
  }
  /** Emit the wall surfaces with the openings cut out. Call once, after all windows and doors. */
  done() {
    for (const s of this.surfaces) {
      const holes = this.holes.filter((h) => h[1] > s.a0 && h[0] < s.a1 && h[3] > s.y0);
      const xs = [s.a0, s.a1, ...s.breaks, ...holes.flatMap((h) => [h[0], h[1]])]
        .filter((x) => x >= s.a0 && x <= s.a1).sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i++) {
        const x0 = xs[i], x1 = xs[i + 1];
        if (x1 - x0 < 1e-4) continue;
        const xm = (x0 + x1) / 2;
        // an opening above this surface's top doesn't cut it
        const cut = holes.filter((h) => h[0] <= xm && h[1] >= xm && h[2] < Math.min(s.top(x0), s.top(x1))).sort((p, q) => p[2] - q[2]);
        let y = s.y0;
        const piece = (ya: number, yb0: number, yb1: number) => {
          // quad from y = ya (both sides) up to yb0 at x0 and yb1 at x1
          if (yb0 - ya < 1e-4 && yb1 - ya < 1e-4) return;
          this.m.quad(this.at(x0, ya), this.at(x1, ya), this.at(x1, yb1), this.at(x0, yb0), s.col, this.n,
            s.fv(x0, ya), s.fv(x1, ya), s.fv(x1, yb1), s.fv(x0, yb0));
        };
        for (const h of cut) {
          const hb = Math.max(h[2], s.y0);
          if (hb > y) piece(y, hb, hb);
          y = Math.max(y, h[3]);
        }
        const t0 = s.top(x0), t1 = s.top(x1);
        if (t0 > y || t1 > y) piece(y, Math.max(t0, y), Math.max(t1, y));
      }
    }
    this.surfaces = [];
  }
  /** A window pane (glass with interior and reflections); a `home`'s has curtains, a lamp or plants behind it (window-life.ts). */
  pane(a0: number, a1: number, y0: number, y1: number, out: number, seed = 0.5, home = false) {
    const fv = (a: number, y: number): FacadeVertex => [(a - a0) / (a1 - a0), (y - y0) / (y1 - y0), home ? a1 - a0 : 0, home ? y1 - y0 : 0, FacadeStyle.Glass, 0, 0, seed];
    this.rect(a0, a1, y0, y1, out, BLACK, fv);
    if (!home && y0 < PANE.y && y1 - y0 >= PANE.h && a1 - a0 >= PANE.w) recordPane(this.at((a0 + a1) / 2, y0, out), this.n, a1 - a0, y1 - y0);
  }
  /** Horizontal trim board (belt / frieze) with a small drip on top. */
  belt(a0: number, a1: number, y: number, h: number, col: Color, depth = 0.04) {
    this.block(a0, a1, y, y + h, 0, depth, col);
    this.block(a0, a1, y + h, y + h + 0.03, 0, depth + 0.03, col);
  }

  /** Reveal (the wall thickness around an opening), in `col`; its floor falls `fall` outwards. */
  reveal(a0: number, a1: number, y0: number, y1: number, depth: number, col: Color, fall = 0) {
    const { at, m, f } = this;
    m.quad(at(a0, y0, 0), at(a0, y1, 0), at(a0, y1, -depth), at(a0, y0, -depth), col, f.N(this.tu, this.tv, 0));
    m.quad(at(a1, y0, 0), at(a1, y1, 0), at(a1, y1, -depth), at(a1, y0, -depth), col, f.N(-this.tu, -this.tv, 0));
    m.quad(at(a0, y1, 0), at(a1, y1, 0), at(a1, y1, -depth), at(a0, y1, -depth), col, [0, -1, 0]);
    m.quad(at(a0, y0 - fall, 0), at(a1, y0 - fall, 0), at(a1, y0, -depth), at(a0, y0, -depth), col, [0, 1, 0]);
  }
  /** Casing boards around an opening, a crown board and drip cap on top if asked. */
  private casing(a0: number, a1: number, y0: number, y1: number, col: Color, cw: number, crown: boolean, sill: boolean) {
    const ys = sill ? y0 - UNDER : y0;
    this.block(a0 - cw, a0, ys, y1, 0, 0.03, col);
    this.block(a1, a1 + cw, ys, y1, 0, 0.03, col);
    if (crown) {
      this.block(a0 - cw - 0.03, a1 + cw + 0.03, y1, y1 + cw + 0.04, 0, 0.035, col);
      this.block(a0 - cw - 0.07, a1 + cw + 0.07, y1 + cw + 0.04, y1 + cw + 0.08, 0, 0.08, col);
    } else this.block(a0 - cw, a1 + cw, y1, y1 + cw, 0, 0.03, col);
    if (sill) {
      this.block(a0 - cw - 0.05, a1 + cw + 0.05, ys - 0.05, ys, 0, 0.05, col);      // sill board
      this.block(a0 - cw, a1 + cw, y0 - cw - 0.05, ys - 0.05, 0, 0.03, col);        // apron
    }
  }

  /** A window centred at a, glass from `sill` to `sill + h`, `w` wide (inside the casing). */
  window(a: number, sill: number, w: number, h: number, o: WindowOptions) {
    const a0 = a - w / 2, a1 = a + w / 2, top = sill + h;
    const r = o.recess ?? 0.07, cw = o.casingW ?? 0.12, sw = 0.055;
    this.holes.push([a0, a1, sill, top]);
    // (as the graphics card has it, in half precision: which are lit goes by it)
    const seed = DataUtils.fromHalfFloat(DataUtils.toHalfFloat(o.seed ?? fract(a * 7.31 + sill * 3.7)));
    this.pane(a0, a1, sill, top, -r, seed);
    if (sill + h / 2 < LOW) recordWindow(this.at(a, sill + h / 2, 0), this.n, seed);
    this.reveal(a0, a1, sill, top, r, o.casing, UNDER);
    this.casing(a0, a1, sill, top, o.casing, cw, o.crown ?? true, true);
    // sash frames and glazing bars, just in front of the glass
    const fo = -r + 0.02, bo = -r + 0.012;
    const n = o.sashes ?? 2;
    this.block(a0, a1, sill, sill + sw * 1.4, -r, fo, o.sash);
    this.block(a0, a1, top - sw, top, -r, fo, o.sash);
    this.block(a0, a0 + sw, sill, top, -r, fo, o.sash);
    this.block(a1 - sw, a1, sill, top, -r, fo, o.sash);
    for (let i = 1; i < n; i++) {
      const x = a0 + (w * i) / n;
      this.block(x - sw, x + sw, sill, top, -r, fo, o.sash);
    }
    const ty = o.transom === null ? null : sill + h * (o.transom ?? 0.68);
    if (ty !== null) this.block(a0, a1, ty - sw * 0.8, ty + sw * 0.8, -r, fo, o.sash);
    if (o.grid) {
      const [gc, gr] = o.grid;
      for (let i = 0; i < n; i++) {
        const s0 = a0 + (w * i) / n, s1 = a0 + (w * (i + 1)) / n;
        for (let j = 1; j < gc; j++) { const x = s0 + ((s1 - s0) * j) / gc; this.block(x - 0.014, x + 0.014, sill, top, -r, bo, o.sash); }
        for (let j = 1; j < gr; j++) { const y = sill + (h * j) / gr; this.block(s0, s1, y - 0.014, y + 0.014, -r, bo, o.sash); }
      }
    }
  }

  /** A door centred at a, from `base` (threshold) up `h`, `w` wide. */
  door(a: number, base: number, w: number, h: number, o: DoorOptions) {
    const a0 = a - w / 2, a1 = a + w / 2;
    const cw = o.casingW ?? 0.14, rec = 0.1;
    const fan = o.fanlight ?? 0, top = base + h + fan;
    this.holes.push([a0, a1, base, top]);
    this.reveal(a0, a1, base, top, rec, o.casing);
    this.casing(a0, a1, base, top, o.casing, cw, o.crown ?? true, false);
    recordDoor(this.at(a, base, -rec + 0.035), this.n, w, h, o.double ?? false, o.glazed ?? 0, o.colour.getHex(), o.way, o.main);
    const leaves = o.double ? 2 : 1, lw = w / leaves;
    const darker = o.colour.clone().multiplyScalar(0.8);
    for (let i = 0; i < leaves && !o.way; i++) {
      const l0 = a0 + i * lw, l1 = l0 + lw;
      this.rect(l0, l1, base, base + h, -rec, o.colour);
      // stiles/rails as slightly raised frame, panels recessed between
      const st = Math.min(0.12, lw * 0.18);
      const g = o.glazed ?? 0;
      const panelTop = g > 0 ? base + h * (1 - g) - 0.08 : base + h - st;
      const mid = base + (panelTop - base) * 0.42;
      this.block(l0, l1, base, base + st * 1.4, -rec, -rec + 0.025, o.colour);
      this.block(l0, l1, base + h - st, base + h, -rec, -rec + 0.025, o.colour);
      this.block(l0, l0 + st, base, base + h, -rec, -rec + 0.025, o.colour);
      this.block(l1 - st, l1, base, base + h, -rec, -rec + 0.025, o.colour);
      this.block(l0, l1, mid - st * 0.5, mid + st * 0.5, -rec, -rec + 0.025, o.colour);
      this.block(l0, l1, panelTop, panelTop + st, -rec, -rec + 0.025, o.colour);
      this.rect(l0 + st + 0.03, l1 - st - 0.03, base + st * 1.4 + 0.03, mid - st * 0.5 - 0.03, -rec + 0.005, darker);
      this.rect(l0 + st + 0.03, l1 - st - 0.03, mid + st * 0.5 + 0.03, panelTop - 0.03, -rec + 0.005, darker);
      if (g > 0) this.pane(l0 + st, l1 - st, panelTop + st, base + h - st, -rec + 0.004, 0.3 + i * 0.1);
    }
    if (fan > 0) {
      this.block(a0, a1, base + h, base + h + 0.06, -rec, -rec + 0.03, o.sash ?? o.colour);
      this.pane(a0, a1, base + h + 0.06, top, -rec, 0.2);
    }
  }
}

const BLACK = new Color(0, 0, 0);
const NO_FV: FacadeVertex = [0, 0, 0, 0, 0, 0, 0, 0];
/** The coat of a plain wall's surface; none for a band or a trim narrower than `BAND` (m), which is smooth. */
const BAND = 0.4;
export function rendered(a0: number, a1: number, y0: number, y1: number): ((a: number, y: number) => FacadeVertex) | undefined {
  return a1 - a0 < BAND || y1 - y0 < BAND ? undefined : (a, y) => [a, y, 1, -1, FacadeStyle.Render, 3, 1000, 0.5];
}
const fract = (x: number) => x - Math.floor(x);

export type GableRoofOptions = {
  /** ridge runs along the frame's u axis from u0 to u1 (wall lines, before overhang) */
  u0: number;
  u1: number;
  /** half width at the wall lines (walls at v = -W and +W) */
  W: number;
  /** roof top surface height at the wall lines, and at the ridge */
  eave: number;
  ridge: number;
  /** overhang beyond the eave walls, and beyond the gable ends [at u0, at u1] */
  over?: number;
  gableOver?: [number, number];
  thick?: number;
  colour: Color;
  /** underside (soffit) and edge boards */
  under: Color;
  fascia?: Color;
  /** what the building material draws on it: FacadeStyle.Tiles or .Sheet, 0 for plain; by its colour and slope when left out (roofCover) */
  cover?: number;
  /** seen to be tiles, or sheet metal pressed as tiles, whatever its colour (how far apart they lie is the material's) */
  steps?: number;
};

/** Slope (rise per metre) and plane height of a gable roof at distance d inside the wall line. */
export const roofSlope = (o: Pick<GableRoofOptions, 'W' | 'eave' | 'ridge'>) => (o.ridge - o.eave) / o.W;

const coverOf = (o: GableRoofOptions) => o.cover ?? (o.steps ? FacadeStyle.Tiles : roofCover(o.colour, roofSlope(o)));

/** A gable roof with thickness, soffits, fascia and barge boards; ridge along u. */
export function gableRoof(m: MeshBuilder, f: LocalFrame, o: GableRoofOptions) {
  const over = o.over ?? 0.5, [g0, g1] = o.gableOver ?? [0.5, 0.5], t = o.thick ?? 0.16;
  const k = roofSlope(o);
  const ua = o.u0 - g0, ub = o.u1 + g1;
  const ve = o.W + over, ye = o.eave - over * k;
  const fas = o.fascia ?? o.under;
  const p = f.P, run = Math.hypot(ve, o.ridge - ye), fv = covering(coverOf(o), run);
  for (const s of [-1, 1]) {
    const nrm = f.N(0, s * k, 1);
    // top
    m.quad(p(ua, 0, o.ridge), p(ub, 0, o.ridge), p(ub, s * ve, ye), p(ua, s * ve, ye), o.colour, nrm, fv(ua, run), fv(ub, run), fv(ub, 0), fv(ua, 0));
    // underside
    m.quad(p(ua, 0, o.ridge - t), p(ub, 0, o.ridge - t), p(ub, s * ve, ye - t), p(ua, s * ve, ye - t), o.under, f.N(0, -s * k, -1));
    // eave fascia
    m.quad(p(ua, s * ve, ye - t - 0.06), p(ub, s * ve, ye - t - 0.06), p(ub, s * ve, ye + 0.02), p(ua, s * ve, ye + 0.02), fas, f.N(0, s, 0));
    // barge boards at both gable ends (a board deeper than the roof slab)
    for (const [u, d] of [[ua, -1], [ub, 1]] as const) {
      m.quad(p(u, 0, o.ridge + 0.02), p(u, s * ve, ye + 0.02), p(u, s * ve, ye - t - 0.12), p(u, 0, o.ridge - t - 0.12), fas, f.N(d, 0, 0));
      m.quad(p(u, 0, o.ridge - t - 0.12), p(u, s * ve, ye - t - 0.12), p(u - d * 0.04, s * ve, ye - t - 0.12), p(u - d * 0.04, 0, o.ridge - t - 0.12), fas, [0, -1, 0]);
    }
  }
  // ridge cap
  frameBox(m, f, ua, ub, -0.12, 0.12, o.ridge - 0.02, o.ridge + 0.06, o.colour.clone().multiplyScalar(0.85));
}

export type DormerOptions = {
  /** centre along the main roof's u axis, side of the roof (-1: v < 0, +1: v > 0) */
  u: number;
  side: -1 | 1;
  /** wall half width, and how far the front wall stands inside the main wall line (0: flush) */
  halfWidth: number;
  inset?: number;
  /** dormer roof edge height (at the overhang) and ridge (top surfaces) */
  eave: number;
  ridge: number;
  over?: number;
  front?: number;
  thick?: number;
  colour: Color;
  under: Color;
  wall: Color;
  seed?: number;
  /** as the roof's own, and what that one is covered with when left out */
  cover?: number;
};

/**
 * A gable dormer on a gableRoof: front wall with a boarded gable, cheeks down to the main
 * roof, and a roof whose valleys meet the main roof plane. Returns the front wall (Wall) so the
 * caller can add windows; call its done() afterwards.
 */
export function dormer(m: MeshBuilder, f: LocalFrame, main: GableRoofOptions, o: DormerOptions): Wall {
  const k = roofSlope(main), s = o.side;
  const over = o.over ?? 0.4, fr = o.front ?? 0.3, t = o.thick ?? 0.14;
  const hw = o.halfWidth, ew = hw + over, inset = o.inset ?? 0;
  const kd = (o.ridge - o.eave) / ew;                  // dormer roof slope
  const dAt = (y: number) => (y - main.eave) / k;      // distance inside the wall line where main roof = y
  const V = (d: number) => s * (main.W - d);            // v of a distance d inside the wall line
  const p = f.P, u = o.u;
  const dFront = inset - fr;
  const yEdge = o.eave, dEdge = dAt(yEdge), dRidge = dAt(o.ridge);
  const run = Math.hypot(ew, o.ridge - yEdge), rv = covering(o.cover ?? (o.colour.equals(main.colour) ? coverOf(main) : roofCover(o.colour, kd)), run);
  for (const side of [-1, 1]) {
    const e = u + side * ew;
    const nrm = f.N(side * kd, 0, 1);
    m.quad(p(e, V(dFront), yEdge), p(u, V(dFront), o.ridge), p(u, V(dRidge), o.ridge), p(e, V(dEdge), yEdge), o.colour, nrm, rv(dFront, 0), rv(dFront, run), rv(dRidge, run), rv(dEdge, 0));
    m.quad(p(e, V(dFront), yEdge - t), p(u, V(dFront), o.ridge - t), p(u, V(dRidge), o.ridge - t), p(e, V(dEdge), yEdge - t), o.under, f.N(-side * kd, 0, -1));
    // barge board at the front
    m.quad(p(e, V(dFront), yEdge + 0.02), p(u, V(dFront), o.ridge + 0.02), p(u, V(dFront), o.ridge - t - 0.12), p(e, V(dFront), yEdge - t - 0.12), o.under, f.N(0, s, 0));
    m.quad(p(e, V(dFront), yEdge - t), p(e, V(dEdge), yEdge - t), p(e, V(dEdge), yEdge + 0.02), p(e, V(dFront), yEdge + 0.02), o.under, f.N(side, 0, 0));
    // cheek: front wall edge down to where the main roof meets the dormer wall top
    const yc = o.ridge - kd * hw - t, cu = u + side * hw;
    const yb = main.eave + inset * k, db = dAt(yc);
    const fv = (d: number, y: number): FacadeVertex => [d, y, -10, -1, FacadeStyle.Boards, 3, yc, o.seed ?? 0.5];
    m.tri(p(cu, V(inset), yb), p(cu, V(inset), yc), p(cu, V(db), yc), o.wall, f.N(side, 0, 0), fv(inset, yb), fv(inset, yc), fv(db, yc));
  }
  // ridge cap
  const cap = o.colour.clone().multiplyScalar(0.85);
  beamBetween(m, [p(u, V(dFront), 0)[0], p(u, V(dFront), 0)[2]], [p(u, V(dRidge), 0)[0], p(u, V(dRidge), 0)[2]], f.base + o.ridge - 0.02, f.base + o.ridge - 0.02, 0.2, 0.08, cap);
  // front wall: boards up to the cheek tops, gable triangle above
  const yb = main.eave + inset * k, yc = o.ridge - kd * hw - t;
  // a = 0..2hw runs left to right seen from outside
  const fw = s < 0 ? new Wall(m, f, u + hw, V(inset), -1, 0, 0, -1, 2 * hw) : new Wall(m, f, u - hw, V(inset), 1, 0, 0, 1, 2 * hw);
  fw.boards(0, 2 * hw, yb, yc, o.wall, o.seed);
  fw.gable(0, 2 * hw, yc, hw, o.ridge - t, o.wall, o.seed);
  return fw;
}
