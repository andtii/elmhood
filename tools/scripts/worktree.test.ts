// `pnpm wt remove` and `pnpm wt done` as they are run, in a small repository of their own, with a stand-in for `gh`.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

const SCRIPT = join(import.meta.dirname, 'worktree.ts');
// (the stand-in is a shell script)
const skip = process.platform === 'win32';

/** A clone with the worktree of core/a, whose pull request #7 is merged as a squash: main has none of its commits. */
function town(t: TestContext) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'elmhood-wt-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const main = join(root, 'main'), wt = join(root, 'core-a'), bin = join(root, 'bin');
  // (nothing of whoever runs it: a git hook's own GIT_DIR would point at the real repository)
  const env: NodeJS.ProcessEnv = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))), PATH: `${bin}${delimiter}${process.env.PATH}`, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  for (const w of ['AUTHOR', 'COMMITTER']) { env[`GIT_${w}_NAME`] = 'ann'; env[`GIT_${w}_EMAIL`] = 'ann@example.com'; }
  const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const commit = (cwd: string, file: string) => { writeFileSync(join(cwd, file), file); git(cwd, 'add', '-A'); git(cwd, 'commit', '-q', '-m', `add ${file}`); };
  git(root, 'init', '-q', '--bare', 'origin.git');
  git(root, 'init', '-q', '-b', 'main', 'main');
  git(main, 'remote', 'add', 'origin', join(root, 'origin.git'));
  commit(main, 'one');
  git(main, 'push', '-q', 'origin', 'main');
  git(main, 'worktree', 'add', '-q', '-b', 'core/a', wt);
  commit(wt, 'two');
  mkdirSync(bin);
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\necho '[{"number":7,"headRefOid":"${git(wt, 'rev-parse', 'HEAD')}"}]'\n`);
  chmodSync(join(bin, 'gh'), 0o755);
  const run = (...args: string[]) => { const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: main, env, encoding: 'utf8' }); return { status: r.status, out: r.stdout + r.stderr }; };
  return { main, wt, git, commit, run, branch: () => git(main, 'branch', '--list', 'core/a') };
}

test('wt remove: a merged worktree with nothing more in it goes, and its branch', { skip }, (t) => {
  const w = town(t);
  assert.match(w.run('done').out, /pnpm wt remove core\/a/);
  const r = w.run('remove', 'core:a');
  assert.equal(r.status, 0, r.out);
  assert.ok(!existsSync(w.wt) && !w.branch());
});

/** Both say which, nothing goes, and --force removes it all the same. */
function stops(w: ReturnType<typeof town>, which: RegExp) {
  const list = w.run('done').out;
  assert.match(list, which);
  assert.doesNotMatch(list, /pnpm wt remove/);
  const r = w.run('remove', 'core:a');
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, which);
  assert.ok(existsSync(w.wt) && w.branch());
  const f = w.run('remove', 'core:a', '--force');
  assert.equal(f.status, 0, f.out);
  assert.ok(!existsSync(w.wt) && !w.branch());
}

test('wt remove: stops at a commit made after the merge', { skip }, (t) => {
  const w = town(t);
  w.commit(w.wt, 'three');
  stops(w, /1 commit\(s\).*#7.*add three/);
});

test('wt remove: stops at a changed file', { skip }, (t) => {
  const w = town(t);
  writeFileSync(join(w.wt, 'one'), 'changed');
  stops(w, /1 uncommitted.*\bone\b/);
});

test('wt remove: stops at a new file', { skip }, (t) => {
  const w = town(t);
  writeFileSync(join(w.wt, 'notes.md'), 'new');
  stops(w, /1 uncommitted.*notes\.md/);
});
