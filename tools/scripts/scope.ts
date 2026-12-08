// Pure lane/scope rules for `pnpm check:scope` (see AGENTS.md). No I/O here so it's testable.
//
//   tile/<id>       town/tiles/<id>/** (except *.gen.json) + claims/<id>.md
//   core/<area>     anything except town/tiles/**; *.gen.json only if tools/pipeline/ also changed
//   vehicle/<name>  assets/vehicles/<name>/**
//   main            no lane: caller warns, nothing is a violation

export const TILE_ID_RE = /^[+-]\d+_[+-]\d+$/;
export const NAME_RE = /^[a-z0-9][a-z0-9._-]*$/;

export type ScopeResult = { lane: string; violations: string[] };

const isGen = (f: string) => f.endsWith('.gen.json');

/** Normalise a git path: forward slashes, no leading "./". */
function norm(f: string): string {
  return f.replace(/\\/g, '/').replace(/^\.\//, '');
}

export function checkScope(branch: string, files: string[]): ScopeResult {
  const paths = [...new Set(files.map(norm).filter((f) => f.length > 0))].sort();
  const b = branch.replace(/^refs\/heads\//, '');

  if (b === 'main') return { lane: 'main', violations: [] };

  const m = /^(tile|core|vehicle)\/(.+)$/.exec(b);
  if (!m) return { lane: 'unknown', violations: paths };
  const [, kind, name] = m;

  if (kind === 'tile') {
    if (!TILE_ID_RE.test(name)) return { lane: 'unknown', violations: paths };
    const dir = `town/tiles/${name}/`;
    const claim = `claims/${name}.md`;
    const ok = (f: string) => f === claim || (f.startsWith(dir) && !isGen(f));
    return { lane: `tile:${name}`, violations: paths.filter((f) => !ok(f)) };
  }

  if (kind === 'core') {
    if (!NAME_RE.test(name)) return { lane: 'unknown', violations: paths };
    const pipelineChanged = paths.some((f) => f.startsWith('tools/pipeline/'));
    const ok = (f: string) => {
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
