// Pure lane/scope rules for `pnpm check:scope` (see AGENTS.md). No I/O here so it's testable.
//
//   tile/<id>       town/tiles/<id>/** (except *.gen.json); claims live on the `claims` branch
//   tile/<id>-<word> the same tile, the same scope and claim: a second piece of work on a tile whose
//                   tile/<id> branch is taken (tile/-1_-2-darts)
//   core/<area>     anything except town/tiles/**; *.gen.json only if tools/pipeline/ also changed
//                   (core/places*: town/places.gen.json on its own too, a refresh)
//   vehicle/<name>  assets/vehicles/<name>/**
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

const NEWS_RE = /^news\/[a-z0-9-]+\.(json|jpg|small\.jpg)$/;

export type ScopeResult = { lane: string; violations: string[] };

const isGen = (f: string) => f.endsWith('.gen.json');

/** Normalise a git path: forward slashes, no leading "./". */
function norm(f: string): string {
  return f.replace(/\\/g, '/').replace(/^\.\//, '');
}

export function checkScope(branch: string, files: string[]): ScopeResult {
  const paths = [...new Set(files.map(norm).filter((f) => f.length > 0 && !NEWS_RE.test(f)))].sort();
  const b = branch.replace(/^refs\/heads\//, '');

  if (b === 'main') return { lane: 'main', violations: [] };

  const m = /^(tile|core|vehicle)\/(.+)$/.exec(b);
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
    const ok = (f: string) => {
      if (places && f === 'town/places.gen.json') return true;
      if (isGen(f)) return pipelineChanged; // regenerated output must come with a pipeline change
      return !f.startsWith('town/tiles/');
    };
    return { lane: `core:${name}`, violations: paths.filter((f) => !ok(f)) };
  }

  // vehicle
  if (!NAME_RE.test(name)) return { lane: 'unknown', violations: paths };
  const dir = `assets/vehicles/${name}/`;
  return { lane: `vehicle:${name}`, violations: paths.filter((f) => !f.startsWith(dir)) };
}
