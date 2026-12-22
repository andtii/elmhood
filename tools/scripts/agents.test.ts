// AGENTS.md is what every agent goes by: the files and commands it names have to be there. Only that they exist is
// looked at here, not that what is said of them is true.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '../..');
const text = readFileSync(join(root, 'AGENTS.md'), 'utf8');
/** What stands in backticks, with the line it is on. */
const quoted = text.split('\n').flatMap((l, i) => [...l.matchAll(/`([^`]+)`/g)].map((m) => ({ said: m[1]!, line: i + 1 })));

const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean);
const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard');
const there = new Set(files.flatMap((f) => f.split('/').map((_, i, p) => p.slice(0, i + 1).join('/'))));

/** Named, though the repository hasn't got it: each with why. */
const NOT_HERE: Record<string, string> = {
  'town/radio/covers': 'made by `pnpm radio cover` with the first cover',
  'server/.env': 'a machine\'s own keys',
};
/** What a tool writes on one machine. */
const LOCAL = /^(data|apps\/client\/node_modules)\//;

test('every path AGENTS.md names exists', () => {
  const missing: string[] = [];
  let looked = 0;
  for (const { said, line } of quoted) {
    // a path from the root, perhaps with a name to fill in (<id>) or any (*, **)
    const path = /^((?:apps|packages|server|tools|town|deploy|docs|assets|news|\.github)\/[\w./+*<>@-]+)$/.exec(said)?.[1]?.replace(/\/$/, '');
    if (!path || LOCAL.test(path) || path in NOT_HERE) continue;
    looked++;
    if (there.has(path)) continue;
    if (/[*<]/.test(path)) {
      const re = new RegExp(`^${path.split(/(\*\*|\*|<\w+>)/).map((p) => (p === '**' ? '.*' : p === '*' || /^<\w+>$/.test(p) ? '[^/]*' : p.replace(/[.+]/g, '\\$&'))).join('')}$`);
      if ([...there].some((f) => re.test(f))) continue;
    }
    missing.push(`AGENTS.md:${line} ${said}`);
  }
  assert.deepEqual(missing, []);
  assert.ok(looked > 500, `only ${looked} paths found: has the way they are written changed?`);
  for (const p of Object.keys(NOT_HERE)) assert.ok(!there.has(p) && text.includes(p), `${p}: take it out of NOT_HERE`);
});

test('every pnpm command AGENTS.md names exists', () => {
  const scripts = new Set(Object.keys((JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: object }).scripts));
  /** pnpm's own. (`fetch` and `server` are too, and AGENTS.md tells them from ours.) */
  const own = new Set(['install', 'exec', 'run', 'fetch', 'server']);
  const missing: string[] = [];
  let looked = 0;
  // in backticks, and in the blocks of commands (what follows # there is said, not run)
  let block = false;
  const run = text.split('\n').flatMap((l, i) => {
    if (/^\s*```/.test(l)) { block = !block; return []; }
    return block ? [{ said: l.replace(/#.*/, ''), line: i + 1 }] : [];
  });
  for (const { said, line } of [...quoted, ...run]) for (const m of said.matchAll(/(?:^|[ (])pnpm (?:run )?([a-z][\w:-]*)/g)) {
    looked++;
    if (!scripts.has(m[1]!) && !own.has(m[1]!)) missing.push(`AGENTS.md:${line} pnpm ${m[1]}`);
  }
  assert.deepEqual(missing, []);
  assert.ok(looked > 80, `only ${looked} commands found`);
});
