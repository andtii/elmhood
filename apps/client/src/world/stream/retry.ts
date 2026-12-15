// Asking again for a file that didn't come (a train out of signal for a moment is the usual case). Pure.

/** How long to wait (s) before asking again for something that failed `n` times: 2, 4, 8 … up to a minute. */
export const retryIn = (n: number) => Math.min(60, 2 ** Math.max(1, n));

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Asks `load` until it comes, with `retryIn` between the tries; null once `gone()` says nobody wants it. `failed`
 *  is told of each failure. */
export async function untilCome<T>(load: () => Promise<T>, gone: () => boolean = () => false, failed: (e: unknown, n: number) => void = () => {}, wait = sleep): Promise<T | null> {
    for (let n = 1; ; n++) {
        try { return await load(); } catch (e) { failed(e, n); }
        if (!gone()) await wait(retryIn(n) * 1000);
        if (gone()) return null;
    }
}
