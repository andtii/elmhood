// A room lit by its own lamps, whatever the sky does: the light is worked out once, per vertex, and
// multiplied into the vertex colours, so the room is drawn with one unlit material (no light sources,
// no shadows to render). Large surfaces are built in cells (`sheet`), so a pool of light shows on them.
import type { BufferGeometry, Color } from 'three';
import type { MeshBuilder, V3 } from './mesh-builder.ts';

export type RoomLamp = {
  /** where it hangs (world) */
  at: V3;
  /** how far it reaches (m) */
  reach: number;
  /** its light on a surface right before it, per channel (1: the surface's own colour) */
  light: readonly [number, number, number];
};

/** The light at a point facing n: what is everywhere, and what each lamp gives it. */
export function lightOn(p: ArrayLike<number>, n: ArrayLike<number>, lamps: readonly RoomLamp[], ambient: readonly [number, number, number], out: [number, number, number] = [0, 0, 0]) {
  out[0] = ambient[0]; out[1] = ambient[1]; out[2] = ambient[2];
  for (const l of lamps) {
    const x = l.at[0] - p[0]!, y = l.at[1] - p[1]!, z = l.at[2] - p[2]!, d = Math.sqrt(x * x + y * y + z * z);
    if (d >= l.reach) continue;
    // a quarter of it comes back from walls and tables, so a face turned away isn't black
    const facing = d > 1e-6 ? 0.25 + 0.75 * Math.max(0, (x * n[0]! + y * n[1]! + z * n[2]!) / d) : 1;
    const k = facing * (1 - d / l.reach) ** 2;
    out[0] += l.light[0] * k; out[1] += l.light[1] * k; out[2] += l.light[2] * k;
  }
  return out;
}

/** Lights a finished geometry: its vertex colours times the light there (a colour never past white). */
export function bakeLamps(geo: BufferGeometry, lamps: readonly RoomLamp[], ambient: readonly [number, number, number]): BufferGeometry {
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), col = geo.getAttribute('color');
  const p = [0, 0, 0], n = [0, 0, 0], e: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i);
    n[0] = nor.getX(i); n[1] = nor.getY(i); n[2] = nor.getZ(i);
    lightOn(p, n, lamps, ambient, e);
    col.setXYZ(i, Math.min(1, col.getX(i) * e[0]), Math.min(1, col.getY(i) * e[1]), Math.min(1, col.getZ(i) * e[2]));
  }
  col.needsUpdate = true;
  return geo;
}

/** A flat rectangle from corner `o` along `a` and `b`, in cells of at most `cell` metres. */
export function sheet(m: MeshBuilder, o: V3, a: V3, b: V3, colour: Color, normal: V3, cell = 1) {
  const la = Math.hypot(...a), lb = Math.hypot(...b);
  const na = Math.max(1, Math.ceil(la / cell - 1e-6)), nb = Math.max(1, Math.ceil(lb / cell - 1e-6));
  const at = (i: number, j: number): V3 => [0, 1, 2].map((k) => o[k]! + (a[k]! * i) / na + (b[k]! * j) / nb) as V3;
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) m.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), colour, normal);
}
