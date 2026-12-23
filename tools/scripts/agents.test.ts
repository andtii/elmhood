// AGENTS.md and its sections in docs/agents/ are what every agent goes by: the files and commands they name have to be
// there. Only that they exist is looked at here, not that what is said of them is true. And AGENTS.md stays small: every
// agent carries it in each request it makes.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '../..');
/** The most AGENTS.md may weigh (bytes; some 11,000 tokens). Full? Move something to its section's file, don't raise it. */
const MOST = 44_000;
const sections = readdirSync(join(root, 'docs/agents')).map((f) => `docs/agents/${f}`);
const pages = ['AGENTS.md', ...sections].map((file) => ({ file, text: readFileSync(join(root, file), 'utf8').replaceAll('\r', '') }));
const text = pages.map((p) => p.text).join('\n');
/** What stands in backticks, with the file and line it is on. */
const quoted = pages.flatMap((p) => p.text.split('\n').flatMap((l, i) => [...l.matchAll(/`([^`]+)`/g)].map((m) => ({ said: m[1]!, at: `${p.file}:${i + 1}` }))));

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

test('AGENTS.md stays small, and its table has every section in docs/agents', () => {
  const main = pages[0]!.text;
  assert.ok(Buffer.byteLength(main) <= MOST, `AGENTS.md is ${Buffer.byteLength(main)} bytes, over ${MOST}: what only one part of the game needs goes in its file in docs/agents`);
  const rows = [...main.matchAll(/^\| (\d+) \| .* \| `(docs\/agents\/[^`]+)` \|$/gm)].map((m) => ({ n: Number(m[1]), file: m[2]! }));
  assert.deepEqual(rows.map((r) => r.file).sort(), [...sections].sort());
  const here = [...main.matchAll(/^## (\d+)\. /gm)].map((m) => Number(m[1])), all = [...here, ...rows.map((r) => r.n)];
  assert.equal(new Set(all).size, all.length, 'two sections with one number');
  for (const { n, file } of rows) {
    assert.ok(file.startsWith(`docs/agents/${String(n).padStart(2, '0')}-`), file);
    assert.ok(pages.find((p) => p.file === file)!.text.startsWith(`# ${n}. `), `${file} begins with "# ${n}. "`);
  }
});

test('every path AGENTS.md and its sections name exists', () => {
  const missing: string[] = [];
  let looked = 0;
  for (const { said, at } of quoted) {
    // a path from the root, perhaps with a name to fill in (<id>) or any (*, **)
    const path = /^((?:apps|packages|server|tools|town|deploy|docs|assets|news|\.github)\/[\w./+*<>@-]+)$/.exec(said)?.[1]?.replace(/\/$/, '');
    if (!path || LOCAL.test(path) || path in NOT_HERE) continue;
    looked++;
    if (there.has(path)) continue;
    if (/[*<]/.test(path)) {
      const re = new RegExp(`^${path.split(/(\*\*|\*|<\w+>)/).map((p) => (p === '**' ? '.*' : p === '*' || /^<\w+>$/.test(p) ? '[^/]*' : p.replace(/[.+]/g, '\\$&'))).join('')}$`);
      if ([...there].some((f) => re.test(f))) continue;
    }
    missing.push(`${at} ${said}`);
  }
  assert.deepEqual(missing, []);
  assert.ok(looked > 500, `only ${looked} paths found: has the way they are written changed?`);
  for (const p of Object.keys(NOT_HERE)) assert.ok(!there.has(p) && text.includes(p), `${p}: take it out of NOT_HERE`);
});

test('every pnpm command AGENTS.md and its sections name exists', () => {
  const scripts = new Set(Object.keys((JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: object }).scripts));
  /** pnpm's own. (`fetch` and `server` are too, and AGENTS.md tells them from ours.) */
  const own = new Set(['install', 'exec', 'run', 'fetch', 'server']);
  const missing: string[] = [];
  let looked = 0;
  // in backticks, and in the blocks of commands (what follows # there is said, not run)
  const run = pages.flatMap((p) => {
    let block = false;
    return p.text.split('\n').flatMap((l, i) => {
      if (/^\s*```/.test(l)) { block = !block; return []; }
      return block ? [{ said: l.replace(/#.*/, ''), at: `${p.file}:${i + 1}` }] : [];
    });
  });
  for (const { said, at } of [...quoted, ...run]) for (const m of said.matchAll(/(?:^|[ (])pnpm (?:run )?([a-z][\w:-]*)/g)) {
    looked++;
    if (!scripts.has(m[1]!) && !own.has(m[1]!)) missing.push(`${at} pnpm ${m[1]}`);
  }
  assert.deepEqual(missing, []);
  assert.ok(looked > 80, `only ${looked} commands found`);
});
