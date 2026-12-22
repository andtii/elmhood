import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

// Workflows that run a script straight after the checkout, without `pnpm install`: whatever it
// imports, however far in, must be a file of ours or Node's own.
const ROOT = resolve(import.meta.dirname, '../..');
const SCRIPTS = ['pr-epic', 'wishes', 'notes-issues', 'check-scope', 'news'].map((s) => `tools/scripts/${s}.ts`);

/** The npm packages `file` needs to start, each with the file that asks for it. */
function packages(file: string, seen = new Set<string>()): string[] {
    if (seen.has(file)) return [];
    seen.add(file);
    const out: string[] = [];
    for (const m of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
        if (m[1].startsWith('.')) out.push(...packages(resolve(dirname(file), m[1]), seen));
        else if (!m[1].startsWith('node:')) out.push(`${relative(ROOT, file)} imports ${m[1]}`);
    }
    return out;
}

for (const s of SCRIPTS) test(`${s} runs without npm packages`, () => assert.deepEqual(packages(resolve(ROOT, s)), []));

test('a package is found, however far in', () => {
    assert.ok(packages(resolve(ROOT, 'packages/protocol/src/develop.ts')).some((l) => l.endsWith('imports @simplewebauthn/server')));
});
