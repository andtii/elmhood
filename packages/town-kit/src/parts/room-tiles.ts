// The tiled floor or panelled ceiling of a room one can walk into: whole tiles from the room's corner, the last ones
// cut at its walls, with joints between them. A tile is cut in four by what stands on it, for its shade there
// (lamplight.ts, `shadeCorners`), and is small enough itself for a lamp's light to fade over the room.
import type { Color } from 'three';
import type { LocalFrame } from '../hand.ts';
import { sheet, type RoomBox } from '../lamplight.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

export type RoomTiles = {
  /** a tile's side (m) */
  size: number;
  /** the colour of the tile i along u and j along v, its corner at (u, v); read at once, so it may be one and the same Color */
  colour: (i: number, j: number, u: number, v: number) => Color;
  /** what is seen between the tiles, and how wide it is (m); none: they lie edge to edge */
  joint?: { colour: Color; width: number };
  /** overhead, seen from below */
  ceiling?: boolean;
};

export function roomTiles(m: MeshBuilder, f: LocalFrame, r: RoomBox, { size, colour, joint, ceiling }: RoomTiles) {
  const y = ceiling ? r.y1 : r.y0, n = f.N(0, 0, ceiling ? -1 : 1), gap = (joint?.width ?? 0) / 2;
  if (joint) sheet(m, f.P(r.u0, r.v0, ceiling ? y + 0.004 : y - 0.004), f.N(r.u1 - r.u0, 0, 0), f.N(0, r.v1 - r.v0, 0), joint.colour, n, 1.2);
  const near = (u0: number, u1: number, v0: number, v1: number) => !ceiling && !!r.stands?.some((s) => u0 < s.u1 + 0.4 && u1 > s.u0 - 0.4 && v0 < s.v1 + 0.4 && v1 > s.v0 - 0.4);
  for (let i = 0, u = r.u0; u < r.u1 - 0.02; u = r.u0 + ++i * size) for (let j = 0, v = r.v0; v < r.v1 - 0.02; v = r.v0 + ++j * size) {
    const a = u + gap, b = v + gap, w = Math.min(u + size, r.u1) - gap - a, d = Math.min(v + size, r.v1) - gap - b;
    const k = near(a, a + w, b, b + d) ? 2 : 1, c = colour(i, j, u, v);
    for (let p = 0; p < k; p++) for (let q = 0; q < k; q++) {
      const u0 = a + (w * p) / k, u1 = a + (w * (p + 1)) / k, v0 = b + (d * q) / k, v1 = b + (d * (q + 1)) / k;
      m.quad(f.P(u0, v0, y), f.P(u1, v0, y), f.P(u1, v1, y), f.P(u0, v1, y), c, n);
    }
  }
}
