// Something the map fetches once that may fail: asked for when wanted, again RETRY after a failure
// (region.ts `mayRetry`), never again once it has come (pure, tested).
import { mayRetry } from './region.ts';

export class Asked<T> {
    value: T | null = null;
    private asking = false;
    private failed = 0;
    constructor(private ask: () => Promise<T>) {}
    /** What has come (null until then), asking for it when it may. */
    get(now: number): T | null {
        if (this.value !== null || this.asking || !mayRetry(this.failed, now)) return this.value;
        this.asking = true;
        this.ask().then((v) => { this.value = v; }, () => { this.failed = Math.max(now, 1); }).finally(() => { this.asking = false; });
        return null;
    }
}
