// What stands in a pub one can walk into: tables, chairs, stools, booths, barrels, the bar with its
// taps and bottles, lamps. One `PubFurniture` per floor, in the building's frame: each piece goes at
// (u, v), turned by `turn` radians (0: its front towards +v), standing on the floor.
//   m      what the room's lamps light (bakeLamps, lamplight.ts)
//   glow   what shines by itself (lamps, lit bottles, neon): drawn as it is
//   solid  what one bumps into, as plain boxes
//   lamps  the light the lamps give
//   seats  where one can sit: chairs, stools, and a place every 0.6 m on a bench
// With only `solid` (a building's `collider`), nothing is drawn, so the tile's loading pays little.
import { Color } from 'three';
import { LocalFrame } from '../hand.ts';
import type { RoomLamp } from '../lamplight.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';

/** Somewhere to sit, in world metres: y the floor under the feet, `h` the seat above it, `yaw` which way
 *  one looks (as a player's: facing (-sin yaw, -cos yaw)), `back` when a high back or a wall is close behind. */
export type Seat = { x: number; y: number; z: number; yaw: number; h: number; back?: true };

export type PubParts = { m?: MeshBuilder; glow?: MeshBuilder; solid?: MeshBuilder; lamps?: RoomLamp[]; seats?: Seat[] };

const STEEL = new Color('#2a2c30'), CHROME = new Color('#b9bdc2'), NONE = new Color();
const BOTTLES = ['#4f7a3a', '#8a4b1e', '#c98d2e', '#d7d2c0', '#7a2030', '#2f5f6b', '#3c4a2a'].map((c) => new Color(c));

/** Warm light from a bulb, as RoomLamp.light. */
export const WARM = [1.0, 0.82, 0.58] as const;

export class PubFurniture {
  constructor(readonly p: PubParts, readonly f: LocalFrame, readonly floor: number) {}

  /** A box in frame g, without its underside. */
  private box(m: MeshBuilder | undefined, g: LocalFrame, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, c: Color, o: { top?: boolean; under?: boolean } = {}) {
    if (!m) return;
    const P = (u: number, v: number, y: number): V3 => g.P(u, v, this.floor + y), n = g.N;
    if (o.top !== false) m.quad(P(u0, v0, y1), P(u1, v0, y1), P(u1, v1, y1), P(u0, v1, y1), c, n(0, 0, 1));
    if (o.under) m.quad(P(u0, v0, y0), P(u1, v0, y0), P(u1, v1, y0), P(u0, v1, y0), c, n(0, 0, -1));
    m.quad(P(u0, v0, y0), P(u1, v0, y0), P(u1, v0, y1), P(u0, v0, y1), c, n(0, -1, 0));
    m.quad(P(u0, v1, y0), P(u1, v1, y0), P(u1, v1, y1), P(u0, v1, y1), c, n(0, 1, 0));
    m.quad(P(u0, v0, y0), P(u0, v1, y0), P(u0, v1, y1), P(u0, v0, y1), c, n(-1, 0, 0));
    m.quad(P(u1, v0, y0), P(u1, v1, y0), P(u1, v1, y1), P(u1, v0, y1), c, n(1, 0, 0));
  }

  /** A round thing from a profile of [radius, height]. */
  private round(m: MeshBuilder | undefined, g: LocalFrame, u: number, v: number, profile: readonly (readonly [number, number])[], c: Color, sides = 10) {
    if (!m) return;
    const P = (r: number, t: number, y: number): V3 => g.P(u + Math.cos(t) * r, v + Math.sin(t) * r, this.floor + y);
    for (let k = 0; k + 1 < profile.length; k++) {
      const [r0, y0] = profile[k]!, [r1, y1] = profile[k + 1]!;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, t = (a + b) / 2;
        const n = g.N(Math.cos(t) * (y1 - y0), Math.sin(t) * (y1 - y0), r0 - r1);
        if (r1 < 0.005) m.tri(P(r0, a, y0), P(r0, b, y0), P(0, 0, y1), c, n);
        else if (r0 < 0.005) m.tri(P(0, 0, y0), P(r1, b, y1), P(r1, a, y1), c, n);
        else m.quad(P(r0, a, y0), P(r0, b, y0), P(r1, b, y1), P(r1, a, y1), c, n);
      }
    }
  }

  /** A place to sit at (u, v) of a piece's own frame, facing its front. */
  private seat(g: LocalFrame, u: number, v: number, h: number, back?: true) {
    if (!this.p.seats) return;
    const [x, y, z] = g.P(u, v, this.floor), n = g.N(0, 1, 0);
    this.p.seats.push({ x, y, z, yaw: Math.atan2(-n[0], -n[2]), h, ...(back && { back }) });
  }

  /** Something plain to bump into. */
  block(u: number, v: number, w: number, d: number, h: number, turn = 0) { this.box(this.p.solid, this.f.sub(u, v, turn), -w / 2, w / 2, -d / 2, d / 2, 0, h, NONE); }

  /** A box drawn and solid: a shelf, a cabinet, a low wall. */
  cabinet(u: number, v: number, w: number, d: number, h: number, c: Color, turn = 0, y = 0) {
    const g = this.f.sub(u, v, turn);
    this.box(this.p.m, g, -w / 2, w / 2, -d / 2, d / 2, y, y + h, c, { under: y > 0.02 });
    this.box(this.p.solid, g, -w / 2, w / 2, -d / 2, d / 2, y, y + h, NONE);
  }

  /** A table w × d, its top at h: a small one on one leg, a long one on four. */
  table(u: number, v: number, w: number, d: number, top: Color, o: { turn?: number; h?: number; legs?: Color } = {}) {
    const g = this.f.sub(u, v, o.turn ?? 0), h = o.h ?? 0.75, leg = o.legs ?? STEEL, { m } = this.p;
    this.box(m, g, -w / 2, w / 2, -d / 2, d / 2, h - 0.045, h, top, { under: true });
    if (Math.max(w, d) > 1.1) {
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = a * (w / 2 - 0.08), y = b * (d / 2 - 0.08); this.box(m, g, x - 0.03, x + 0.03, y - 0.03, y + 0.03, 0, h - 0.045, leg, { top: false }); }
    } else {
      this.box(m, g, -0.03, 0.03, -0.03, 0.03, 0.03, h - 0.045, leg, { top: false });
      this.box(m, g, -w * 0.3, w * 0.3, -d * 0.3, d * 0.3, 0, 0.03, leg);
    }
    this.block(u, v, w, d, h, o.turn);
  }

  /** A barrel with a round top, to stand at. */
  barrel(u: number, v: number, wood: Color, hoops = STEEL) {
    const { m } = this.p, g = this.f.sub(u, v, 0);
    this.round(m, g, 0, 0, [[0.25, 0], [0.32, 0.25], [0.34, 0.45], [0.32, 0.65], [0.26, 0.9], [0, 0.901]], wood, 12);
    for (const [r, y] of [[0.285, 0.1], [0.335, 0.3], [0.335, 0.58], [0.288, 0.8]] as const) this.round(m, g, 0, 0, [[r + 0.006, y], [r + 0.006, y + 0.04]], hoops, 12);
    this.round(m, g, 0, 0, [[0, 0.97], [0.4, 0.971], [0.4, 1.01], [0, 1.011]], wood, 14);
    this.block(u, v, 0.66, 0.66, 1.0);
  }

  /** A chair whose sitter faces +v, turned. `shell`: a moulded seat on thin legs, else a wooden one. */
  chair(u: number, v: number, turn: number, c: Color, o: { shell?: boolean; legs?: Color } = {}) {
    const g = this.f.sub(u, v, turn), leg = o.legs ?? STEEL, { m } = this.p;
    if (m) {
      for (const a of [-0.17, 0.17]) for (const b of [-0.16, 0.16]) this.box(m, g, a - 0.015, a + 0.015, b - 0.015, b + 0.015, 0, 0.44, leg, { top: false });
      this.box(m, g, -0.21, 0.21, -0.2, 0.2, 0.43, 0.47, c, { under: true });
      if (o.shell) {
        this.box(m, g, -0.22, 0.22, -0.23, -0.18, 0.46, 0.84, c);
        for (const a of [-1, 1]) this.box(m, g, a > 0 ? 0.18 : -0.22, a > 0 ? 0.22 : -0.18, -0.2, 0.08, 0.47, 0.64, c);
      } else {
        for (const a of [-0.18, 0.18]) this.box(m, g, a - 0.015, a + 0.015, -0.2, -0.17, 0.47, 0.88, leg);
        for (const y of [0.6, 0.76]) this.box(m, g, -0.2, 0.2, -0.205, -0.175, y, y + 0.1, c);
      }
    }
    this.block(u, v, 0.42, 0.42, 0.47, turn);
    this.seat(g, 0, 0, 0.47);
  }

  /** A bar stool: a round seat on one leg with a foot ring; its sitter faces +v, turned. */
  stool(u: number, v: number, seat: Color, turn = 0, h = 0.76) {
    const { m } = this.p, g = this.f.sub(u, v, turn);
    this.round(m, g, 0, 0, [[0.2, 0], [0.19, 0.02], [0.03, 0.035], [0.03, h - 0.07]], STEEL, 8);
    this.round(m, g, 0, 0, [[0.15, 0.28], [0.15, 0.3]], CHROME, 8);
    this.round(m, g, 0, 0, [[0, h - 0.07], [0.17, h - 0.069], [0.19, h - 0.03], [0.17, h], [0, h + 0.005]], seat, 10);
    this.block(u, v, 0.34, 0.34, h);
    this.seat(g, 0, 0, h);
  }

  /** A bench with a high padded back, w along it, its sitter facing +v. */
  booth(u: number, v: number, w: number, turn: number, c: Color, o: { back?: number; base?: Color } = {}) {
    const g = this.f.sub(u, v, turn), { m } = this.p, h = o.back ?? 1.15, seams = Math.max(1, Math.round(w / 0.55));
    this.box(m, g, -w / 2, w / 2, -0.26, 0.24, 0, 0.12, o.base ?? STEEL, { top: false });
    this.box(m, g, -w / 2, w / 2, -0.3, 0.3, 0.12, 0.46, c, { under: true });
    this.box(m, g, -w / 2, w / 2, -0.32, -0.16, 0.46, h, c);
    const dark = c.clone().multiplyScalar(0.7);
    for (let i = 1; i < seams && m; i++) { const x = -w / 2 + (w * i) / seams; this.box(m, g, x - 0.008, x + 0.008, -0.17, -0.155, 0.48, h - 0.03, dark); }
    this.box(this.p.solid, g, -w / 2, w / 2, -0.32, 0.3, 0, 0.46, NONE);
    this.box(this.p.solid, g, -w / 2, w / 2, -0.32, -0.16, 0.46, h, NONE);
    // the outer ones 0.3 m from the ends: one gets up beside the bench, the table being in front
    const n = Math.max(1, Math.floor(w / 0.6)), out = w / 2 - 0.3;
    for (let i = 0; i < n; i++) this.seat(g, n > 1 ? -out + (2 * out * i) / (n - 1) : 0, 0.05, 0.46, true);
  }

  /** A bar counter from (u0, v0) to (u1, v1), 1.1 m high: its front in panels, the top reaching out over it. */
  counter(u0: number, u1: number, v0: number, v1: number, o: { top: Color; front: Color; panel?: Color; rail?: boolean; thick?: number }) {
    const { m } = this.p, g = this.f, t = o.thick ?? 0.06;
    this.box(m, g, u0, u1, v0, v1, 0, 1.1 - t, o.front, { top: false });
    this.box(m, g, u0 - 0.12, u1 + 0.12, v0 - 0.12, v1 + 0.12, 1.1 - t, 1.1, o.top, { under: true });
    if (m && o.panel) {
      const along = u1 - u0 > v1 - v0, L = along ? u1 - u0 : v1 - v0, n = Math.max(1, Math.round(L / 0.9)), b = L / n;
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
        const a0 = i * b + 0.08, a1 = (i + 1) * b - 0.08;
        if (along) { const v = s < 0 ? v0 : v1; this.box(m, g, u0 + a0, u0 + a1, Math.min(v, v + s * 0.02), Math.max(v, v + s * 0.02), 0.16, 0.92, o.panel); }
        else { const u = s < 0 ? u0 : u1; this.box(m, g, Math.min(u, u + s * 0.02), Math.max(u, u + s * 0.02), v0 + a0, v0 + a1, 0.16, 0.92, o.panel); }
      }
    }
    this.box(this.p.solid, g, u0 - 0.08, u1 + 0.08, v0 - 0.08, v1 + 0.08, 0, 1.1, NONE);
  }

  /** A row of beer taps on a pillar, w wide, standing on a counter; the handles on the side of +v, turned. */
  taps(u: number, v: number, n: number, turn: number, handles: readonly Color[], metal = CHROME) {
    const { m } = this.p, g = this.f.sub(u, v, turn), w = n * 0.13 + 0.06;
    if (!m) return;
    for (const a of [-1, 1]) this.box(m, g, a * (w / 2 - 0.08) - 0.03, a * (w / 2 - 0.08) + 0.03, -0.03, 0.03, 1.1, 1.42, metal, { top: false });
    this.box(m, g, -w / 2, w / 2, -0.05, 0.05, 1.42, 1.5, metal, { under: true });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.13;
      this.box(m, g, x - 0.012, x + 0.012, 0.05, 0.1, 1.4, 1.46, metal, { under: true });
      this.box(m, g, x - 0.02, x + 0.02, 0.06, 0.1, 1.47, 1.66, handles[i % handles.length]!);
    }
  }

  /** Shelves of bottles on a wall: w wide, their backs at (u, v), facing +v, turned. Lit from behind. */
  bottles(u: number, v: number, w: number, turn: number, o: { heights?: readonly number[]; shelf?: Color; back?: Color; seed?: number } = {}) {
    const { m, glow } = this.p, g = this.f.sub(u, v, turn), ys = o.heights ?? [1.35, 1.72, 2.09];
    if (!m || !glow) return;
    const shelf = o.shelf ?? STEEL, back = o.back ?? new Color('#d9a45a');
    for (const [k, y] of ys.entries()) {
      this.box(m, g, -w / 2, w / 2, 0, 0.2, y - 0.03, y, shelf, { under: true });
      // the lit wall behind, and the bottles before it
      const P = (a: number, h: number) => g.P(a, 0.012, this.floor + h);
      glow.quad(P(-w / 2, y), P(w / 2, y), P(w / 2, y + 0.3), P(-w / 2, y + 0.3), back, g.N(0, 1, 0));
      const n = Math.floor(w / 0.115);
      for (let i = 0; i < n; i++) {
        const r = fract((i + 1) * 0.618 + k * 0.37 + (o.seed ?? 0)), x = -w / 2 + ((i + 0.5) * w) / n;
        if (r < 0.1) continue;
        const h = 0.2 + 0.07 * fract(r * 7.3), c = BOTTLES[Math.floor(r * 97) % BOTTLES.length]!;
        this.round(glow, g, x, 0.11, [[0.036, y], [0.036, y + h * 0.6], [0.014, y + h * 0.78], [0.012, y + h]], c, 5);
      }
    }
  }

  /** A lamp hung from the ceiling (`ceil` above the floor), its mouth at h: a metal bell, a glass globe
   *  or a wide basket. It gives its light (RoomLamp) `reach` metres round it. */
  pendant(u: number, v: number, ceil: number, h: number, o: { kind?: 'bell' | 'globe' | 'basket'; shade: Color; inside?: Color; light?: readonly [number, number, number]; reach?: number; size?: number; stays?: boolean }) {
    const { m, glow } = this.p, g = this.f.sub(u, v, 0), kind = o.kind ?? 'bell', k = o.size ?? 1, inside = o.inside ?? new Color('#ffdf9a');
    this.p.lamps?.push({ at: g.P(0, 0, this.floor + h - 0.05), reach: o.reach ?? 4.5, light: o.light ?? WARM, stays: o.stays });
    if (!m || !glow) return;
    const top = h + (kind === 'basket' ? 0.34 : 0.28) * k;
    this.box(m, g, -0.006, 0.006, -0.006, 0.006, top, ceil, STEEL, { top: false });
    if (kind === 'globe') { this.round(glow, g, 0, 0, [[0, h], [0.1 * k, h + 0.04 * k], [0.14 * k, h + 0.14 * k], [0.1 * k, h + 0.24 * k], [0, top]], inside, 10); return; }
    const out: [number, number][] = kind === 'bell' ? [[0.2 * k, h], [0.19 * k, h + 0.06 * k], [0.12 * k, h + 0.17 * k], [0.045 * k, h + 0.22 * k], [0.04 * k, top]] : [[0.3 * k, h], [0.33 * k, h + 0.1 * k], [0.24 * k, h + 0.26 * k], [0.06 * k, top]];
    this.round(m, g, 0, 0, out, o.shade, 12);
    // the mouth, shining
    this.round(glow, g, 0, 0, [[0, h + 0.03 * k], [out[0]![0] * 0.94, h + 0.004]], inside, 12);
  }
}

const fract = (x: number) => x - Math.floor(x);
