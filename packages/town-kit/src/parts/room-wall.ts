// The inside of a wall of a room one can walk into: plaster over panelling, a skirting, a rail and a cornice, and its
// windows and doorways with their reveals, casings, sills and glazing bars. Its faces are cut finer towards the
// corners, so the light worked out per vertex (lamplight.ts, `shadeCorners`) can fade there.
import type { Color } from 'three';
import { frameBox, type LocalFrame } from '../hand.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';

/** An opening in the wall: from a0 to a1 along it, y0 to y1 above the frame's base. A doorway reaches the floor. */
export type RoomHole = { a0: number; a1: number; y0: number; y1: number };

export type RoomLook = {
  plaster: Color;
  skirting: Color;
  /** casings, sills and glazing bars */
  trim: Color;
  /** panelling up to `h` over the floor, with a rail on top of it */
  panel?: { h: number; colour: Color; rail: Color };
  cornice?: Color;
  /** glazing bars in the windows: one upright in the middle, one across at two thirds */
  bars?: boolean;
};

/** Where a stretch of `len` is cut: close to each end finer, else at most `cell` apart. */
export function cornerCuts(len: number, cell = 1.2): number[] {
  const near = [0.2, 0.55].filter((d) => d < len / 2 - 0.1), a = near[near.length - 1] ?? 0, mid = len - 2 * a;
  const n = Math.max(1, Math.ceil(mid / cell - 1e-6)), out = [0, ...near.slice(0, -1)];
  for (let i = 0; i <= n; i++) out.push(a + (mid * i) / n);
  for (const d of near.slice(0, -1).reverse()) out.push(len - d);
  out.push(len);
  return [...new Set(out.map((x) => Math.round(x * 1e4) / 1e4))];
}

const sorted = (list: number[]) => [...new Set(list.map((x) => Math.round(x * 1e4) / 1e4))].sort((a, b) => a - b);

/** The wall from `from` to `to` (u, v), facing `n` (a unit vector in the frame), from the floor y0 to the ceiling y1;
 *  its openings go `depth` metres back. */
export function roomWall(m: MeshBuilder, f: Pick<LocalFrame, 'P' | 'N'>, from: readonly [number, number], to: readonly [number, number], n: readonly [number, number], y0: number, y1: number, look: RoomLook, holes: readonly RoomHole[] = [], depth = 0.3) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]), tu = (to[0] - from[0]) / len, tv = (to[1] - from[1]) / len;
  const at = (a: number, y: number, out = 0): V3 => f.P(from[0] + tu * a + n[0] * out, from[1] + tv * a + n[1] * out, y);
  const face = f.N(n[0], n[1], 0), up = f.N(0, 0, 1), down = f.N(0, 0, -1), ahead = f.N(tu, tv, 0), back = f.N(-tu, -tv, 0);
  const isDoor = (h: RoomHole) => h.y0 <= y0 + 0.05;
  // the plaster and the panelling
  const top = look.panel ? y0 + look.panel.h : y0;
  const as = sorted([...cornerCuts(len), ...holes.flatMap((h) => [h.a0, h.a1])].filter((a) => a >= 0 && a <= len + 1e-3));   // (the cuts are rounded: the last may lie a hair past the end)
  const ys = sorted([...cornerCuts(y1 - y0).map((y) => y + y0), top, ...holes.flatMap((h) => [h.y0, h.y1])].filter((y) => y >= y0 - 1e-3 && y <= y1 + 1e-3));
  for (let i = 0; i + 1 < as.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
    const a0 = as[i]!, a1 = as[i + 1]!, p = ys[j]!, q = ys[j + 1]!, a = (a0 + a1) / 2, y = (p + q) / 2;
    if (a1 - a0 < 1e-3 || q - p < 1e-3 || holes.some((h) => a > h.a0 && a < h.a1 && y > h.y0 && y < h.y1)) continue;
    m.quad(at(a0, p), at(a1, p), at(a1, q), at(a0, q), y < top ? look.panel!.colour : look.plaster, face);
  }
  /** The stretches of the wall that no opening crosses between these heights; `edge`: their casings are clear too. */
  const clear = (p: number, q: number, edge = 0) => {
    let spans: [number, number][] = [[0, len]];
    for (const h of holes) if (h.y0 < q && h.y1 > p) spans = spans.flatMap(([a, b]): [number, number][] => [[a, Math.min(b, h.a0 - edge)], [Math.max(a, h.a1 + edge), b]]).filter(([a, b]) => b > a + 0.01);
    return spans;
  };
  /** A moulding along the wall: its front, its top and, when one sees it from below, its underside. */
  const strip = (p: number, q: number, out: number, colour: Color, under = false) => {
    for (const [a, b] of clear(p, q, CASING)) {
      m.quad(at(a, p, out), at(b, p, out), at(b, q, out), at(a, q, out), colour, face);
      m.quad(at(a, q, 0), at(a, q, out), at(b, q, out), at(b, q, 0), colour, up);
      if (under) m.quad(at(a, p, 0), at(b, p, 0), at(b, p, out), at(a, p, out), colour, down);
    }
  };
  strip(y0, y0 + 0.13, 0.022, look.skirting);
  if (look.panel) strip(top - 0.03, top + 0.04, 0.035, look.panel.rail, true);
  if (look.cornice) {
    const c = look.cornice, r = 0.12, s = Math.SQRT1_2, slant = f.N(n[0] * s, n[1] * s, -s);
    for (let i = 0; i + 1 < as.length; i++) m.quad(at(as[i]!, y1 - r, 0.012), at(as[i + 1]!, y1 - r, 0.012), at(as[i + 1]!, y1, r), at(as[i]!, y1, r), c, slant);
  }
  for (const h of holes) {
    const p = Math.max(h.y0, y0), q = Math.min(h.y1, y1), door = isDoor(h);
    // the reveals
    m.quad(at(h.a0, p), at(h.a0, p, -depth), at(h.a0, q, -depth), at(h.a0, q), look.plaster, ahead);
    m.quad(at(h.a1, p), at(h.a1, p, -depth), at(h.a1, q, -depth), at(h.a1, q), look.plaster, back);
    m.quad(at(h.a0, q), at(h.a1, q), at(h.a1, q, -depth), at(h.a0, q, -depth), look.plaster, down);
    if (!door) m.quad(at(h.a0, p), at(h.a1, p), at(h.a1, p - 0.03, -depth), at(h.a0, p - 0.03, -depth), look.trim, up);
    // boards round it, the head a little longer; a sill under a window
    const box = (a0: number, a1: number, b0: number, b1: number, o0: number, o1: number) => frameBox(m, { P: (a, o, y) => at(a, y, o), N: (a, o, y) => f.N(tu * a + n[0] * o, tv * a + n[1] * o, y) }, a0, a1, o0, o1, b0, b1, look.trim);
    box(h.a0 - CASING, h.a0, p, q, 0, 0.025); box(h.a1, h.a1 + CASING, p, q, 0, 0.025);
    box(h.a0 - CASING - 0.02, h.a1 + CASING + 0.02, q, q + CASING, 0, 0.035);
    if (door) continue;
    box(h.a0 - CASING - 0.04, h.a1 + CASING + 0.04, p - 0.04, p, 0, 0.12);
    if (!look.bars) continue;
    const mid = (h.a0 + h.a1) / 2, y = p + ((q - p) * 2) / 3, o = -depth * 0.55;
    box(mid - 0.025, mid + 0.025, p, q, o, o + 0.04); box(h.a0, h.a1, y - 0.025, y + 0.025, o, o + 0.04);
    box(h.a0, h.a0 + 0.045, p, q, o, o + 0.04); box(h.a1 - 0.045, h.a1, p, q, o, o + 0.04);
    box(h.a0, h.a1, p, p + 0.05, o, o + 0.04); box(h.a0, h.a1, q - 0.045, q, o, o + 0.04);
  }
}
/** How wide the boards round an opening are. */
const CASING = 0.09;

/** A radiator against such a wall: a panel with upright grooves on two feet, `len` long and `h` high, its middle at
 *  (u, v) on the wall's face, facing `n`. */
export function radiator(m: MeshBuilder, f: LocalFrame, u: number, v: number, n: readonly [number, number], y0: number, len: number, h: number, colour: Color, dark: Color) {
  const s = f.sub(u, v, Math.atan2(n[1], n[0]) - Math.PI / 2), L = len / 2, p = y0 + 0.12;   // (v: out from the wall)
  frameBox(m, s, -L, L, 0.05, 0.13, p, p + h, colour);
  const ribs = Math.max(2, Math.round(len / 0.09));
  for (let i = 1; i < ribs; i++) { const a = -L + (len * i) / ribs; m.quad(s.P(a - 0.012, 0.132, p + 0.04), s.P(a + 0.012, 0.132, p + 0.04), s.P(a + 0.012, 0.132, p + h - 0.04), s.P(a - 0.012, 0.132, p + h - 0.04), dark, s.N(0, 1, 0)); }
  for (const a of [-L + 0.15, L - 0.15]) frameBox(m, s, a - 0.02, a + 0.02, 0.07, 0.11, y0, p, dark, { under: false });
}
