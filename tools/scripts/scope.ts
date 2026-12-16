// Pure lane/scope rules for `pnpm check:scope` (see AGENTS.md). No I/O here so it's testable.
//
//   tile/<id>       town/tiles/<id>/** (except *.gen.json); claims live on the `claims` branch
//   tile/<id>-<word> the same tile, the same scope and claim: a second piece of work on a tile whose
//                   tile/<id> branch is taken (tile/-1_-2-darts)
//   core/<area>     anything except town/tiles/** and town/sites/**; *.gen.json only if tools/pipeline/ also changed
//                   (core/places*: town/places.gen.json and the towns' town/areas/<key>/places.gen.json on
//                   their own too, a refresh, and with a town's places the streets' data of that town;
//                   any core branch that changes town/buses.json or town/places.gen.json: the streets' data made
//                   from them too, town/streets.gen.json and town/tiles/<id>/streets.gen.json;
//                   core/<town key>, a town of the region: that town's generated files on their own,
//                   town/areas/<key>/*.gen.json and town/tiles/<id>/*.gen.json of the tiles in its box)
//                   and it may delete (never change or add) the files of tiles and sites lying wholly
//                   outside the kommun's border, as origin/main has the border (mayDelete below)
//   site/<name>     town/sites/<name>/**: a site between the towns (apps/client/src/world/light/sites.ts)
//   vehicle/<name>  assets/vehicles/<name>/**
//   vehicle/<name>-<word> the same vehicle, a second piece of work on it whose vehicle/<name> branch is
//                   taken (vehicle/blaljus-steps): when <name>-<word> is no folder under assets/vehicles
//                   and <name> is (the longest that fits: a name may have a dash, volvo-240)
//   main            no lane: caller warns, nothing is a violation
//   every lane      news/<slug>.json, .jpg and .small.jpg: what players hear of it (AGENTS.md section 41)

import { tileBounds } from '../../packages/protocol/src/grid.ts';
import { inKommun, outsideBy, type Kommun } from '../../packages/protocol/src/kommun.ts';

export const TILE_ID_RE = /^[+-]\d+_[+-]\d+$/;
export const NAME_RE = /^[a-z0-9][a-z0-9._-]*$/;
/** A tile branch's name: the id, and maybe a word after it (`-1_-2-darts`): lowercase letters and
 *  digits, starting with a letter, words joined by single dashes, at most 24 characters. */
export const TILE_BRANCH_RE = /^([+-]\d+_[+-]\d+)(?:-([a-z][a-z0-9]*(?:-[a-z0-9]+)*))?$/;

/** The tile id and the word of a tile branch's name, or null when it is none. */
export function tileBranch(name: string): { id: string; word?: string } | null {
  const m = TILE_BRANCH_RE.exec(name);
  if (!m || (m[2] && m[2].length > 24)) return null;
  return m[2] ? { id: m[1]!, word: m[2] } : { id: m[1]! };
}

/** The vehicle a vehicle branch's name is about: itself when it is a folder under assets/vehicles
 *  (or none is: a new vehicle), else the longest folder it starts with, followed by a word. */
export function vehicleOf(name: string, folders: readonly string[]): string {
  if (folders.includes(name)) return name;
  const fits = folders.filter((f) => name.startsWith(`${f}-`) && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name.slice(f.length + 1)));
  return fits.sort((a, b) => b.length - a.length)[0] ?? name;
}

const NEWS_RE = /^news\/[a-z0-9-]+\.(json|jpg|small\.jpg)$/;

export type ScopeResult = { lane: string; violations: string[] };

/** A town of the region (town/region.json, Älmhult left out) and the tiles of its box. */
export type TownTiles = { key: string; txMin: number; txMax: number; tyMin: number; tyMax: number };

/** Whether `f` is a generated file of the town `t`: in its own folder, or of a tile in its box. */
function townGen(t: TownTiles, f: string): boolean {
  if (!isGen(f)) return false;
  if (f.startsWith(`town/areas/${t.key}/`)) return !f.slice(`town/areas/${t.key}/`.length).includes('/');
  const m = /^town\/tiles\/([+-]\d+)_([+-]\d+)\/[^/]+$/.exec(f);
  if (!m) return false;
  const tx = Number(m[1]), ty = Number(m[2]);
  return tx >= t.txMin && tx <= t.txMax && ty >= t.tyMin && ty <= t.tyMax;
}

/** Whether `f` is the streets' data of the town `t`: its fingerprint, or of a tile in its box. */
const townStreets = (t: TownTiles, f: string) => f.endsWith('/streets.gen.json') && townGen(t, f);

/** What a core branch's deletions are judged by: the files the branch deletes, and from origin/main, never
 *  from the branch itself (it could move the border), the kommun's border and each site's place. */
export type Deletions = { files: readonly string[]; border: Pick<Kommun, 'rings'>; sites: Readonly<Record<string, readonly [number, number]>> };

/** A site's place says where its middle is, not how far it reaches: so far (m) from the border it is wholly outside. */
export const SITE_REACH = 250;

/** Does the straight line from a to b touch the box? */
function meets(ax: number, az: number, bx: number, bz: number, x0: number, z0: number, x1: number, z1: number): boolean {
  let t0 = 0, t1 = 1;
  for (const [p, d, lo, hi] of [[ax, bx - ax, x0, x1], [az, bz - az, z0, z1]] as const) {
    if (d === 0) { if (p < lo || p > hi) return false; continue; }
    const a = (lo - p) / d, b = (hi - p) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 <= t1;
}

/** Does the tile lie wholly outside the border: no part of it inside, and the border doesn't touch it? */
export function tileOutside(border: Pick<Kommun, 'rings'>, id: string): boolean {
  if (!TILE_ID_RE.test(id) || border.rings.length === 0) return false;
  const [tx, ty] = id.split('_').map(Number) as [number, number];
  const { minX, maxX, minZ, maxZ } = tileBounds(tx, ty);
  if (inKommun(border, (minX + maxX) / 2, (minZ + maxZ) / 2)) return false;
  for (const r of border.rings) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      if (meets(r[j]!, r[j + 1]!, r[i]!, r[i + 1]!, minX, minZ, maxX, maxZ)) return false;
    }
  }
  return true;
}

/** May a core branch delete `f`, a hand-made file of a tile or a site? Only where that lies wholly outside the kommun. */
export function mayDelete(f: string, d: Deletions): boolean {
  const m = /^town\/(tiles|sites)\/([^/]+)\/.+$/.exec(f);
  if (!m || !d.files.includes(f)) return false;
  if (m[1] === 'tiles') return tileOutside(d.border, m[2]!);
  const at = Object.hasOwn(d.sites, m[2]!) ? d.sites[m[2]!] : undefined;
  return at !== undefined && d.border.rings.length > 0 && outsideBy(d.border, at[0], at[1]) >= SITE_REACH;
}

/** A site's place as its site.ts writes it (`where: [x, z]` in plain numbers), or null. */
export function sitePlace(source: string): [number, number] | null {
  const m = /^\s*where: \[(-?\d+(?:\.\d+)?), (-?\d+(?:\.\d+)?)\],/m.exec(source);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

const isGen = (f: string) => f.endsWith('.gen.json');

/** Normalise a git path: forward slashes, no leading "./". */
function norm(f: string): string {
  return f.replace(/\\/g, '/').replace(/^\.\//, '');
}

/** `towns`: the region's towns other than Älmhult, for their core/<key> lanes; `vehicles`: the
 *  folders under assets/vehicles, for vehicle/<name>-<word>; `deletions`: what a core branch deletes
 *  (left out: it may delete nothing in tiles and sites). */
export function checkScope(branch: string, files: string[], towns: TownTiles[] = [], vehicles: readonly string[] = [], deletions?: Deletions): ScopeResult {
  const paths = [...new Set(files.map(norm).filter((f) => f.length > 0 && !NEWS_RE.test(f)))].sort();
  const b = branch.replace(/^refs\/heads\//, '');

  if (b === 'main') return { lane: 'main', violations: [] };

  const m = /^(tile|core|vehicle|site)\/(.+)$/.exec(b);
  if (!m) return { lane: 'unknown', violations: paths };
  const [, kind, name] = m;

  if (kind === 'tile') {
    const t = tileBranch(name);
    if (!t) return { lane: 'unknown', violations: paths };
    const dir = `town/tiles/${t.id}/`;
    const ok = (f: string) => f.startsWith(dir) && !isGen(f);
    return { lane: `tile:${t.id}`, violations: paths.filter((f) => !ok(f)) };
  }

  if (kind === 'core') {
    if (!NAME_RE.test(name)) return { lane: 'unknown', violations: paths };
    const pipelineChanged = paths.some((f) => f.startsWith('tools/pipeline/'));
    // town/places.gen.json also follows OSM and the tiles' hand-made doors (`pnpm run fetch places`,
    // `pnpm build-places`), so a places lane may refresh it without a pipeline change
    const places = /^places(-|$)/.test(name);
    // the same for the region's towns' places (`--area <town>`); a town's are in its streets' fingerprint,
    // so that town's streets are made again with them
    const refreshed = places ? towns.filter((t) => paths.includes(`town/areas/${t.key}/places.gen.json`)) : [];
    // a town of the region's lane rebuilds that town (pnpm build-tile, build-streets, build-places
    // --area <town>) without a pipeline change: its own generated files, nobody else's
    // `pnpm build-streets` reads the timetable and the places, and a test wants it run after either (streets-made.ts)
    const streets = paths.some((f) => f === 'town/buses.json' || f === 'town/places.gen.json');
    const town = towns.find((t) => t.key === name);
    const ok = (f: string) => {
      if (places && f === 'town/places.gen.json') return true;
      if (refreshed.some((t) => f === `town/areas/${t.key}/places.gen.json` || townStreets(t, f))) return true;
      if (town && townGen(town, f)) return true;
      if (streets && /^town\/(tiles\/[^/]+\/)?streets\.gen\.json$/.test(f)) return true;
      if (isGen(f)) return pipelineChanged; // regenerated output must come with a pipeline change
      if (!f.startsWith('town/tiles/') && !f.startsWith('town/sites/')) return true;
      return deletions !== undefined && mayDelete(f, deletions);
    };
    return { lane: `core:${name}`, violations: paths.filter((f) => !ok(f)) };
  }

  // a site between the towns (apps/client/src/world/light/sites.ts): its own folder
  if (kind === 'site') {
    if (!NAME_RE.test(name)) return { lane: 'unknown', violations: paths };
    const dir = `town/sites/${name}/`;
    return { lane: `site:${name}`, violations: paths.filter((f) => !f.startsWith(dir)) };
  }

  // vehicle
  if (!NAME_RE.test(name)) return { lane: 'unknown', violations: paths };
  const v = vehicleOf(name, vehicles), dir = `assets/vehicles/${v}/`;
  return { lane: `vehicle:${v}`, violations: paths.filter((f) => !f.startsWith(dir)) };
}
