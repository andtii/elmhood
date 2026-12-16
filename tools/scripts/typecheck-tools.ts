// `pnpm typecheck`, its second half: the tools and the pipeline. Node runs them without looking at
// types, so a name that has moved shows only when that very file is run. This fails on names and
// imports that aren't there; other type errors are only counted, until somebody has put them right.
//
//   node tools/scripts/typecheck-tools.ts [--all]      --all: write out the others too
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';

export type TypeError = { file: string; code: string; line: string };

/** What tsc says of a name or an import that isn't there, or is a type imported as a value. */
const MISSING = new Set([
  'TS2304', 'TS2552', 'TS2503', 'TS18004',                       // no such name
  'TS2305', 'TS2614', 'TS2724', 'TS2459', 'TS2460', 'TS2694',    // the module doesn't export it
  'TS1192', 'TS2613',                                            // no default export
  'TS2306', 'TS2307', 'TS2792', 'TS2882', 'TS7016',              // no such module
  'TS1361', 'TS1362', 'TS1371', 'TS1484', 'TS1485',              // a type where a value is needed
]);

/** Sorted from tsc's output (`--pretty false`): `broken` must be put right, `others` are counted. An
 *  error with no file is tsc not having got going (a wrong option, missing types): broken as well. */
export function sortErrors(out: string, isOurs: (file: string) => boolean): { broken: TypeError[]; others: TypeError[] } {
  const broken: TypeError[] = [], others: TypeError[] = [];
  for (const line of out.split(/\r?\n/)) {
    const m = /^(?:(.+?)\(\d+,\d+\): )?error (TS\d+): /.exec(line);
    if (!m) continue;
    const file = m[1] ?? '', code = m[2]!;
    if (file && !isOurs(file)) continue;   // the client and the Worker have checks with their own types
    const gone = !file || MISSING.has(code) || (code === 'TS2339' && line.includes("on type 'typeof import("));
    (gone ? broken : others).push({ file, code, line });
  }
  return { broken, others };
}

/** "TS2339 29, TS2345 10": how many of each, most first. */
export function countKinds(errors: readonly TypeError[]): string {
  const n = new Map<string, number>();
  for (const e of errors) n.set(e.code, (n.get(e.code) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c, k]) => `${c} ${k}`).join(', ');
}

if (import.meta.main) {
  const tools = resolve(import.meta.dirname, '..'), root = dirname(tools);
  const pkg = createRequire(join(root, 'apps/client/package.json')).resolve('typescript/package.json');
  const r = spawnSync(process.execPath, [join(dirname(pkg), 'bin/tsc'), '--noEmit', '--pretty', 'false', '-p', tools],
    { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  const { broken, others } = sortErrors(out, (f) => !relative(tools, resolve(root, f)).startsWith('..'));
  if (r.error || r.status === null || (r.status !== 0 && !/error TS\d+: /.test(out))) {
    console.error(`typecheck of the tools: tsc didn't run\n${r.error ?? out}`);
    process.exit(1);
  }
  if (process.argv.includes('--all')) for (const e of others) console.log(e.line);
  for (const e of broken) console.error(e.line);
  if (broken.length) {
    console.error(`typecheck of the tools: ${broken.length} name(s) or import(s) that aren't there`);
    process.exit(1);
  }
  console.log(`typecheck of the tools: every name and import is there${others.length ? ` (${others.length} other type errors, not failing yet: ${countKinds(others)}; --all lists them)` : ''}`);
}
