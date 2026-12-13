// Timing budgets for tests that must hold on a busy machine (CI runners, a laptop building other
// things). A wall-clock limit fails whenever the machine is slow for a moment, so a budget is a
// multiple of a fixed reference workload timed in the same process at the same time: when the
// machine runs at half speed, both take twice as long and their ratio stays the same. Each time
// is the best of a few runs, which drops the runs another process interrupted.

/** Best of `runs` wall-clock times of `fn` (ms). */
export function bestOf(runs: number, fn: () => void): number {
    let best = Infinity;
    for (let i = 0; i < runs; i++) {
        const t0 = performance.now();
        fn();
        best = Math.min(best, performance.now() - t0);
    }
    return best;
}

let sink = 0;
/** The reference workload: plane geometry over arrays, the kind of work herd building does. */
export function reference() {
    const n = 2000, xs = new Float64Array(n), zs = new Float64Array(n);
    let s = 12345;
    for (let i = 0; i < n; i++) {
        s = (s * 48271) % 2147483647; xs[i] = (s % 10000) / 10;
        s = (s * 48271) % 2147483647; zs[i] = (s % 10000) / 10;
    }
    let near = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j += 2) if (Math.hypot(xs[i] - xs[j], zs[i] - zs[j]) < 50) near++;
    sink += near;
}

/** How long the reference takes right now (ms, best of 5). */
export function referenceMs(): number {
    return Math.max(bestOf(5, reference), 1e-3) + (sink < 0 ? 1 : 0);
}
