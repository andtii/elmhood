// How many homes there are in one outline of the map that is a row of them, where its own steps don't show it (town-kit's split-rows.ts):
// by what the map has round it. Four signs, each held against the rows whose homes are known (countHomes.test.ts); where they don't agree, or
// say nothing, the outline stays whole until somebody has seen it (`homes` in looks.ts, which always wins). What is found is written to
// packages/town-kit/src/homes-counted.ts, so a page has nothing to count. Run it after the tiles' buildings have changed:
//
//   node --experimental-transform-types tools/scripts/countHomes.ts           writes the file
//   node --experimental-transform-types tools/scripts/countHomes.ts --list    shows what it finds, and how it does on the known rows
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { axisOf, homesOf } from '../../packages/town-kit/src/split-rows.ts';
import { edgeDist } from '../../packages/protocol/src/segment.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import type { GenBuilding, GenTile } from '../../packages/town-kit/src/types.ts';
import { json } from './loadedTiles.ts';
import { townTileIds } from './midblocks.ts';

/** What a home's own shed or carport by a row may be (m²), and how far from the row's wall (m). */
const SHED = { min: 6, max: 30, off: 8 };
/** How much one step from shed to shed may differ from the usual (a share of it); how much a home's width may from the sheds' or the next row's. */
const EVEN = 0.16, FITS = 0.08;
/** Rows of one group of houses lie this near each other (m, middle to middle), and their homes are of one width. */
const GROUP = 300;
/** A home in a row is so wide (m). */
const HOME = { min: 6, max: 17 };

/** A row to be counted: which way it runs (a unit vector), where it begins along that and how long it is (m). */
export type Row = { b: GenBuilding; ux: number; uz: number; from: number; len: number };
export type Known = { row: Row; n: number };

const near = (p: Row, q: Row) => Math.hypot(p.b.obb.cx - q.b.obb.cx, p.b.obb.cz - q.b.obb.cz) < GROUP;
const median = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1]!;
/** So many homes of about `w` metres fill the row, or null when no whole number does. */
const fill = (len: number, w: number): number | null => { const n = Math.round(len / w); return n >= 2 && Math.abs(len / n - w) <= FITS * w ? n : null; };

/** The numbers in an address that names several (`Stenhuggarevägen 17,15,13`): each home's own; letters are the stairs of flats. */
export function byAddress({ b, len }: Row): number | null {
  const list = /\s(\d+(?:,\d+)+)$/.exec(b.address ?? '')?.[1]?.split(',');
  const n = list && new Set(list).size === list.length ? list.length : 0;
  return n > 1 && len / n >= HOME.min && len / n <= HOME.max ? n : null;
}

/** The sheds along one side of the row, one a home: at least three, evenly apart, and as many as homes of that width fill it; from one end to the other. */
export function bySheds(r: Row, sheds: readonly GenBuilding[]): GenBuilding[] | null {
  const side = (s: GenBuilding) => Math.sign(-(s.obb.cx - r.b.obb.cx) * r.uz + (s.obb.cz - r.b.obb.cz) * r.ux);
  const found = [1, -1].flatMap((k) => {
    const on = (s: GenBuilding) => s.obb.cx * r.ux + s.obb.cz * r.uz - r.from, there = sheds.filter((s) => side(s) === k).sort((p, q) => on(p) - on(q)), at = there.map(on);
    const steps = at.slice(1).map((u, i) => u - at[i]!), w = steps.length > 1 ? median(steps) : 0;
    if (w < HOME.min || w > HOME.max || steps.some((d) => Math.abs(d - w) > EVEN * w)) return [];
    return fill(r.len, (at[at.length - 1]! - at[0]!) / steps.length) === at.length ? [there] : [];
  });
  return found.length === 1 ? found[0]! : null;
}

/** The sheds that stand by each of `all`, by the row's id: each shed by the one row it is nearest to. */
function shedsBy(all: readonly Row[], list: readonly GenBuilding[]): Map<string, GenBuilding[]> {
  const off = (r: Row, s: GenBuilding) => (inRing(r.b.footprint, s.obb.cx, s.obb.cz) ? 0 : Math.min(...s.footprint.map(([x, z]) => edgeDist(r.b.footprint, x, z)), ...r.b.footprint.map(([x, z]) => edgeDist(s.footprint, x, z))));
  const small = list.filter((s) => s.area >= SHED.min && s.area <= SHED.max), own = new Map<string, GenBuilding[]>();
  for (const s of small) {
    const by = all.filter((r) => Math.hypot(r.b.obb.cx - s.obb.cx, r.b.obb.cz - s.obb.cz) < r.len / 2 + r.b.obb.wid + SHED.off).map((r) => ({ r, d: off(r, s) })).sort((p, q) => p.d - q.d)[0];
    if (by && by.d < SHED.off) own.set(by.r.b.id, [...own.get(by.r.b.id) ?? [], s]);
  }
  return own;
}

/** The sheds built with the rows (`homes`: how many each has): those of one size by its wall, nearly one to each home or more; the shed's id, and its row's. */
export function rowSheds(homes: readonly Known[], all: readonly Row[], list: readonly GenBuilding[]): Map<string, string> {
  const own = shedsBy(all, list);
  return new Map(homes.flatMap(({ row, n }) => {
    const by = own.get(row.b.id) ?? [], usual = by.length ? median(by.map((s) => s.area)) : 0, alike = by.filter((s) => Math.abs(s.area - usual) < 0.25 * usual);
    return alike.length >= Math.max(3, n - 1) ? alike.map((s) => [s.id, row.b.id] as const) : [];
  }));
}

/** How many homes each of `rows` has, where the map tells; `known`: the rows whose homes are known by their steps, or by somebody who saw them. */
export function countHomes(rows: readonly Row[], known: readonly Known[], list: readonly GenBuilding[]): Map<string, number> {
  const out = new Map<string, number>(), own = shedsBy([...rows, ...known.map((k) => k.row)], list);
  const sure: Known[] = [...known];
  for (const r of rows) {
    const signs = [byAddress(r), bySheds(r, own.get(r.b.id) ?? [])?.length ?? null].filter((n) => n !== null);
    if (signs.length && signs.every((n) => n === signs[0])) { out.set(r.b.id, signs[0]!); sure.push({ row: r, n: signs[0]! }); }
  }
  // the very twin of a counted one; and one the map calls a row, among counted rows: homes as wide as every one of theirs, or as large
  for (const r of rows) {
    if (out.has(r.b.id)) continue;
    const by = sure.filter((k) => near(k.row, r)), twin = by.filter((k) => k.row.b.footprint.length === r.b.footprint.length && Math.abs(k.row.b.area - r.b.area) < 0.03 * r.b.area && Math.abs(k.row.len - r.len) < 0.08 * r.len);
    const one = (l: (number | null)[]) => (l.length && l[0] !== null && l.every((n) => n === l[0]) ? l[0]! : null);
    const n = twin.length ? one(twin.map((k) => k.n)) : /terrace/.test(r.b.kind) ? one(by.map((k) => fill(r.len, k.row.len / k.n))) ?? one(by.map((k) => fill(r.b.area, k.row.b.area / k.n))) : null;
    if (n !== null && r.len / n >= HOME.min && r.len / n <= HOME.max) out.set(r.b.id, n);
  }
  return out;
}

/** What a dwelling in a row is on the map, and how large such an outline may be (m²), how high its walls (m): not a block of flats. */
const DWELLING = /^(yes|terrace|house|detached|semidetached_house|residential|bungalow|terrace;shed;yes)$/, SIZE = { min: 100, max: 1500 }, HIGH = 7;
export const rowOf = (b: GenBuilding): Row => ({ b, ...axisOf(b.footprint) });

/** Every town's outlines, by the map alone (what a tile's looks.ts says, or draws by hand, wins where a tile is loaded: so a line there never
 *  makes this file stale): the rows whose homes their steps show, those that may be rows, and all buildings. */
export function townRows(root: string): { known: Known[]; rows: Row[]; list: GenBuilding[] } {
  const known: Known[] = [], rows: Row[] = [], list: GenBuilding[] = [];
  for (const id of townTileIds(root)) for (const b of json<GenTile>(join(root, 'town/tiles', id, 'tile.gen.json'))!.buildings) {
    list.push(b);
    if (!DWELLING.test(b.kind) || b.area < SIZE.min || b.area > SIZE.max || b.holes?.length || b.levels > 2 || b.heightSource !== 'default' && b.height > HIGH) continue;
    const n = homesOf(b)?.length;
    if (n === undefined) rows.push(rowOf(b)); else known.push({ row: rowOf(b), n });
  }
  return { known, rows, list };
}

const lines = (l: Iterable<readonly [string, string | number]>) => [...l].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, v]) => `  '${id}': ${typeof v === 'number' ? v : `'${v}'`},\n`).join('');
/** The file with what was counted, and which sheds are a row's. */
export const asFile = (counted: ReadonlyMap<string, number>, sheds: ReadonlyMap<string, string>) => `// Written by tools/scripts/countHomes.ts - do not edit: how many homes there are in an outline of the map, by what the map has round it
// (its sheds, one a home; its addresses; the rows beside it). Nobody has seen these: \`homes\` in a tile's looks.ts wins over it.
export const HOMES_COUNTED: Readonly<Record<string, number>> = {
${lines(counted)}};
/** The sheds that stand along a row, one to a home, by their ids: which row. They were built with it, and look like it. */
export const ROW_SHEDS: Readonly<Record<string, string>> = {
${lines(sheds)}};
`;
/** All that is counted now. */
export function countTown(root: string) {
  const { known, rows, list } = townRows(root), counted = countHomes(rows, known, list), all = [...rows, ...known.map((k) => k.row)];
  return { known, rows, list, counted, sheds: rowSheds([...known, ...rows.flatMap((row) => { const n = counted.get(row.b.id); return n ? [{ row, n }] : []; })], all, list) };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const root = resolve(import.meta.dirname, '../..'), { known, rows, list, counted, sheds } = countTown(root);
  if (process.argv.includes('--list')) {
    for (const k of known) console.log(`known   ${k.row.b.id}: ${k.n} homes, counted ${countHomes([k.row], known.filter((o) => o !== k), list).get(k.row.b.id) ?? '-'}`);
    for (const r of rows) if (counted.has(r.b.id)) console.log(`counted ${r.b.id}: ${counted.get(r.b.id)} homes of ${(r.len / counted.get(r.b.id)!).toFixed(1)} m, ?pos=${Math.round(r.b.obb.cx)},${Math.round(r.b.obb.cz)}`);
  } else writeFileSync(join(root, 'packages/town-kit/src/homes-counted.ts'), asFile(counted, sheds));
}
