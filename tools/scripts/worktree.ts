// `pnpm wt`: one worktree per lane, so many agents can work at once without colliding.
// See AGENTS.md section 2.
//
//   pnpm wt new <lane> --agent <name> [--resume] [--force] [--no-install] [--dir <path>]
//   pnpm wt list
//   pnpm wt release <lane> [--agent <name>] [--force]
//   pnpm wt remove <lane> [--release] [--force]
//   pnpm wt ports
//
// <lane> is a tile id (+0_+0), core:<area>, vehicle:<name>, or the branch name (tile/+0_+0).
//
// Claims are committed to origin/main with git plumbing (a temporary index, commit-tree, push),
// so no checkout is ever switched, pulled or touched; a rejected push is retried on the new main.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import {
  claimBody, claimOwner, parseLane, parseWorktreeInfo, parseWorktreeList, pickSlot, portsFor,
  WORKTREE_FILE, type Lane, type WorktreeInfo,
} from './lanes.ts';

function die(msg: string): never {
  console.error(`wt: ${msg}`);
  process.exit(1);
}

type GitOpts = { cwd?: string; input?: string; env?: NodeJS.ProcessEnv };

function git(args: string[], o: GitOpts = {}): string {
  return execFileSync('git', args, {
    encoding: 'utf8', cwd: o.cwd, input: o.input, env: o.env ?? process.env,
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim();
}

function tryGit(args: string[], o: GitOpts = {}): string | null {
  try { return git(args, o); } catch { return null; }
}

/** Run git, return { ok, stderr } without throwing. */
function runGit(args: string[], cwd?: string): { ok: boolean; out: string } {
  const r = spawnSync('git', args, { encoding: 'utf8', cwd });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}

const real = (p: string) => { try { return realpathSync(p); } catch { return resolve(p); } };

function worktrees() {
  return parseWorktreeList(git(['worktree', 'list', '--porcelain']));
}

function readInfo(path: string): WorktreeInfo | null {
  const f = join(path, WORKTREE_FILE);
  return existsSync(f) ? parseWorktreeInfo(readFileSync(f, 'utf8')) : null;
}

function fetchMain() {
  const r = runGit(['fetch', '-q', 'origin', 'main']);
  if (!r.ok) die(`git fetch origin main failed:\n${r.out}`);
}

/** Text of <path> on origin/main, or null when it doesn't exist there. */
function onMain(path: string): string | null {
  return tryGit(['show', `refs/remotes/origin/main:${path}`]);
}

/**
 * Add (content) or delete (null) one file on origin/main as a single commit, without touching
 * any checkout. Retries when someone else pushed to main first. Returns the new main commit.
 * `check` runs against the fresh main before each attempt; it may die (claim taken) or return
 * false (nothing to do).
 */
function commitToMain(path: string, content: string | null, message: string, check: () => boolean): string | null {
  for (let attempt = 1; attempt <= 4; attempt++) {
    fetchMain();
    if (!check()) return null;
    const base = git(['rev-parse', 'refs/remotes/origin/main']);
    const tmp = mkdtempSync(join(tmpdir(), 'elmhood-wt-'));
    try {
      const env = { ...process.env, GIT_INDEX_FILE: join(tmp, 'index') };
      git(['read-tree', base], { env });
      if (content === null) git(['update-index', '--force-remove', path], { env });
      else {
        const blob = git(['hash-object', '-w', '--stdin'], { input: content });
        git(['update-index', '--add', '--cacheinfo', `100644,${blob},${path}`], { env });
      }
      const tree = git(['write-tree'], { env });
      const commit = git(['commit-tree', tree, '-p', base, '-m', message]);
      const push = runGit(['push', '-q', 'origin', `${commit}:refs/heads/main`]);
      if (push.ok) {
        runGit(['fetch', '-q', 'origin', 'main']);
        return commit;
      }
      if (!/rejected|non-fast-forward|fetch first|stale info/i.test(push.out)) die(`push to main failed:\n${push.out}`);
      console.log(`wt: main moved while committing ${path}; retrying (${attempt})`);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  die(`could not push ${path} to main after several attempts; try again`);
}

type Args = { pos: string[]; flags: Set<string>; opts: Map<string, string> };

function parseArgs(argv: string[], withValue: string[]): Args {
  const a: Args = { pos: [], flags: new Set(), opts: new Map() };
  for (let i = 0; i < argv.length; i++) {
    const s = argv[i];
    if (s === '--') continue;
    if (s.startsWith('--')) {
      const eq = s.indexOf('=');
      const key = eq > 0 ? s.slice(2, eq) : s.slice(2);
      if (withValue.includes(key)) {
        const v = eq > 0 ? s.slice(eq + 1) : argv[++i];
        if (v === undefined) die(`--${key} needs a value`);
        a.opts.set(key, v);
      } else a.flags.add(key);
    } else a.pos.push(s);
  }
  return a;
}

function laneArg(a: Args): Lane {
  if (a.pos.length !== 1) usage();
  const l = parseLane(a.pos[0]);
  if (typeof l === 'string') die(l);
  return l;
}

function agentName(a: Args, fallback?: string): string {
  return a.opts.get('agent') ?? process.env.AGENT_NAME ?? fallback ?? userInfo().username;
}

function usage(): never {
  die([
    'usage:',
    '  pnpm wt new <lane> --agent <name> [--resume] [--force] [--no-install] [--dir <path>]',
    '  pnpm wt list',
    '  pnpm wt release <lane> [--agent <name>] [--force]',
    '  pnpm wt remove <lane> [--release] [--force]',
    '  pnpm wt ports',
    '<lane>: a tile id (+0_+0), core:<area>, vehicle:<name>, or a branch name (tile/+0_+0)',
  ].join('\n'));
}

// --- new -------------------------------------------------------------------------------------

function cmdNew(a: Args) {
  const lane = laneArg(a);
  const agent = agentName(a);
  const resume = a.flags.has('resume');
  const force = a.flags.has('force');
  const wts = worktrees();
  const mainPath = wts[0].path;

  const already = wts.find((w) => w.branch === lane.branch);
  if (already) die(`${lane.branch} is already checked out at ${already.path}: work there (one worktree per lane)`);
  if (lane.kind === 'tile' && !existsSync(join(mainPath, 'town', 'tiles', lane.name, 'tile.gen.json')) && !onMain(`town/tiles/${lane.name}/tile.gen.json`))
    die(`town/tiles/${lane.name}/tile.gen.json not found: not a generated tile`);

  const dir = resolve(a.opts.get('dir') ?? join(dirname(mainPath), lane.dir));
  if (existsSync(dir)) die(`${dir} already exists`);

  fetchMain();
  runGit(['fetch', '-q', 'origin', `+refs/heads/${lane.branch}:refs/remotes/origin/${lane.branch}`]);
  const remote = tryGit(['rev-parse', '--verify', '-q', `refs/remotes/origin/${lane.branch}`]);
  const local = tryGit(['rev-parse', '--verify', '-q', `refs/heads/${lane.branch}`]);

  let start: string;
  let created = false;
  if (resume) {
    if (!remote && !local) die(`--resume: no branch ${lane.branch} locally or on origin`);
    if (lane.claim) {
      const text = onMain(lane.claim);
      if (!text) die(`--resume: ${lane.claim} is not on main (claim it first: pnpm wt new ${a.pos[0]} --agent ${agent})`);
      const owner = claimOwner(text);
      if (owner !== agent && !force) die(`--resume: ${lane.claim} is owned by "${owner}", not "${agent}" (--force to take over, only when the owner said so)`);
    }
    if (local) git(['worktree', 'add', '-q', dir, lane.branch]);
    else git(['worktree', 'add', '-q', '--track', '-b', lane.branch, dir, `refs/remotes/origin/${lane.branch}`]);
    start = git(['rev-parse', 'HEAD'], { cwd: dir });
  } else {
    if (remote || local)
      die(`branch ${lane.branch} already exists${remote ? ' on origin' : ' locally'}: if it is yours, add --resume; otherwise pick another lane`);
    if (lane.claim) {
      const claim = lane.claim;
      const commit = commitToMain(claim, claimBody(lane, agent, new Date()), `claim ${lane.kind === 'tile' ? lane.name : `${lane.kind}:${lane.name}`}`, () => {
        const text = onMain(claim);
        if (text) die(`${claim} already exists: ${lane.kind} ${lane.name} is claimed by "${claimOwner(text)}". Pick another one.`);
        return true;
      });
      start = commit!;
      console.log(`wt: claimed ${lane.kind} ${lane.name} for ${agent} on main (${start.slice(0, 7)})`);
    } else start = git(['rev-parse', 'refs/remotes/origin/main']);
    git(['worktree', 'add', '-q', '-b', lane.branch, dir, start]);
    created = true;
  }

  const used = worktrees().map((w) => readInfo(w.path)?.slot).filter((s): s is number => s !== undefined);
  const slot = pickSlot(used);
  if (slot === null) die('no free dev port slot (99 worktrees?): remove some with pnpm wt remove');
  const info: WorktreeInfo = { ...portsFor(slot), branch: lane.branch, agent, created: new Date().toISOString() };
  writeFileSync(join(dir, WORKTREE_FILE), JSON.stringify(info, null, 2) + '\n');

  // Shared by every worktree of this clone: the pre-push hook runs check:scope.
  if (tryGit(['config', 'core.hooksPath']) !== 'tools/scripts/hooks') git(['config', 'core.hooksPath', 'tools/scripts/hooks']);

  if (!a.flags.has('no-install')) {
    console.log('wt: pnpm install (shared store, so this is quick)...');
    const r = spawnSync('pnpm', ['install', '--frozen-lockfile', '--prefer-offline', '--reporter=silent'], { cwd: dir, stdio: 'inherit' });
    if (r.status !== 0) console.error(`wt: pnpm install failed in ${dir}; run it there by hand`);
  }

  console.log([
    '',
    `Worktree ready${created ? '' : ' (resumed)'}: ${dir}`,
    `  branch   ${lane.branch}${lane.claim ? `   claim ${lane.claim} (owner ${agent})` : ''}`,
    `  ports    client http://localhost:${info.clientPort}  server :${info.serverPort}  (pnpm dev / pnpm server there)`,
    '',
    'Next:',
    `  cd ${dir}`,
    '  ...work, commit; rebase often: git fetch origin && git rebase origin/main',
    `  pnpm check:scope && pnpm test && git push -u origin ${lane.branch}`,
    `  gh pr create --base main --head ${lane.branch}`,
    `  after merge: pnpm wt remove ${a.pos[0]} --release   (from another checkout)`,
  ].join('\n'));
}

// --- list ------------------------------------------------------------------------------------

function cmdList() {
  runGit(['fetch', '-q', 'origin', 'main']);
  const wts = worktrees();
  console.log('Worktrees of this clone:');
  for (const [i, w] of wts.entries()) {
    const info = readInfo(w.path);
    const dirty = tryGit(['status', '--porcelain'], { cwd: w.path })?.split('\n').filter(Boolean).length ?? 0;
    const counts = w.branch ? tryGit(['rev-list', '--left-right', '--count', `refs/remotes/origin/main...${w.branch}`])?.split(/\s+/) : null;
    const ports = info ? `:${info.clientPort}/:${info.serverPort}` : i === 0 ? ':5180/:8080' : '-';
    const parts = [
      `  ${w.path}`,
      `[${w.branch ?? 'detached'}]`,
      i === 0 ? 'main checkout' : info ? `agent ${info.agent}` : '',
      `ports ${ports}`,
      counts ? `behind ${counts[0]} ahead ${counts[1]}` : '',
      dirty ? `${dirty} uncommitted` : '',
    ];
    console.log(parts.filter(Boolean).join('  '));
  }
  const claims = (tryGit(['ls-tree', '--name-only', 'refs/remotes/origin/main', 'claims/']) ?? '')
    .split('\n').filter((f) => f.endsWith('.md') && !f.endsWith('/README.md'));
  console.log(`\nClaims on origin/main (${claims.length}):`);
  for (const f of claims) console.log(`  ${f.replace(/^claims\//, '').replace(/\.md$/, '').padEnd(24)} ${claimOwner(onMain(f) ?? '')}`);
}

// --- release / remove ------------------------------------------------------------------------

function release(lane: Lane, agent: string | null, force: boolean) {
  if (!lane.claim) return;
  const claim = lane.claim;
  const done = commitToMain(claim, null, `release ${lane.kind === 'tile' ? lane.name : `${lane.kind}:${lane.name}`}`, () => {
    const text = onMain(claim);
    if (!text) { console.log(`wt: ${claim} is not on main: nothing to release`); return false; }
    const owner = claimOwner(text);
    if (agent && owner !== agent && !force) die(`${claim} is owned by "${owner}", not "${agent}" (never release someone else's claim; --force only when told to)`);
    return true;
  });
  if (done) console.log(`wt: released ${claim} on main (${done.slice(0, 7)})`);
}

function cmdRelease(a: Args) {
  const lane = laneArg(a);
  const wt = worktrees().find((w) => w.branch === lane.branch);
  const agent = a.opts.get('agent') ?? (wt && readInfo(wt.path)?.agent) ?? process.env.AGENT_NAME ?? null;
  release(lane, agent, a.flags.has('force'));
}

function cmdRemove(a: Args) {
  const lane = laneArg(a);
  const force = a.flags.has('force');
  const wts = worktrees();
  const idx = wts.findIndex((w) => w.branch === lane.branch);
  if (idx < 0) die(`no worktree has ${lane.branch} checked out (pnpm wt list)`);
  if (idx === 0) die(`${lane.branch} is checked out in the main checkout; not removing that`);
  const wt = wts[idx];
  const here = real(process.cwd());
  if (here === real(wt.path) || here.startsWith(real(wt.path) + '/')) die(`run this from another checkout, not from inside ${wt.path}`);

  fetchMain();
  const dirty = (tryGit(['status', '--porcelain', '--untracked-files=all'], { cwd: wt.path }) ?? '').split('\n')
    .filter((l) => l && !l.endsWith(` ${WORKTREE_FILE}`));
  if (dirty.length && !force) die(`${wt.path} has ${dirty.length} uncommitted change(s); commit and push them, or --force to discard`);
  const merged = runGit(['merge-base', '--is-ancestor', lane.branch, 'refs/remotes/origin/main']).ok;
  if (!merged && !force) {
    const upstream = tryGit(['rev-parse', '--abbrev-ref', `${lane.branch}@{upstream}`]);
    const unpushed = upstream ? Number(tryGit(['rev-list', '--count', `${upstream}..${lane.branch}`]) ?? '0') : -1;
    if (unpushed !== 0) die(`${lane.branch} has ${unpushed < 0 ? 'never been pushed' : `${unpushed} unpushed commit(s)`}; push it first, or --force to drop them`);
  }

  const info = readInfo(wt.path);
  if (a.flags.has('release') || merged) release(lane, info?.agent ?? null, force);
  else if (lane.claim) console.log(`wt: keeping ${lane.claim} (branch not merged into main yet); release later with pnpm wt release ${a.pos[0]}`);

  const r = runGit(['worktree', 'remove', ...(force ? ['--force'] : []), wt.path]);
  if (!r.ok) {
    // .worktree.json is untracked, so git refuses without --force; everything else was checked above.
    const r2 = runGit(['worktree', 'remove', '--force', wt.path]);
    if (!r2.ok) die(`git worktree remove failed:\n${r2.out}`);
  }
  console.log(`wt: removed worktree ${wt.path}`);
  if (merged) {
    git(['branch', '-D', lane.branch]);
    console.log(`wt: deleted local branch ${lane.branch} (merged into main)`);
  } else console.log(`wt: kept local branch ${lane.branch} (not merged into main)`);
}

// --- ports -----------------------------------------------------------------------------------

function cmdPorts() {
  const top = tryGit(['rev-parse', '--show-toplevel']);
  if (!top) die('not inside a git repository');
  const info = readInfo(top) ?? portsFor(0);
  console.log(`client http://localhost:${info.clientPort}  server :${info.serverPort}  (slot ${info.slot})`);
}

function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const a = parseArgs(rest, ['agent', 'dir']);
  switch (cmd) {
    case 'new': return cmdNew(a);
    case 'list': return cmdList();
    case 'release': return cmdRelease(a);
    case 'remove': return cmdRemove(a);
    case 'ports': return cmdPorts();
    default: usage();
  }
}

main();
