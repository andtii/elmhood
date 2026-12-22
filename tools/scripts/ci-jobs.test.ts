import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { jobsFor, NOT_SERVER, SERVER_SHARDS } from './ci-jobs.ts';
import { PARTS } from './browser-steps.ts';

const root = resolve(import.meta.dirname, '..', '..');
const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
/** A job's text in ci.yml. */
const job = (name: string) => new RegExp(`^  ${name}:\\n(?:(?:    .*)?\\n)*`, 'm').exec(ci)?.[0] ?? assert.fail(`no job ${name}`);

test('one cabinet: the base and the arcade in the browser, no server', () => {
    const j = jobsFor(['apps/client/src/arcade/games/dart.ts', 'news/dart.json']);
    assert.deepEqual(j.browser, [1, 3]);
    assert.deepEqual(j.server, []);
});

test('what is not known, the server and all it is made from: every job', () => {
    for (const files of [null, [], ['something.new'], ['server/src/world.velt'], ['packages/protocol/src/games.ts'], ['.github/workflows/ci.yml'], ['town/tiles/+0_+0/games.json', 'news/a.json']]) {
        const j = jobsFor(files);
        assert.deepEqual([j.browser, j.server], [PARTS.map((_, i) => i + 1), [...SERVER_SHARDS]], String(files));
    }
});

test('the server is made of nothing that NOT_SERVER leaves out', () => {
    const all = (dir: string, re: RegExp) => (readdirSync(join(root, dir), { recursive: true }) as string[]).map((f) => `${dir}/${f.replaceAll('\\', '/')}`).filter((f) => re.test(f) && !/node_modules|\/target\//.test(f));
    const sources = [...all('server', /\.velt$/), ...all('packages', /\.ts$/)].filter((f) => !/packages\/.*\.test\.ts$/.test(f));
    assert.ok(sources.length > 100);
    for (const f of sources) {
        // paths in strings that lead out of its folder
        for (const m of readFileSync(join(root, f), 'utf8').matchAll(/['"`](?:\.\.?\/)+((?:apps|assets|docs|news|town)\/[^'"`\s]*)['"`]/g)) {
            assert.ok(!NOT_SERVER.test(m[1]!), `${f} uses ${m[1]}`);
        }
    }
});

test('ci.yml starts the jobs chosen here, and ok wants every job to have done what it was to', () => {
    assert.match(job('browser'), /needs: plan\n[^]*part: \$\{\{ fromJSON\(needs\.plan\.outputs\.browser\) \}\}/);
    assert.match(job('server'), /needs: plan\n[^]*shard: \$\{\{ fromJSON\(needs\.plan\.outputs\.server\) \}\}/);
    const jobs = [...ci.slice(ci.indexOf('\njobs:')).matchAll(/^  ([\w-]+):$/gm)].map((m) => m[1]!).filter((j) => j !== 'ok');
    const ok = job('ok');
    assert.match(ok, /^    if: always\(\)$/m);
    assert.deepEqual(/needs: \[(.*)\]/.exec(ok)![1]!.split(', ').sort(), jobs.toSorted());
    for (const j of jobs) assert.ok(ok.includes(`needs.${j}.result`), `ok doesn't look at ${j}`);
});
