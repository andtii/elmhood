// What the wishes' board is worked out from (wishes.ts), read with few calls: GitHub counts those to its API, and
// not what git fetches. So the claims, their branches and the board of the last run come by git, and of the issues
// only those that can be on the board.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  claimBranch, claimField, partOf, PLANNED_LABEL, WISHES_BRANCH, WISHES_FILE, type ClaimText, type GhIssue, type WishBoard,
} from '../../packages/protocol/src/wishes.ts';
import { NOTE_LABEL } from '../../packages/protocol/src/noteIssues.ts';
import { orNull, type GitHubRest } from '../../packages/protocol/src/githubRest.ts';

/** `old`: the file on the branch `wishes`; null: there is none, or no such branch (`hasBranch`). */
export type ByGit = { claims: ClaimText[]; old: string | null; hasBranch: boolean };

/** The claims that name a wish or what they make, when their branches last got a commit, and the last board. `url`: the repository. In a folder
 *  of its own that goes again: fetching only the newest commit would cut the history of the clone one stands in. */
export function readByGit(url: string): ByGit {
  const dir = mkdtempSync(join(tmpdir(), 'elmhood-wishes-'));
  const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    git('init', '-q', '--bare');
    git('remote', 'add', 'origin', url);
    const heads = new Set(git('ls-remote', '--heads', 'origin').split('\n').flatMap((l) => l.split('\trefs/heads/')[1] ?? []));
    const fetch = (branches: string[], ...how: string[]) => {
      const there = branches.filter((b) => heads.has(b));
      if (there.length) git('fetch', '-q', '--no-tags', '--depth', '1', ...how, 'origin', ...there.map((b) => `+refs/heads/${b}:refs/heads/${b}`));
    };
    fetch(['claims', WISHES_BRANCH]);
    const files = (branch: string, path: string) => (heads.has(branch) ? git('ls-tree', '-z', '--name-only', branch, path).split('\0').filter(Boolean) : []);
    const claims = files('claims', 'claims/').filter((f) => f.endsWith('.md') && f !== 'claims/README.md')
      .map((file) => ({ file, text: git('show', `claims:${file}`) }))
      // only those are for the board: no need to ask about the others
      .filter((c) => /^- (wish|what):/m.test(c.text)).map((c) => ({ ...c, branch: claimBranch(c.file, c.text) }));
    // (of these the newest commit alone, none of its files)
    fetch([...new Set(claims.map((c) => c.branch))], '--filter=tree:0');
    const pushed = new Map(git('for-each-ref', '--format=%(refname) %(committerdate:unix)', 'refs/heads').split('\n').filter(Boolean)
      .map((l) => l.split(' ') as [string, string]).map(([ref, s]) => [ref.slice('refs/heads/'.length), Number(s) * 1000]));
    return {
      claims: claims.map((c) => ({ file: c.file, text: c.text, pushed: pushed.get(c.branch) ?? null })),
      old: files(WISHES_BRANCH, WISHES_FILE).length ? git('show', `${WISHES_BRANCH}:${WISHES_FILE}`) : null,
      hasBranch: heads.has(WISHES_BRANCH),
    };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** Every page of a list. */
export async function allPages<T>(gh: GitHubRest, path: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 30; page++) {
    const list = await gh<T[]>('GET', `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    out.push(...list);
    if (list.length < 100) break;
  }
  return out;
}

/** The issues that can be on the board: the open ones, every note's, those a claim is for, and those the news tells of (`news`). Who wished one of
 *  the last doesn't change once it is told, so one that the last board (`before`) has isn't asked for again: `told` has what it said. */
export async function issuesFor(gh: GitHubRest, claims: ClaimText[], news: number[], before: WishBoard | null): Promise<{ issues: GhIssue[]; told: WishBoard['told'] }> {
  const got = new Map<number, GhIssue | null>();
  for (const i of (await Promise.all(['state=open', `labels=${NOTE_LABEL}&state=all`].map((q) => allPages<GhIssue>(gh, `/issues?${q}`)))).flat()) got.set(i.number, i);
  const told: WishBoard['told'] = {};
  for (const n of news) if (!got.has(n) && before?.told[n]) told[n] = before.told[n];
  const ask = (list: number[]) => Promise.all([...new Set(list)].filter((n) => !got.has(n)).map(async (n) => { got.set(n, await orNull(gh<GhIssue>('GET', `/issues/${n}`))); }));
  const wished = claims.flatMap((c) => Number(claimField(c.text, 'wish')) || []);
  await ask([...wished, ...news.filter((n) => !told[n])]);
  // whose wish it is stands on the note it is a part of
  const shown = new Set(news), on = (i: GhIssue) => shown.has(i.number) || i.labels.some((l) => (typeof l === 'string' ? l : l.name) === PLANNED_LABEL);
  await ask([...got.values()].flatMap((i) => (i && on(i) && partOf(i.body)) || []));
  // (the newest first, as GitHub lists them)
  return { issues: [...got.values()].filter((i) => i !== null).sort((a, b) => b.number - a.number), told };
}
