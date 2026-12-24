// Which windows of the ground floors are lit at what hour, for the light they throw outside (the client's sky/lamps.ts). The building's shader
// scatters the windows over a wall and says which rooms are lit (building-material.ts); this works out the same from the wall's own numbers. So what
// both ask is a hash without a sine: a sine of large numbers comes out differently on each graphics card, and here. Pure, tested.
import { FacadeStyle, bayWidth } from './facade.ts';
import { plainStyle } from './seen-facade.ts';

/** A room lit by a screen alone, bluish: its number is above this. */
export const COLD = 0.95;
/** What both of the houses' shaders ask (building-material.ts, plain-facade.ts), and the functions below: change them together. */
export const WINDOWS_GLSL = /* glsl */ `
#define COLD ${COLD}
// A steady number, 0..1, for two others.
float fSteady(vec2 p) {
  vec3 q = fract(vec3(p.x, p.y, p.x) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 7.77);
  return fract((q.x + q.y) * q.z);
}
// Is there a window in bay bi on storey lvl: when this is below so many of them as the house's kind has. edge: the wall's own number.
float fThere(float bi, float lvl, float edge) { return fSteady(vec2(bi + lvl * 31.0, edge * 97.0)); }
// The window's number: no two are quite alike.
float fNumber(float bi, float lvl, float edge, float seed) { return fSteady(vec2(bi * 3.0 + lvl, (edge + seed) * 61.0)); }
// The share of lit windows from which window n is lit.
float fLitFrom(float n, float seed) { return fSteady(vec2(n * 57.31, seed * 131.7)); }
// What light its room has: from a warm lamp to a screen.
float fRoomLight(float n, float seed) { return fSteady(vec2(n * 71.9 + 5.0, seed * 83.3)); }
`;
const f = Math.fround, fract = (v: number) => f(v - Math.floor(v));
function steady(x: number, y: number): number {
  let a = fract(f(f(x) * f(0.1031))), b = fract(f(f(y) * f(0.103))), c = fract(f(f(x) * f(0.0973)));
  const d = f(f(f(a * f(b + f(7.77))) + f(b * f(c + f(7.77)))) + f(c * f(a + f(7.77))));
  a = f(a + d); b = f(b + d); c = f(c + d);
  return fract(f(f(a + b) * c));
}

export const there = (bay: number, storey: number, edge: number) => steady(f(bay + storey * 31), f(f(edge) * f(97)));
export const windowNumber = (bay: number, storey: number, edge: number, seed: number) => steady(bay * 3 + storey, f(f(f(edge) + f(seed)) * f(61)));
export const litFrom = (n: number, seed: number) => steady(f(f(n) * f(57.31)), f(f(seed) * f(131.7)));
export const roomLight = (n: number, seed: number) => steady(f(f(f(n) * f(71.9)) + f(5)), f(f(seed) * f(83.3)));

/** So many of the bays of a house, and of a block of flats, have a window (`prob` in the shader). */
const PROB = { house: 0.82, flats: 0.96 };
/** A window's middle over the floor, and the highest one of a ground floor over the ground (m). */
const MIDDLE = 1.5, HIGHEST = 2.7;

type Drawn = { pos: ArrayLike<number>; fa: ArrayLike<number>; fb: ArrayLike<number> };

/** The windows of the homes' ground floors in what is drawn (a MeshBuilder's triangles): x, y, z of each one's middle, the way out (x, z), and the
 *  share of lit windows from which it is lit (`litFrom`); not those with a bluish light. `ground`: the ground's height. */
export function groundWindows({ pos, fa, fb }: Drawn, ground: (x: number, z: number) => number): number[] {
  const out: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, nz: number, n: number, seed: number) => {
    const over = y - ground(x + nx, z + nz);
    // (a pool of warm light under a bluish window is what one would notice, and the lamps' map has one colour)
    if (over > 0 && over < HIGHEST && roomLight(n, seed) <= COLD) out.push(x, y, z, nx, nz, litFrom(n, seed));
  };
  for (let v = 0; v < pos.length / 3; v += 3) {
    const b = v * 4, code = fb[b]!, style = plainStyle(code);
    if (code < 0.5) continue;
    const pane = style === FacadeStyle.Glass, house = style === FacadeStyle.House || style === FacadeStyle.BrickHouse;
    if (!pane && !house && style !== FacadeStyle.Apartments) continue;
    const L = fa[b + 2]!, doorU = fa[b + 3]!, seed = f(fb[b + 3]!);
    if (pane ? !(L > 0) : L < 1.5 || doorU <= -1.5 || fb[b + 1]! < 0) continue;
    const [u0, v0, u1, v1, u2, v2] = [fa[b]!, fa[b + 1]!, fa[b + 4]!, fa[b + 5]!, fa[b + 8]!, fa[b + 9]!], det = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
    if (Math.abs(det) < 1e-9) continue;
    const p = v * 3, P = (i: number, k: number) => pos[p + i * 3 + k]!;
    // the way out of the wall: straight across it, on the side the triangle faces
    let nx = (P(1, 1) - P(0, 1)) * (P(2, 2) - P(0, 2)) - (P(1, 2) - P(0, 2)) * (P(2, 1) - P(0, 1)), nz = (P(1, 0) - P(0, 0)) * (P(2, 1) - P(0, 1)) - (P(1, 1) - P(0, 1)) * (P(2, 0) - P(0, 0));
    const l = Math.hypot(nx, nz);
    if (l < 1e-9) continue;
    nx /= l; nz /= l;
    /** Where (u, w) of the wall is, if it is in this triangle. */
    const at = (u: number, w: number, n: number) => {
      const s = ((u - u0) * (v2 - v0) - (u2 - u0) * (w - v0)) / det, t = ((u1 - u0) * (w - v0) - (u - u0) * (v1 - v0)) / det;
      if (s < 0 || t < 0 || s + t >= 1) return;
      const [x, y, z] = [0, 1, 2].map((k) => P(0, k) + s * (P(1, k) - P(0, k)) + t * (P(2, k) - P(0, k))) as [number, number, number];
      add(x, y, z, nx, nz, n, seed);
    };
    if (pane) { at(0.5, 0.49, seed); continue; }
    const n = Math.max(1, Math.floor(L / bayWidth(style) + 0.5)), bay = L / n, edge = fract(f(f(f(L) * f(0.731)) + f(seed * f(13.13))));
    const from = Math.max(0, Math.floor(Math.min(u0, u1, u2) / bay)), to = Math.min(n - 1, Math.floor(Math.max(u0, u1, u2) / bay));
    if (Math.min(v0, v1, v2) > MIDDLE || Math.max(v0, v1, v2) < MIDDLE) continue;
    for (let i = from; i <= to; i++) {
      if (doorU >= 0 && Math.floor(doorU / bay) === i) continue;
      let r = there(i, 0, edge);
      if (house && n < 2.5) r *= 0.6;
      if (r < (house ? PROB.house : PROB.flats)) at((i + 0.5) * bay, MIDDLE, windowNumber(i, 0, edge, seed));
    }
  }
  return out;
}
