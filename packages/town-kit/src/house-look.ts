// What a generated house looks like: its type (low, storey and a half, two storeys), its walls and
// colours, all from its id, so everybody sees the same town. Älmhult's mix: falu red, white and
// yellow wood, and the brick bungalows of the 1960s and 70s. Pure, tested.
import { r2 } from '../../protocol/src/num.ts';
import { Color } from 'three';
import type { GenBuilding, XZ } from './types.ts';
import { FacadeStyle, facadeStyle, buildingSeed } from './facade.ts';
import { hashString } from '../../protocol/src/hash.ts';
import { parseColour, roofColour, wallColour } from './palette.ts';
import { villaAreas, type Again } from './villa-areas.ts';

/** A number 0..1 from a building's id. */
export const chance = (id: string, salt: string) => (hashString(`${id}/${salt}`) % 9973) / 9973;

/** Things to choose from, each with how often. */
export type Mix<T> = readonly (readonly [T, number])[];
/** One of a weighted list, for a number 0..1. */
export function weighted<T>(list: Mix<T>, r: number): T {
  let u = r * list.reduce((s, e) => s + e[1], 0);
  for (const [v, w] of list) { if (u < w) return v; u -= w; }
  return list[list.length - 1][0];
}

export type HouseType = 'low' | 'attic' | 'two';

/** Houses in a row (terraces) share one look: the row's. */
export const lookId = (b: Pick<GenBuilding, 'id' | 'row'>) => b.row ?? b.id;

/** A ridge this high over the walls has rooms under it. */
const ATTIC_ROOF = 3.4;
/** Walls this high over the floor have a second storey in them. */
const TWO_STOREYS = 4.4;

export function houseType(b: Pick<GenBuilding, 'id' | 'row' | 'area' | 'levels' | 'houseType'> & Partial<Pick<GenBuilding, 'heightSource' | 'height' | 'roof'>>): HouseType {
  if (b.houseType) return b.houseType;
  // measured (lm-roofs.ts in the pipeline): the walls and the roof say it themselves
  if (b.heightSource === 'laser' && b.height && b.roof)
    return b.height >= TWO_STOREYS ? 'two' : b.roof.height >= ATTIC_ROOF ? 'attic' : 'low';
  if (b.levels >= 2) return 'two';
  const r = chance(lookId(b), 'type');
  if (b.row) return r < 0.5 ? 'two' : 'low';
  if (b.area > 170) return r < 0.72 ? 'low' : 'attic';
  return r < 0.36 ? 'low' : r < 0.78 ? 'attic' : 'two';
}

const WOOD = [
  ['#84291c', 6], ['#7a241a', 3],                       // falu red
  ['#f1eee4', 5], ['#e9e6dc', 2],                       // white
  ['#e6d296', 3], ['#dcbf77', 2], ['#efe2b8', 2],       // yellow
  ['#b9bdb8', 2], ['#8f9ba0', 1], ['#a9b8a2', 1],       // grey, grey blue, grey green
  ['#cdbb9a', 1], ['#4e4a45', 1],                       // sand, tarred
] as const;
const BRICK = [['#8d4a35', 5], ['#7a3d2e', 3], ['#b58a5a', 3], ['#d8d3c6', 2]] as const;
const RENDER = [['#ece7da', 4], ['#e3d3a6', 2], ['#d9cdb9', 1]] as const;
const ROOF_TILES = [['#8c5a46', 5], ['#774838', 3], ['#3c3d3f', 5], ['#5a5c5e', 2], ['#5c4436', 1]] as const;

export type HouseLook = {
  type: HouseType;
  style: number;
  wall: Color; roof: Color;
  /** bargeboards, gutters, porch posts: as the shader's window casings (building-material.ts) */
  trim: Color;
};

const WHITE = new Color(0.8, 0.78, 0.72), DARK = new Color(0.06, 0.08, 0.09);

export function houseLook(b: GenBuilding): HouseLook {
  const id = lookId(b), type = houseType(b), r = chance(id, 'walls');
  const tagged = parseColour(b.colour);
  const brick = b.walls ? b.walls === 'brick' : !tagged && (type === 'low' ? r < 0.45 : type === 'attic' ? r < 0.12 : r < 0.1);
  const render = b.walls ? b.walls === 'render' : !tagged && !brick && type === 'two' && r < 0.35;
  const wall = new Color(tagged ?? weighted(brick ? BRICK : render ? RENDER : WOOD, chance(id, 'wall')));
  const roof = new Color(parseColour(b.roofColour) ?? weighted(ROOF_TILES, chance(id, 'roof')));
  const style = brick || render ? FacadeStyle.BrickHouse : FacadeStyle.House;
  const seed = buildingSeed(b.id), luma = wall.r * 0.3 + wall.g * 0.59 + wall.b * 0.11;
  // the same test as the shader's
  const dark = style === FacadeStyle.House && luma > 0.45 && (seed * 7.9) % 1 > 0.6;
  const trim = parseColour(b.trimColour);
  return { type, style, wall, roof, trim: trim ? new Color(trim) : dark ? DARK : WHITE };
}

/** Whether a building is drawn as a home with a garden: details, porch, chimney. */
export const isHouse = (b: GenBuilding) => facadeStyle(b) === FacadeStyle.House && b.area >= 45 && b.area < 420;
/** A home with a garden before it, not paving (protocol villaFronts.ts): a house, but a small one by the street is a garage as often, and the paving its drive. */
export const isVilla = (b: GenBuilding) => isHouse(b) && (b.area >= 75 || !!b.row);

/** The wall two buildings share, at least `min` metres of it: its direction, or null. */
function sharedWall(a: XZ[], b: XZ[], min: number): XZ | null {
  for (let i = 0; i < a.length; i++) {
    const [px, pz] = a[i], [qx, qz] = a[(i + 1) % a.length];
    const L = Math.hypot(qx - px, qz - pz);
    if (L < min) continue;
    const ux = (qx - px) / L, uz = (qz - pz) / L;
    for (let j = 0; j < b.length; j++) {
      const [rx, rz] = b[j], [sx, sz] = b[(j + 1) % b.length];
      const off = (x: number, z: number) => Math.abs((x - px) * uz - (z - pz) * ux), on = (x: number, z: number) => (x - px) * ux + (z - pz) * uz;
      if (off(rx, rz) > 0.3 || off(sx, sz) > 0.3) continue;
      const r = on(rx, rz), s = on(sx, sz);
      if (Math.min(L, Math.max(r, s)) - Math.max(0, Math.min(r, s)) >= min) return [ux, uz];
    }
  }
  return null;
}


/**
 * The pipeline gives every house without tags the same height. This gives each its own (from its
 * id), makes the small buildings sheds and garages, and finds the terraces: houses of one size
 * sharing walls get one look and one ridge along the row, and every house nobody has seen what is usual where it
 * stands (villa-areas.ts). A house whose roof was measured keeps its height, roof and ridge.
 * `skip`: hand-made ones, left as they are. `middle`: how far a place is from its town's middle (m). `again`: as villaAreas'.
 */
export function refineBuildings(list: readonly GenBuilding[], skip: (id: string) => boolean = () => false, middle = (x: number, z: number) => Math.hypot(x, z), again?: Again): GenBuilding[] {
  const out = list.map((b) => ({ ...b }));
  const houses = out.filter((b) => !skip(b.id) && (b.heightSource === 'default' || b.heightSource === 'laser') && facadeStyle(b) === FacadeStyle.House && b.area < 330);

  // out in the garden
  const outbuilding = new Set<GenBuilding>();
  for (const b of houses) {
    if (b.kind !== 'yes' || b.area >= 70) continue;
    const near = out.some((o) => o !== b && o.area > 85 && Math.hypot(o.obb.cx - b.obb.cx, o.obb.cz - b.obb.cz) < 28);
    if (near || b.area < 45) outbuilding.add(b);
  }
  for (const b of outbuilding) b.kind = b.area >= 24 ? 'garage' : 'shed';

  // terraces
  const homes = houses.filter((b) => !outbuilding.has(b));
  const row = new Map<GenBuilding, GenBuilding[]>(), along = new Map<GenBuilding, XZ>();
  for (let i = 0; i < homes.length; i++) for (let j = i + 1; j < homes.length; j++) {
    const a = homes[i], b = homes[j];
    if (Math.max(a.area, b.area) > 1.5 * Math.min(a.area, b.area)) continue;
    if (Math.hypot(a.obb.cx - b.obb.cx, a.obb.cz - b.obb.cz) > 40) continue;
    const w = sharedWall(a.footprint, b.footprint, 3.5);
    if (!w) continue;
    along.set(a, w); along.set(b, w);
    const all = [...new Set([...(row.get(a) ?? [a]), ...(row.get(b) ?? [b])])];
    for (const m of all) row.set(m, all);
  }
  // (a home cut out of one outline has its row: split-rows.ts)
  for (const [b, all] of row) b.row ??= all.reduce((s, m) => (m.id < s ? m.id : s), b.id);
  villaAreas(out, skip, middle, again);
  // a row's sheds were built with it: all alike, its colours where nobody has said theirs (beside brick, one of the wooden ones)
  const leaders = new Map(out.map((b) => [b.id, b]));
  for (const b of out) {
    if (!b.rowShed || skip(b.id)) continue;
    const of = leaders.get(b.rowShed), wood = of && of.walls !== 'brick' ? of.colour : undefined;
    b.colour ??= wood ?? `#${wallColour({ id: b.rowShed, kind: 'shed' }).getHexString()}`;
    b.roofColour ??= of?.roofColour ?? `#${roofColour({ id: b.rowShed, roof: { shape: 'gabled' } }).getHexString()}`;
  }

  for (const b of out) {
    if (skip(b.id) || b.heightSource !== 'default') continue;
    if (facadeStyle(b) === FacadeStyle.Shed && b.area < 40 && b.kind !== 'roof') {
      b.height = 2.2; b.levels = 1;
      if (b.roof.height > 0) b.roof = { ...b.roof, height: r2(Math.min(1.4, b.obb.wid * 0.3)) };
    } else if (facadeStyle(b) === FacadeStyle.Garage && b.area < 90) {
      b.height = 2.5; b.levels = 1;
      if (b.roof.height > 0) b.roof = { ...b.roof, height: r2(Math.min(1.8, b.obb.wid * 0.26)) };
    }
  }
  // the long narrow blocks of flats of the 1940s and 50s have low gabled roofs (the pipeline guesses flat)
  for (const b of out) if (!skip(b.id) && !b.roofSeen && b.kind === 'apartments' && b.roof.shape === 'flat' && b.heightSource !== 'osm' && b.heightSource !== 'laser'
    && b.levels <= 4 && b.rect >= 0.93 && !b.holes?.length && b.obb.wid >= 7 && b.obb.wid <= 15 && b.obb.len > b.obb.wid * 1.3 && chance(b.id, 'gable') < 0.6)
    b.roof = { ...b.roof, shape: 'gabled', height: r2(b.obb.wid * (0.17 + 0.07 * chance(b.id, 'pitch'))) };
  for (const b of homes) {
    // the ridge of a terrace runs along the row (across the walls the houses share)
    const w = along.get(b);
    if (w && !b.ridgeSeen && b.heightSource !== 'laser' && Math.abs(Math.cos(b.obb.angle) * w[0] + Math.sin(b.obb.angle) * w[1]) > 0.7)
      b.obb = { ...b.obb, angle: (b.obb.angle + Math.PI / 2) % Math.PI, len: b.obb.wid, wid: b.obb.len };
    const type = houseType(b);
    if (b.heightSource === 'laser') { b.levels = type === 'two' ? 2 : 1; continue; }
    b.height = type === 'two' ? 5.4 : type === 'attic' ? 3.4 : 3;
    if (type === 'two') b.levels = 2;
    if (b.roof.shape === 'flat') continue;
    const wid = Math.min(b.rowBody?.deep ?? b.obb.wid, 12);
    const height = b.roofHeightSeen ?? r2(type === 'two' ? Math.min(3, wid * 0.27) : type === 'attic' ? Math.min(4.6, wid * 0.44) : Math.min(3, wid * 0.24));
    // the pipeline's guess for an outline with corners is a hip; its wings get gables
    b.roof = { ...b.roof, height, shape: b.roof.shape === 'hipped' && b.rect < 0.82 && !b.roofSeen ? 'gabled' : b.roof.shape };
  }
  return out;
}
