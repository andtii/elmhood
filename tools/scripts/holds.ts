// Every time a page's main thread is held, named by the functions that held it: what browser-moves.ts (while one moves)
// and browser-start.ts (from "Spela") measure with. A trace says when and how long, a profile by what.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { CDPSession } from 'playwright-core';
import { cut, linesOf, sourceIn, type Profile, type TraceEvent } from './perf-read.ts';

const ASSETS = resolve(import.meta.dirname, '..', '..', 'apps/client/dist/assets');
/** Our own files' names for what is in the built ones (LocalTown.build(true)). */
export const builtSource = () => sourceIn((f) => { const map = join(ASSETS, `${f}.map`); return existsSync(map) ? linesOf(JSON.parse(readFileSync(map, 'utf8'))) : null; });

/** A task of the main thread: when it began (µs, the traces' clock), how long by the clock and of its own processor time (ms), and the profile's part of it. */
export type Task = { ts: number; clock: number; own: number; part: Profile; /** the browser's own events in it over 10 ms, longest first */ events: string[] };
export type Traced = { tasks: Task[]; /** the page's own marks (performance.mark), by name: when (µs) */ marks: Map<string, number> };

/** Traces the page from now on; the function it gives ends that, and tells the main thread's tasks over `held` ms. */
export async function trace(browser: CDPSession, cdp: CDPSession, held: number): Promise<() => Promise<Traced>> {
    const events: (TraceEvent & { cat?: string })[] = [];
    const take = (m: { value: unknown[] }) => { for (const e of m.value as (TraceEvent & { cat?: string })[]) if (e.name === 'thread_name' || e.cat === 'blink.user_timing' || (e.ph === 'X' && (e.dur ?? 0) > 10_000)) events.push(e); };
    browser.on('Tracing.dataCollected', take);
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start');
    await browser.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'v8', 'gpu', 'blink.user_timing', '__metadata'], excludedCategories: ['*'] } });
    return async () => {
        const done = new Promise<void>((r) => browser.once('Tracing.tracingComplete', () => r()));
        await browser.send('Tracing.end'); await done; browser.off('Tracing.dataCollected', take);
        const { profile } = await cdp.send('Profiler.stop') as unknown as { profile: Profile & { startTime: number } };
        // (one page is open, but the browser has a page or two of its own: those do next to nothing)
        const mains = new Set(events.filter((e) => e.name === 'thread_name' && e.args?.name === 'CrRendererMain').map((e) => `${e.pid}:${e.tid}`));
        const mine = events.filter((e) => e.ph === 'X' && mains.has(`${e.pid}:${e.tid}`));
        const tasks = mine.filter((e) => e.name === 'RunTask' && e.dur! > held * 1000).map((t): Task => ({
            ts: t.ts, clock: t.dur! / 1000, own: (t.tdur ?? t.dur!) / 1000, part: cut(profile, t.ts, t.ts + t.dur!),
            events: mine.filter((e) => e !== t && e.tid === t.tid && e.pid === t.pid && e.ts >= t.ts && e.ts + e.dur! <= t.ts + t.dur! + 1).sort((x, y) => y.dur! - x.dur!).map((e) => `${e.name} ${(e.dur! / 1000).toFixed(0)}`),
        }));
        return { tasks, marks: new Map(events.filter((e) => e.cat === 'blink.user_timing').map((e) => [e.name, e.ts])) };
    };
}
