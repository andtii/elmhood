// Pure lane/scope rules for `pnpm check:scope` (see AGENTS.md). No I/O here so it's testable.
//
//   tile/<id>       town/tiles/<id>/** (except *.gen.json); claims live on the `claims` branch
//   tile/<id>-<word> the same tile, the same scope and claim: a second piece of work on a tile whose
//                   tile/<id> branch is taken (tile/-1_-2-darts)
//   core/<area>     anything except town/tiles/** and town/sites/**; *.gen.json only if tools/pipeline/ also changed
//                   (core/places*: town/places.gen.json on its own too, a refresh;
//                   core/<town key>, a town of the region: that town's generated files on their own,
//                   town/areas/<key>/*.gen.json and town/tiles/<id>/*.gen.json of the tiles in its box)
//   site/<name>     town/sites/<name>/**: a site between the towns (apps/client/src/world/light/sites.ts)
//   vehicle/<name>  assets/vehicles/<name>/**
//   vehicle/<name>-<word> the same vehicle, a second piece of work on it whose vehicle/<name> branch is
//                   taken (vehicle/blaljus-steps): when <name>-<word> is no folder under assets/vehicles
//                   and <name> is (the longest that fits: a name may have a dash, volvo-240)
//   main            no lane: caller warns, nothing is a violation
//   every lane      news/<slug>.json, .jpg and .small.jpg: what players hear of it (AGENTS.md section 41)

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

const isGen = (f: string) => f.endsWith('.gen.json');

/** Normalise a git path: forward slashes, no leading "./". */
function norm(f: string): string {
  return f.replace(/\\/g, '/').replace(/^\.\//, '');
}

/** `towns`: the region's towns other than Älmhult, for their core/<key> lanes; `vehicles`: the
 *  folders under assets/vehicles, for vehicle/<name>-<word>. */
export function checkScope(branch: string, files: string[], towns: TownTiles[] = [], vehicles: readonly string[] = []): ScopeResult {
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
    // a town of the region's lane rebuilds that town (pnpm build-tile, build-streets, build-places
    // --area <town>) without a pipeline change: its own generated files, nobody else's
    const town = towns.find((t) => t.key === name);
    const ok = (f: string) => {
      if (places && f === 'town/places.gen.json') return true;
      if (town && townGen(town, f)) return true;
      if (isGen(f)) return pipelineChanged; // regenerated output must come with a pipeline change
      return !f.startsWith('town/tiles/') && !f.startsWith('town/sites/');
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
