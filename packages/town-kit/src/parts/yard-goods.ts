// What stands in a works' yard: stacks of pallets, wrapped goods on pallets, a skip.
import { Color } from 'three';
import { LocalFrame, frameBox } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import type { Yard } from '../yard.ts';

const TIMBER = new Color('#b0905f'), OLD = new Color('#8d8371'), WRAP = new Color('#dfe3e2'), CARD = new Color('#b08a5c'), RUST = new Color('#5d4a3c'), STEEL = new Color('#6f7477'), TYRE = new Color('#1d1e20');
const ALU = new Color('#a9adae'), DOOR = new Color('#c9cbc7'), STRAP = new Color('#2b2d30'), AMBER = new Color('#c9791c'), RED = new Color('#a3201c');
const both = (b: Yard, draw: (m: MeshBuilder) => void) => { draw(b.m); draw(b.solid); };

/** Pallets (1.2 x 0.8 m) on each other, `n` high; `k`: 0..1, its own chance. */
export function palletStack(b: Yard, x: number, z: number, angle: number, n: number, k: number) {
  const f = new LocalFrame(x, z, angle, b.y(x, z));
  for (let i = 0; i < n; i++) {
    const d = 0.05 * Math.sin(i * 7.3 + k * 40), y = 0.15 * i;
    frameBox(b.m, f, -0.6 + d, 0.6 + d, -0.4, 0.4, y + 0.1, y + 0.144, k < 0.5 ? TIMBER : OLD);
    // (its blocks between the decks: the top one's to be seen, those under it as one dark piece)
    if (i === n - 1) for (const u of [-0.55, 0, 0.55]) frameBox(b.m, f, u - 0.05 + d, u + 0.05 + d, -0.4, 0.4, y - (i ? 0.01 : 0.1), y + 0.1, OLD);
    else frameBox(b.m, f, -0.57 + d, 0.57 + d, -0.37, 0.37, y - (i ? 0.01 : 0.1), y + 0.1, RUST);
  }
  frameBox(b.solid, f, -0.62, 0.62, -0.42, 0.42, -0.2, 0.15 * n, OLD);
}

/** Goods on a pallet, wrapped in plastic or in cardboard boxes. */
export function goodsPack(b: Yard, x: number, z: number, angle: number, h: number, k: number) {
  const f = new LocalFrame(x, z, angle, b.y(x, z)), wrapped = k < 0.6;
  frameBox(b.m, f, -0.6, 0.6, -0.4, 0.4, -0.1, 0.13, OLD);
  frameBox(b.m, f, -0.57, 0.57, -0.38, 0.38, 0.13, h, wrapped ? WRAP : CARD);
  if (!wrapped) for (let y = 0.5; y < h - 0.1; y += 0.4) frameBox(b.m, f, -0.575, 0.575, -0.385, 0.385, y, y + 0.02, RUST);
  frameBox(b.solid, f, -0.6, 0.6, -0.4, 0.4, -0.2, h, OLD);
}

/** A lorry's trailer, 13.6 m long, on its legs: sides of cloth in one colour, strapped down, doors at its back; its wheels towards -u. */
export function trailer(b: Yard, x: number, z: number, angle: number, colour: Color) {
  const f = new LocalFrame(x, z, angle, b.y(x, z)), rail = colour.clone().multiplyScalar(0.72), m = b.m;
  const box = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, col: Color) => frameBox(m, f, u0, u1, v0, v1, y0, y1, col);
  box(-6.8, 6.8, -1.25, 1.25, 1.15, 3.95, colour);
  box(-6.6, 6.6, -0.45, 0.45, 0.9, 1.15, STEEL);
  for (const s of [-1, 1]) {
    /** A small upright piece against the side, `o` out from the cloth. */
    const patch = (u0: number, u1: number, y0: number, y1: number, o: number, col: Color) => m.quad(f.P(u0, s * (1.25 + o), y0), f.P(u1, s * (1.25 + o), y0), f.P(u1, s * (1.25 + o), y1), f.P(u0, s * (1.25 + o), y1), col, f.N(0, s, 0));
    box(-6.82, 6.82, s * 1.25 - 0.02, s * 1.25 + 0.02, 3.83, 3.95, rail);
    box(-6.82, 6.82, s * 1.25 - 0.03, s * 1.25 + 0.03, 1.08, 1.22, STEEL);
    for (let i = 0; i < 12; i++) patch(-6.33 + i * 1.15, -6.28 + i * 1.15, 1.22, 1.62, 0.012, STRAP);
    for (const u of [-5.9, -2, 2, 5.9]) patch(u - 0.06, u + 0.06, 1.12, 1.18, 0.04, AMBER);
    for (const u of [-5.4, -4.1, -2.8]) wheel(m, f, u, s * 1.05, 0.5, 0.17, s);
    // (the flap behind the last wheel, seen from both sides)
    for (const o of [-1, 1]) m.quad(f.P(-6.05 + o * 0.01, s * 0.85, 0.3), f.P(-6.05 + o * 0.01, s * 1.22, 0.3), f.P(-6.05 + o * 0.01, s * 1.22, 1.08), f.P(-6.05 + o * 0.01, s * 0.85, 1.08), TYRE, f.N(o, 0, 0));
    // the guard along the side, hung from the floor, between the wheels and the legs
    for (const y of [0.48, 0.78]) box(-2, 3.5, s * 1.2 - 0.015, s * 1.2 + 0.015, y, y + 0.12, ALU);
    for (const u of [-1.7, 0.75, 3.2]) box(u - 0.04, u + 0.04, s * 1.17 - 0.015, s * 1.17 + 0.015, 0.48, 1.15, STEEL);
    // the leg, in its sleeve, on its foot
    box(4.1, 4.26, s * 0.8 - 0.08, s * 0.8 + 0.08, 0.45, 1.15, STEEL);
    box(4.13, 4.23, s * 0.8 - 0.05, s * 0.8 + 0.05, 0.05, 0.45, ALU);
    box(4.02, 4.34, s * 0.8 - 0.14, s * 0.8 + 0.14, -0.05, 0.05, STEEL);
    // a door: its leaf, its hinges, the rods that lock it, each with its handle
    box(-6.83, -6.8, s < 0 ? -1.19 : 0.012, s < 0 ? -0.012 : 1.19, 1.24, 3.82, DOOR);
    for (const y of [1.5, 2.15, 2.8, 3.45]) box(-6.845, -6.83, s * 1.15 - 0.09, s * 1.15 + 0.09, y, y + 0.07, STEEL);
    for (const v of [0.22, 0.72]) { box(-6.87, -6.84, s * v - 0.015, s * v + 0.015, 1.2, 3.86, STEEL); box(-6.885, -6.865, s * (v + 0.13) - 0.15, s * (v + 0.13) + 0.15, 1.78, 1.82, STEEL); }
    // the bumper's bracket and the lamps
    box(-6.72, -6.6, s * 0.6 - 0.05, s * 0.6 + 0.05, 0.55, 1.15, STEEL);
    box(-6.8, -6.7, s * 0.98 - 0.2, s * 0.98 + 0.2, 0.84, 0.99, TYRE);
    for (const [v, w, col] of [[1.06, 0.1, RED], [0.87, 0.06, AMBER]] as const) m.quad(f.P(-6.81, s * v - w, 0.86), f.P(-6.81, s * v + w, 0.86), f.P(-6.81, s * v + w, 0.97), f.P(-6.81, s * v - w, 0.97), col, f.N(-1, 0, 0));
  }
  for (const u of [-5.4, -4.1, -2.8]) box(u - 0.06, u + 0.06, -0.9, 0.9, 0.44, 0.56, TYRE);
  box(4.15, 4.2, -0.72, 0.72, 0.75, 0.8, STEEL);
  box(-6.75, -6.62, -1.18, 1.18, 0.98, 1.08, STEEL);
  box(-6.8, -6.7, -1.18, 1.18, 0.45, 0.58, ALU);
  frameBox(b.solid, f, -6.8, 6.8, -1.25, 1.25, -0.2, 3.95, colour);
}
/** A lorry's wheel, `hw` half its width, its axle across the frame: the rim sunk in the tyre on the side `s` it is seen from. */
function wheel(m: MeshBuilder, f: LocalFrame, u: number, v: number, r: number, hw: number, s: number) {
  const N = 12, out = v + s * hw, at = (i: number, q: number, o: number) => f.P(u + Math.cos((i * 2 * Math.PI) / N) * q, o, r + Math.sin((i * 2 * Math.PI) / N) * q);
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) * 2 * Math.PI) / N, c = Math.cos(a), k = Math.sin(a);
    m.quad(at(i, r, v - s * hw), at(i + 1, r, v - s * hw), at(i + 1, r, out), at(i, r, out), TYRE, f.N(c, 0, k));
    m.quad(at(i, r, out), at(i + 1, r, out), at(i + 1, r * 0.58, out), at(i, r * 0.58, out), TYRE, f.N(0, s, 0));
    m.tri(at(i, r * 0.58, out), at(i + 1, r * 0.58, out), f.P(u, out - s * 0.13, r), ALU, f.N(-c * 0.4, s, -k * 0.4));
  }
  frameBox(m, f, u - 0.09, u + 0.09, Math.min(out - s * 0.14, out - s * 0.02), Math.max(out - s * 0.14, out - s * 0.02), r - 0.09, r + 0.09, STEEL);
}

/** An open skip, 4.6 m long, its ends sloping. */
export function skip(b: Yard, x: number, z: number, angle: number, colour: Color) {
  const f = new LocalFrame(x, z, angle, b.y(x, z)), dark = colour.clone().multiplyScalar(0.7);
  both(b, (m) => {
    for (const s of [-1, 1]) {
      const v = s * 1.05, p = (u: number, y: number, o = 0) => f.P(u, v - s * o, y);
      m.quad(p(-1.7, 0.1), p(1.7, 0.1), p(2.3, 1.45), p(-2.3, 1.45), colour, f.N(0, s, 0));
      m.quad(p(-1.7, 0.1, 0.06), p(1.7, 0.1, 0.06), p(2.3, 1.45, 0.06), p(-2.3, 1.45, 0.06), dark, f.N(0, -s, 0));
      m.quad(f.P(s * 1.7, -1.05, 0.1), f.P(s * 1.7, 1.05, 0.1), f.P(s * 2.3, 1.05, 1.45), f.P(s * 2.3, -1.05, 1.45), colour, f.N(s, 0, -0.4));
      m.quad(f.P(s * 1.64, -1.05, 0.1), f.P(s * 1.64, 1.05, 0.1), f.P(s * 2.24, 1.05, 1.45), f.P(s * 2.24, -1.05, 1.45), dark, f.N(-s, 0, 0.4));
    }
    frameBox(m, f, -1.7, 1.7, -1.05, 1.05, -0.1, 0.35, RUST);
  });
  for (const v of [-1.05, 1.05]) frameBox(b.m, f, -2.32, 2.32, v - 0.05, v + 0.05, 1.42, 1.52, dark);
}
