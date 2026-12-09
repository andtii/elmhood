// `pnpm release [<pr>...]`: the maintainer's release (AGENTS.md section 2). Squash-merges each
// given pull request after checking it again (open, not a draft, CI `ok` green, mergeable), waits
// for CI on the new main, deploys that commit from a temporary detached worktree next to this
// checkout, and checks the live site serves the new client and answers /health.
//
//   pnpm release 20 21            merge #20 and #21, then deploy
//   pnpm release                  deploy origin/main as it is
//   --no-deploy                   merge only
//   ELMHOOD_URL=https://…         the site to check (default https://elmhood.com)
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { GH_FIELDS, isReady, snapshot, type GhPr } from './prwatch-core.ts';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'no-deploy': { type: 'boolean', default: false } },
});
const SITE = (process.env.ELMHOOD_URL ?? 'https://elmhood.com').replace(/\/$/, '');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const run = (cmd: string, args: string[], cwd?: string) =>
  execFileSync(cmd, args, { encoding: 'utf8', cwd, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function fail(msg: string): never {
  console.error(`release: ${msg}`);
  process.exit(1);
}

// 1. Merge.
const merged: number[] = [];
for (const arg of positionals) {
  const n = Number(arg.replace(/^#/, ''));
  if (!Number.isInteger(n) || n <= 0) fail(`not a pull request number: ${arg}`);
  let snap = null;
  let head = '';
  for (let i = 0; i < 30; i++) { // GitHub needs a moment to compute mergeability and finish CI
    let raw: GhPr;
    try { raw = JSON.parse(run('gh', ['pr', 'view', String(n), '--json', GH_FIELDS])) as GhPr; } catch { snap = null; break; }
    snap = snapshot(raw);
    head = raw.headRefOid;
    if (snap.state !== 'OPEN' || (snap.ok !== 'PENDING' && snap.ok !== 'NONE' && snap.merge !== 'UNKNOWN')) break;
    await sleep(10_000);
  }
  if (!snap || !isReady(snap)) {
    console.log(`SKIP #${n}: ${snap ? `${snap.state}${snap.draft ? ' draft' : ''}, ok ${snap.ok}, ${snap.merge}` : 'not found'}`);
    continue;
  }
  const r = spawnSync('gh', ['pr', 'merge', String(n), '--squash', '--match-head-commit', head], { encoding: 'utf8' });
  if (r.status === 0) { merged.push(n); console.log(`merged #${n}: ${snap.title}`); }
  else console.log(`SKIP #${n}: merge failed: ${(r.stderr || r.stdout).trim().split('\n')[0]}`);
}
if (o['no-deploy']) process.exit(0);

// 2. Wait for CI on main.
// Another checkout of the same clone may be fetching at this moment ("cannot lock ref"): retry.
for (let i = 1; ; i++) {
  const r = spawnSync('git', ['fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main'], { encoding: 'utf8' });
  if (r.status === 0) break;
  if (i === 5) fail(`git fetch failed: ${(r.stderr || r.stdout).trim().split('\n')[0]}`);
  await sleep(3000);
}
const sha = run('git', ['rev-parse', 'origin/main']);
const s7 = sha.slice(0, 7);
console.log(`main ${s7}: ${run('git', ['log', '-1', '--format=%s', sha])}`);
let ci = '';
for (let i = 0; i < 90; i++) {
  ci = run('gh', ['run', 'list', '--branch', 'main', '--commit', sha, '--json', 'status,conclusion', '--jq', '.[0] // {} | "\\(.status) \\(.conclusion)"']);
  if (ci.startsWith('completed')) break;
  await sleep(10_000);
}
console.log(`CI on main: ${ci || 'none'}`);
if (ci !== 'completed success') fail('not deployed: CI on main is not green');

// 3. Deploy from a detached worktree beside the main checkout (never from a working checkout).
const common = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']);
const wt = join(dirname(dirname(common)), `deploy-${s7}`);
if (existsSync(wt)) fail(`${wt} exists: another release of ${s7} running? Remove it with git worktree remove --force`);
run('git', ['worktree', 'add', '-q', '--detach', wt, sha]);
let ok = false;
try {
  const step = (cmd: string, args: string[], cwd: string, timeoutMs: number) => {
    const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', timeout: timeoutMs });
    if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${r.error?.message ?? `exit ${r.status}`})`);
  };
  step('pnpm', ['install', '--frozen-lockfile', '--prefer-offline', '--reporter=silent'], wt, 600_000);
  step('pnpm', ['run', 'deploy'], join(wt, 'deploy/cloudflare'), 1_500_000);

  // 4. Check the live site.
  const built = readFileSync(join(wt, 'apps/client/dist/index.html'), 'utf8').match(/assets\/index-[^"]*\.js/)?.[0];
  let live = '';
  for (let i = 0; i < 9 && live !== built; i++) {
    if (i) await sleep(10_000);
    live = (await fetch(`${SITE}/?v=${Date.now()}`).then((r) => r.text()).catch(() => '')).match(/assets\/index-[^"]*\.js/)?.[0] ?? '';
  }
  console.log(`client bundle: built ${built}, live ${live || 'none'}`);
  const health = await fetch(`${SITE}/health`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.text()).catch((e) => `error: ${e}`);
  console.log(`health: ${health.trim()}`);
  // the game server's plain GET paths must reach it, not fall through to the client's index.html
  let routed = true;
  for (const path of ['/trains', '/planes', '/buses']) {
    const body = await fetch(`${SITE}${path}`, { signal: AbortSignal.timeout(60_000) }).then((r) => r.text()).catch((e) => `error: ${e}`);
    const bad = body.startsWith('error') || /^\s*<!doctype html/i.test(body);
    if (bad) routed = false;
    console.log(`${path}: ${bad ? `NOT the game server (${body.trim().slice(0, 60)})` : 'ok'}`);
  }
  ok = live === built && !health.startsWith('error') && routed;
} catch (e) {
  console.error(`release: ${(e as Error).message}`);
} finally {
  spawnSync('git', ['worktree', 'remove', '--force', wt]);
}
console.log(`${ok ? 'released' : 'RELEASE FAILED'}: ${merged.map((n) => `#${n}`).join(' ') || 'nothing merged'} -> ${s7}`);
process.exit(ok ? 0 : 1);
