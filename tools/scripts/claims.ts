// Claims live on their own branch, `claims` on origin, not on main: main only takes pull
// requests, while a claim has to land instantly. Each claim is one commit made with git plumbing
// (a temporary index, commit-tree, push), so no checkout is ever switched, pulled or touched. A
// rejected push (someone claimed at the same moment) is retried against the new tip.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { claimBody, claimOwner, lostRace, pushHint, withClaimFor, type ClaimFor, type Lane } from './lanes.ts';

export const CLAIMS_BRANCH = 'claims';
export const CLAIMS_REF = `refs/remotes/origin/${CLAIMS_BRANCH}`;

export function die(prefix: string, msg: string): never {
  console.error(`${prefix}: ${msg}`);
  process.exit(1);
}

type GitOpts = { cwd?: string; input?: string; env?: NodeJS.ProcessEnv };

export function git(args: string[], o: GitOpts = {}): string {
  return execFileSync('git', args, {
    encoding: 'utf8', cwd: o.cwd, input: o.input, env: o.env ?? process.env,
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim();
}

export function tryGit(args: string[], o: GitOpts = {}): string | null {
  try { return git(args, o); } catch { return null; }
}

/** Run git without throwing: { ok, out (stdout + stderr) }. */
export function runGit(args: string[], cwd?: string): { ok: boolean; out: string } {
  const r = spawnSync('git', args, { encoding: 'utf8', cwd });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
}

/** Fetch origin's main and claims branches (claims may not exist yet). */
export function fetchShared() {
  const r = runGit(['fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main']);
  if (!r.ok) die('claims', `git fetch origin main failed:\n${r.out}`);
  if (!runGit(['fetch', '-q', 'origin', `+refs/heads/${CLAIMS_BRANCH}:${CLAIMS_REF}`]).ok)
    runGit(['update-ref', '-d', CLAIMS_REF]); // gone on origin (or never made): forget the stale copy
}

const claimsTip = () => tryGit(['rev-parse', '--verify', '-q', CLAIMS_REF]);

/** Text of a claim file on the claims branch, or null. */
export function readClaim(path: string): string | null {
  return claimsTip() ? tryGit(['show', `${CLAIMS_REF}:${path}`]) : null;
}

/** Every claim on the claims branch: [file, owner]. */
export function listClaims(): [string, string][] {
  if (!claimsTip()) return [];
  return (tryGit(['ls-tree', '--name-only', CLAIMS_REF, 'claims/']) ?? '').split('\n')
    .filter((f) => f.endsWith('.md') && f !== 'claims/README.md')
    .map((f) => [f, claimOwner(readClaim(f) ?? '')]);
}

/**
 * Add (content) or delete (null) one claim file as a single commit on origin's claims branch.
 * `check` runs against the fresh tip before each attempt: it may die (claim taken) or return
 * false (nothing to do). The first claim ever creates the branch, seeded with the claims that
 * were committed to main before claims moved. Returns the new commit, or null.
 */
export function commitClaim(path: string, content: string | null, message: string, check: () => boolean, contentAfterCheck?: () => string | null): string | null {
  for (let attempt = 1; attempt <= 5; attempt++) {
    fetchShared();
    if (!check()) return null;
    const body = contentAfterCheck ? contentAfterCheck() : content;
    const tip = claimsTip();
    const tmp = mkdtempSync(join(tmpdir(), 'elmhood-claims-'));
    try {
      const env = { ...process.env, GIT_INDEX_FILE: join(tmp, 'index') };
      if (tip) git(['read-tree', tip], { env });
      else {
        git(['read-tree', '--empty'], { env });
        const seed = tryGit(['ls-tree', '-r', 'refs/remotes/origin/main', 'claims/']) ?? '';
        for (const line of seed.split('\n').filter(Boolean)) {
          const [meta, file] = line.split('\t');
          const [mode, , blob] = meta.split(' ');
          git(['update-index', '--add', '--cacheinfo', `${mode},${blob},${file}`], { env });
        }
      }
      if (body === null) git(['update-index', '--force-remove', path], { env });
      else {
        const blob = git(['hash-object', '-w', '--stdin'], { input: body });
        git(['update-index', '--add', '--cacheinfo', `100644,${blob},${path}`], { env });
      }
      const tree = git(['write-tree'], { env });
      const commit = git(['commit-tree', tree, ...(tip ? ['-p', tip] : []), '-m', message]);
      // --force-with-lease pins the tip we built on (or "absent"), so two claimers never overwrite.
      const push = runGit(['push', '-q', `--force-with-lease=refs/heads/${CLAIMS_BRANCH}:${tip ?? ''}`, 'origin', `${commit}:refs/heads/${CLAIMS_BRANCH}`]);
      if (push.ok) {
        runGit(['fetch', '-q', 'origin', `+refs/heads/${CLAIMS_BRANCH}:${CLAIMS_REF}`]);
        return commit;
      }
      if (!lostRace(push.out)) die('claims', `push to ${CLAIMS_BRANCH} failed:\n${push.out}${pushHint(push.out)}`);
      console.log(`claims: ${CLAIMS_BRANCH} moved while committing ${path}; retrying (${attempt})`);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  die('claims', `could not push ${path} to ${CLAIMS_BRANCH} after several attempts; try again`);
}

const laneLabel = (l: Lane) => (l.kind === 'tile' ? l.name : `${l.kind}:${l.name}`);

/** Claim a lane for `owner`; dies naming the owner when it is taken. */
export function claim(lane: Lane, owner: string, made: ClaimFor = {}): string | null {
  if (!lane.claim) return null;
  const file = lane.claim;
  const c = commitClaim(file, claimBody(lane, owner, new Date(), made), `claim ${laneLabel(lane)}`, () => {
    if (lane.kind === 'tile' && tryGit(['cat-file', '-e', `refs/remotes/origin/main:town/tiles/${lane.name}/tile.gen.json`]) === null)
      die('claims', `town/tiles/${lane.name}/tile.gen.json is not on main: not a generated tile`);
    const text = readClaim(file);
    if (text) die('claims', `${lane.kind} ${lane.name} is claimed by "${claimOwner(text)}" (${file} on ${CLAIMS_BRANCH}). Pick another one.`);
    return true;
  });
  if (c) console.log(`claims: claimed ${lane.kind} ${lane.name} for ${owner} (${CLAIMS_BRANCH} ${c.slice(0, 7)})`);
  if (c && (made.wish || made.what)) tellBoard();
  return c;
}

/** Have the boards in the game worked out anew (.github/workflows/wishes.yml). They are within 10 minutes anyway, so failing is no harm. */
function tellBoard() {
  const r = spawnSync('gh', ['workflow', 'run', 'wishes.yml'], { encoding: 'utf8' });
  console.log(r.status === 0 ? 'claims: Byggs nu in the game shows it in a few minutes' : 'claims: could not start the wishes workflow; Byggs nu shows it within 10 minutes or so');
}

/** Say what a claim is for (a lane already claimed: the next thing in it). Only the owner (or `force`). */
export function setClaimFor(lane: Lane, owner: string | null, made: ClaimFor, force: boolean): string | null {
  if (!lane.claim) return null;
  const file = lane.claim;
  let next = '';
  const c = commitClaim(file, null, `${laneLabel(lane)}: ${made.wish ? `wish ${made.wish}` : made.what}`, () => {
    const cur = readClaim(file);
    if (!cur) die('claims', `${lane.kind} ${lane.name} is not claimed`);
    const o = claimOwner(cur);
    if (owner && o !== owner && !force) die('claims', `${file} is owned by "${o}", not "${owner}"`);
    next = withClaimFor(cur, made);
    return next !== cur;
  }, () => next);
  if (c) tellBoard();
  return c;
}

/** Append `- <text>` to the claim's Notes. Only the owner (or `force`). */
export function addNote(lane: Lane, owner: string | null, text: string, force: boolean): string | null {
  if (!lane.claim) return null;
  const file = lane.claim;
  const line = `- ${text.replace(/\s*\n\s*/g, ' ').trim()}\n`;
  let next = '';
  const c = commitClaim(file, null, `note ${laneLabel(lane)}`, () => {
    const cur = readClaim(file);
    if (!cur) die('claims', `${lane.kind} ${lane.name} is not claimed`);
    const o = claimOwner(cur);
    if (owner && o !== owner && !force) die('claims', `${file} is owned by "${o}", not "${owner}"; ask them (or the human) to add the note`);
    next = (cur.endsWith('\n') ? cur : cur + '\n') + line;
    return true;
  }, () => next);
  if (c) console.log(`claims: noted on ${file} (${CLAIMS_BRANCH} ${c.slice(0, 7)})`);
  return c;
}

/** Release a lane's claim. With `owner`, refuses someone else's claim unless `force`. */
export function release(lane: Lane, owner: string | null, force: boolean): string | null {
  if (!lane.claim) return null;
  const file = lane.claim;
  const c = commitClaim(file, null, `release ${laneLabel(lane)}`, () => {
    const text = readClaim(file);
    if (!text) { console.log(`claims: ${file} is not claimed: nothing to release`); return false; }
    const cur = claimOwner(text);
    if (owner && cur !== owner && !force) die('claims', `${file} is owned by "${cur}", not "${owner}" (never release someone else's claim; --force only when told to)`);
    return true;
  });
  if (c) console.log(`claims: released ${file} (${CLAIMS_BRANCH} ${c.slice(0, 7)})`);
  return c;
}
