// A room lit by its own lamps, whatever the sky does: the light is worked out once, per vertex, and
// multiplied into the vertex colours, so the room is drawn with one unlit material (no light sources,
// no shadows to render). Large surfaces are built in cells (`sheet`), so a pool of light shows on them.
import type { BufferGeometry, Color } from 'three';
import type { LocalFrame } from './hand.ts';
import type { MeshBuilder, V3 } from './mesh-builder.ts';

export type RoomLamp = {
  /** where it hangs (world) */
  at: V3;
  /** how far it reaches (m) */
  reach: number;
  /** its light on a surface right before it, per channel (1: the surface's own colour) */
  light: readonly [number, number, number];
  /** on when the place is shut too */
  stays?: boolean;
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

/** A room's inside, in its building's frame, and what stands on its floor. */
export type RoomBox = { u0: number; u1: number; v0: number; v1: number; y0: number; y1: number; stands?: readonly { u0: number; u1: number; v0: number; v1: number }[] };

/** Less light where a room closes in: along its corners, where the floor meets the wall and, on the floor, under and
 *  close round what stands on it. Goes after or before bakeLamps: it only multiplies the vertex colours. */
export function shadeCorners(geo: BufferGeometry, f: LocalFrame, r: RoomBox, deep = 0.34, wide = 0.5): BufferGeometry {
  const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), col = geo.getAttribute('color');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - f.cx, z = pos.getZ(i) - f.cz, u = x * f.c + z * f.s, v = z * f.c - x * f.s, y = pos.getY(i) - f.base;
    const nx = nor.getX(i), nz = nor.getZ(i), nu = nx * f.c + nz * f.s, nv = nz * f.c - nx * f.s, ny = nor.getY(i);
    let k = 1;
    // each side of the room, but for the one the face itself lies along
    const side = (d: number, facing: number) => { if (facing < 0.7) k *= 1 - deep * Math.exp(-Math.max(0, d) / wide); };
    side(u - r.u0, nu); side(r.u1 - u, -nu); side(v - r.v0, nv); side(r.v1 - v, -nv); side(y - r.y0, ny); side(r.y1 - y, -ny);
    if (ny > 0.9 && y < r.y0 + 0.05) for (const s of r.stands ?? [])
      k *= 1 - 0.45 * Math.exp(-Math.hypot(Math.max(s.u0 - u, 0, u - s.u1), Math.max(s.v0 - v, 0, v - s.v1)) / 0.22);
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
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

/** A room's light twice over: its colours with every lamp, which the geometry keeps, and those with only
 *  the lamps that stay on when the place is shut (and `dim` of what is everywhere), in
 *  `userData.shut` for whoever draws it to swap in, beside its own colours in no light at all (`userData.bare`). */
export function bakeOpenAndShut(geo: BufferGeometry, lamps: readonly RoomLamp[], ambient: readonly [number, number, number], dim = 0.5): BufferGeometry {
  const col = geo.getAttribute('color'), own = col.clone();
  geo.setAttribute('color', own);
  bakeLamps(geo, lamps.filter((l) => l.stays), [ambient[0] * dim, ambient[1] * dim, ambient[2] * dim]);
  geo.setAttribute('color', col);
  geo.userData.shut = own;
  geo.userData.bare = col.clone();
  return bakeLamps(geo, lamps, ambient);
}

/** The same for what shines by itself (lamps' mouths, shelves lit from behind): out when the place is
 *  shut, but for what hangs within `near` metres of a lamp that stays on. */
export function shutGlow(geo: BufferGeometry, lamps: readonly RoomLamp[], out = 0.14, near = 0.6): BufferGeometry {
  const pos = geo.getAttribute('position'), shut = geo.getAttribute('color').clone(), on = lamps.filter((l) => l.stays);
  for (let i = 0; i < pos.count; i++) {
    if (on.some((l) => Math.hypot(l.at[0] - pos.getX(i), l.at[1] - pos.getY(i), l.at[2] - pos.getZ(i)) < near)) continue;
    shut.setXYZ(i, shut.getX(i) * out, shut.getY(i) * out, shut.getZ(i) * out);
  }
  geo.userData.shut = shut;
  return geo;
}
