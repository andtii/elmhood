// What a large building nobody has said anything of is, how high, in what colour and of what: a works' hall, a shop, a school, a barn. The map
// calls most of them no more than a building, and by their size alone they became villas a hundred metres long. By the land they stand
// on, their size and who stands round them, all of it a guess, but for the ones a place is known to be in (kindByPlaces); what is tagged, measured or said in looks.ts stays as it is. As a tile
// is loaded, before refineBuildings. Pure, tested.
import { inRing } from '../../protocol/src/ring.ts';
import { r2 } from '../../protocol/src/num.ts';
import { blockColour } from './block-details.ts';
import { countryLook } from './country-look.ts';
import { FacadeStyle, facadeStyle } from './facade.ts';
import { chance, weighted } from './house-look.ts';
import type { GenBuilding, GenTile } from './types.ts';

/** From this ground on (m²) a building on works' or shops' land is one of theirs, and anywhere it is no villa. */
const THEIRS = 200, LARGE = 450;
/** Homes, and other large buildings, count as round it so near (m). */
const HOMES = 60, SIDE = 110;

const far = (a: GenBuilding, b: GenBuilding) => Math.hypot(a.obb.cx - b.obb.cx, a.obb.cz - b.obb.cz);
type Land = (kind: string) => boolean;

/** What a house is by the places known to be in it (their `kind` in places.gen.json): a preschool, a school, a health centre, a grocer's. Undefined
 *  where that says nothing of the house (an office may be in anything), or where they are of more than one sort. */
const HOLDS: Readonly<Record<string, string>> = { preschool: 'kindergarten', school: 'school', health: 'public', grocery: 'retail' };
export function kindByPlaces(places: readonly string[]): string | undefined {
  const all = places.map((k) => HOLDS[k]), one = all[0];
  return one && all.every((k) => k && (k === 'retail') === (one === 'retail')) ? one : undefined;
}

/** What an untagged one is, by the map's own words (`kind`): undefined where its size says it well enough. */
export function purposeOf(b: GenBuilding, on: Land, homes: number): string | undefined {
  if (b.kind !== 'yes' || b.area < THEIRS) return undefined;
  const style = facadeStyle(b), works = style === FacadeStyle.Industrial, pitched = b.roof.shape !== 'flat';
  if (on('industrial')) return works ? undefined : 'industrial';
  if (on('commercial')) return style === FacadeStyle.House || style === FacadeStyle.Office ? 'retail' : undefined;
  if (b.area < LARGE || works || style === FacadeStyle.Apartments) return undefined;
  // out by the fields a barn, or a hall where the roof is flat; among homes a school, a preschool, a home for the old
  if (!on('residential') && homes < 3) return pitched ? 'barn' : 'industrial';
  return pitched ? 'public' : undefined;
}

/** How high its walls are (m) where nobody measured them: by what it is and how large, each a little its own. */
export function heightOf(b: Pick<GenBuilding, 'id' | 'kind' | 'area'>, style: number): { height: number; levels: number } | null {
  const k = chance(b.id, 'high'), one = (from: number, to: number) => ({ height: r2(from + (to - from) * k), levels: 1 });
  if (style === FacadeStyle.Industrial) return b.area < 600 ? one(4.2, 5.4) : b.area < 2000 ? one(5, 7) : b.area < 8000 ? one(6.4, 8.6) : one(7.5, 10);
  if (style === FacadeStyle.Shop) return b.area < 600 ? one(3.6, 4.4) : one(4.4, 5.4);
  // (a pump house, a transformer: the map's `civic`)
  if (style === FacadeStyle.Office) return b.area < 200 ? one(2.8, 3.4) : chance(b.id, 'storeys') < (b.kind === 'school' ? 0.35 : 0.5) ? one(3.4, 4) : { height: r2(6.6 + 0.8 * k), levels: 2 };
  if (b.kind === 'barn' && b.area > 300) return one(3.8, 5);
  return null;
}

/** The roof of a hall or a shop that is a plain box nobody has measured: as often a low pitch of sheet metal as a flat one. (The map says flat of all it doesn't know.) */
export function roofOf(b: GenBuilding, style: number): GenBuilding['roof'] {
  const pitch = 0.09 + 0.07 * chance(b.id, 'pitch');
  return (style === FacadeStyle.Industrial || style === FacadeStyle.Shop) && b.roof.shape === 'flat' && b.rect > 0.92 && b.obb.wid < 32 && b.obb.wid > 7 && !b.holes?.length && chance(b.id, 'pitched') < 0.55
    ? { shape: 'gabled', height: r2(b.obb.wid * pitch), ridge: b.obb.angle } : b.roof;
}
const SHEETS = [['#2f3133', 3], ['#4a4c4e', 3], ['#8a8f91', 2], ['#6e2a20', 2]] as const;

/** What the lower part of a hall's walls is of, under the sheet metal and its high windows: brick or concrete elements, in a colour, so high (m); none for a third of them. */
export type LowerWall = { of: 'brick' | 'panels'; colour: string; h: number };
export function lowerOf(b: Pick<GenBuilding, 'id' | 'area' | 'height'>): LowerWall | undefined {
  const k = chance(b.id, 'lower'), pick = chance(b.id, 'lowerc');
  if (k < 0.33 || b.height < 3.8) return undefined;
  if (k < 0.62) return { of: 'brick', colour: weighted([['#8a4a38', 3], ['#a5674a', 2], ['#b98658', 2], ['#6e3b30', 1]], pick), h: 1.2 };
  // (up to where its windows begin: building-material.ts)
  return { of: 'panels', colour: weighted([['#bdbab2', 3], ['#a9a7a0', 2], ['#cfc9bb', 2], ['#8f918f', 1]], pick), h: r2(Math.max(1.2, Math.min(4.8, b.height - 2.1))) };
}

/** A tile's buildings with the large ones made what they are. `keep`: made by hand, or with a line of its own; `holds`: what a house is by the places in it (kindByPlaces). */
export function largeBuildings(list: readonly GenBuilding[], areas: GenTile['areas'], keep: (id: string) => boolean, holds: (id: string) => string | undefined = () => undefined): GenBuilding[] {
  const lands = areas.filter((a) => a.kind === 'industrial' || a.kind === 'commercial' || a.kind === 'residential');
  const large = list.filter((b) => b.area >= THEIRS), done: GenBuilding[] = [];
  return list.map((b) => {
    const small = b.kind === 'civic' && b.area >= 40;
    if (keep(b.id) || b.area < THEIRS && !small) return b;
    const on: Land = (kind) => lands.some((a) => a.kind === kind && inRing(a.ring, b.obb.cx, b.obb.cz)), homes = list.filter((o) => o !== b && o.area >= 60 && o.area < THEIRS && facadeStyle(o) === FacadeStyle.House && far(o, b) < HOMES).length;
    const kind = (b.kind === 'yes' ? holds(b.id) : undefined) ?? purposeOf(b, on, homes), o: GenBuilding = { ...b, ...(kind && { kind }) }, style = facadeStyle(o);
    if (o.kind === 'barn') {
      const { wall, roof } = countryLook(o);
      o.colour ??= `#${wall.getHexString()}`;
      o.roofColour ??= `#${roof.getHexString()}`;
    }
    if (b.heightSource === 'default') Object.assign(o, heightOf(o, style), { roof: roofOf(o, style) });
    if (o.roof.height > 0 && style === FacadeStyle.Industrial) o.roofColour ??= weighted(SHEETS, chance(o.id, 'sheet'));
    if (style === FacadeStyle.Industrial) o.lower ??= lowerOf(o);
    // no two alike side by side: another draw while a large one near it has that colour
    if (!o.colour && (style === FacadeStyle.Industrial || style === FacadeStyle.Office || style === FacadeStyle.Shop)) {
      const near = new Set([...done.filter((q) => far(q, o) < SIDE + Math.max(q.obb.len, o.obb.len) / 2).map((q) => q.colour), ...large.filter((q) => q.colour && far(q, b) < SIDE).map((q) => q.colour)]);
      for (let i = 0; i < 6; i++) { o.colour = `#${blockColour({ id: i ? `${b.id}${i}` : b.id }, style)!.getHexString()}`; if (!near.has(o.colour)) break; }
      done.push(o);
    }
    return o;
  });
}
