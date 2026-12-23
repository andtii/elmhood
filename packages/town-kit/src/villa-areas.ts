// What an ordinary house nobody has looked at is like: by the neighbourhood it stands in and its size, as
// Swedish villa areas are. A street of the 1910s has wooden houses with spröjs and verandas, one of the 1960s
// long brick bungalows, one of the 1970s low houses with a garage in them. No map
// says how old a house is: the neighbourhoods are made up here, older towards the middle of a town, the same
// ones for everybody and in every tile. What a line in the tile's looks.ts or OpenStreetMap says of a house beats it.
// It fills in what looks.ts would have said (tile-looks.ts), so nothing else needs to know. Pure, tested.
import { Color } from 'three';
import type { GenBuilding, XZ } from './types.ts';
import { chance, houseLook, isHouse, lookId, weighted, type Mix, type HouseType } from './house-look.ts';
import { parseColour } from './palette.ts';
import { yardOf } from './villa-yards.ts';
import { hashString } from '../../protocol/src/hash.ts';
import { TILE_SIZE } from '../../protocol/src/grid.ts';

/** `group`: the 1970s' and 80s' low houses, often with a garage in them. */
export type Era = 'old' | 'fifties' | 'brick' | 'group' | 'new';
type Porch = NonNullable<GenBuilding['porch']>;
type Pack = {
  types: Mix<HouseType>; walls: Mix<'wood' | 'brick' | 'render'>;
  wood: Mix<string>; brick: Mix<string>; render: Mix<string>; roofs: Mix<string>;
  /** on light walls, and on dark ones */ trim: Mix<string>; trimDark: Mix<string>;
  doors: Mix<string>; windows: Mix<'plain' | 'split' | 'cross'>; lying: number; chimney: number; porch: Mix<Porch>;
  /** how often: a garage in the house, a bay window, a storey and a half's dormers and of what kind, painted gables on brick */
  garage: number; bay: number; dormers: number; dormer: Mix<NonNullable<GenBuilding['dormer']>>; gable: number;
};
const WHITE = '#e9e6de', BLACK = '#1c2124', GREEN = '#2f4a36', OXBLOOD = '#5a2a20', GREY = '#8c8f8c', CREAM = '#e8dcb0';
const D = { white: WHITE, green: '#1f3a2a', brown: '#5a3a22', red: '#7c2219', black: '#16181a' };
const FALU = '#84291c', BRICKS = [['#8d4a35', 4], ['#7a3d2e', 3], ['#b58a5a', 3], ['#d8d3c6', 2], ['#5f3a30', 1]] as const;
const PLASTER = [['#ece7da', 4], ['#e3d3a6', 3], ['#d9cdb9', 2], ['#cfd6cc', 1], ['#e2c3a4', 1]] as const;

const GATES: Mix<string> = [['#e4e1d8', 4], ['#5a3a22', 2], ['#3b3d3e', 2], ['#7c2219', 1]];
/** The boards in the gables of the 1960s' brick houses. */
const GABLES: Mix<string> = [['#e4e1d8', 3], ['#4b4038', 3], ['#3b3d3e', 2], ['#cdbb9a', 1]];

export const PACKS: Record<Era, Pack> = {
  old: {
    types: [['attic', 5], ['two', 4]], walls: [['wood', 8], ['render', 1]],
    wood: [['#e6d296', 4], ['#dcbf77', 2], ['#f1eee4', 4], [FALU, 4], ['#c9d3c0', 2], ['#c8d2d6', 1], ['#e0b98f', 1]], brick: BRICKS, render: PLASTER,
    roofs: [['#8c5a46', 5], ['#774838', 3], ['#3c3d3f', 4]], trim: [[WHITE, 5], [GREEN, 2], [OXBLOOD, 1]], trimDark: [[WHITE, 1]],
    doors: [[D.green, 3], [D.brown, 3], [D.red, 1]], windows: [['cross', 6], ['split', 2]], lying: 0.25, chimney: 0.97, porch: [['gabled', 5], ['glazed', 3], ['flat', 1], ['steps', 4]],
    garage: 0, bay: 0.2, dormers: 0.6, dormer: [['frontis', 5], ['gabled', 3]], gable: 0,
  },
  fifties: {
    types: [['attic', 5], ['low', 3], ['two', 1]], walls: [['render', 4], ['wood', 4], ['brick', 2]],
    wood: [['#f1eee4', 3], ['#efe2b8', 3], ['#b9bdb8', 2], ['#a9b8a2', 2], [FALU, 2]], brick: BRICKS, render: PLASTER,
    roofs: [['#8c5a46', 4], ['#a0644a', 2], ['#774838', 2], ['#3c3d3f', 5]], trim: [[WHITE, 5], [GREY, 1], [OXBLOOD, 1]], trimDark: [[WHITE, 4], [CREAM, 1]],
    doors: [[D.brown, 5], [D.green, 2], [D.white, 1]], windows: [['split', 5], ['plain', 3]], lying: 0.2, chimney: 0.95, porch: [['hung', 3], ['flat', 1], ['gabled', 1], ['steps', 6]],
    garage: 0.15, bay: 0.15, dormers: 0.35, dormer: [['gabled', 5], ['shed', 2]], gable: 0.1,
  },
  brick: {
    types: [['low', 8], ['attic', 2]], walls: [['brick', 7], ['wood', 2], ['render', 1]],
    wood: [['#5b4636', 3], ['#cdbb9a', 2], ['#f1eee4', 2], ['#4e4a45', 1]], brick: BRICKS, render: PLASTER,
    roofs: [['#3c3d3f', 6], ['#5c4436', 2], ['#774838', 2], ['#5a5c5e', 1]], trim: [[WHITE, 3], [BLACK, 2], ['#5a2a20', 1]], trimDark: [[WHITE, 3], [BLACK, 2], [CREAM, 1]],
    doors: [[D.brown, 6], [D.white, 2], [D.black, 1]], windows: [['plain', 6], ['split', 2]], lying: 0.4, chimney: 0.75, porch: [['hung', 2], ['flat', 3], ['steps', 8]],
    garage: 0.45, bay: 0.2, dormers: 0.1, dormer: [['shed', 1]], gable: 0.65,
  },
  group: {
    types: [['low', 5], ['attic', 4], ['two', 2]], walls: [['wood', 8], ['brick', 2]],
    wood: [[FALU, 6], ['#f1eee4', 2], ['#8f9ba0', 2], ['#97a08c', 2], ['#8b8175', 2], ['#dcbf77', 1]], brick: BRICKS, render: PLASTER,
    roofs: [['#3c3d3f', 6], ['#5c4436', 2], ['#774838', 1]], trim: [[WHITE, 4], [BLACK, 2]], trimDark: [[BLACK, 3], [CREAM, 3], [WHITE, 2]],
    doors: [[D.brown, 3], [D.white, 2], [D.black, 2], [D.green, 1]], windows: [['plain', 5], ['split', 2]], lying: 0.6, chimney: 0.3, porch: [['steps', 8], ['hung', 2], ['flat', 2]],
    garage: 0.5, bay: 0.05, dormers: 0.15, dormer: [['shed', 2], ['gabled', 1]], gable: 0.4,
  },
  new: {
    types: [['two', 4], ['attic', 4], ['low', 3]], walls: [['wood', 9], ['render', 2]],
    wood: [['#f1eee4', 5], ['#d9dad6', 3], ['#a4abad', 2], ['#4b5256', 2], [FALU, 2], ['#efe2b8', 1]], brick: BRICKS, render: [['#eeece6', 3], ['#d5d3cd', 1]],
    roofs: [['#2f3133', 6], ['#8c5a46', 2], ['#5a5c5e', 1]], trim: [[WHITE, 5], [BLACK, 2]], trimDark: [[WHITE, 3], [BLACK, 1]],
    doors: [[D.white, 3], [D.black, 3], [D.green, 1], [D.brown, 1]], windows: [['split', 4], ['plain', 3], ['cross', 1]], lying: 0.35, chimney: 0.6, porch: [['flat', 3], ['gabled', 3], ['hung', 1], ['steps', 5]],
    garage: 0.25, bay: 0.25, dormers: 0.5, dormer: [['frontis', 4], ['gabled', 2], ['shed', 1]], gable: 0,
  },
};

/** How often a home does as its neighbourhood does (the neighbourhood's own draw from its age's mix) and not as it likes itself.
 *  Set by the homes seen in Street View (looks.ts, December 2026: 95 in four tiles of Älmhult, 331 in the villages), counted against
 *  their three nearest within 45 m: the same roof in 57–60 % of the pairs, wall make 59–71, porch 61–65, windows 67, garage or
 *  none 78, and colours of one family 33–49. Homes with one outline were no more alike in this than others, so nothing is said of
 *  them. Set to come out a little under that: real homes differ in more than what is drawn here. A few streets only: count again when
 *  more are seen (`pnpm audit:town --alike`). */
const HABIT = { walls: 0.5, colour: 0.25, roof: 0.2, porch: 0.4, windows: 0.5, boards: 0.35, chimney: 0.25, garage: 0.5 };

/** A neighbourhood's size (m): some five to fifteen houses. */
const CELL = 130;
export type Area = { id: string; era: Era };
/** The neighbourhood a place lies in: the nearest of the middles strewn over the world. `out`: how far from its town's middle (m). */
export function areaAt(x: number, z: number, out: number): Area {
  const i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL);
  let id = '', best = Infinity;
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    const k = `villa ${i} ${j}`, d = Math.hypot((i + 0.15 + 0.7 * chance(k, 'x')) * CELL - x, (j + 0.15 + 0.7 * chance(k, 'z')) * CELL - z);
    if (d < best) { best = d; id = k; }
  }
  const r = chance(id, 'era'), t = Math.min(1, out / 1600);
  // from the middle outwards: mostly old, then the 1950s and 60s, then groups and new houses
  const mix: Mix<Era> = [['old', 6 * (1 - t) ** 2 + 0.3], ['fifties', 4 * (1 - t) + 0.8], ['brick', 1 + 3 * t], ['group', 0.2 + 3.6 * t], ['new', 0.4 + 1.6 * t]];
  return { id, era: weighted(mix, r) };
}

const lum = (hex: string) => { const c = new Color(hex); return c.r * 0.3 + c.g * 0.59 + c.b * 0.11; };
/** How far apart two colours are as one sees them (0..1.7). */
export function colourGap(a: string | Color, b: string | Color): number {
  const [p, q] = [new Color(a), new Color(b)].map((c) => c.convertLinearToSRGB());
  return Math.hypot(p!.r - q!.r, p!.g - q!.g, p!.b - q!.b);
}

type Look = Required<Pick<GenBuilding, 'colour' | 'roofColour' | 'trimColour' | 'doorColour' | 'walls' | 'windows' | 'boards' | 'porch' | 'chimney' | 'bayWindow'>> & Pick<GenBuilding, 'garageDoor' | 'gableColour' | 'dormers' | 'dormer'> & { type: HouseType; /** the wall it would have had, had nobody said */ drawn: string };

/** A house's look, drawn by `own` from its age's mix, or by its neighbourhood's `area` where it does as the others there (HABIT). */
function lookOf(era: Era, area: string, own: string, size: number, seen?: string): Look {
  const p = PACKS[era], o = <T>(salt: string, m: Mix<T>) => weighted(m, chance(own, salt));
  const by = (what: keyof typeof HABIT) => (chance(own, `habit ${what}`) < HABIT[what] ? `${area} ${era}` : own);
  const f = <T>(what: keyof typeof HABIT, salt: string, m: Mix<T>) => weighted(m, chance(by(what), salt)), often = (what: keyof typeof HABIT, salt: string, share: number) => chance(by(what), salt) < share;
  const walls = f('walls', 'vwalls', p.walls), drawn = f('colour', 'vcolour', walls === 'wood' ? p.wood : walls === 'brick' ? p.brick : p.render), colour = parseColour(seen) ?? drawn;
  // a big plan is seldom two storeys of a small house
  const type = o('vtype', size > 190 ? p.types.map(([t, w]) => [t, t === 'low' ? w * 3 + 2 : t === 'attic' ? w : w * 0.3] as const) : p.types);
  return {
    type, drawn, walls, colour, roofColour: f('roof', 'vroof', p.roofs), trimColour: o('vtrim', lum(colour) < 0.18 ? p.trimDark : p.trim), doorColour: o('vdoor', p.doors),
    windows: f('windows', 'vwindows', p.windows), boards: often('boards', 'vlying', p.lying) ? 'lying' : 'standing', porch: f('porch', 'vporch', p.porch), chimney: often('chimney', 'vchimney', p.chimney),
    bayWindow: chance(own, 'vbay') < p.bay,
    ...(often('garage', 'vgarage', p.garage) ? { garageDoor: o('vgate', GATES) } : {}),
    ...(walls === 'brick' && chance(own, 'vgable') < p.gable ? { gableColour: o('vgables', GABLES) } : {}),
    ...(type === 'attic' ? { dormers: chance(own, 'vdormers') < p.dormers ? 1 as const : 0 as const, dormer: o('vdormer', p.dormer) } : {}),
  };
}

/** By home: which of its looks it takes (villaAreas). */
export type Again = Readonly<Record<string, number>>;
/** So many looks are tried for a house, the one with the fewest near copies round it kept. */
export const TRIES = 20;
/** Two houses nearer than this are neighbours (m). */
export const NEIGHBOURS = 45;
/** Walls closer in colour than this are the same to the eye. */
const SAME = 0.13;
/** Are two houses the same from across the street: as high, of one make, with roofs of one colour, and walls of one colour?
 *  (Whether a pitched roof gets a hip or gables is settled after this: refineBuildings.) */
export function nearCopy(a: GenBuilding, b: GenBuilding): boolean {
  const p = houseLook(a), q = houseLook(b);
  return p.type === q.type && p.style === q.style && (a.roof.shape === 'flat') === (b.roof.shape === 'flat') && colourGap(p.wall, q.wall) < SAME && colourGap(p.roof, q.roof) < SAME;
}

/** Of the looks of two kinds, which this is: near a tile's edge a house takes one of its own tile's kind when it can, and the
 *  tiles lie as on a chessboard, so it is no copy of one over the edge, which it knows nothing of (tiles load one by one).
 *  By the look as drawn, so that a line in looks.ts that gives a colour changes nothing else. */
const kindOf = (wall: string, roof: string) => hashString(`${wall} ${roof}`) % 2;
function edgeKind(x: number, z: number): number | null {
  const i = Math.floor(x / TILE_SIZE), j = Math.floor(z / TILE_SIZE), at = (v: number, k: number) => Math.min(v - k * TILE_SIZE, (k + 1) * TILE_SIZE - v);
  return Math.min(at(x, i), at(z, j)) < NEIGHBOURS ? Math.abs(i + j) % 2 : null;
}

/**
 * Gives every ordinary house in `list` (a tile's, its rows found) what nobody has said of its look. `out`: how far a
 * place is from its town's middle (m). The homes of a row are alike; the others try again when a neighbour got nearly the same.
 * `again`: the homes that would be copies of one over the tile's edge, which this tile can't see, each with the look it takes instead: the so-manieth it would
 *  have tried (tools/scripts/lookAgain.ts). They alone change: the rest have chosen by what they would have been.
 */
export function villaAreas(list: GenBuilding[], skip: (id: string) => boolean, out: (x: number, z: number) => number, again: Again = {}) {
  const others: [GenBuilding, Partial<GenBuilding>, Partial<GenBuilding>][] = [];
  const done: GenBuilding[] = [], leaders = new Map(list.map((b) => [b.id, b]));
  for (const b of [...list].sort((p, q) => (p.id < q.id ? -1 : 1))) {
    if (skip(b.id) || !isHouse(b)) continue;
    // a row goes by the house it is named after
    const id = lookId(b), at: XZ = [(leaders.get(id) ?? b).obb.cx, (leaders.get(id) ?? b).obb.cz], a = areaAt(at[0], at[1], out(at[0], at[1]));
    // now and then a house was built later than its neighbours
    const eras = Object.keys(PACKS) as Era[], era = chance(id, 'vlater') < 0.15 ? eras[hashString(`${id} era`) % eras.length]! : a.era;
    const near = done.filter((o) => !(b.row && o.row === b.row) && Math.hypot(o.obb.cx - b.obb.cx, o.obb.cz - b.obb.cz) < NEIGHBOURS);
    const kind = b.row ? null : edgeKind(b.obb.cx, b.obb.cz);
    const lookNo = (k: number) => {
      const own = k ? `${id} ${k}` : id, { type, drawn, ...look } = lookOf(k < 12 ? era : eras[k % eras.length]!, b.row ? id : a.id, own, b.row ? 0 : b.area, b.colour);
      // (a glazed veranda on a house of many corners, or with a tall flight of steps, is more triangles than a house may cost)
      if (look.porch === 'glazed' && (b.footprint.length > 4 || b.base - (b.ground ?? b.base) > 0.5)) look.porch = 'gabled';
      // what is known of it stays
      const known = Object.fromEntries(Object.keys(look).map((key) => [key, b[key as keyof GenBuilding]]).filter(([, v]) => v !== undefined));
      return { drawn, roof: look.roofColour, now: { ...look, ...known, ...(b.heightSource === 'default' && !b.houseType ? { houseType: type } : {}) } as Partial<GenBuilding> };
    };
    let best = Infinity, kept: Partial<GenBuilding> = {};
    for (let k = 0; k < (b.row ? 1 : TRIES) && best > 0; k++) {
      const { drawn, roof, now } = lookNo(k), copies = near.filter((o) => nearCopy({ ...b, ...now }, o)).length + (kind !== null && kindOf(drawn, roof) !== kind ? 0.5 : 0);
      if (copies < best) { best = copies; kept = now; }
    }
    if (again[b.id] !== undefined && !b.row) others.push([b, kept, lookNo(again[b.id]!).now]);
    Object.assign(b, kept);
    b.yard = yardOf(era, b.row ? id : a.id, id);
    done.push(b);
  }
  for (const [b, was, now] of others) {
    for (const key of Object.keys(was)) delete b[key as keyof GenBuilding];
    Object.assign(b, now);
  }
}
