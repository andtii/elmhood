// Pure part of `pnpm pr:watch` (see pr-watch.ts and AGENTS.md section 2): turn two snapshots of
// a pull request into the events worth reacting to. No I/O here so it's testable.

export type Note = { author: string; at: string; body: string; kind: 'comment' | 'review'; state?: string };

export type PrSnap = {
  number: number;
  title: string;
  author: string;
  state: 'OPEN' | 'MERGED' | 'CLOSED';
  draft: boolean;
  sha: string;
  /** GitHub's mergeStateStatus: CLEAN, DIRTY (conflict), BLOCKED, BEHIND, UNSTABLE, UNKNOWN, … */
  merge: string;
  /** Result of the CI summary check `ok`: SUCCESS, FAILURE, CANCELLED, PENDING (queued/running), NONE. */
  ok: string;
  /** Names of failed CI jobs (other than `ok`). */
  failing: string[];
  notes: Note[];
};

type CheckRun = { name?: string; context?: string; status?: string; conclusion?: string | null; state?: string };
type GhNote = { author?: { login?: string } | null; body?: string; createdAt?: string; submittedAt?: string; state?: string };
export type GhPr = {
  number: number; title: string; state: string; isDraft: boolean; headRefOid: string;
  mergeStateStatus: string; author?: { login?: string } | null;
  statusCheckRollup?: CheckRun[] | null; comments?: GhNote[] | null; reviews?: GhNote[] | null;
};

const FAILED = new Set(['FAILURE', 'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED', 'STARTUP_FAILURE', 'ERROR']);

/** The JSON fields pr-watch asks `gh` for. */
export const GH_FIELDS = 'number,title,state,isDraft,headRefOid,mergeStateStatus,author,statusCheckRollup,comments,reviews';

function checkResult(c: CheckRun): string {
  const r = (c.conclusion || c.state || '').toUpperCase();
  if (r) return r === 'SKIPPED' || r === 'NEUTRAL' ? 'SUCCESS' : r;
  return 'PENDING';
}

/** A `gh pr view/list --json` object as a snapshot. */
export function snapshot(p: GhPr): PrSnap {
  const checks = p.statusCheckRollup ?? [];
  const okRun = checks.find((c) => (c.name ?? c.context) === 'ok');
  const failing = checks.filter((c) => (c.name ?? c.context) !== 'ok' && FAILED.has(checkResult(c))).map((c) => c.name ?? c.context ?? '?');
  const notes: Note[] = [
    ...(p.comments ?? []).map((c): Note => ({ author: c.author?.login ?? '?', at: c.createdAt ?? '', body: c.body ?? '', kind: 'comment' })),
    ...(p.reviews ?? []).filter((r) => r.state !== 'PENDING')
      .map((r): Note => ({ author: r.author?.login ?? '?', at: r.submittedAt ?? '', body: r.body ?? '', kind: 'review', state: r.state })),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return {
    number: p.number, title: p.title, author: p.author?.login ?? '?',
    state: (p.state === 'MERGED' || p.state === 'CLOSED' ? p.state : 'OPEN'),
    draft: p.isDraft, sha: p.headRefOid.slice(0, 7), merge: p.mergeStateStatus,
    ok: okRun ? checkResult(okRun) : 'NONE', failing: [...new Set(failing)].sort(), notes,
  };
}

/** Is it releasable: open, not a draft, `ok` green, and GitHub would merge it? */
export function isReady(s: PrSnap): boolean {
  return s.state === 'OPEN' && !s.draft && s.ok === 'SUCCESS' && ['CLEAN', 'UNSTABLE', 'HAS_HOOKS'].includes(s.merge);
}

const firstLine = (s: string) => s.replace(/<!--[\s\S]*?-->/g, '').trim().split('\n')[0].slice(0, 120);

/**
 * Events between two snapshots of one pull request (prev undefined: first sight). Each line is
 * `<EVENT> #<n> <sha> …`, with events NEW, MERGED, CLOSED, READY, CI_FAILED, CI_PASSED, CONFLICT,
 * BEHIND, PUSHED, DRAFT, UNDRAFT, COMMENT and REVIEW. `since` limits COMMENT/REVIEW on first sight to newer
 * notes (so starting the watch doesn't replay old threads).
 */
export function prEvents(prev: PrSnap | undefined, cur: PrSnap, since = ''): string[] {
  const tag = (e: string, rest = '') => `${e} #${cur.number} ${cur.sha}${rest ? ' ' + rest : ''}`;
  const out: string[] = [];
  if (!prev) out.push(tag('NEW', `${cur.draft ? '(draft) ' : ''}by ${cur.author}: ${cur.title}`));
  if (cur.state !== 'OPEN') {
    if (!prev || prev.state === 'OPEN') out.push(tag(cur.state, cur.title));
    return out;
  }
  if (prev && prev.sha !== cur.sha) out.push(tag('PUSHED', `(was ${prev.sha})`));
  if (prev && prev.draft !== cur.draft) out.push(tag(cur.draft ? 'DRAFT' : 'UNDRAFT'));
  const fresh = !prev || prev.sha !== cur.sha;
  if (cur.ok !== (fresh ? undefined : prev!.ok)) {
    if (FAILED.has(cur.ok)) out.push(tag('CI_FAILED', cur.failing.length ? `failing: ${cur.failing.join(', ')}` : ''));
    else if (cur.ok === 'SUCCESS' && prev && !fresh) out.push(tag('CI_PASSED'));
  }
  if (cur.merge !== (fresh ? undefined : prev!.merge)) {
    if (cur.merge === 'DIRTY') out.push(tag('CONFLICT', 'rebase on origin/main'));
    else if (cur.merge === 'BEHIND') out.push(tag('BEHIND', 'rebase on origin/main'));
  }
  if (isReady(cur) && !(prev && !fresh && isReady(prev))) out.push(tag('READY', cur.title));
  const seen = new Set((prev?.notes ?? []).map((n) => `${n.kind}|${n.author}|${n.at}`));
  for (const n of cur.notes) {
    if (seen.has(`${n.kind}|${n.author}|${n.at}`)) continue;
    if (!prev && since && n.at <= since) continue;
    out.push(tag(n.kind === 'review' ? 'REVIEW' : 'COMMENT', `${n.author}${n.state ? ` ${n.state}` : ''}: ${firstLine(n.body)}`));
  }
  return out;
}
