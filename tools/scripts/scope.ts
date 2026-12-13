// Pure lane/scope rules for `pnpm check:scope` (see AGENTS.md). No I/O here so it's testable.
//
//   tile/<id>       town/tiles/<id>/** (except *.gen.json); claims live on the `claims` branch
//   core/<area>     anything except town/tiles/**; *.gen.json only if tools/pipeline/ also changed
//                   (core/places*: town/places.gen.json on its own too, a refresh)
//   vehicle/<name>  assets/vehicles/<name>/**
//   main            no lane: caller warns, nothing is a violation
//   every lane      news/<slug>.json, .jpg and .small.jpg: what players hear of it (AGENTS.md section 41)

export const TILE_ID_RE = /^[+-]\d+_[+-]\d+$/;
export const NAME_RE = /^[a-z0-9][a-z0-9._-]*$/;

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
    if (!TILE_ID_RE.test(name)) return { lane: 'unknown', violations: paths };
    const dir = `town/tiles/${name}/`;
    const ok = (f: string) => f.startsWith(dir) && !isGen(f);
    return { lane: `tile:${name}`, violations: paths.filter((f) => !ok(f)) };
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
