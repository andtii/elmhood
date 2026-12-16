// How the game server is doing, for the admin page: what it says of itself (the `stats` order) and
// what the numbers mean. Read by the server (server/src/stats.velt), the Worker (serverKeep.ts) and
// the page, so it is TypeScript that Velt understands. Never a name, an address or what is said.
// Design: docs/design/admin.md, "Servern".
import type { Steps } from './loadSteps.ts';

/** A minute of the game server. What can't be read is -1. Counts are the minute's, the rest as it
 *  was when the minute ended. */
export type Sample = {
  /** when the minute ended (epoch ms) and how long it was (ms) */
  at: number; span: number;
  /** memory in use (bytes), without the file cache the kernel can drop */
  mem: number;
  /** processor used (cores: 0.0625 is all of a `lite` container) */
  cpu: number;
  /** the share of the kernel's periods in which we were held back (0..1) */
  throttled: number;
  /** processes killed for memory since the container started */
  oom: number;
  sockets: number; players: number;
  /** connections made, ended (left or lost: they look the same from here), and refused at `hello` */
  made: number; ended: number; refused: number;
  /** the town's tick: how many, the longest gap between two (ms), the work, mean and longest (ms),
   *  and how many came later than LATE_MS after the one before */
  ticks: number; gap: number; work: number; workMax: number; late: number;
  /** messages in and out, and their size (characters, near enough bytes), by kind */
  inStates: number; inStatesSize: number; inRest: number; inRestSize: number;
  outSnaps: number; outSnapsSize: number; outCars: number; outCarsSize: number;
  outMatch: number; outMatchSize: number; outRest: number; outRestSize: number;
  matches: number; inMatches: number;
  /** the longest the matches' loop was late (ms) */
  matchLate: number;
  cars: number;
  /** bicycles away from their stands */
  bikes: number;
  chats: number;
  /** a load test's players, not among `players` (docs/design/load-test.md) */
  tests: number;
};

/** A source outside the game. `ok`: when it last answered (epoch ms, 0: not since the start);
 *  `failed`: failures in a row since; `tried`: when it was last asked. */
export type Feed = { name: string; ok: number; failed: number; tried: number };

/** The feed after it was asked at `now`; `said`: it answered. */
export function feedAfter(f: Feed, said: boolean, now: number): Feed {
  return { name: f.name, ok: said ? now : f.ok, failed: said ? 0 : f.failed + 1, tried: now };
}

/** The server's answer to `stats`. Rows are samples as `rowOf` packs them, oldest first. */
export type ServerStats = {
  now: number[];
  rows: number[][];
  feeds: Feed[];
  /** when the server started (epoch ms) */
  started: number;
  /** how long nobody has been connected (ms), -1: somebody is */
  emptyMs: number;
  /** -1: unknown (then the container has no limit we can see) */
  memLimit: number; cpuLimit: number;
  /** the processor's limit is known only from the size asked for (containerSize.ts): nothing in there tells of being held back */
  unseen?: boolean;
  /** where memory and processor are read: the container's own figures, or only the process's */
  memFrom: string; cpuFrom: string;
  /** where Cloudflare says it runs ('' outside Cloudflare) */
  region: string; country: string; city: string;
  /** asked for by a load test: where the time has gone since the last such question */
  steps?: Steps;
};

/** A tick this long after the one before is late (ms; 67 is on time). */
export const LATE_MS = 100;
/** Memory over this share of the limit is too much. */
export const MEM_MOST = 0.8;
/** Held back in more than this share of a minute's periods is too much. A guess (December 2026): to
 *  be set from what real days look like. */
export const THROTTLED_MOST = 0.2;
/** A feed that failed this many times in a row is down. A guess too. */
export const FEED_FAILS = 3;

/** A sample as a row of numbers, in this order: what is sent and kept. New ones go last. */
export function rowOf(s: Sample): number[] {
  return [
    s.at, s.span, s.mem, s.cpu, s.throttled, s.oom, s.sockets, s.players, s.made, s.ended, s.refused,
    s.ticks, s.gap, s.work, s.workMax, s.late,
    s.inStates, s.inStatesSize, s.inRest, s.inRestSize, s.outSnaps, s.outSnapsSize, s.outCars, s.outCarsSize,
    s.outMatch, s.outMatchSize, s.outRest, s.outRestSize,
    s.matches, s.inMatches, s.matchLate, s.cars, s.bikes, s.chats, s.tests,
  ];
}

function cell(r: number[], i: number): number {
  return i < r.length ? r[i] : -1;
}

/** The row read again; what a row from an older server lacks is -1. */
export function sampleOf(r: number[]): Sample {
  return {
    at: cell(r, 0), span: cell(r, 1), mem: cell(r, 2), cpu: cell(r, 3), throttled: cell(r, 4), oom: cell(r, 5),
    sockets: cell(r, 6), players: cell(r, 7), made: cell(r, 8), ended: cell(r, 9), refused: cell(r, 10),
    ticks: cell(r, 11), gap: cell(r, 12), work: cell(r, 13), workMax: cell(r, 14), late: cell(r, 15),
    inStates: cell(r, 16), inStatesSize: cell(r, 17), inRest: cell(r, 18), inRestSize: cell(r, 19),
    outSnaps: cell(r, 20), outSnapsSize: cell(r, 21), outCars: cell(r, 22), outCarsSize: cell(r, 23),
    outMatch: cell(r, 24), outMatchSize: cell(r, 25), outRest: cell(r, 26), outRestSize: cell(r, 27),
    matches: cell(r, 28), inMatches: cell(r, 29), matchLate: cell(r, 30), cars: cell(r, 31), bikes: cell(r, 32), chats: cell(r, 33), tests: cell(r, 34),
  };
}

/** What is wrong with the server by its last minute, in Swedish; empty: it is doing well. */
export function strains(s: Sample, memLimit: number, feeds: Feed[]): string[] {
  const out: string[] = [];
  if (s.mem >= 0 && memLimit > 0 && s.mem > memLimit * MEM_MOST) {
    out.push(`Minnet är fullt till ${Math.round(s.mem / memLimit * 100)} % (gräns ${Math.round(MEM_MOST * 100)} %)`);
  }
  if (s.oom > 0) {
    out.push(`Minnet har tagit slut ${s.oom} gång${s.oom == 1 ? "" : "er"} sedan start`);
  }
  if (s.throttled > THROTTLED_MOST) {
    out.push(`Processorn bromsas ${Math.round(s.throttled * 100)} % av tiden (gräns ${Math.round(THROTTLED_MOST * 100)} %)`);
  }
  if (s.gap > LATE_MS) {
    out.push(`Längsta paus mellan två uppdateringar är ${Math.round(s.gap)} ms (gräns ${LATE_MS} ms)`);
  }
  for (const f of feeds) {
    if (f.failed >= FEED_FAILS) {
      out.push(`${f.name} har inte svarat på ${f.failed} försök i rad`);
    }
  }
  return out;
}
