// Pure helpers for lanes, claims and worktrees (see AGENTS.md). No I/O here so it's testable.
import { NAME_RE, tileBranch, vehicleOf } from './scope.ts';

export type Lane = {
  kind: 'tile' | 'core' | 'vehicle' | 'site';
  name: string;
  /** Branch name, e.g. tile/+0_+0 (or tile/-1_-2-darts: the same tile, the same claim). */
  branch: string;
  /** Claim file relative to the repo root, or null (vehicles have none). */
  claim: string | null;
  /** Folder name of the lane's worktree, next to the main checkout. */
  dir: string;
  /** Human-readable scope written into the claim. */
  scope: string;
};

/**
 * Parse a lane argument: a tile id (`+0_+0`), `core:<area>`, `vehicle:<name>`, `site:<name>`, or a branch
 * name (`tile/+0_+0`, `core/client`, `vehicle/tram`, `site/stenbrohult`). Returns an error string when invalid.
 * `vehicles`: the folders under assets/vehicles, for `vehicle:<name>-<word>` (scope.ts `vehicleOf`).
 */
export function parseLane(arg: string, vehicles: readonly string[] = []): Lane | string {
  const m = /^(tile|core|vehicle|site)[:/](.+)$/.exec(arg);
  const kind = m ? (m[1] as Lane['kind']) : 'tile';
  const name = m ? m[2] : arg;
  if (kind === 'tile') {
    const t = tileBranch(name);
    if (!t) return `bad tile id "${name}" (expected e.g. +0_+0 or -2_+3, maybe with a word after it: -1_-2-darts)`;
    // a word after the id names the branch and the worktree; the tile, its scope and its claim stay the tile's
    return { kind, name: t.id, branch: `tile/${name}`, claim: `claims/${t.id}.md`, dir: `tile-${name}`, scope: `town/tiles/${t.id}/ (non-.gen files)` };
  }
  if (!NAME_RE.test(name)) return `bad ${kind} name "${name}" (lowercase letters, digits, - . _)`;
  if (kind === 'core')
    return { kind, name, branch: `core/${name}`, claim: `claims/core-${name}.md`, dir: `core-${name}`, scope: 'apps/, server/, packages/, tools/ (this area only)' };
  // a site between the towns (apps/client/src/world/light/sites.ts)
  if (kind === 'site') return { kind, name, branch: `site/${name}`, claim: `claims/site-${name}.md`, dir: `site-${name}`, scope: `town/sites/${name}/` };
  // a word after the vehicle's name names the branch and the worktree; the scope stays the vehicle's
  const v = vehicleOf(name, vehicles);
  return { kind, name: v, branch: `vehicle/${name}`, claim: null, dir: `vehicle-${name}`, scope: `assets/vehicles/${v}/` };
}

/** What a claim is for, as Byggs nu in the game shows it (AGENTS.md section 41): a wish's issue number, or a few words of Swedish. */
export type ClaimFor = { wish?: number; what?: string };

/** Text of a claim file. */
export function claimBody(lane: Lane, owner: string, now: Date, made: ClaimFor = {}): string {
  return [
    `# Claim: ${lane.kind} ${lane.name}`,
    '',
    `- owner: ${owner}`,
    `- branch: ${lane.branch}`,
    `- claimed: ${now.toISOString()}`,
    `- scope: ${lane.scope}`,
    ...claimForLines(made),
    '',
    'Notes:',
    '',
  ].join('\n');
}

const claimForLines = (made: ClaimFor) => [
  ...(made.wish ? [`- wish: ${made.wish}`] : []),
  ...(made.what ? [`- what: ${made.what.replace(/\s+/g, ' ').trim()}`] : []),
];

/** A claim file that says what it is for now (what it said before is left out). */
export function withClaimFor(text: string, made: ClaimFor): string {
  const lines = text.split('\n').filter((l) => !/^- (wish|what):/.test(l));
  const scope = lines.findIndex((l) => l.startsWith('- scope:'));
  lines.splice(scope < 0 ? 1 : scope + 1, 0, ...claimForLines(made));
  return lines.join('\n');
}

/** `--wish 217`, `--what "Minigolf"` from the command line, or what is wrong with them. */
export function parseClaimFor(wish: string | undefined, what: string | undefined): ClaimFor | string {
  const n = wish === undefined ? undefined : Number(wish.replace(/^#/, ''));
  if (n !== undefined && !(Number.isInteger(n) && n > 0)) return `--wish takes an issue number, not "${wish}"`;
  if (what !== undefined && !what.trim()) return '--what takes a few words of Swedish';
  return { ...(n ? { wish: n } : {}), ...(what ? { what: what.trim() } : {}) };
}

/** The `- owner:` line of a claim file, or 'unknown'. */
export function claimOwner(text: string): string {
  return /^- owner:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? 'unknown';
}

/**
 * Did a push to the claims branch fail only because someone else pushed first? Then it is worth
 * retrying on the new tip. A refusal by the server itself (`! [remote rejected]`: a ruleset, a
 * hook, GitHub's email privacy check GH007, …) or an auth error is not a race: retrying can't help.
 */
export function lostRace(pushOutput: string): boolean {
  if (/remote rejected|declined|GH0\d\d|denied|Authentication failed|could not read/i.test(pushOutput)) return false;
  return /non-fast-forward|fetch first|stale info|already exists/i.test(pushOutput);
}

/** A hint for a known push refusal, or ''. */
export function pushHint(pushOutput: string): string {
  if (/GH007|private email/i.test(pushOutput))
    return '\nYour git email is private on GitHub. Commit as the GitHub noreply address, e.g.\n' +
      '  git config user.email <id>+<user>@users.noreply.github.com   (in this clone), or set GIT_AUTHOR_EMAIL and GIT_COMMITTER_EMAIL';
  return '';
}

// Dev ports. The main checkout is slot 0 (client 5180, server 8080); each worktree gets the
// lowest free slot >= 1, so several worktrees can run `pnpm dev` + `pnpm run server` side by side.
export const CLIENT_PORT_BASE = 5180;
export const SERVER_PORT_BASE = 8080;
export const MAX_SLOT = 99;

export type Ports = { slot: number; clientPort: number; serverPort: number };

export function portsFor(slot: number): Ports {
  return { slot, clientPort: CLIENT_PORT_BASE + slot, serverPort: SERVER_PORT_BASE + slot };
}

/** Lowest slot in 1..MAX_SLOT not in `used`, or null when all are taken. */
export function pickSlot(used: Iterable<number>): number | null {
  const taken = new Set(used);
  for (let s = 1; s <= MAX_SLOT; s++) if (!taken.has(s)) return s;
  return null;
}

/** Per-worktree settings, in `.worktree.json` at the worktree root (git-ignored). */
export type WorktreeInfo = Ports & { branch: string; agent: string; created: string };

export const WORKTREE_FILE = '.worktree.json';

/** Parse `.worktree.json`; null if missing fields or not JSON. */
export function parseWorktreeInfo(text: string): WorktreeInfo | null {
  try {
    const j = JSON.parse(text);
    if (typeof j?.slot !== 'number' || typeof j.clientPort !== 'number' || typeof j.serverPort !== 'number') return null;
    return j as WorktreeInfo;
  } catch { return null; }
}

export type WorktreeEntry = { path: string; head: string | null; branch: string | null; bare: boolean };

/** Parse `git worktree list --porcelain`. The first entry is the main checkout. */
export function parseWorktreeList(out: string): WorktreeEntry[] {
  const res: WorktreeEntry[] = [];
  let cur: WorktreeEntry | null = null;
  for (const line of out.split('\n')) {
    if (line.startsWith('worktree ')) {
      cur = { path: line.slice(9), head: null, branch: null, bare: false };
      res.push(cur);
    } else if (cur && line.startsWith('HEAD ')) cur.head = line.slice(5);
    else if (cur && line.startsWith('branch ')) cur.branch = line.slice(7).replace(/^refs\/heads\//, '');
    else if (cur && line === 'bare') cur.bare = true;
  }
  return res;
}

/** A worktree whose branch has a merged pull request, as `pnpm wt done` found it. */
export type DoneWorktree = {
  path: string; branch: string; pr: number; agent: string | null;
  /** Its size, or null where it couldn't be measured. */
  kb: number | null;
  /** Files changed or new, not committed. */
  files: string[];
  /** Its commits that no merged pull request had in it: a branch may have gone on after the merge. */
  commits: string[];
  /** Does a program stand in it? null: this machine can't say. */
  busy: boolean | null;
  /** The pipeline's raw data lies in it (other worktrees may link to it). */
  raw: boolean;
};

/** The first few of them by name, and how many more. */
export const named = (list: string[], most = 3): string => [...list.slice(0, most), ...(list.length > most ? [`${list.length - most} more`] : [])].join(', ');

/** Why such a worktree isn't to be removed just like that; '' when it may go. */
export function holdsBack(w: DoneWorktree): string {
  return [
    w.files.length ? `${w.files.length} uncommitted (${named(w.files)})` : '',
    w.commits.length ? `${w.commits.length} commit(s) not in #${w.pr} (${named(w.commits)})` : '',
    w.busy ? 'a program runs in it' : '',
    w.raw ? 'data/raw lies in it' : '',
  ].filter(Boolean).join(', ');
}

/** What `pnpm wt done` says: those that may go, the largest first, each with its command; then those to look at first. */
export function doneLines(all: DoneWorktree[]): string[] {
  const size = (w: DoneWorktree) => (w.kb === null ? '' : `${(w.kb / 1048576).toFixed(1)} GB  `);
  const line = (w: DoneWorktree, end: string) => `  ${size(w)}${w.path}  #${w.pr}${w.agent ? `  ${w.agent}` : ''}  ${end}`;
  const sorted = [...all].sort((a, b) => (b.kb ?? 0) - (a.kb ?? 0));
  const go = sorted.filter((w) => !holdsBack(w)), look = sorted.filter((w) => holdsBack(w));
  const unsure = go.some((w) => w.busy === null) ? ' (whether a program runs in them can\'t be seen here)' : '';
  return [
    ...(go.length ? [`Worktrees whose pull request is merged, for whoever owns them to remove${unsure}:`, ...go.map((w) => line(w, `pnpm wt remove ${w.branch}`))] : []),
    ...(look.length ? ['Merged too, but look first:', ...look.map((w) => line(w, holdsBack(w)))] : []),
  ];
}

/** The folders programs stand in, from `lsof -a -d cwd -Fn`. */
export const cwdsOf = (lsof: string): string[] => lsof.split('\n').filter((l) => l.startsWith('n/')).map((l) => l.slice(1));
