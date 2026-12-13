// Works out where the players' wishes are on their way and puts it on the branch `wishes`
// (packages/protocol/src/wishes.ts, AGENTS.md section 41). Run by .github/workflows/wishes.yml with
// the workflow's own token, which is all it needs.
//
//   node tools/scripts/wishes.ts            work it out and publish it when it has changed
//   node tools/scripts/wishes.ts --print    only show it (GITHUB_TOKEN, or gh's own sign-in)
import { execFileSync } from 'node:child_process';
import {
  claimBranch, DONE_LABEL, PLANNED_LABEL, readBoard, sameBoard, wishBoard, WISHES_BRANCH, WISHES_FILE,
  type ClaimText, type GhIssue, type GhPull,
} from '../../packages/protocol/src/wishes.ts';
import { readNews } from './newsFiles.ts';

const print = process.argv.includes('--print');
const repo = process.env.GITHUB_REPOSITORY || 'andtii/elmhood';
const token = process.env.GITHUB_TOKEN || (print ? execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim() : '');
if (!token) { console.error('GITHUB_TOKEN is not set'); process.exit(1); }

class HttpError extends Error {
  status: number;
  constructor(status: number, msg: string) { super(msg); this.status = status; }
}

async function gh<T>(method: string, path: string, body?: unknown): Promise<T> {
  const r = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'elmhood-wishes' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new HttpError(r.status, `GitHub ${method} ${path}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return (await r.json()) as T;
}
/** null where there is none */
const maybe = <T>(p: Promise<T>) => p.catch((e) => { if (e instanceof HttpError && e.status === 404) return null; throw e; });

async function all<T>(path: string): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 30; page++) {
    const list = await gh<T[]>('GET', `${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    out.push(...list);
    if (list.length < 100) break;
  }
  return out;
}

const decode = (f: { content: string }) => Buffer.from(f.content, 'base64').toString('utf8');

async function claims(): Promise<ClaimText[]> {
  const files = (await maybe(gh<{ path: string; name: string }[]>('GET', '/contents/claims?ref=claims'))) ?? [];
  const out: ClaimText[] = [];
  for (const f of files) {
    if (!f.name.endsWith('.md') || f.name === 'README.md') continue;
    const file = await maybe(gh<{ content: string }>('GET', `/contents/${f.path.split('/').map(encodeURIComponent).join('/')}?ref=claims`));
    if (!file) continue; // the claim was released since the list was read
    const text = decode(file);
    // only those that name a wish or what they make are for the board: no need to ask about the others
    if (!/^- (wish|what):/m.test(text)) continue;
    const b = await maybe(gh<{ commit: { commit: { committer: { date: string } } } }>('GET', `/branches/${claimBranch(f.path, text).split('/').map(encodeURIComponent).join('/')}`));
    out.push({ file: f.path, text, pushed: b ? Date.parse(b.commit.commit.committer.date) : null });
  }
  return out;
}

const [issues, pulls, held] = await Promise.all([all<GhIssue>('/issues?state=all'), all<GhPull>('/pulls?state=open'), claims()]);
const board = wishBoard(Date.now(), issues, pulls, held, readNews().news.flatMap((n) => n.wish ?? []));
const json = `${JSON.stringify(board, null, 1)}\n`;
if (print) { process.stdout.write(json); process.exit(0); }

// the labels people (the owner, a release) put on issues
const labels = new Set((await all<{ name: string }>('/labels')).map((l) => l.name));
for (const [name, color, description] of [
  [PLANNED_LABEL, 'f2c14e', 'Sitter på Planeras i Idéverkstan'],
  [DONE_LABEL, '6fa36b', 'Finns i spelet'],
] as const) if (!labels.has(name)) { await gh('POST', '/labels', { name, color, description }); console.log(`made the label ${name}`); }

const old = await maybe(gh<{ content: string }>('GET', `/contents/${WISHES_FILE}?ref=${WISHES_BRANCH}`));
let before = null;
try { before = old ? readBoard(JSON.parse(decode(old))) : null; } catch { /* write it anew */ }
if (before && sameBoard(readBoard(board)!, before)) { console.log('nothing new'); process.exit(0); }

// one commit without a parent, always: the branch is a copy of the state, not its history
const tree = await gh<{ sha: string }>('POST', '/git/trees', { tree: [{ path: WISHES_FILE, mode: '100644', type: 'blob', content: json }] });
const commit = await gh<{ sha: string }>('POST', '/git/commits', { message: 'Wishes', tree: tree.sha, parents: [] });
if (old || (await maybe(gh('GET', `/git/ref/heads/${WISHES_BRANCH}`)))) await gh('PATCH', `/git/refs/heads/${WISHES_BRANCH}`, { sha: commit.sha, force: true });
else await gh('POST', '/git/refs', { ref: `refs/heads/${WISHES_BRANCH}`, sha: commit.sha });
console.log(`${board.planned.length} planned, ${board.building.length} being built, ${Object.keys(board.notes).length} notes`);
