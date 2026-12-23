// `pnpm release [<pr>...]`: the maintainer's release (AGENTS.md section 2). Squash-merges each
// given pull request after checking it again (open, not a draft, CI `ok` green, mergeable), takes
// the newest commit of main whose CI is green (releaseChoose.ts: newer than what is live, and with
// the merges just made in it; it waits only while there is none), deploys it from a temporary
// detached worktree next to this checkout, and checks the live site (releaseCheck.ts): it ends with one verdict, and with an
// error and what to do when something is wrong. Then the issues of the players' wishes that are live with it are marked done.
//
//   pnpm release 20 21            merge #20 and #21, then deploy
//   pnpm release                  deploy the newest green commit of main that isn't live yet
//   --again                       deploy also when the newest is live already (a deploy that went wrong)
//   --no-deploy                   merge only
//   --check                       only check the live site, against the commit it says it is (or --commit <sha>). Reads
//                                 only, and needs no login: any clone will do
//   ELMHOOD_URL=https://…         the site to check (default https://elmhood.com)
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { GH_FIELDS, isReady, snapshot, type GhPr } from './prwatch-core.ts';
import { readNews } from './newsFiles.ts';
import { doneSteps, wishesToMark, type MarkedIssue } from './wishesDone.ts';
import { AFTER_DEPLOY, ALONE, checkSite, verdictLines, type Expected, type Site, type Verdict } from './releaseCheck.ts';
import { lookAt } from './releaseLook.ts';
import { roadHashesOf } from './roadGraph.ts';
import { serverBuild } from './serverBuild.ts';
import { choose, liveCommit, type Choice, type CiRun } from './releaseChoose.ts';
import { afterMergeFailed, askAgain, waitBefore } from './releaseRetry.ts';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'no-deploy': { type: 'boolean', default: false }, again: { type: 'boolean', default: false }, check: { type: 'boolean', default: false }, commit: { type: 'string' } },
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
/** The live site, asked again after a network error (not after an answer). */
const site: Site = {
  async get(path) {
    for (let n = 1; ; n++) {
      try {
        // (the page by an address of its own each time, so no cache answers)
        const r = await fetch(`${SITE}${path}${path === '/' ? `?v=${Date.now()}` : ''}`, { signal: AbortSignal.timeout(60_000) });
        return { status: r.status, body: await r.text(), commit: liveCommit(r.headers.get('x-elmhood-commit')), type: r.headers.get('content-type') ?? '' };
      } catch (e) {
        if (n >= 4) return { status: 0, body: `error: ${e}`, commit: '', type: '' };
        await sleep(waitBefore(n));
      }
    }
  },
  hello: (protocol) => helloReply(`${SITE.replace(/^http/, 'ws')}/ws`, protocol),
  look: () => lookAt(SITE),
  sleep,
};

function fail(msg: string): never {
  console.error(`release: ${msg}`);
  process.exit(1);
}

const PROTOCOL = /PROTOCOL_VERSION = (\d+)/;

/** What the site should be at `commit`, from git alone: nothing is built. */
function expectedAt(commit: string): Expected {
  const show = (path: string) => execFileSync('git', ['show', `${commit}:${path}`], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const areas = run('git', ['ls-tree', '-r', '--name-only', commit, 'town/areas']).split('\n').flatMap((f) => /^town\/areas\/([^/]+)\/roads\.gen\.json$/.exec(f)?.[1] ?? []);
  // the graphs are made by this checkout's code: when that isn't the commit's, their hashes may differ and say nothing. The
  // server's build, which has that code and the roads in it, is compared all the same
  const code = 'packages/traffic/src', ours = run('git', ['rev-parse', `HEAD:${code}`]) === run('git', ['rev-parse', `${commit}:${code}`]) && !run('git', ['status', '--porcelain', '--', code]);
  if (!ours) console.log('  (this checkout makes road graphs another way than that commit: they are compared by the server\'s build alone)');
  return { commit, protocol: Number(PROTOCOL.exec(show('packages/protocol/src/messages.ts'))?.[1]), server: { build: serverBuild('.', commit), roads: ours ? roadHashesOf(show, areas) : {} } };
}

if (o.check) {
  process.chdir(run('git', ['rev-parse', '--show-toplevel']));
  const said = o.commit ?? (await site.get('/health')).commit;
  const known = () => (said ? spawnSync('git', ['rev-parse', '-q', '--verify', `${said}^{commit}`], { encoding: 'utf8' }).stdout.trim() : '');
  if (said && !known()) await newestMain();
  const commit = known();
  if (!commit) {
    console.log(`LIVE SITE NOT OK: ${said ? `it says it is ${said}, which is no commit of this clone's` : `/health of ${SITE} doesn't say which commit is live`}\n   What to do: open ${SITE}/health; when it doesn't answer, look at the game server's log in Cloudflare's dashboard, then deploy again: pnpm release --again`);
    process.exit(1);
  }
  console.log(`checking ${SITE}: ${title(commit)}`);
  const v = await checkSite(expectedAt(commit), site, console.log, ALONE);
  for (const l of verdictLines(v, commit)) console.log(l);
  process.exit(v.ok ? 0 : 1);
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
function title(c: string) { return `${c.slice(0, 7)} ${run('git', ['log', '-1', '--format=%s', c])}`; }

/** The commit that is live, in full; '' when the site doesn't say, or says one that isn't on main. */
async function liveNow(): Promise<string> {
  const said = (await site.get('/health')).commit;
  if (!said) return '';
  const full = spawnSync('git', ['rev-parse', '-q', '--verify', `${said}^{commit}`], { encoding: 'utf8' }).stdout.trim();
  return full && spawnSync('git', ['merge-base', '--is-ancestor', full, 'origin/main']).status === 0 ? full : '';
}

let newest = await newestMain();
const mergedAt = merged.length ? newest : '', live = await liveNow();
console.log(live ? `live: ${title(live)}` : 'live: the site does not say which commit, so only the newest of main will do');
/** Those that may be deployed, the newest first: with the merges just made in them, else newer than what is live. */
const candidates = () => {
  const from = mergedAt ? `${mergedAt}^` : live;
  return from ? run('git', ['rev-list', '--first-parent', `${from}..${newest}`]).split('\n').filter(Boolean) : [newest];
};
if (live === newest && !mergedAt && !o.again) { console.log('nothing to release: the newest of main is live (--again deploys it once more)'); process.exit(0); }
let choice: Choice = { next: 'wait' }, told = '';
// (the run of the merge before may have to finish first: 40 minutes)
for (let i = 0; i < 240; i++) {
  let runs: CiRun[];
  try {
    runs = JSON.parse(await ask('gh', ['run', 'list', '--workflow', 'ci.yml', '--branch', 'main', '--limit', '100', '--json', 'headSha,status,conclusion'])) as CiRun[];
  } catch (e) {
    fail(`not deployed: could not ask GitHub for CI on main (${((e as { stderr?: string }).stderr || (e as Error).message).trim().split('\n')[0]})`);
  }
  choice = choose(live === newest && !mergedAt ? [newest] : candidates(), runs);
  if (choice.next !== 'wait') break;
  if (told !== newest) { console.log(`no green commit to deploy yet: waiting for CI, the newest is ${title(newest)}`); told = newest; }
  await sleep(10_000);
  newest = await newestMain();
}
if (choice.next !== 'deploy') fail(`not deployed: ${choice.next === 'wait' ? 'CI on main took too long' : 'CI on main is not green'}`);
const sha = choice.sha, s7 = sha.slice(0, 7);
console.log(`deploying ${title(sha)}`);
const WHY = { red: 'CI is RED', dropped: 'CI was dropped for a newer merge', waiting: 'CI is not done', none: 'CI has not begun', green: '' };
for (const l of choice.left) console.log(`  left out, for the next release: ${title(l.sha)} (${WHY[l.ci]})`);

// 3. Deploy from a detached worktree beside the main checkout (never from a working checkout).
const common = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']);
const wt = join(dirname(dirname(common)), `deploy-${s7}`);
if (existsSync(wt)) fail(`${wt} exists: another release of ${s7} running? Remove it with git worktree remove --force`);
run('git', ['worktree', 'add', '-q', '--detach', wt, sha]);
let ok = false, verdict: Verdict | null = null;
try {
  const step = (cmd: string, args: string[], cwd: string, timeoutMs: number) => {
    const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', timeout: timeoutMs });
    if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed (${r.error?.message ?? `exit ${r.status}`})`);
  };
  step('pnpm', ['install', '--frozen-lockfile', '--prefer-offline', '--reporter=silent'], wt, 600_000);
  step('pnpm', ['run', 'deploy'], join(wt, 'deploy/cloudflare'), 1_500_000);

  // 4. Check the live site. The road graphs by the released commit's own code, not this checkout's.
  const { roadHashes } = (await import(pathToFileURL(join(wt, 'tools/scripts/roadGraph.ts')).href)) as { roadHashes: (root: string) => Record<string, number> };
  const bundle = /assets\/index-[^"]*\.js/.exec(readFileSync(join(wt, 'apps/client/dist/index.html'), 'utf8'))?.[0];
  if (!bundle) throw new Error('the client that was built has no assets/index-….js in its index.html');
  console.log(`checking ${SITE}: ${title(sha)}`);
  verdict = await checkSite({
    commit: sha, bundle, protocol: Number(PROTOCOL.exec(readFileSync(join(wt, 'packages/protocol/src/messages.ts'), 'utf8'))?.[1]),
    server: { build: readFileSync(join(wt, 'deploy/cloudflare/bin/server-build'), 'utf8').trim(), roads: roadHashes(wt) },
  }, site, console.log, AFTER_DEPLOY);
  ok = verdict.ok;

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
console.log(`${ok ? 'released' : 'RELEASE FAILED'}: ${merged.map((n) => `#${n}`).join(' ') || 'nothing merged'} -> ${s7}${choice.left.length ? ` (${choice.left.length} newer left out)` : ''}`);
// what may be tidied up on this machine: only a list, and never a reason for a release to fail
if (ok) spawnSync(process.execPath, ['tools/scripts/worktree.ts', 'done'], { cwd: run('git', ['rev-parse', '--show-toplevel']), stdio: 'inherit', timeout: 120_000 });
if (verdict) for (const l of verdictLines(verdict, sha)) console.log(l);
process.exit(ok ? 0 : 1);
