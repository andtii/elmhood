// Pure helpers for lanes, claims and worktrees (see AGENTS.md). No I/O here so it's testable.
import { TILE_ID_RE, NAME_RE } from './scope.ts';

export type Lane = {
  kind: 'tile' | 'core' | 'vehicle';
  name: string;
  /** Branch name, e.g. tile/+0_+0. */
  branch: string;
  /** Claim file relative to the repo root, or null (vehicles have none). */
  claim: string | null;
  /** Folder name of the lane's worktree, next to the main checkout. */
  dir: string;
  /** Human-readable scope written into the claim. */
  scope: string;
};

/**
 * Parse a lane argument: a tile id (`+0_+0`), `core:<area>`, `vehicle:<name>`, or a branch
 * name (`tile/+0_+0`, `core/client`, `vehicle/tram`). Returns an error string when invalid.
 */
export function parseLane(arg: string): Lane | string {
  const m = /^(tile|core|vehicle)[:/](.+)$/.exec(arg);
  const kind = m ? (m[1] as Lane['kind']) : 'tile';
  const name = m ? m[2] : arg;
  if (kind === 'tile') {
    if (!TILE_ID_RE.test(name)) return `bad tile id "${name}" (expected e.g. +0_+0 or -2_+3)`;
    return { kind, name, branch: `tile/${name}`, claim: `claims/${name}.md`, dir: `tile-${name}`, scope: `town/tiles/${name}/ (non-.gen files)` };
  }
  if (!NAME_RE.test(name)) return `bad ${kind} name "${name}" (lowercase letters, digits, - . _)`;
  if (kind === 'core')
    return { kind, name, branch: `core/${name}`, claim: `claims/core-${name}.md`, dir: `core-${name}`, scope: 'apps/, server/, packages/, tools/ (this area only)' };
  return { kind, name, branch: `vehicle/${name}`, claim: null, dir: `vehicle-${name}`, scope: `assets/vehicles/${name}/` };
}

/** Text of a claim file. */
export function claimBody(lane: Lane, owner: string, now: Date): string {
  return [
    `# Claim: ${lane.kind} ${lane.name}`,
    '',
    `- owner: ${owner}`,
    `- branch: ${lane.branch}`,
    `- claimed: ${now.toISOString()}`,
    `- scope: ${lane.scope}`,
    '',
    'Notes:',
    '',
  ].join('\n');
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
