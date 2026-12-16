// Where the time goes from when one of the town's updates is due until a load test's player has it
// (docs/design/load-test.md, "The steps"): what the server says of it, while a test runs. Read by the
// server (server/src/steps.velt), the test and the page, so it is TypeScript that Velt understands.

/** Times (ms) counted in steps a fifth wider each (packages/load/src/figures.ts `Spread`), their sum and the longest. */
export type Times = { n: number[]; sum: number; max: number };
export function noTimes(): Times { return { n: [], sum: 0, max: 0 }; }
/** Which of the steps `ms` is counted in: up to 1 ms, 1.2, 1.44, … */
export function bucketOf(ms: number): number {
  let i = 0;
  for (let most = 1; ms > most && i < 59; most *= 1.2) i++;
  return i;
}
export function addTime(t: Times, ms: number) {
  const i = bucketOf(ms);
  while (t.n.length <= i) t.n.push(0);
  t.n[i] += 1;
  t.sum += ms;
  t.max = Math.max(t.max, ms);
}

/** One snapshot's way through the server, in its message to a test player (`steps`, ms): from when
 *  its update was due until it was handed to the sockets is the first four together.
 *  0 work: the server worked on updates (this one, or the one before that ran over);
 *  1 stood: it was in the middle of one and got no processor;
 *  2 woke: nothing was in the way, and still it began late;
 *  3 waited: for a player who doesn't take what was sent;
 *  4 from the snapshot's own time `t` until it was handed over;
 *  from 5 on, in pairs: the time `t` of an EARLIER update's snapshots, and from when they were handed over until the last
 *  of the few beside this one (GROUP) was written to its socket. Told once, by the first update after that: later than the next one, when the server stood still. */
export const WORK = 0;
export const STOOD = 1;
export const WOKE = 2;
export const WAITED = 3;
export const SINCE = 4;
export const WRITTEN = 5;
/** The writing of so many snapshots at a time is followed: the runtime's threads take parts of a long queue from each other, and
 *  one that stands still has its own part late, so one mark at the end of them all would come too soon. */
export const GROUP = 8;

/** Beside `steps`, when something new has come from the test player since the last snapshot: `echo`, its latest `sent` (its own
 *  clock, ms) and when that was read (the clock of `t`). The snapshot was handed over at t + steps[SINCE], so what is left of
 *  the time since `sent` is the way in and the way out together, by the test's clock alone.
 *  A real player's page has `ask` in its snapshots while a test runs: the server's clock as it was handed over. Its next state
 *  sends that back (`seen`) and how long the page had it (`had`), so here the server's clock alone measures the same. */
export const SENT = 0;
export const READ = 1;

/** A part of an update: on the clock and in processor time (-1: unknown), summed, and its longest on the clock (ms). */
export type PartTimes = { name: string; clock: number; cpu: number; max: number };
/** Threads of one name: how many, how long they ran and stood ready without a processor (ms). */
export type Threads = { name: string; n: number; run: number; ready: number };

/** The server since it was last asked. -1: unknown. */
export type Steps = {
  span: number;
  /** due until begun, the update on the clock and in processor time, the wait for its sends, and from
   *  handed over until written to the sockets */
  late: Times; work: Times; cpu: Times; waited: Times; writing: Times;
  parts: PartTimes[];
  /** how long the test players' own news was on its way in, more than the quickest; messages read, and the processor time of it (ms) */
  news: Times; reads: number; readCpu: number;
  /** there and back between the server and the real players' pages, less how long each had it (the server's clock alone) */
  real: Times;
  /** the longest from one update's beginning to the next (ms), and how many came later than LATE_MS after the one before */
  gap: number; tardy: number;
  /** processor time of the whole server (ms), the part of it in the system's kernel (sockets, timers, waking threads), and by kind of thread */
  process: number; system: number; threads: Threads[];
  /** worker threads Velt means to have (it starts spares beside them when one seems stuck, so `threads` may have more) */
  workers: number;
  /** processors the machine shows; its periods, those in which we were held back; time taken from the machine (ms) */
  cores: number; periods: number; held: number; steal: number;
  /** characters nobody has taken yet, out and in, when asked */
  unsent: number; unread: number;
  /** what the measuring cost (ms of processor time, near enough) */
  cost: number;
};
