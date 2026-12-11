// Asking our own server for something again and again: only while the page is visible, and at once
// when it becomes visible again if it is time. The one poller for the timetables, the planes, the
// events, the notes and the weather.
import { SERVER_URL } from '../config.ts';

/** The game server's HTTP address for `path` (such as TRAINS_PATH). */
export const gameUrl = (path: string) => SERVER_URL.replace(/^ws/, 'http').replace(/\/ws$/, path);

/** How often a poller looks whether it is time (ms). */
const LOOK = 1000;

export type Poller = {
    stop(): void;
    /** Ask now, if the last time was at least `age` ms ago or failed. */
    refresh(age: number): void;
};

/**
 * Calls `ask` now and then every `every` ms. `every` may be a function, for an interval that
 * changes; Infinity: not wanted now. `ask` may return how long to wait this once (ms): sooner,
 * after a failure.
 */
export function poll(ask: () => Promise<number | void>, every: number | (() => number)): Poller {
    let last = -Infinity, retry: number | undefined;
    const go = () => {
        const asked = last = Date.now();
        retry = undefined;
        // (a late answer says nothing about a newer question)
        void ask().then((r) => { if (asked === last) retry = r ?? undefined; });
    };
    const look = () => {
        if (document.hidden) return;
        const ms = typeof every === 'number' ? every : every();
        if (ms !== Infinity && Date.now() - last >= Math.min(ms, retry ?? ms)) go();
    };
    const timer = setInterval(look, LOOK);
    document.addEventListener('visibilitychange', look);
    look();
    return {
        stop() {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', look);
        },
        refresh(age) { if (retry !== undefined || Date.now() - last >= age) go(); },
    };
}
