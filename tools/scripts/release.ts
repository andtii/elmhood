// `pnpm release [<pr>...]`: the maintainer's release (AGENTS.md section 2). Squash-merges each
// given pull request after checking it again (open, not a draft, CI `ok` green, mergeable), waits
// for CI on the new main, deploys that commit from a temporary detached worktree next to this
// checkout, and checks the live site serves the new client and answers /health. Then the issues of
// the players' wishes that are live with it are marked done.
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
import { readNews } from './newsFiles.ts';
import { doneSteps, wishesToMark, type MarkedIssue } from './wishesDone.ts';
import { liveLine } from './releaseLive.ts';
import { afterCi, afterMergeFailed, askAgain, waitBefore } from './releaseRetry.ts';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'no-deploy': { type: 'boolean', default: false } },
});
const SITE = (process.env.ELMHOOD_URL ?? 'https://elmhood.com').replace(/\/$/, '');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The game server's first reply to a `hello` at `version` (no token), or `error: …`. */
function helloReply(url: string, version: number): Promise<string> {
  return new Promise((done) => {
    let ws: WebSocket;
    const t = setTimeout(() => { done('error: no reply in 15 s'); ws?.close(); }, 15_000);
    const end = (s: string) => { clearTimeout(t); done(s); ws.close(); };
    try { ws = new WebSocket(url); } catch (e) { clearTimeout(t); done(`error: ${e}`); return; }
    ws.onopen = () => ws.send(JSON.stringify({ type: 'hello', name: 'release-check', version }));
    ws.onmessage = (ev) => end(String(ev.data));
    ws.onerror = () => end('error: socket error');
  });
}
const run = (cmd: string, args: string[], cwd?: string) =>
  execFileSync(cmd, args, { encoding: 'utf8', cwd, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/** `run`, asked again after a dropped connection (releaseRetry.ts); a real answer throws as before. */
async function ask(cmd: string, args: string[], cwd?: string): Promise<string> {
  for (let n = 1; ; n++) {
    try { return run(cmd, args, cwd); } catch (e) {
      const err = e as { stderr?: string; message?: string };
      const out = `${err.stderr ?? ''}\n${err.message ?? ''}`;
      if (!askAgain(n, out)) throw e;
      console.log(`(${cmd} ${args[0]} ${args[1] ?? ''}: ${out.trim().split('\n')[0]}; asking again in ${waitBefore(n) / 1000} s)`);
      await sleep(waitBefore(n));
    }
  }
}
/** A page of the live site as text, fetched again after a network error (not after an answer). */
async function fetchText(url: string, timeoutMs = 60_000): Promise<string> {
  for (let n = 1; ; n++) {
    try { return await fetch(url, { signal: AbortSignal.timeout(timeoutMs) }).then((r) => r.text()); } catch (e) {
      if (n >= 4) return `error: ${e}`;
      await sleep(waitBefore(n));
    }
  }
}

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
    try { raw = JSON.parse(await ask('gh', ['pr', 'view', String(n), '--json', GH_FIELDS])) as GhPr; } catch { snap = null; break; }
    snap = snapshot(raw);
    head = raw.headRefOid;
    if (snap.state !== 'OPEN' || (snap.ok !== 'PENDING' && snap.ok !== 'NONE' && snap.merge !== 'UNKNOWN')) break;
    await sleep(10_000);
  }
  if (!snap || !isReady(snap)) {
    console.log(`SKIP #${n}: ${snap ? `${snap.state}${snap.draft ? ' draft' : ''}, ok ${snap.ok}, ${snap.merge}` : 'not found'}`);
    continue;
  }
  // a dropped connection may have lost GitHub's answer: look before sending the merge again, never twice
  for (let k = 1; ; k++) {
    const r = spawnSync('gh', ['pr', 'merge', String(n), '--squash', '--match-head-commit', head], { encoding: 'utf8' });
    if (r.status === 0) { merged.push(n); console.log(`merged #${n}: ${snap.title}`); break; }
    const out = (r.stderr || r.stdout || r.error?.message || '').trim();
    let state: string | null = null;
    try { state = (JSON.parse(await ask('gh', ['pr', 'view', String(n), '--json', 'state'])) as { state: string }).state; } catch { state = null; }
    const next = afterMergeFailed(out, state, k);
    if (next === 'merged') { merged.push(n); console.log(`merged #${n}: ${snap.title} (its answer was lost: ${out.split('\n')[0]})`); break; }
    if (next === 'skip') { console.log(`SKIP #${n}: merge failed: ${out.split('\n')[0]}`); break; }
    console.log(`(merge #${n}: ${out.split('\n')[0]}; still open, merging again in ${waitBefore(k) / 1000} s)`);
    await sleep(waitBefore(k));
  }
}
if (o['no-deploy']) process.exit(0);

// 2. Wait for CI on main.
// Another checkout of the same clone may be fetching at this moment ("cannot lock ref"): retry.
async function newestMain(): Promise<string> {
  for (let i = 1; ; i++) {
    const r = spawnSync('git', ['fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main'], { encoding: 'utf8' });
    if (r.status === 0) return run('git', ['rev-parse', 'origin/main']);
    if (i === 5) fail(`git fetch failed: ${(r.stderr || r.stdout).trim().split('\n')[0]}`);
    await sleep(3000);
  }
}
const tell = (c: string) => console.log(`main ${c.slice(0, 7)}: ${run('git', ['log', '-1', '--format=%s', c])}`);
let sha = await newestMain();
tell(sha);
let ci = '', next = 'wait';
// (the run of the merge before may have to finish first: 40 minutes)
for (let i = 0; i < 240; i++) {
  try {
    ci = await ask('gh', ['run', 'list', '--workflow', 'ci.yml', '--branch', 'main', '--commit', sha, '--json', 'status,conclusion', '--jq', '.[0] // {} | "\\(.status) \\(.conclusion)"']);
  } catch (e) {
    fail(`not deployed: could not ask GitHub for CI on main (${((e as { stderr?: string }).stderr || (e as Error).message).trim().split('\n')[0]})`);
  }
  const newest = ci === 'completed cancelled' ? await newestMain() : sha;
  next = afterCi(ci, newest !== sha);
  if (next === 'newer') { console.log(`CI dropped ${sha.slice(0, 7)} for a newer merge`); sha = newest; tell(sha); }
  else if (next !== 'wait') break;
  await sleep(10_000);
}
const s7 = sha.slice(0, 7);
console.log(`CI on main: ${ci || 'none'}`);
if (next !== 'deploy') fail('not deployed: CI on main is not green');

// 3. Deploy from a detached worktree beside the main checkout (never from a working checkout).
const common = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']);
const wt = join(dirname(dirname(common)), `deploy-${s7}`);
if (existsSync(wt)) fail(`${wt} exists: another release of ${s7} running? Remove it with git worktree remove --force`);
run('git', ['worktree', 'add', '-q', '--detach', wt, sha]);
let ok = false;
const warnings: string[] = [];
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
    live = (await fetchText(`${SITE}/?v=${Date.now()}`)).match(/assets\/index-[^"]*\.js/)?.[0] ?? '';
  }
  console.log(`client bundle: built ${built}, live ${live || 'none'}`);
  const health = await fetchText(`${SITE}/health`);
  console.log(`health: ${health.trim()}`);
  // The live game server must speak the new client's protocol, or new players are turned away.
  // Cloudflare rolls a deploy out to the Durable Object and its container gradually (about 5
  // minutes has been seen), so wait for it. No token is sent: a server that has the new protocol
  // answers with something other than "protocol N required" (`auth`, or a welcome in dev mode).
  const protocol = Number(readFileSync(join(wt, 'packages/protocol/src/messages.ts'), 'utf8').match(/PROTOCOL_VERSION = (\d+)/)?.[1]);
  let speaks = false, said = '';
  for (let i = 0; i < 40 && !speaks; i++) {
    if (i) await sleep(15_000);
    said = await helloReply(`${SITE.replace(/^http/, 'ws')}/ws`, protocol);
    speaks = said !== '' && !said.startsWith('error:') && !/protocol \d+ required/.test(said);
  }
  console.log(`protocol ${protocol}: ${speaks ? 'the live server accepts it' : `NOT accepted after 10 min (${said.slice(0, 80)})`}`);
  // The game server's plain GET paths must reach it, not fall through to the client's index.html; and the trains
  // and buses should be the real ones (a server that has just started needs a moment to ask for them).
  let routed = true;
  for (const path of ['/trains', '/planes', '/buses', '/events']) {
    let l = liveLine(path, await fetchText(`${SITE}${path}`));
    for (let i = 0; i < 6 && l.routed && l.starting; i++) { await sleep(10_000); l = liveLine(path, await fetchText(`${SITE}${path}`)); }
    if (!l.routed) routed = false;
    console.log(l.line);
    if (l.warning) warnings.push(l.warning);
  }
  ok = live === built && !health.startsWith('error') && routed && speaks;

  // 5. The wishes that are live now: their issues say so, and the boards in the game follow (AGENTS.md section 41).
  if (ok) for (const n of wishesToMark(readNews(join(wt, 'news')).news, Date.now())) {
    try {
      const issue = JSON.parse(await ask('gh', ['issue', 'view', String(n.wish), '--json', 'state,labels,comments'])) as MarkedIssue;
      const steps = doneSteps(n, issue);
      for (const args of steps) await ask('gh', args);
      if (steps.length) console.log(`wish #${n.wish}: ${n.title}`);
    } catch (e) { console.log(`wish #${n.wish}: could not be marked (${(e as Error).message.split('\n')[0]})`); }
  }
} catch (e) {
  console.error(`release: ${(e as Error).message}`);
} finally {
  spawnSync('git', ['worktree', 'remove', '--force', wt]);
}
console.log(`${ok ? 'released' : 'RELEASE FAILED'}: ${merged.map((n) => `#${n}`).join(' ') || 'nothing merged'} -> ${s7}`);
for (const w of warnings) console.log(`\n!!! WARNING: ${w}`);
process.exit(ok ? 0 : 1);
