import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { arcade } from '../../town/tiles/-1_-2/arcade.ts';
import { BASE, CABINET_FILES, MOVED, PARTS, partOf, RULES, SHARED, STEPS, stepsFor } from './browser-steps.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const SRC = 'apps/client/src/';
const read = (f: string) => readFileSync(join(ROOT, f), 'utf8');

/** Who imports what (not types only) in the client and the town, tests left out: [importer, imported], from the root. */
function imports(): [string, string][] {
    const out: [string, string][] = [];
    for (const dir of ['apps/client/src', 'town/tiles', 'town/sites', 'packages']) {
        for (const e of readdirSync(join(ROOT, dir), { recursive: true }) as string[]) {
            const f = posix.join(dir, e.replaceAll('\\', '/'));
            if (!/\.tsx?$/.test(f) || /\.test\.|node_modules/.test(f)) continue;
            for (const m of read(f).matchAll(/(?:import|export)\s(?!type\b)[^;'"]*?from\s*'(\.[^']+)'|import\s*\(?\s*'(\.[^']+)'/g)) out.push([f, posix.normalize(posix.join(posix.dirname(f), m[1] ?? m[2]!))]);
        }
    }
    return out;
}
const IMPORTS = imports();

test('one cabinet changed: the base and that cabinet', () => {
    const p = stepsFor([`${SRC}arcade/dart/view.ts`, `${SRC}arcade/games/dart.ts`, `${SRC}arcade/games/dart.test.ts`, 'apps/client/dart.html']);
    assert.deepEqual(p.steps, ['pages', 'load', 'arcade']);
    assert.deepEqual(p.cabinets, ['dart']);
});

test('what cabinets share, or a file no cabinet owns: every cabinet', () => {
    for (const f of ['session.ts', 'three.ts', 'games/cabinets.ts', 'games/kit.ts', 'nytt/view.ts']) {
        const p = stepsFor([`${SRC}arcade/dart/view.ts`, `${SRC}arcade/${f}`]);
        assert.deepEqual([p.steps, p.cabinets], [[...BASE, 'arcade'], null], f);
    }
});

test('two cabinets, and their news', () => {
    const p = stepsFor([`${SRC}arcade/tegel/view.ts`, `${SRC}arcade/games/algen.ts`, 'news/algen-3d.json', 'news/algen-3d.small.jpg']);
    assert.deepEqual(p.steps, ['pages', 'load', 'history', 'arcade']);
    assert.deepEqual(p.cabinets, ['algen', 'tegelkross']);
});

test('the games with steps of their own', () => {
    assert.deepEqual(stepsFor([`${SRC}discgolf/flight.ts`]).steps, [...BASE, 'lobby', 'resume', 'restart']);
    assert.deepEqual(stepsFor([`${SRC}court/CourtHud.tsx`]).steps, [...BASE, 'match']);
    assert.deepEqual(stepsFor([`${SRC}pool/lobby.tsx`]).steps, [...BASE, 'restart']);
});

test('only text or tests: the base', () => {
    assert.deepEqual(stepsFor(['AGENTS.md', 'docs/design/games.md', 'server/tests/pool.test.velt', 'packages/protocol/src/num.test.ts']).steps, [...BASE]);
});

test('anything else runs everything, whatever else changed', () => {
    for (const f of [`${SRC}arcade/store.ts`, `${SRC}net/net.ts`, `${SRC}nyttspel/Nytt.tsx`, `${SRC}arcadeold.ts`, 'packages/protocol/src/scores.ts', 'packages/gamekit/src/table.ts', 'server/src/arcade.velt',
        'apps/client/vite.config.ts', 'apps/client/index.html', 'apps/client/om.html', 'apps/client/package.json', 'package.json', 'pnpm-lock.yaml', '.github/workflows/ci.yml',
        'tools/scripts/browser-check.ts', 'tools/scripts/browser-steps.ts', 'town/tiles/-1_-2/arcade.ts', 'town/radio/stations/mockeln/songs/a.md', 'new-file']) {
        const p = stepsFor([`${SRC}arcade/dart/view.ts`, f]);
        assert.deepEqual([p.steps, p.cabinets], [[...STEPS], null], f);
        assert.match(p.why.join('\n'), new RegExp(f.replace(/[.+]/g, '\\$&')), f);
    }
    assert.deepEqual(stepsFor(null).steps, [...STEPS]);
    assert.deepEqual(stepsFor([]).steps, [...STEPS]);
});

test('every step of browser-check.ts is in STEPS, and the other way round', () => {
    const src = read('tools/scripts/browser-check.ts'), main = src.slice(src.indexOf('await town.serve();'));
    const used = new Set([...src.matchAll(/want\('(\w+)'\)/g)].map((m) => m[1]));
    assert.deepEqual([...used].sort(), [...STEPS].sort());
    const inMain = new Set([...main.matchAll(/want\('(\w+)'\)/g)].map((m) => m[1]));
    assert.deepEqual([...inMain].sort(), [...STEPS].sort());
});

test('CI runs every step in one job (every cabinet too), and every part', () => {
    assert.deepEqual(PARTS.flat().toSorted(), [...STEPS].sort());
    const p = stepsFor([`${SRC}arcade/dart/view.ts`]);
    assert.deepEqual(PARTS.map((_, i) => partOf(p, `${i + 1}`).steps), [['pages', 'load'], [], ['arcade'], []]);
    for (const n of ['0', '5', 'x', '']) assert.throws(() => partOf(p, n), /no part/);
    // everything: each game's machine in one of the jobs, and no step in two but the arcade
    const all = stepsFor(null), parts = PARTS.map((_, i) => partOf(all, `${i + 1}`));
    assert.deepEqual(parts.flatMap((q) => q.steps).toSorted(), [...STEPS, ...MOVED.map(() => 'arcade')].sort());
    const games = [...new Set(arcade(JSON.parse(read('town/tiles/-1_-2/tile.gen.json')))!.machines.map((m) => m.game))];
    assert.deepEqual(MOVED.flatMap((m) => m.games).filter((g) => !games.includes(g)), []);
    assert.deepEqual(parts.filter((q) => q.steps.includes('arcade')).flatMap((q) => q.cabinets ?? games.filter((g) => !q.not?.includes(g))).sort(), games.sort());
    // some cabinets: all of them in one job
    const pinball = stepsFor([`${SRC}arcade/pinball/view.ts`]);
    assert.deepEqual(PARTS.map((_, i) => partOf(pinball, `${i + 1}`)).filter((q) => q.steps.includes('arcade')), [{ steps: ['arcade'], cabinets: ['anga', 'mockeln', 'platta'] }]);
});

test('a file of a game that others use too is in SHARED', () => {
    // where a game is put into the page, and the check's hooks: the steps go through both
    const mounts = [`${SRC}Game.tsx`, `${SRC}Rest.tsx`, `${SRC}probe.ts`];
    const used = new Set<string>();
    for (const dir of ['arcade', 'court', 'discgolf', 'pool'].map((d) => `${SRC}${d}/`)) {
        assert.ok(RULES.some((r) => r.files.test(`${dir}x.ts`)), `${dir} has a line`);
        for (const [from, to] of IMPORTS) if (to.startsWith(dir) && !from.startsWith(dir) && !mounts.includes(from)) used.add(to);
    }
    assert.deepEqual([...used].sort(), [...SHARED].sort());
});

test("a cabinet's own file is used by no other cabinet", () => {
    const dir = `${SRC}arcade/`, owner = (f: string) => CABINET_FILES.findIndex((c) => f.startsWith(dir) && c.files.test(f.slice(dir.length)));
    // the lists of all cabinets, which load each by itself
    const lists = ['games/cabinets.ts', 'games/index.ts'].map((f) => dir + f);
    const bad = IMPORTS.filter(([from, to]) => owner(to) >= 0 && owner(from) !== owner(to) && !lists.includes(from)).map((i) => i.join(' uses '));
    assert.deepEqual(bad, []);
});

test('the pages in the build are not taken for cabinets\' own', () => {
    const inputs = [...read('apps/client/vite.config.ts').matchAll(/new URL\('\.\/([\w/-]+\.html)', import\.meta\.url\)/g)].map((m) => `apps/client/${m[1]}`);
    assert.ok(inputs.length >= 4);
    for (const f of inputs) assert.deepEqual(stepsFor([f]).steps, [...STEPS], f);
});
