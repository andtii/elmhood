import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countKinds, sortErrors } from './typecheck-tools.ts';

const ours = (f: string) => f.startsWith('tools/');

test('a moved export, a missing name and a missing module fail; other type errors are counted', () => {
  const { broken, others } = sortErrors([
    "tools/scripts/photosBrief.ts(4,21): error TS2305: Module '\"../../packages/protocol/src/photoview.ts\"' has no exported member 'distanceTo'.",
    "tools/pipeline/src/shop-fronts.ts(88,9): error TS2304: Cannot find name 'dot'.",
    "tools/scripts/a.ts(1,1): error TS2307: Cannot find module './gone.ts' or its corresponding type declarations.",
    "tools/scripts/b.ts(9,4): error TS2339: Property 'gone' does not exist on type 'typeof import(\"/x/num\")'.",
    "tools/scripts/c.ts(9,4): error TS2339: Property 'x' does not exist on type '{}'.",
    "tools/scripts/c.ts(12,4): error TS2345: Argument of type 'A' is not assignable to parameter of type 'B'.",
    "  Type 'A' is missing the following properties",
    "tools/scripts/c.ts(14,4): error TS2345: Argument of type 'A' is not assignable to parameter of type 'B'.",
  ].join('\n'), ours);
  assert.deepEqual(broken.map((e) => e.code), ['TS2305', 'TS2304', 'TS2307', 'TS2339']);
  assert.equal(countKinds(others), 'TS2345 2, TS2339 1');
});

test("files that aren't ours are left to their own check", () => {
  const r = sortErrors("deploy/cloudflare/src/players.ts(3,1): error TS2552: Cannot find name 'D1Database'.", ours);
  assert.deepEqual(r, { broken: [], others: [] });
});

test("tsc that didn't get going is a failure, not a clean result", () => {
  const r = sortErrors("error TS2688: Cannot find type definition file for 'node'.\n", ours);
  assert.deepEqual(r.broken.map((e) => e.code), ['TS2688']);
});
