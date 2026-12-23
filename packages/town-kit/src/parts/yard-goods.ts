// What stands in a works' yard: stacks of pallets, wrapped goods on pallets, a skip.
import { Color } from 'three';
import { LocalFrame, frameBox } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import type { Yard } from '../yard.ts';

const TIMBER = new Color('#b0905f'), OLD = new Color('#8d8371'), WRAP = new Color('#dfe3e2'), CARD = new Color('#b08a5c'), RUST = new Color('#5d4a3c'), STEEL = new Color('#6f7477'), TYRE = new Color('#1d1e20');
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

/** A lorry's trailer, 13.6 m long, on its legs: a box of cloth or sheet metal in one colour, its wheels towards -u. */
export function trailer(b: Yard, x: number, z: number, angle: number, colour: Color) {
  const f = new LocalFrame(x, z, angle, b.y(x, z)), rail = colour.clone().multiplyScalar(0.72);
  frameBox(b.m, f, -6.8, 6.8, -1.25, 1.25, 1.15, 3.95, colour);
  for (const y of [1.15, 3.83]) for (const s of [-1, 1]) frameBox(b.m, f, -6.82, 6.82, s * 1.25 - 0.02, s * 1.25 + 0.02, y, y + 0.12, rail);
  frameBox(b.m, f, -6.6, 6.6, -0.45, 0.45, 0.9, 1.15, STEEL);
  for (const u of [-5.4, -4.1, -2.8]) for (const s of [-1, 1]) { const g = new LocalFrame(...(f.P(u, s * 1.05, 0).filter((_, i) => i !== 1) as [number, number]), angle, f.base); wheel(b.m, g, 0.5, 0.15); }
  for (const s of [-1, 1]) frameBox(b.m, f, 4.1, 4.25, s * 0.8 - 0.07, s * 0.8 + 0.07, 0, 1, STEEL);
  // (doors at its back, a bar under them)
  for (const v of [-0.6, 0.6]) frameBox(b.m, f, -6.84, -6.8, v - 0.03, v + 0.03, 1.3, 3.8, STEEL);
  frameBox(b.m, f, -6.75, -6.65, -1.15, 1.15, 0.5, 0.62, RUST);
  frameBox(b.solid, f, -6.8, 6.8, -1.25, 1.25, -0.2, 3.95, colour);
}
/** Eight-sided, its axle across the frame. */
function wheel(m: MeshBuilder, f: LocalFrame, r: number, hw: number) {
  const at = (i: number, v: number) => f.P(Math.cos((i * Math.PI) / 4) * r, v, r + Math.sin((i * Math.PI) / 4) * r);
  for (let i = 0; i < 8; i++) {
    const c = Math.cos(((i + 0.5) * Math.PI) / 4), s = Math.sin(((i + 0.5) * Math.PI) / 4);
    m.quad(at(i, -hw), at(i + 1, -hw), at(i + 1, hw), at(i, hw), TYRE, f.N(c, 0, s));
    for (const v of [-hw, hw]) m.tri(f.P(0, v, r), at(i, v), at(i + 1, v), TYRE, f.N(0, Math.sign(v), 0));
  }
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
