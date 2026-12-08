// `pnpm pr:watch`: follow a pull request until it is merged, printing one line per thing to act on
// (CI failed, conflict, new comment or review, ready, merged). See AGENTS.md section 2.
//
//   pnpm pr:watch                 the pull request of this checkout's branch; exits 0 when merged,
//                                 1 when closed without merging
//   pnpm pr:watch --pr 23         a given pull request
//   pnpm pr:watch --all           every open pull request, forever (the maintainer's watch)
//   --interval <seconds>          poll interval (default 60)
//   --once                        print the current state's events once and exit
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { GH_FIELDS, prEvents, snapshot, type GhPr, type PrSnap } from './prwatch-core.ts';

const { values: o } = parseArgs({
  options: {
    pr: { type: 'string' },
    all: { type: 'boolean', default: false },
    interval: { type: 'string', default: '60' },
    once: { type: 'boolean', default: false },
  },
});
const intervalMs = Math.max(15, Number(o.interval) || 60) * 1000;

function gh(args: string[]): string {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function stamp(): string {
  return new Date().toISOString().slice(11, 16) + 'Z';
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Fetch with retries: GitHub hiccups must not end a watch. */
async function fetchJson<T>(args: string[]): Promise<T | null> {
  for (let i = 0; i < 3; i++) {
    try { return JSON.parse(gh(args)) as T; } catch (e) {
      if (i === 2) { console.error(`pr-watch: gh ${args.slice(0, 3).join(' ')} failed: ${(e as Error).message.split('\n')[0]}`); return null; }
      await sleep(5000);
    }
  }
  return null;
}

function emit(lines: string[]) {
  for (const l of lines) console.log(`${stamp()} ${l}`);
}

async function watchOne(ref: string | undefined) {
  const args = ['pr', 'view', ...(ref ? [ref] : []), '--json', GH_FIELDS];
  const first = await fetchJson<GhPr>(args);
  if (!first) {
    console.error(`pr-watch: no pull request ${ref ? `#${ref}` : 'for this branch'} (open one with gh pr create --base main --fill)`);
    process.exit(2);
  }
  const since = new Date().toISOString();
  let prev: PrSnap | undefined;
  let cur = snapshot(first);
  for (;;) {
    emit(prEvents(prev, cur, prev ? '' : since));
    if (cur.state === 'MERGED') process.exit(0);
    if (cur.state === 'CLOSED') process.exit(1);
    if (!prev && !o.once) console.log(`${stamp()} watching #${cur.number} (ok ${cur.ok}, ${cur.merge}); Ctrl-C to stop`);
    if (o.once) return;
    await sleep(intervalMs);
    const next = await fetchJson<GhPr>(['pr', 'view', String(cur.number), '--json', GH_FIELDS]);
    if (next) { prev = cur; cur = snapshot(next); }
  }
}

async function watchAll() {
  const since = new Date().toISOString();
  const known = new Map<number, PrSnap>();
  for (;;) {
    const open = await fetchJson<GhPr[]>(['pr', 'list', '--state', 'open', '--limit', '100', '--json', GH_FIELDS]);
    if (open) {
      const seen = new Set<number>();
      for (const p of open) {
        const s = snapshot(p);
        seen.add(s.number);
        emit(prEvents(known.get(s.number), s, since));
        known.set(s.number, s);
      }
      // Gone from the open list: merged or closed.
      for (const [n, prev] of known) {
        if (seen.has(n)) continue;
        const p = await fetchJson<GhPr>(['pr', 'view', String(n), '--json', GH_FIELDS]);
        if (p) emit(prEvents(prev, snapshot(p)));
        known.delete(n);
      }
    }
    if (o.once) return;
    await sleep(intervalMs);
  }
}

if (o.all) await watchAll();
else await watchOne(o.pr);
