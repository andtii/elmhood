// What stands in a works' yard: stacks of pallets, wrapped goods on pallets, a skip.
import { Color } from 'three';
import { LocalFrame, frameBox } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import type { Yard } from '../yard.ts';

const TIMBER = new Color('#b0905f'), OLD = new Color('#8d8371'), WRAP = new Color('#dfe3e2'), CARD = new Color('#b08a5c'), RUST = new Color('#5d4a3c');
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
