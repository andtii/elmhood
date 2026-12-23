// `pnpm wt`: one worktree per lane, so many agents can work at once without colliding.
// See AGENTS.md section 2.
//
//   pnpm wt new <lane> --agent <name> [--wish <issue>] [--what <text>] [--resume] [--force] [--no-install] [--dir <path>]
//   pnpm wt list
//   pnpm wt done                   the worktrees whose pull request is merged (only a list; `pnpm release` ends with it)
//   pnpm wt release <lane> [--agent <name>] [--force]
//   pnpm wt remove <lane> [--release] [--force]
//   pnpm wt ports
//
// <lane> is a tile id (+0_+0), core:<area>, vehicle:<name>, site:<name>, or the branch name (tile/+0_+0).
// Claims go to origin's `claims` branch (claims.ts); no checkout is ever switched or pulled.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import {
  claimOwner, cwdsOf, doneLines, named, parseClaimFor, parseLane, parseWorktreeInfo, parseWorktreeList, pickSlot, portsFor,
  WORKTREE_FILE, type DoneWorktree, type Lane, type WorktreeInfo,
} from './lanes.ts';
import { claim, CLAIMS_BRANCH, setClaimFor, die as dieAs, fetchShared, git, listClaims, readClaim, release, runGit, tryGit } from './claims.ts';

function die(msg: string): never {
  return dieAs('wt', msg);
}

const real = (p: string) => { try { return realpathSync(p); } catch { return resolve(p); } };

/** Is `p` the folder `dir` or inside it? Case-insensitive on Windows. */
function isInside(p: string, dir: string): boolean {
  const norm = (s: string) => (process.platform === 'win32' ? s.toLowerCase() : s);
  const a = norm(p), b = norm(dir);
  return a === b || a.startsWith(b.endsWith(sep) ? b : b + sep);
}

/** Delete a worktree folder; retries for files Windows still holds open. */
function deleteFolder(path: string) {
  try {
    rmSync(path, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  } catch (e) {
    die(`could not delete ${path}: ${(e as Error).message}\nStop whatever still uses it (a dev server, an editor), then run the same command again.`);
  }
}

function worktrees() {
  return parseWorktreeList(git(['worktree', 'list', '--porcelain']));
}

function readInfo(path: string): WorktreeInfo | null {
  const f = join(path, WORKTREE_FILE);
  return existsSync(f) ? parseWorktreeInfo(readFileSync(f, 'utf8')) : null;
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

function usage(): never {
  die([
    'usage:',
    '  pnpm wt new <lane> --agent <name> [--wish <issue>] [--what <text>] [--resume] [--force] [--no-install] [--dir <path>]',
    '  pnpm wt list',
    '  pnpm wt done',
    '  pnpm wt release <lane> [--agent <name>] [--force]',
    '  pnpm wt remove <lane> [--release] [--force]',
    '  pnpm wt ports',
    '<lane>: a tile id (+0_+0), core:<area>, vehicle:<name>, site:<name>, or a branch name (tile/+0_+0)',
  ].join('\n'));
}

/** The folders under assets/vehicles in this checkout: what vehicle:<name>-<word> can be about. */
function vehicleFolders(): string[] {
  const top = tryGit(['rev-parse', '--show-toplevel'])?.trim();
  try { return top ? readdirSync(join(top, 'assets/vehicles'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : []; } catch { return []; }
}

function laneArg(a: Args): Lane {
  if (a.pos.length !== 1) usage();
  const l = parseLane(a.pos[0], vehicleFolders());
  if (typeof l === 'string') die(l);
  return l;
}

/** The merged pull requests from a branch, the newest first. */
function mergedPrs(branch: string): { number: number; headRefOid: string }[] {
  const r = spawnSync('gh', ['pr', 'list', '--head', branch, '--state', 'merged', '--json', 'number,headRefOid'], { encoding: 'utf8' });
  return r.status === 0 ? JSON.parse(r.stdout) : [];
}

const inMain = (branch: string) => runGit(['merge-base', '--is-ancestor', branch, 'refs/remotes/origin/main']).ok;

/** The commits of `head` that neither main nor a merged pull request of its branch has, the newest first: a branch may go on after the merge. */
function beyondPrs(head: string, prs: { number: number; headRefOid: string }[]): string[] {
  const have = (oid: string) => runGit(['cat-file', '-e', `${oid}^{commit}`]).ok;
  for (const p of prs) if (!have(p.headRefOid)) runGit(['fetch', '-q', 'origin', `refs/pull/${p.number}/head`]);
  // (one that can't be fetched leaves its commits in the list: better to stop once too often)
  const known = prs.map((p) => p.headRefOid).filter(have);
  return git(['log', '--format=%h %s', head, '--not', 'refs/remotes/origin/main', ...known]).split('\n').filter(Boolean);
}

/** What isn't committed in a worktree, by name; one git can't read counts as holding something. */
function uncommitted(path: string): string[] {
  const out = tryGit(['status', '--porcelain', '--untracked-files=all'], { cwd: path });
  return out === null ? ['git status failed'] : out.split('\n').filter(Boolean).map((l) => l.replace(/^\s*\S+\s+/, ''));
}

// --- new -------------------------------------------------------------------------------------

function cmdNew(a: Args) {
  const lane = laneArg(a);
  const agent = a.opts.get('agent') ?? process.env.AGENT_NAME ?? userInfo().username;
  const resume = a.flags.has('resume');
  const made = parseClaimFor(a.opts.get('wish'), a.opts.get('what'));
  if (typeof made === 'string') die(made);
  const wts = worktrees();
  const mainPath = wts[0].path;

  const already = wts.find((w) => w.branch === lane.branch);
  if (already) die(`${lane.branch} is already checked out at ${already.path}: work there (one worktree per lane)`);
  const dir = resolve(a.opts.get('dir') ?? join(dirname(mainPath), lane.dir));
  if (existsSync(dir)) die(`${dir} already exists`);

  fetchShared();
  runGit(['fetch', '-q', 'origin', `+refs/heads/${lane.branch}:refs/remotes/origin/${lane.branch}`]);
  const remote = tryGit(['rev-parse', '--verify', '-q', `refs/remotes/origin/${lane.branch}`]);
  const local = tryGit(['rev-parse', '--verify', '-q', `refs/heads/${lane.branch}`]);

  if (resume) {
    if (!remote && !local) die(`--resume: no branch ${lane.branch} locally or on origin`);
    if (lane.claim) {
      const text = readClaim(lane.claim);
      if (!text) die(`--resume: ${lane.kind} ${lane.name} is not claimed; claim it first: pnpm claim ${a.pos[0]} --agent ${agent}`);
      const owner = claimOwner(text);
      if (owner !== agent && !a.flags.has('force')) die(`--resume: ${lane.kind} ${lane.name} is claimed by "${owner}", not "${agent}" (--force to take over, only when the owner said so)`);
    }
    if (made.wish || made.what) setClaimFor(lane, agent, made, a.flags.has('force'));
    if (local) git(['worktree', 'add', '-q', dir, lane.branch]);
    else git(['worktree', 'add', '-q', '--track', '-b', lane.branch, dir, `refs/remotes/origin/${lane.branch}`]);
  } else {
    if (remote || local)
      die(`branch ${lane.branch} already exists${remote ? ' on origin' : ' locally'}: if it is yours, add --resume; otherwise pick another lane`);
    claim(lane, agent, made);
    git(['worktree', 'add', '-q', '--no-track', '-b', lane.branch, dir, 'refs/remotes/origin/main']);
  }

  const used = worktrees().map((w) => readInfo(w.path)?.slot).filter((s): s is number => s !== undefined);
  const slot = pickSlot(used);
  if (slot === null) die('no free dev port slot: remove finished worktrees with pnpm wt remove');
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
    `Worktree ready${resume ? ' (resumed)' : ''}: ${dir}`,
    `  branch   ${lane.branch}${lane.claim ? `   claimed by ${agent}` : ''}`,
    `  ports    client http://localhost:${info.clientPort}  server :${info.serverPort}  (pnpm dev / pnpm run server there)`,
    '',
    'Next:',
    `  cd ${dir}`,
    '  work and commit; rebase often: git fetch origin && git rebase origin/main',
    `  pnpm check:scope && pnpm test && git push -u origin ${lane.branch}`,
    `  gh pr create --base main --head ${lane.branch} --fill`,
    `  after merge, from another checkout: pnpm wt remove ${a.pos[0]}`,
  ].join('\n'));
}

// --- list ------------------------------------------------------------------------------------

function cmdList() {
  fetchShared();
  const wts = worktrees();
  console.log('Worktrees of this clone:');
  for (const [i, w] of wts.entries()) {
    const info = readInfo(w.path);
    const dirty = tryGit(['status', '--porcelain'], { cwd: w.path })?.split('\n').filter(Boolean).length ?? 0;
    const counts = w.branch ? tryGit(['rev-list', '--left-right', '--count', `refs/remotes/origin/main...${w.branch}`])?.split(/\s+/) : null;
    const p = info ?? (i === 0 ? portsFor(0) : null);
    console.log([
      `  ${w.path}`,
      `[${w.branch ?? 'detached'}]`,
      i === 0 ? 'main checkout' : info ? `agent ${info.agent}` : '',
      p ? `ports :${p.clientPort}/:${p.serverPort}` : '',
      counts ? `behind ${counts[0]} ahead ${counts[1]}` : '',
      dirty ? `${dirty} uncommitted` : '',
    ].filter(Boolean).join('  '));
  }
  const claims = listClaims();
  console.log(`\nClaims on origin/${CLAIMS_BRANCH} (${claims.length}):`);
  for (const [f, owner] of claims) console.log(`  ${f.replace(/^claims\//, '').replace(/\.md$/, '').padEnd(24)} ${owner}`);
}

// --- done ------------------------------------------------------------------------------------

/** Only a list, nothing is removed. A worktree without a merged pull request (one just begun, a detached one) isn't in it. */
function cmdDone() {
  const lsof = spawnSync('lsof', ['-a', '-d', 'cwd', '-Fn'], { encoding: 'utf8', timeout: 20_000, maxBuffer: 1 << 26 }).stdout;
  const cwds = lsof ? cwdsOf(lsof) : null;
  const found: DoneWorktree[] = [];
  for (const w of worktrees().slice(1)) {
    const prs = w.branch && w.head ? mergedPrs(w.branch) : [];
    if (!prs.length) continue;
    const du = spawnSync('du', ['-sk', w.path], { encoding: 'utf8', timeout: 20_000 });
    found.push({
      path: w.path, branch: w.branch!, pr: prs[0].number, agent: readInfo(w.path)?.agent ?? null,
      kb: du.status === 0 ? parseInt(du.stdout, 10) : null,
      files: uncommitted(w.path), commits: beyondPrs(w.head!, prs),
      busy: cwds && cwds.some((c) => isInside(c, real(w.path))), raw: existsSync(join(w.path, 'data/raw')),
    });
  }
  for (const l of doneLines(found)) console.log(l);
}

// --- release / remove ------------------------------------------------------------------------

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
  if (idx < 0) {
    // A folder left behind by an earlier remove (git dropped the worktree but couldn't delete the
    // folder, as happens on Windows): ours if it still has our .worktree.json and is no git checkout.
    const leftover = resolve(a.opts.get('dir') ?? join(dirname(wts[0].path), lane.dir));
    if (existsSync(join(leftover, WORKTREE_FILE)) && !existsSync(join(leftover, '.git'))) {
      if (isInside(real(process.cwd()), real(leftover))) die(`run this from another checkout, not from inside ${leftover}`);
      deleteFolder(leftover);
      console.log(`wt: deleted ${leftover}, left behind by an earlier remove`);
      return;
    }
    die(`no worktree has ${lane.branch} checked out (pnpm wt list)`);
  }
  if (idx === 0) die(`${lane.branch} is checked out in the main checkout; not removing that`);
  const wt = wts[idx];
  if (isInside(real(process.cwd()), real(wt.path))) die(`run this from another checkout, not from inside ${wt.path}`);

  fetchShared();
  const files = uncommitted(wt.path);
  if (files.length && !force) die(`${wt.path} has ${files.length} uncommitted file(s): ${named(files, 10)}; commit and push them, or --force to discard`);
  const there = inMain(lane.branch), prs = there ? [] : mergedPrs(lane.branch);
  const merged = there || prs.length > 0;
  const beyond = prs.length ? beyondPrs(lane.branch, prs) : [];
  if (beyond.length && !force) die(`${lane.branch} has ${beyond.length} commit(s) that are not in #${prs[0].number}, which is merged: ${named(beyond, 10)}; make a pull request of them from a new branch, or --force to drop them`);
  if (!merged && !force) {
    const upstream = tryGit(['rev-parse', '--abbrev-ref', `${lane.branch}@{upstream}`]);
    const ahead = Number(tryGit(['rev-list', '--count', `${upstream ?? 'refs/remotes/origin/main'}..${lane.branch}`]) ?? '0');
    if (ahead > 0) die(`${lane.branch} has ${ahead} commit(s) ${upstream ? 'not pushed' : 'never pushed'}; push them first, or --force to drop them`);
  }

  if (a.flags.has('release') || merged) release(lane, readInfo(wt.path)?.agent ?? null, force);
  else if (lane.claim) console.log(`wt: keeping the claim (branch not merged into main yet); release later with pnpm wt release ${a.pos[0]}`);

  // .worktree.json and node_modules are ignored files; everything else was checked above.
  const r = runGit(['worktree', 'remove', '--force', wt.path]);
  const listed = worktrees().some((w) => real(w.path) === real(wt.path));
  if (!r.ok && listed) die(`git worktree remove failed:\n${r.out}`);
  // On Windows git can drop the worktree yet leave the folder (pnpm's node_modules junctions, long
  // paths): delete what is left. It is this lane's worktree folder, checked clean above.
  if (existsSync(wt.path)) {
    deleteFolder(wt.path);
    runGit(['worktree', 'prune']);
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
  const a = parseArgs(rest, ['agent', 'dir', 'wish', 'what']);
  switch (cmd) {
    case 'new': return cmdNew(a);
    case 'list': return cmdList();
    case 'done': return cmdDone();
    case 'release': return cmdRelease(a);
    case 'remove': return cmdRemove(a);
    case 'ports': return cmdPorts();
    default: usage();
  }
}

main();
