// Velt 0.6.0 can compile a method wrongly, in a release build with wrong values and no word of it, when
// the program has a generic bound by a structure (`T extends { x: number }`, or a `type`): velt #5455.
// So nothing the game server is made of has one; a class as the bound is another thing, and is fine.
// To be taken away when we are on a Velt with the fix.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';

const root = resolve(import.meta.dirname, '..', '..');
const bare = (text: string) => text.replace(/\/\*[^]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

/** The server's sources and every file of ours they import, without their comments. */
function sources(): Map<string, string> {
    const dir = join(root, 'server/src'), files = new Map<string, string>();
    const todo = readdirSync(dir).filter((f) => f.endsWith('.velt')).map((f) => join(dir, f));
    for (let f = todo.pop(); f; f = todo.pop()) {
        if (files.has(f)) continue;
        const text = bare(readFileSync(f, 'utf8'));
        files.set(f, text);
        for (const [, path] of text.matchAll(/\bfrom\s+['"](\.[^'"]+)['"]/g)) {
            const at = resolve(dirname(f), path!);
            todo.push(/\.(ts|velt)$/.test(at) ? at : at + (at.startsWith(dir) ? '.velt' : '.ts'));
        }
    }
    return files;
}

/** The bounds in `text` that aren't one of `classes`. */
const loose = (text: string, classes: Set<string>) =>
    [...text.matchAll(/[<,]\s*(\w+)\s+extends\s+(?:(\w+)(?=\s*[,>=])|[^,>]+)/g)].filter((m) => !m[2] || !classes.has(m[2])).map((m) => m[0]);

test('no generic the server is made of is bound by a structure', () => {
    const files = sources(), classes = new Set([...files.values()].flatMap((t) => [...t.matchAll(/\bclass\s+(\w+)/g)].map((m) => m[1]!)));
    assert.ok([...files.keys()].some((f) => f.endsWith('packages/sports/src/team.ts')), 'the shared files are read too');
    assert.deepEqual([...files].flatMap(([f, t]) => loose(t, classes).map((b) => `${relative(root, f)}: ${b}`)), []);
});

test('what counts as one', () => {
    const c = new Set(['Chair']);
    for (const t of ['f<T extends { x: number }>(o: T)', 'f<K, T extends {\n  x: number }>(o: T)', 'class A<T extends Spot> {}', 'f<T extends Chair & { x: number }>()']) assert.equal(loose(t, c).length, 1, t);
    for (const t of ['f<T extends Chair>(o: T)', 'class Seat extends Chair {', 'f<T>(o: T)']) assert.equal(loose(t, c).length, 0, t);
});
