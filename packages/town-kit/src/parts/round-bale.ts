// A round bale of silage in white plastic, lying on its side: a farm keeps them in rows behind the barn.
import { Color } from 'three';
import type { V3 } from '../mesh-builder.ts';
import { spot, type Yard } from '../yard.ts';

const PLASTIC = new Color('#e4e6e4'), END = new Color('#d3d7d5');

/** `angle`: the way its axis runs; `r`: how thick it is, `l`: how long (m). It has sunk a little where it lies. */
export function roundBale(b: Yard, x: number, z: number, angle: number, r = 0.65, l = 1.22, sides = 10) {
  const f = spot(b, x, z, angle), y = r * 0.93;
  const at = (k: number, u: number, q = r): V3 => { const t = (2 * Math.PI * k) / sides; return f.P(u, q * Math.cos(t), Math.max(-0.05, y + q * Math.sin(t))); };
  for (let k = 0; k < sides; k++) {
    const t = (2 * Math.PI * (k + 0.5)) / sides, n = f.N(0, Math.cos(t), Math.sin(t));
    b.m.quad(at(k, -l / 2), at(k + 1, -l / 2), at(k + 1, l / 2), at(k, l / 2), PLASTIC, n);
    for (const s of [-1, 1]) b.m.tri(f.P((s * l) / 2, 0, y), at(k, (s * l) / 2), at(k + 1, (s * l) / 2), END, f.N(s, 0, 0));
    if (b.solid !== b.m) b.solid.quad(at(k, -l / 2), at(k + 1, -l / 2), at(k + 1, l / 2), at(k, l / 2), PLASTIC, n);
  }
}
