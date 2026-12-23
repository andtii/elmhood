// What a house's walls look like as seen (looks.ts): its windows' glazing bars, the colour of its
// corner boards and window casings, and the colour of its front door. The building shader draws
// all three from the building's seed; a seen house says them instead, and whether its boards stand
// or lie. They ride in the facade style's fraction (House - code / CODE_SCALE), so no
// vertex gets bigger. Pure, tested.
import { Color } from 'three';
import { parseColour } from './palette.ts';

/** the windows' glazing bars: none, one upright bar, or a cross (spröjs) */
export type SeenWindows = 'plain' | 'split' | 'cross';

/** corner boards and window casings, as one paints them here */
export const TRIM_PALETTE = ['#e9e6de', '#1c2124', '#2f4a36', '#5a2a20', '#8c8f8c', '#e8dcb0', '#55697a'] as const;
/** front doors */
export const DOOR_PALETTE = ['#e9e6de', '#1f3a2a', '#5a3a22', '#7c2219', '#16181a'] as const;

/** the code's place in the style: its number - code / CODE_SCALE, the code 1..1151: under half a style,
 *  and over 0.5, so the vertices keep it 32-bit (mesh-builder.ts `scattered`) */
export const CODE_SCALE = 2400;

const MULL: Record<SeenWindows, number> = { plain: 1, split: 2, cross: 3 };

/** The palette entry nearest a colour (1-based; 0 for none). */
export function nearest(palette: readonly string[], colour: string | undefined): number {
  const c = parseColour(colour);
  if (!c) return 0;
  const a = new Color(c);
  let best = 0, bestD = Infinity;
  palette.forEach((p, i) => {
    const b = new Color(p), d = (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2;
    if (d < bestD) { bestD = d; best = i + 1; }
  });
  return best;
}

export type SeenWalls = { windows?: SeenWindows; trimColour?: string; doorColour?: string; boards?: 'standing' | 'lying' };

/** What the shader takes for brick by its colour alone, brown to yellow; the rest it plasters (building-material.ts, the same number). */
export const BRICK_RED = 1.25;
/** What a wall of masonry says in its code: `laid`, brick that was seen as brick though its colour (white, grey) would have it plastered; else true. */
export function masonryOf(walls: string | undefined, seen: boolean | undefined, colour: string | undefined): true | 'laid' {
  const c = walls === 'brick' && seen ? parseColour(colour) : undefined, w = c && new Color(c);
  return w && w.r <= BRICK_RED * w.g ? 'laid' : true;
}

/** The code for what was seen of a house's walls (0: nothing, the seed decides). `brick`: a house of
 *  brick or render (FacadeStyle.BrickHouse), which then goes as House with the code saying so; 'laid': of brick whatever its colour. `asBoards`: such a wall with
 *  the windows of the boards that begin over it (cutsWindows), so that the two draw the same ones. */
export function facadeCode(seen: SeenWalls, brick: boolean | 'laid' = false, asBoards = false): number {
  const m = seen.windows ? MULL[seen.windows] : 0, t = nearest(TRIM_PALETTE, seen.trimColour), d = nearest(DOOR_PALETTE, seen.doorColour);
  if (!m && !t && !d && seen.boards !== 'lying' && brick !== 'laid' && !(brick && asBoards)) return 0;
  const kind = brick ? (brick === 'laid' ? 3 : 2) + (asBoards ? 2 : 0) : seen.boards === 'lying' ? 1 : 0;
  return m + 4 * (t + 8 * (d + 6 * kind));
}

/** The styles that carry a code: a house's, and a garage's or a shed's (FacadeStyle: a file of plain numbers, the shader's own). */
const CODED = [1, 7, 8];

/** The style value that carries a code: House's, for a garage or a shed its own (none: the style itself). */
export const withCode = (style: number, code: number) => (code ? (CODED.includes(style) ? style : 1) - code / CODE_SCALE : style);

/** The style without its code. */
export const plainStyle = (style: number) => Math.floor(style + 0.5);

/** And back: what a style value says (as the shader reads it). */
export function readCode(style: number): { style: number; mull: number; trim: number; door: number; lying: boolean; brick: boolean; laid: boolean; asBoards: boolean } {
  const s = plainStyle(style), f = style - s;
  const code = f >= 0 || !CODED.includes(s) ? 0 : Math.floor(-f * CODE_SCALE + 0.5);
  const kind = Math.floor(code / 192);
  return { style: s, mull: code % 4, trim: Math.floor(code / 4) % 8, door: Math.floor(code / 32) % 6, lying: kind === 1, brick: kind >= 2, laid: kind === 3 || kind === 5, asBoards: kind >= 4 };
}

/** A house's made-up windows with all round them reach from here over their storey's floor to so far under the next one's, and the front door so high (m; as the shader has them). */
const ROW = { from: 0.4, under: 0.45, most: 2.35 }, DOOR_TOP = 2.5;
/** Does a line `y` over the floor go through a row of made-up windows, or the front door in that wall? */
export function cutsWindows(y: number, levelHeight: number, door: boolean): boolean {
  const lv = Math.max(levelHeight, 2.2), k = Math.floor(y / lv), v = y - k * lv;
  return y > 0 && ((v > ROW.from && v < Math.min(ROW.most, lv - ROW.under)) || (door && y < DOOR_TOP));
}
/** The trim the shader would give a wooden house of that colour, as one of the palette's: said where two walls must have the same. */
export const trimOf = (wall: Color, seed: number) => TRIM_PALETTE[wall.r * 0.3 + wall.g * 0.59 + wall.b * 0.11 > 0.45 && (seed * 7.9) % 1 > 0.6 ? 1 : 0];

const lin = (hex: string) => {
  const c = new Color(hex); // three keeps colours linear: as the shader's vertex colours
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
};
const pick = (name: string, list: readonly string[]) =>
  `vec3 ${name}(float i) {\n${list.map((p, k) => `  if (i < ${k + 1}.5) return ${lin(p)};`).join('\n')}\n  return ${lin(list[list.length - 1])};\n}`;

/** The colours of the doors nobody has seen, each up to so much of the draw (0..1, linear), and the numbers that make the draws of the seed:
 *  a door's colour and at which side its handle is. The shader's lines are written from these (`DOOR_GLSL`), and an open door goes by them (home-doors.ts). */
const PAINTS = [[0.25, [0.025, 0.06, 0.035]], [0.5, [0.07, 0.035, 0.018]], [0.7, [0.08, 0.11, 0.15]], [0.85, [0.17, 0.025, 0.018]], [1, [0.7, 0.68, 0.62]]] as const;
const PAINT_DRAW = 13.7, HAND_DRAW = 29.3, fract = (v: number) => v - Math.floor(v);
const vec = (c: readonly number[]) => `vec3(${c.join(', ')})`;
/** The same for a seed: its colour, and the side of its handle along the wall (-1, 1). */
export const doorPaint = (seed: number): readonly [number, number, number] => (PAINTS.find(([to]) => fract(seed * PAINT_DRAW) < to) ?? PAINTS[4])[1];
export const doorHand = (seed: number): -1 | 1 => (fract(seed * HAND_DRAW) < 0.5 ? -1 : 1);
export const DOOR_GLSL = `vec3 fDoorPaint(float seed) { float d = fract(seed * ${PAINT_DRAW}); return ${PAINTS.slice(0, -1).map(([to, c]) => `d < ${to} ? ${vec(c)} : `).join('')}${vec(PAINTS[4][1])}; }
float fDoorHand(float seed) { return fract(seed * ${HAND_DRAW}) < 0.5 ? -1.0 : 1.0; }
`;

/** The shader's palettes and the code's numbers (the same lists, so the two never drift apart). */
export const SEEN_GLSL = `bool fCoded(float s) { return ${CODED.map((s) => `s == ${s}.0`).join(' || ')}; }\n${pick('fTrimSeen', TRIM_PALETTE)}\n${pick('fDoorSeen', DOOR_PALETTE)}\nconst float SEEN_SCALE = ${CODE_SCALE.toFixed(1)}, BRICK_RED = ${BRICK_RED.toFixed(2)};\n`;
