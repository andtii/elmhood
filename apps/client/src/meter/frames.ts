// The frames of the last ten seconds and what they add up to, for the performance overlay. Pure.

/** What is shown of them is this long (ms). */
export const WINDOW = 10_000;
/** A frame longer than this (ms) is a hitch. */
export const HITCH = 50;

export type Summary = {
    frames: number;
    /** ms a frame, and the frames a second that makes */
    avg: number; fps: number;
    /** the mean of the longest 1 % (one frame at least), and the longest */
    worst: number; longest: number;
    hitches: number;
};

export class Frames {
    private ms = new Float32Array(2400);       // 10 s at 240 Hz
    private sorted = new Float32Array(2400);
    private next = 0;
    private held = 0;

    push(ms: number) {
        this.ms[this.next] = ms;
        this.next = (this.next + 1) % this.ms.length;
        if (this.held < this.ms.length) this.held++;
    }

    clear() { this.next = this.held = 0; }

    /** The frame `k` frames ago (0: the last), or 0. */
    ago(k: number) { return k < this.held ? this.ms[(this.next - 1 - k + this.ms.length) % this.ms.length]! : 0; }

    /** Of the last `span` ms. */
    summary(span = WINDOW): Summary {
        let n = 0, sum = 0, hitches = 0;
        while (n < this.held && sum < span) {
            const v = this.ago(n);
            this.sorted[n++] = v; sum += v;
            if (v > HITCH) hitches++;
        }
        if (!n) return { frames: 0, avg: 0, fps: 0, worst: 0, longest: 0, hitches: 0 };
        const s = this.sorted.subarray(0, n).sort(), k = Math.max(1, Math.round(n / 100));
        let w = 0;
        for (let i = n - k; i < n; i++) w += s[i]!;
        return { frames: n, avg: sum / n, fps: 1000 * n / sum, worst: w / k, longest: s[n - 1]!, hitches };
    }
}

/** What made a frame of `ms` long: the system that took the most of it, when that is a fair part;
 *  else, when the main thread was kept busy outside the frame's own timed work for most of it
 *  (`blocked` ms: a promise's continuation, a timer, an event, garbage collection), JavaScript
 *  outside the frame (`what`: the one thing that took a system longest, if it said); else the graphics card or the browser, which the page can't see into. */
export function cause(ms: number, spent: ReadonlyMap<string, number>, newPrograms: number, blocked = 0, what?: ReadonlyMap<string, string>): string {
    let top = '', most = 0;
    for (const [k, v] of spent) if (v > most) { top = k; most = v; }
    if (most < ms * 0.35) return blocked >= ms * 0.5 ? 'annat (js utanför ramen)' : 'annat (gpu m.m.)';
    return top === 'rita' && newPrograms > 0 ? `${newPrograms} nya shaders` : what?.has(top) ? `${top} (${what.get(top)})` : top;
}
