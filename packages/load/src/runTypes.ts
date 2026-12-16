// What a load test's leader, the admin page and `pnpm load` share of a run. Pure.
import type { Setup } from './setup.ts';
import type { Beat } from './steps.ts';

/** When a test stops because the server is too strained, for `seconds` in a row. Guesses (December
 *  2026), to be set from real runs. */
export const STRAIN = {
    /** the share of the town's updates (over its last minute) that came late */
    late: 0.2,
    /** how late (ms) snapshots are in the worst twentieth */
    snapshots: 250,
    /** memory, of the limit */
    memory: 0.9,
    seconds: 15,
    /** beats in a row without an answer */
    silent: 2,
} as const;
/** The test's own timer later than this (ms, the worst twentieth): it measured itself, not the server. */
export const OWN_MOST = 20;

/** Every BEAT ms of a run. -1: unknown. */
export type Row = {
    /** s since the start */
    at: number;
    here: number; wanted: number; lost: number;
    /** characters a second, to and from one player */
    down: number; up: number;
    /** how late snapshots came: half of them, and the worst twentieth (ms); and the test's own timer */
    half: number; late: number; own: number;
    /** the server's last minute (serverStats.ts): the longest between two updates, its work in one, mean
     *  and longest (ms), the share that came late, memory (bytes), processor (cores), held back (0..1) */
    gap: number; work: number; workMax: number; lates: number; mem: number; cpu: number; throttled: number;
    /** the real players in town */
    real: number;
    /** the steps of the latest twentieth of the beat's snapshots (ms, steps.ts), and the server during the beat; then
     *  gap … throttled are the beat's too, not the last minute's */
    steps?: number[]; beat?: Beat;
    /** there and back by the test's own clock (ms): the quickest, half of them, the worst twentieth; and how the quickest way
     *  out and in have changed since a connection's first beat, of the middle one (null: unknown; steps.ts `Trips`) */
    trip?: { round: [quickest: number, half: number, most: number]; out: number | null; in: number | null };
};

/** time: it was over; asked: somebody stopped it; strained; deploy: a new version or a stop of the
 *  server; gone: the server doesn't answer; traffic: at the most it may send; failed: it never got
 *  going, or an object of the test was made anew. */
export type Why = 'time' | 'asked' | 'strained' | 'deploy' | 'gone' | 'traffic' | 'failed';

export type Run = {
    id: string;
    /** without whom they gathered round */
    setup: Setup;
    /** the game's version */
    commit: string;
    started: number; ended: number | null;
    why: Why | null;
    /** why it stopped, in plain words */
    text: string;
    rows: Row[];
    /** the first limit of "Servern" that was passed: s since the start, with how many test players in */
    first: { at: number; here: number; text: string } | null;
    /** characters the server has sent the test */
    sent: number;
    /** what the server refused of what the test sent, and the last of it: a fault of the test's */
    errors: number; error: string;
    /** over the whole run: lateness of half the snapshots, the worst twentieth and the worst hundredth (ms) */
    half: number; late: number; latest: number;
    /** the test itself didn't keep up (OWN_MOST) */
    slow: boolean;
    /** the steps of the latest twentieth of all snapshots (ms, steps.ts) */
    latestSteps?: number[];
    /** the way is held to what there and back says (steps.ts `Follow`); not in runs from before, which may say too much */
    held?: boolean;
    /** test players the server still had afterwards: 0, or it isn't known (-1) */
    left: number;
    memLimit: number; cpuLimit: number;
};

/** A run without its rows, for lists. */
export type RunHead = Omit<Run, 'rows'>;
/** What the page is told: the run under way or the last one, the setups kept, and the runs. */
export type LoadView = { run: Run | null; going: boolean; setups: Setup[]; runs: RunHead[] };
